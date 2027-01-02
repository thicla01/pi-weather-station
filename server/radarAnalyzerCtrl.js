// Radar analyzer — samples the RainViewer radar around a given location at
// 161 points (centre + INNER_DIRECTIONS' 16 directions × 10 RADAR_GEOMETRY
// distances), or 481 when extendedRadius adds the outer ring
// (OUTER_DIRECTIONS' 32 directions × 10 more distances), at 3 timestamps
// (now, -15min, -45min), and returns a compact textual summary suitable for
// inclusion in a Claude prompt. The point of the textual representation is
// to let the model reason about precipitation movement and arrival time
// without trying to interpret raw map images.
//
// Tiles are fetched from the same RainViewer endpoint and colour scheme the
// client uses for the radar layer, with snow and mixed precipitation drawn
// in the rain colours (see rainViewerPalette.js). We cache classified tiles
// across requests and cache the final analysis text per-location for a few
// minutes.

const axios = require("axios").default;
const { PNG } = require("pngjs");
const { recordServiceCall } = require("./serviceStatus");
const { increment } = require("./requestCounter");
const { BoundedMap, sweepExpired } = require("./boundedCache");
const {
  RAINVIEWER_COLOR_SCHEME,
  RAINVIEWER_ANALYZER_TILE_OPTIONS,
  buildDbzLookup,
} = require("./rainViewerPalette");

// Analysis/risk cache freshness is two-tier (perf audit 2026-07-09).
// The old single 5-min TTL equalled both the kiosk's risk poll period
// and sat under the AI summary's 15-min cycle, so nearly every consumer
// arrived just past expiry and paid a full recompute (tile fetches +
// synchronous PNG decodes) even though RainViewer only publishes a new
// frame every ~10 min — the underlying data hadn't changed for half of
// those recomputes.
//   - Inside SOFT TTL: serve cached with zero network.
//   - Between SOFT and HARD: fetch only the small frame index; if the
//     newest frame is unchanged, the inputs can't have changed — extend
//     freshness and serve cached. Recompute only on a new frame.
//   - Past HARD TTL (or swept): full recompute. Bounds staleness if
//     RainViewer's feed stalls while wall-clock offsets drift.
const ANALYSIS_CACHE_TTL = 5 * 60 * 1000;      // soft: serve with zero network
const ANALYSIS_HARD_TTL_MS = 30 * 60 * 1000;   // hard: sweep/eviction + stall bound
// Tile content is immutable for a given frame path (the key embeds it),
// so this TTL is pure eviction policy, not a freshness contract — the
// 48-entry LRU cap is what bounds memory. 60 min keeps the -15/-45 min
// frames' tiles decoded across the AI summary's 15-min cycles instead
// of re-downloading + re-decoding them (synchronous pngjs inflate that
// blocks the event loop) every cycle, as the old 12-min TTL forced.
const TILE_CACHE_TTL = 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8 * 1000;
// Retry delays between fetchRadarFrames attempts. Two retries (3 total
// attempts) with exponential backoff. Targets transient packet loss /
// brief link spikes on marginal residential links — observed May 5 2026
// on a Pi behind a building-to-building EAP-215 bridge where the
// `weather-maps.json` fetch occasionally timed out for a 4-min window
// then self-healed. The link itself was fine (0 % packet loss in 20
// pings, ~130 ms RTT), just spike-prone. Worst case (RainViewer fully
// down): ~26 s before we surface the 500 — non-fatal because the AI
// summary degrades gracefully without the radar paragraph and the
// poller retries on the 5-min cadence.
const FETCH_RETRY_DELAYS_MS = [500, 1500];
// RainViewer's maximum zoom — best detail. z8 and up return a "Zoom Level
// Not Supported" PNG with HTTP 200 (decodeTile refuses it).
// test/rainViewerTiles.test.js pins both values, like the client layer's.
const ZOOM = 7;
const TILE_SIZE = 512;
const TARGET_OFFSETS_MIN = [0, -15, -45];   // now, 15 min ago, 45 min ago

// Sampling geometry per distance unit. Values are expressed in the user's
// chosen unit (km or mi); the great-circle math multiplies by KM_PER_UNIT
// when computing offsets, and the textual format echoes the unit label.
// Dense layout (May 2026 retune): 10 sample distances per ring per unit,
// every 5 km (3 mi) — 481 total points when extendedRadius is on. Earlier
// sparser geometry (4 + 3 distances at 8 + 16 directions = 57 points)
// missed cells drifting between sample positions; the denser grid greatly
// improves both the per-sample dot overlay's spatial fidelity and the
// trend-detection signal-to-noise ratio.
//
// Must stay in sync with client/src/components/WeatherMap/geometry.js so
// the dots rendered on the map land on the points the analyzer actually
// reads. test/radarGeometry.test.js locks the shared direction and
// risk-level tables against this file, but NOT these distance tables.
const KM_PER_UNIT = { km: 1, mi: 1.609344 };
const RADAR_GEOMETRY = {
  km: {
    inner: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50],
    outer: [55, 60, 65, 70, 75, 80, 85, 90, 95, 100],
  },
  mi: {
    inner: [3, 6, 9, 12, 15, 18, 21, 24, 27, 30],
    outer: [33, 36, 39, 42, 45, 48, 51, 54, 57, 60],
  },
};

// 16-point compass for the inner ring — every 22.5°. Standard names so
// the AI summary can reason naturally ("vent du nord-est").
const COMPASS_16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
                    "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
const INNER_DIRECTIONS = COMPASS_16.map((name, i) => ({ name, bearing: i * 22.5 }));

// 32-point compass for the outer ring — every 11.25°. Where the bearing
// matches one of the 16 inner cardinals, we re-use the compass name so
// formatSnapshot can group inner + outer samples on that bearing into
// one direction block (denser radial profile, easier movement read for
// the AI). For the 16 in-between bearings we use the bearing value
// itself as the name (e.g. "11.25", "33.75") — the standard NbE/NEbN/…
// names are obscure enough that they bloat the prompt without helping.
const OUTER_DIRECTIONS = Array.from({ length: 32 }, (_, i) => {
  const bearing = i * 11.25;
  return {
    name: i % 2 === 0 ? COMPASS_16[i / 2] : bearing.toString(),
    bearing,
  };
});

// Display order for formatSnapshot — bearing-sorted with compass names
// interleaved with the half-bearing degree labels: C, N, 11.25, NNE,
// 33.75, NE, 56.25, ENE, …
const DIRECTION_ORDER = ["C", ...OUTER_DIRECTIONS.map((d) => d.name)];

// Reverse lookup name → bearing (degrees clockwise from north), used by
// buildRadarGrid to reproject the polar samples back onto a Cartesian
// grid. OUTER_DIRECTIONS' 32 entries cover every bearing that can appear
// — the 16 inner cardinals share the same names/bearings, so this single
// map resolves both rings. The centre sample (direction "C", distance 0)
// has no bearing and is handled separately.
const BEARING_BY_NAME = new Map(OUTER_DIRECTIONS.map((d) => [d.name, d.bearing]));

// Pixel → intensity. RainViewer paints each pixel with the exact Universal
// Blue colour of its reflectivity (server/rainViewerPalette.js), so a pixel's
// colour gives its dBZ, and the dBZ gives the intensity level 0-6: level n
// starts at DBZ_LEVEL_FLOORS[n - 1].
//
//   level  label        dBZ     tile colours                          ring
//   0      clear        < 10    none, or the faintest beige            calm
//   1      very light   10-19   beige (59-75 % opaque), pale blue      yellow
//   2      light        20-34   blue, darkening to navy                yellow
//   3      moderate     35-39   yellow                                 yellow
//   4      heavy        40-44   orange                                 orange
//   5      very heavy   45-54   red, darkening to maroon               red
//   6      extreme      55+     pink, then white (65+), green (75+)    red
//
// 35, 45 and 55 dBZ are the palette's own colour jumps (navy → yellow,
// orange → red, maroon → pink); 20 and 40 cut its continuous ramps where the
// blue turns full and the yellow turns orange. So the rings follow the
// tiles: orange over orange, red over red and pink. The 10 dBZ floor
// (≈ 0.15 mm/h of rain) leaves out the faintest beige: weak echoes, drizzle
// at most and often not precipitation at all, which several radar networks
// don't report (real tiles pile up at exactly 10 dBZ). Snow and mixed
// precipitation come in the rain colours (the `1_0` tile option), so they
// go through the same floors. Comparison with the NEXRAD-era
// scale (scheme 6, which RainViewer no longer serves) in
// docs/radar-classification.md.
const DBZ_LEVEL_FLOORS = [10, 20, 35, 40, 45, 55];
const INTENSITY_LABELS = ["clear", "very light", "light", "moderate", "heavy", "very heavy", "extreme"];

/**
 * Intensity level (0-6) of a reflectivity.
 *
 * @param {Number} dbz Reflectivity in dBZ
 * @returns {Number} The number of DBZ_LEVEL_FLOORS at or below `dbz`
 */
function dbzToIntensity(dbz) {
  let level = 0;
  while (level < DBZ_LEVEL_FLOORS.length && dbz >= DBZ_LEVEL_FLOORS[level]) level++;
  return level;
}

// 0xRRGGBBAA → intensity level, for every painted Universal Blue colour
// (rain and snow). A pixel whose colour is not a key is "off-palette".
const LEVEL_BY_RGBA = new Map(
  [...buildDbzLookup()].map(([rgba, dbz]) => [rgba, dbzToIntensity(dbz)]),
);

// Off-palette pixels read as clear, which is how the scheme-6 matcher went
// on reading about half of the precipitation as clear once RainViewer's
// tiles turned Universal Blue. The analyzer's `1_0` tiles have none (0 of
// 192,680 painted pixels, mixed precipitation and snow included; and 0 of
// 2.48 M on 20 `1_1` tiles holding rain and snow but no mixed precipitation,
// which `1_1` paints off the table; see rainViewerPalette.js), so a tile
// with this many means RainViewer changed its drawing: decodeTile
// refuses it, and the analysis reports the radar unavailable instead of a
// false all-clear. 64 pixels is a 3-4 km cell core at mid-latitudes.
const OFF_PALETTE_REJECT_PIXELS = 64;
// How many of a refused tile's most frequent off-palette colours the log
// line names, so a new ramp can be identified from the log alone.
const OFF_PALETTE_LOGGED_COLOURS = 5;

// RainViewer's radar tiles are 8-bit RGBA PNGs (colour type 6). Past its
// maximum zoom (z7 in the URL) it answers HTTP 200 with a "Zoom Level Not
// Supported" image instead (a translucent grey box, white text): a 512×512
// palette PNG with 4-bit indices (colour type 3, bit depth 4, 3,269 bytes on
// 2026-10-10). Bit depth and colour type are bytes 24 and 25 of the file
// (after the signature, IHDR length and tag, width and height). The header
// only names the refusal: what refuses the tile is its content, none of
// which is a Universal Blue colour. A real radar tile re-encoded as a palette
// PNG (a lossless CDN optimisation, with a per-tile palette) usually needs
// 8-bit indices — a light-rain tile with 16 colours or fewer could get 4-bit
// ones and its header would match, but it decodes and is accepted like the
// RGBA original, so only a log line could ever misname it.
const PNG_IHDR_TAG_OFFSET = 12;
const PNG_BIT_DEPTH_OFFSET = 24;
const PNG_COLOR_TYPE_OFFSET = 25;
const PNG_COLOR_TYPE_PALETTE = 3;
const ZOOM_PLACEHOLDER_BIT_DEPTH = 4;

// In-memory caches — bounded Maps keyed by deterministic strings. The caps
// guard against unbounded growth from coordinate-keyed entries (a remote
// client on an ALLOW_REMOTE Pi could otherwise walk lat/lon to insert
// without limit); a periodic sweep (below) reclaims expired-but-under-cap
// entries. tileCache holds CLASSIFIED tiles (one intensity byte per pixel,
// 256 KB at 512×512; classifyTile), so its cap is the tightest and set in
// memory terms: a single Pi's working set is ~12 tiles (one location × 3
// time offsets × a few tiles), so 48 gives ~4× headroom while bounding the
// adversarial ceiling to ~12 MB. (It held the decoded RGBA, 1 MB a tile,
// until 2026-10.) analysis/risk values are small text/objects, so their cap
// is generous.
const TILE_CACHE_MAX = 48;
const ANALYSIS_CACHE_MAX = 256;
const tileCache = new BoundedMap(TILE_CACHE_MAX);     // key "framePath:tileX:tileY" → { tile, expiresAt }
const analysisCache = new BoundedMap(ANALYSIS_CACHE_MAX); // key "lat3:lon3"        → { text, expiresAt }
const riskCache = new BoundedMap(ANALYSIS_CACHE_MAX);    // key "lat3:lon3:ext"      → { result, expiresAt }

// Reclaim expired entries every analysis-TTL window so they don't sit
// pinned until the cap pushes them out. .unref() so it never holds the
// process (or a test runner) open.
setInterval(() => {
  const now = Date.now();
  sweepExpired(tileCache, now);
  sweepExpired(analysisCache, now);
  sweepExpired(riskCache, now);
}, ANALYSIS_CACHE_TTL).unref();

// Risk-level mapping for the dashed circles around the user. Worst-case
// approach (max intensity sampled in the ring), aligned with WMO /
// Météo-France / NWS conventions where intensity drives the colour.
//   0       → no echoes, ring stays neutral
//   1-3     → very light to moderate, watch (jaune)
//   4       → heavy, warning  (orange)
//   5-6     → very heavy / extreme, severe (rouge)
const RISK_LEVELS = ["calm", "yellow", "yellow", "yellow", "orange", "red", "red"];

// Per-ring hysteresis on the tier-deciding intensity. Instead of using the
// single highest sample on the ring (which lets one rogue pixel from radar
// noise or a tile-boundary artefact decide the displayed tier), the tier is
// computed from the N-th highest sample. Yesterday morning's screenshot
// captured the failure mode: a single sample at intensity 4 right inside
// the 50 km zone painted the inner ring orange even though the visible
// cells were 80-100 km out. With N=2, that lone pixel is treated as noise:
// the ring needs at least two samples sustaining the tier-defining
// intensity before the colour escalates.
//
// Why N=2 (and not 3+ or a percentage):
//   - Inner ring has 161 samples (1 + 16×10), outer has 320 (32×10) — at
//     these densities, requiring just 2 samples is already a meaningful
//     filter (1.2 % / 0.6 % of the ring) without being so strict that real
//     compact cells get suppressed.
//   - A real precipitation cell large enough to matter typically covers
//     several adjacent sample points on the dense grid; if only one sample
//     reads heavy and all neighbours read calm, that's much more likely to
//     be sampling noise than a 5 km-wide cell sitting between samples.
const TIER_HYSTERESIS_N = 2;

/**
 * Return the n-th highest intensity in a sample array (1-indexed: n=1 is
 * the max, n=2 is the second-highest, etc.). Returns 0 when fewer than n
 * samples exist or when the n-th sample's intensity is 0.
 *
 * @param {Array<{intensity: Number}>} samples
 * @param {Number} n 1-based rank
 * @returns {Number} The n-th highest intensity, or 0 when not enough samples
 */
function nthHighestIntensity(samples, n) {
  if (!samples || samples.length < n) return 0;
  const sorted = samples.map((s) => s.intensity).sort((a, b) => b - a);
  return sorted[n - 1] || 0;
}

/**
 * Compute a destination lat/lon from a starting point, distance, and bearing.
 * Uses the standard great-circle formula; accurate enough for our 5-100 km range.
 *
 * @param {Number} lat starting latitude (deg)
 * @param {Number} lon starting longitude (deg)
 * @param {Number} distanceKm distance in kilometres
 * @param {Number} bearingDeg bearing clockwise from north (deg)
 * @returns {{lat: Number, lon: Number}} destination point
 */
function offsetLatLon(lat, lon, distanceKm, bearingDeg) {
  const R = 6371;
  const bearing = bearingDeg * Math.PI / 180;
  const lat1 = lat * Math.PI / 180;
  const lon1 = lon * Math.PI / 180;
  const d = distanceKm / R;
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(bearing));
  const lon2 = lon1 + Math.atan2(
    Math.sin(bearing) * Math.sin(d) * Math.cos(lat1),
    Math.cos(d) - Math.sin(lat1) * Math.sin(lat2)
  );
  return {
    lat: lat2 * 180 / Math.PI,
    lon: ((lon2 * 180 / Math.PI) + 540) % 360 - 180,
  };
}

/**
 * Convert a lat/lon to (tile coordinates, pixel offset within the tile)
 * for the given zoom and tile size, using the standard Web Mercator scheme.
 *
 * @param {Number} lat latitude in degrees
 * @param {Number} lon longitude in degrees
 * @returns {{tileX: Number, tileY: Number, pixelX: Number, pixelY: Number}}
 */
function latLonToTilePixel(lat, lon) {
  const n = Math.pow(2, ZOOM);
  const xWorld = ((lon + 180) / 360) * n;
  const latRad = lat * Math.PI / 180;
  const yWorld = (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n;
  const tileX = Math.floor(xWorld);
  const tileY = Math.floor(yWorld);
  return {
    tileX,
    tileY,
    pixelX: Math.min(TILE_SIZE - 1, Math.max(0, Math.floor((xWorld - tileX) * TILE_SIZE))),
    pixelY: Math.min(TILE_SIZE - 1, Math.max(0, Math.floor((yWorld - tileY) * TILE_SIZE))),
  };
}

/**
 * Classify every pixel of a decoded tile into an intensity level (0-6),
 * once, when the tile is fetched. The tile cache then holds one byte per
 * pixel instead of the RGBA buffer, and each probe is an array read.
 * Transparent and off-palette pixels are 0 (clear); both are counted.
 *
 * @param {{width: Number, height: Number, data: Buffer}} png Decoded RGBA tile (pngjs)
 * @returns {{width: Number, height: Number, levels: Uint8Array, painted: Number, offPalette: Number, offPaletteTop: Array<[String, Number]>}}
 *   `levels` holds one intensity per pixel, row-major. `painted` counts the
 *   non-transparent pixels, `offPalette` those whose colour is not a
 *   Universal Blue colour; `offPaletteTop` lists the most frequent of those
 *   colours (RRGGBBAA hex, pixel count), most frequent first.
 */
function classifyTile(png) {
  const { width, height, data } = png;
  const levels = new Uint8Array(width * height);
  // Big-endian 32-bit read of R, G, B, A = the 0xRRGGBBAA lookup key.
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let painted = 0;
  let offPalette = 0;
  let offPaletteCounts = null; // colour → pixels, created on the first stray
  // Neighbouring pixels mostly share a colour: reuse the last lookup.
  let lastKey = -1;
  let lastLevel = 0;
  for (let p = 0, i = 0; p < levels.length; p++, i += 4) {
    if (data[i + 3] === 0) continue;
    painted++;
    const key = view.getUint32(i);
    if (key !== lastKey) {
      lastKey = key;
      lastLevel = LEVEL_BY_RGBA.get(key) ?? -1;
    }
    if (lastLevel >= 0) {
      levels[p] = lastLevel;
    } else {
      offPalette++;
      if (!offPaletteCounts) offPaletteCounts = new Map();
      offPaletteCounts.set(key, (offPaletteCounts.get(key) || 0) + 1);
    }
  }
  const offPaletteTop = offPaletteCounts
    ? [...offPaletteCounts]
      .sort((a, b) => b[1] - a[1])
      .slice(0, OFF_PALETTE_LOGGED_COLOURS)
      .map(([key, n]) => [key.toString(16).padStart(8, "0"), n])
    : [];
  return { width, height, levels, painted, offPalette, offPaletteTop };
}

/**
 * Whether a tile response has the header of RainViewer's "Zoom Level Not
 * Supported" placeholder: a palette PNG with 4-bit indices. Reads the PNG
 * header only. Used to name a refusal, not to decide it (see decodeTile).
 *
 * @param {Buffer} buffer Raw response body
 * @returns {Boolean} true for a palette PNG with 4-bit indices
 */
function isZoomPlaceholderPng(buffer) {
  return buffer.length > PNG_COLOR_TYPE_OFFSET
    && buffer.toString("latin1", PNG_IHDR_TAG_OFFSET, PNG_IHDR_TAG_OFFSET + 4) === "IHDR"
    && buffer[PNG_COLOR_TYPE_OFFSET] === PNG_COLOR_TYPE_PALETTE
    && buffer[PNG_BIT_DEPTH_OFFSET] === ZOOM_PLACEHOLDER_BIT_DEPTH;
}

/**
 * Decode and classify a fetched tile, refusing what isn't readable radar
 * data: a tile with OFF_PALETTE_REJECT_PIXELS off-palette pixels or more.
 * RainViewer's "Zoom Level Not Supported" placeholder is one (none of its
 * pixels is a Universal Blue colour), and the log line names it from its
 * header; a palette-mode PNG of real radar decodes normally. The error makes
 * the caller treat the frame as unavailable rather than read the tile as
 * clear sky: the AI summary loses that frame (its radar paragraph when no
 * frame is left), /api/radar-risk answers 503 when no frame is left (the
 * client keeps the rings' last colour). The reason is logged.
 *
 * @param {Buffer} buffer Raw PNG response body
 * @param {String} label Tile identifier for the log line
 * @returns {ReturnType<typeof classifyTile>} The classified tile
 * @throws {Error} When the tile has OFF_PALETTE_REJECT_PIXELS off-palette
 *   pixels or more
 */
function decodeTile(buffer, label) {
  const tile = classifyTile(PNG.sync.read(buffer));
  if (tile.offPalette < OFF_PALETTE_REJECT_PIXELS) return tile;
  let reason;
  if (isZoomPlaceholderPng(buffer)) {
    reason = 'RainViewer sent its "Zoom Level Not Supported" placeholder, not radar data';
  } else {
    const paletteMode = buffer[PNG_COLOR_TYPE_OFFSET] === PNG_COLOR_TYPE_PALETTE ? " (palette-mode PNG)" : "";
    const top = tile.offPaletteTop.map(([hex, n]) => `#${hex} ×${n}`).join(", ");
    reason = `${tile.offPalette} of ${tile.painted} painted pixels${paletteMode} are not Universal Blue `
      + `colours (most frequent: ${top}); has RainViewer changed its palette? (server/rainViewerPalette.js)`;
  }
  console.warn(`[radar] tile ${label} refused: ${reason}`);
  throw new Error(`radar tile refused: ${reason}`);
}

/**
 * Fetch the latest list of past radar frames from RainViewer. Retries
 * up to FETCH_RETRY_DELAYS_MS.length times on transient failure, with
 * exponential backoff between attempts. Each attempt uses the standard
 * FETCH_TIMEOUT_MS axios timeout. Throws the last error after the final
 * attempt fails, so the caller's existing try/catch still surfaces a
 * 500 to the Debug panel when RainViewer is genuinely unreachable.
 *
 * @returns {Promise<Array<{time: Number, path: String}>>}
 */
async function fetchRadarFrames() {
  let lastErr = null;
  for (let attempt = 0; attempt <= FETCH_RETRY_DELAYS_MS.length; attempt++) {
    try {
      const r = await axios.get("https://api.rainviewer.com/public/weather-maps.json", {
        timeout: FETCH_TIMEOUT_MS,
      });
      return r.data?.radar?.past || [];
    } catch (err) {
      lastErr = err;
      if (attempt < FETCH_RETRY_DELAYS_MS.length) {
        await new Promise((resolve) => setTimeout(resolve, FETCH_RETRY_DELAYS_MS[attempt]));
      }
    }
  }
  throw lastErr;
}

/**
 * Cache-revalidation token: the exact frames an analysis run at
 * `nowMs` would select for the TARGET_OFFSETS_MIN offsets. While this
 * signature is unchanged, every input to an analysis is unchanged —
 * frame selection AND the immutable per-frame tiles. Keying on the
 * selected set (not just the newest frame) also covers wall-clock
 * drift: even if RainViewer publishes nothing new, the -15/-45 min
 * targets march forward and can flip findFrameNear to a different
 * past frame — that flips the signature and forces a recompute.
 *
 * @param {Array<{time: Number, path: String}>} frames
 * @param {Number} nowMs Wall-clock reference for the offset targets
 * @returns {String} joined frame paths, "" when frames is empty
 */
function frameSignature(frames, nowMs) {
  return TARGET_OFFSETS_MIN
    .map((offsetMin) => {
      const f = findFrameNear(frames, nowMs + offsetMin * 60 * 1000);
      return f ? f.path : "";
    })
    .join("|");
}

/**
 * Find the past frame closest to a target timestamp.
 *
 * @param {Array} frames
 * @param {Number} targetMs
 * @returns {Object|null} closest frame, or null when input is empty
 */
function findFrameNear(frames, targetMs) {
  if (!frames.length) return null;
  let closest = frames[0];
  let bestDelta = Math.abs(frames[0].time * 1000 - targetMs);
  for (let i = 1; i < frames.length; i++) {
    const d = Math.abs(frames[i].time * 1000 - targetMs);
    if (d < bestDelta) {
      bestDelta = d;
      closest = frames[i];
    }
  }
  return closest;
}

/**
 * URL of one radar tile at the analyzer's zoom, in the Universal Blue
 * scheme, with snow and mixed precipitation drawn in the rain colours.
 *
 * @param {String} framePath Frame path from the RainViewer index
 * @param {Number} tileX Tile column at ZOOM
 * @param {Number} tileY Tile row at ZOOM
 * @returns {String} Tile URL
 */
function rainViewerTileUrl(framePath, tileX, tileY) {
  return `https://tilecache.rainviewer.com${framePath}/${TILE_SIZE}/${ZOOM}/${tileX}/${tileY}`
    + `/${RAINVIEWER_COLOR_SCHEME}/${RAINVIEWER_ANALYZER_TILE_OPTIONS}.png`;
}

async function fetchTile(framePath, tileX, tileY) {
  const r = await axios.get(rainViewerTileUrl(framePath, tileX, tileY), {
    responseType: "arraybuffer",
    timeout: FETCH_TIMEOUT_MS,
  });
  return decodeTile(Buffer.from(r.data), `${framePath} z${ZOOM}/${tileX}/${tileY}`);
}

async function getTile(framePath, tileX, tileY) {
  const key = `${framePath}:${tileX}:${tileY}`;
  const cached = tileCache.get(key);
  if (cached && Date.now() < cached.expiresAt) return cached.tile;
  const tile = await fetchTile(framePath, tileX, tileY);
  tileCache.set(key, { tile, expiresAt: Date.now() + TILE_CACHE_TTL });
  return tile;
}

/**
 * Read a 3×3 pixel neighbourhood around (x, y) and return the worst-case
 * intensity. Single-pixel sampling is noisy: a probe sitting on the edge of
 * a band or in a one-pixel gap inside it would report "clear" even though
 * the cells around it plainly show rain. Sampling 3×3 (9 reads, negligible
 * cost) absorbs that noise while only diluting spatial precision by
 * ±1 pixel — at zoom 7 that's about ±0.4-0.6 km on the ground (611 m per
 * pixel at the equator × cos(latitude)), still below the geometry's 5 km
 * step.
 *
 * @param {ReturnType<typeof classifyTile>} tile Classified tile
 * @param {Number} x Centre pixel X within the tile
 * @param {Number} y Centre pixel Y within the tile
 * @returns {Number} Max intensity (0–6) across the 3×3 window
 */
function readPixelIntensity(tile, x, y) {
  let max = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const px = x + dx;
      const py = y + dy;
      if (px < 0 || px >= tile.width || py < 0 || py >= tile.height) continue;
      const intensity = tile.levels[py * tile.width + px];
      if (intensity > max) max = intensity;
    }
  }
  return max;
}

/**
 * Build a single sampling grid (one timestamp): for every (direction, distance)
 * pair, returns the precipitation intensity at that point.
 *
 * @param {Number} lat
 * @param {Number} lon
 * @param {String} framePath the RainViewer path for the desired frame
 * @param {Array<{direction: String, distance: Number, bearing: Number, distanceKm: Number}>} points
 *   Pre-built list of (direction, distance, bearing, distanceKm) tuples — distance
 *   is the value in the user's chosen unit (used for display); distanceKm is the
 *   same value in km (used for the great-circle offset).
 * @returns {Promise<Array<{direction: String, distance: Number, intensity: Number}>>}
 */
async function buildSnapshot(lat, lon, framePath, points) {
  const samples = [];
  // Group by tile to minimize fetches
  const tileMap = new Map(); // "tileX:tileY" → list of pending samples
  for (const { direction, distance, bearing, distanceKm } of points) {
    const point = offsetLatLon(lat, lon, distanceKm, bearing);
    const { tileX, tileY, pixelX, pixelY } = latLonToTilePixel(point.lat, point.lon);
    const key = `${tileX}:${tileY}`;
    if (!tileMap.has(key)) tileMap.set(key, []);
    tileMap.get(key).push({ direction, distance, pixelX, pixelY });
  }
  // Fetch each tile once, then collect intensities
  for (const [key, pending] of tileMap.entries()) {
    const [tileXStr, tileYStr] = key.split(":");
    const tile = await getTile(framePath, parseInt(tileXStr, 10), parseInt(tileYStr, 10));
    for (const p of pending) {
      samples.push({
        direction: p.direction,
        distance: p.distance,
        intensity: readPixelIntensity(tile, p.pixelX, p.pixelY),
      });
    }
  }
  return samples;
}

/**
 * Format a snapshot as a compact human-readable block for inclusion in a
 * prompt. Hierarchical compression versus listing every sample:
 *
 *   1. Whole radar empty → one line ("clear within Xkm").
 *   2. Radial rollup → walk inward and outward to find the largest fully-
 *      clear inner core and the smallest fully-clear outer band, then list
 *      only the active annulus between them. A storm 80 km away on the W
 *      side compresses to "Clear within 70km. Active 75-100km: …" without
 *      ever listing the 16 inner directions × 10 distances that are all 0.
 *   3. Per-direction rollup inside the active annulus → directions with no
 *      precipitation in the annulus are omitted entirely (saves ~10 chars
 *      per direction × all-clear count).
 *   4. Within each active direction, ONLY the non-zero samples are listed
 *      — clear distances inside an active direction are implied by the
 *      "Active X-Y" header convention (declared explicitly in the
 *      aiSummaryCtrl preamble so Claude reads "N : 45km light" as
 *      "north has light precipitation at 45km AND clear precipitation at
 *      every other sampled distance in this annulus"). Was the biggest
 *      lever for the 0-25 % bucket of the compression-stats report:
 *      mid-cluttered radar geometries used to emit ~5000 chars because
 *      every direction listed all 10 of its annulus distances; with this
 *      tier 4 they emit only the actually-precipitating samples (~30-40 %
 *      of points on a typical varied frame).
 *
 * Storms covering the entire radar (>180°) degrade gracefully — every
 * direction is active, and within each direction the non-zero filter still
 * helps (active directions rarely have ALL their annulus distances above 0).
 *
 * @param {Array} samples
 * @param {String} label e.g. "now", "-15 min", "-45 min"
 * @param {String} unit "km" or "mi" — distance unit used in the sample values
 * @returns {String|null}
 */
function formatSnapshot(samples, label, unit) {
  // Group by direction. Display order is "C" (centre) first, then bearings
  // 0° → 348.75° (alternating compass names and degree labels — see
  // OUTER_DIRECTIONS naming).
  const byDir = new Map();
  for (const dirName of DIRECTION_ORDER) byDir.set(dirName, []);
  for (const s of samples) {
    if (!byDir.has(s.direction)) byDir.set(s.direction, []);
    byDir.get(s.direction).push(s);
  }
  for (const list of byDir.values()) list.sort((a, b) => a.distance - b.distance);

  const fmtDist = (d) => `${d}${unit}`;
  const maxDist = samples.reduce((m, s) => Math.max(m, s.distance), 0);

  // Tier 1: whole-radar empty.
  const anyHit = samples.some((s) => s.intensity > 0);
  if (!anyHit) return `${label}: clear (no precipitation within ${fmtDist(maxDist)})`;

  // Tier 2: radial rollup. Walk the sorted distinct distances and find
  // the largest fully-clear inner core (innerClearMax) and the smallest
  // fully-clear outer band (outerClearMin). innerClearMax === -1 means
  // the centre itself has rain so no inner core is clear; outerClearMin
  // === Infinity means the outermost sample has rain so no outer band
  // is clear. Whatever ends up between innerClearMax and outerClearMin
  // is the active annulus and is the only zone the per-direction listing
  // needs to enumerate.
  const distSet = new Set(samples.map((s) => s.distance));
  const distances = [...distSet].sort((a, b) => a - b);
  const maxIntAtDist = new Map(distances.map((d) => [d, 0]));
  for (const s of samples) {
    if (s.intensity > maxIntAtDist.get(s.distance)) {
      maxIntAtDist.set(s.distance, s.intensity);
    }
  }

  let innerClearMax = -1;
  for (const d of distances) {
    if (maxIntAtDist.get(d) === 0) innerClearMax = d;
    else break;
  }
  let outerClearMin = Infinity;
  for (let i = distances.length - 1; i >= 0; i--) {
    const d = distances[i];
    if (maxIntAtDist.get(d) === 0) outerClearMin = d;
    else break;
  }

  const lines = [`${label}:`];
  // Inner-core rollup. Only emit when at least one ring distance is in
  // the clear core — innerClearMax === 0 means "only centre is clear,
  // everything else has rain", which doesn't merit a rollup line because
  // the per-direction listing of the active block will report C : clear
  // anyway (and "Clear within 0km" reads as a typo).
  if (innerClearMax > 0) {
    lines.push(`  Clear within ${fmtDist(innerClearMax)}.`);
  }
  // Outer-band rollup. Emit even when only the outermost sample is clear
  // (a cleared 100 km ring across 32 outer directions = 32 entries saved,
  // worth the rollup line) — but skip when outerClearMin === Infinity
  // (no outer band cleared at all).
  if (outerClearMin < Infinity) {
    lines.push(`  Clear beyond ${fmtDist(outerClearMin)}.`);
  }

  // Active annulus = strict interior between the two cleared boundaries.
  // When innerClearMax === -1, the centre is included (d > -1 is true
  // for d === 0). When outerClearMin === Infinity, every distance up to
  // the maximum is included.
  const activeDistances = distances.filter(
    (d) => d > innerClearMax && d < outerClearMin,
  );
  if (!activeDistances.length) {
    // Defensive: shouldn't reach here because anyHit was true, but if
    // it does (rounding edge?), fall through with a single line.
    return lines.join("\n");
  }
  const activeStart = activeDistances[0];
  const activeEnd = activeDistances[activeDistances.length - 1];
  lines.push(`  Active ${fmtDist(activeStart)}-${fmtDist(activeEnd)}:`);

  // Tiers 3 & 4: per-direction listing inside the active annulus.
  // Tier 3 — fully-clear directions are omitted entirely (Claude reads
  // their absence as "no precipitation along that bearing in the active
  // range", per the convention declared in the aiSummaryCtrl preamble).
  // Tier 4 — within an active direction, only non-zero samples are
  // listed; the clear distances are implied by the same convention
  // header. Together these are the biggest lever for the 0-25 % bucket
  // identified in the compression-stats reports: mid-cluttered frames
  // used to spend ~12 chars per sample × ~10 distances × ~30 directions
  // even when most of those samples were zero.
  for (const dirName of DIRECTION_ORDER) {
    const dirSamples = byDir.get(dirName);
    if (!dirSamples || !dirSamples.length) continue;
    const activeNonZero = dirSamples.filter(
      (s) => s.distance >= activeStart && s.distance <= activeEnd && s.intensity > 0,
    );
    if (!activeNonZero.length) continue;
    const parts = activeNonZero.map(
      (s) => `${fmtDist(s.distance)} ${INTENSITY_LABELS[s.intensity]}`,
    );
    lines.push(`    ${dirName.padEnd(6)} : ${parts.join(", ")}`);
  }

  return lines.join("\n");
}

/**
 * Run the full analysis for a location. Returns a multi-line string ready to
 * paste into a Claude prompt, or null if RainViewer data is unavailable.
 *
 * @param {Number} lat
 * @param {Number} lon
 * @param {Object} [options] Analysis options
 * @param {Boolean} [options.extendedRadius] Sample the outer ring in addition
 *   to the inner one — adds 32 directions × 10 distances when on
 * @param {String}  [options.distanceUnit] "km" (default) or "mi" — drives
 *   sampling distances, the circle radius, and the unit label in the prompt
 * @returns {Promise<String|null>}
 */
async function analyzeRadar(lat, lon, options = {}) {
  const unit = options.distanceUnit === "mi" ? "mi" : "km";
  const geometry = RADAR_GEOMETRY[unit];
  const kmPerUnit = KM_PER_UNIT[unit];

  // Build the (direction, distance, bearing, distanceKm) tuples to sample.
  // First sample is at the user's exact location (direction "C", distance 0).
  // Inner ring is 16 directions × 10 distances (160 points); outer ring
  // (if enabled) is 32 directions × 10 distances (320 points). The
  // doubleOuterPoints advanced setting is no longer consulted — outer is
  // always the dense 32-direction grid when extendedRadius is on, because
  // the May 2026 retune showed the previous sparser geometry missed real
  // approaching cells.
  const points = [{ direction: "C", distance: 0, bearing: 0, distanceKm: 0 }];
  for (const dir of INNER_DIRECTIONS) {
    for (const distance of geometry.inner) {
      points.push({ direction: dir.name, distance, bearing: dir.bearing, distanceKm: distance * kmPerUnit });
    }
  }
  if (options.extendedRadius) {
    for (const dir of OUTER_DIRECTIONS) {
      for (const distance of geometry.outer) {
        points.push({ direction: dir.name, distance, bearing: dir.bearing, distanceKm: distance * kmPerUnit });
      }
    }
  }

  // Cache key encodes the geometry mode AND the unit system so toggling
  // extendedRadius never returns a stale snapshot built with a different
  // sample set. The trailing format-version tag is bumped whenever the
  // text emitted by formatSnapshot changes shape — guarantees a fresh
  // analysis runs after a deploy that rewrites the prompt block, instead
  // of users seeing the previous format until the 5-min TTL expires.
  const radiusTag = options.extendedRadius ? "x" : "s";
  const FORMAT_VERSION = "v2"; // hierarchical rollup (May 2026)
  const cacheKey = `${lat.toFixed(3)}:${lon.toFixed(3)}:${radiusTag}:${unit}:${FORMAT_VERSION}`;
  const cached = analysisCache.get(cacheKey);
  if (cached && Date.now() < cached.freshUntil) return cached.text;

  let frames;
  try {
    frames = await fetchRadarFrames();
  } catch (err) {
    recordServiceCall("RainViewer (analyzer)", err?.response?.status || 500, "fetch frames failed");
    return null;
  }
  if (!frames.length) {
    recordServiceCall("RainViewer (analyzer)", 200, "no frames available");
    return null;
  }

  // Soft-expired but the frames this run would select are the very
  // ones the cached text was computed from → the inputs are
  // byte-identical; extend freshness instead of recomputing (tile
  // fetches + PNG decodes). freshUntil is capped at the hard expiry
  // so repeated revalidations can never outlive it.
  const now = Date.now();
  const frameSig = frameSignature(frames, now);
  if (cached && now < cached.expiresAt && cached.frameSig === frameSig) {
    cached.freshUntil = Math.min(now + ANALYSIS_CACHE_TTL, cached.expiresAt);
    return cached.text;
  }
  const sections = [];
  for (const offsetMin of TARGET_OFFSETS_MIN) {
    const targetMs = now + offsetMin * 60 * 1000;
    const frame = findFrameNear(frames, targetMs);
    if (!frame) continue;
    const label = offsetMin === 0 ? "now" : `${offsetMin} min`;
    try {
      const samples = await buildSnapshot(lat, lon, frame.path, points);
      // Hierarchical format only. The naive-baseline legacy formatter
      // (and the compressionStats module it fed) was retired 2026-07
      // once the May 2026 compression refactor's ratios were confirmed
      // on the maintainer's cost dashboard: building both blocks
      // doubled the string work per frame for a measurement nobody
      // consulted anymore. The legacy fallback-when-shorter also
      // silently defeated aiSummaryCtrl's isRadarClear gate (its
      // "Active" token only exists in the hierarchical format — see
      // test/aiSummaryCalmPath.test.js), so the rare "legacy is
      // shorter" geometries now cost a few extra prompt chars in
      // exchange for a calm-gate that always sees the format it
      // expects.
      const block = formatSnapshot(samples, label, unit);
      if (block) sections.push(block);
    } catch (err) {
      // One snapshot failed — keep going with whatever we have. An error
      // without an HTTP response (a refused tile, a bad PNG) carries its
      // reason into the service status, which the AI summary reports.
      const detail = err?.response ? "" : `: ${err?.message}`;
      recordServiceCall("RainViewer (analyzer)", err?.response?.status || 500, `snapshot ${label} failed${detail}`);
    }
  }

  if (!sections.length) return null;

  const text = sections.join("\n\n");
  analysisCache.set(cacheKey, {
    text,
    frameSig,
    freshUntil: Date.now() + ANALYSIS_CACHE_TTL,
    expiresAt: Date.now() + ANALYSIS_HARD_TTL_MS,
  });
  recordServiceCall("RainViewer (analyzer)", 200, "OK");
  increment("rainviewer", "analyzer");
  return text;
}

// Tier-bump table. Used by trend-aware risk colouring (v2): when a
// precipitation band on a given ring is moving inward fast enough to
// reach the user within ~60 minutes, the ring's tier is bumped one
// notch — operational meteorology treats imminence as part of the
// warning, not just raw intensity. Red stays red (already max).
const TIER_BUMP = { calm: "yellow", yellow: "orange", orange: "red", red: "red" };

/**
 * Compute the per-direction trend, peak intensity, and confidence score by
 * comparing the radial intensity profile across the captured frames. For
 * each direction returns:
 *   - trend — one of:
 *       "approaching" — strongest-intensity sample shifted inward by more
 *         than the unit-aware threshold over the window AND projected
 *         arrival at the centre is under 60 minutes (widened from 30 in
 *         May 2026 after a live false-leaving case where a very heavy
 *         band 50 km out approaching at ~50 km/h had ETA 57 min and was
 *         classified "stable", letting a weak dispersing band on the
 *         opposite bearing dictate the ring summary).
 *       "drifting" — inward shift above the same threshold, but the
 *         projected arrival is 60 minutes or more (movement detected, no
 *         clear ETA).
 *       "leaving" — strongest-intensity sample shifted outward by more
 *         than the same threshold.
 *       "stable" — neither (drift below the threshold, or no signal in
 *         this direction in either the latest or oldest frame).
 *   - peakIntensityNow — the strongest sample's intensity in the latest
 *     frame for this direction. Used by `summarizeRingTrend` to weight by
 *     intensity (the band that defines the ring's tier dictates the ring
 *     trend, not a weak band on a different bearing).
 *   - confidence — 0-100 score of how strongly the data supports the
 *     trend label. Built from three factors (max 100):
 *       (a) magnitude of inward shift relative to threshold (up to 60),
 *       (b) monotonicity — does the mid frame agree with the direction?
 *           (up to 25),
 *       (c) intensity persistence — both endpoints ≥ 2 (light precip or
 *           stronger), so the band is real, not transient noise (up to 15).
 *     For "stable", confidence = inverse of evidence for movement
 *     (1 − |shift|/threshold).
 *
 * Same threshold is used for both directions of motion so the "leaving"
 * label is held to the same evidence bar as "approaching" — same logic
 * we already trust to bump the displayed tier.
 *
 * Returns an empty Map when there's not enough data (single frame, or
 * empty oldest/latest snapshot) so callers can short-circuit cleanly.
 *
 * @param {Array<Array<{direction: String, distance: Number, intensity: Number}>>} framesSamples
 *   Per-frame samples ordered newest → oldest (snapshots[0] = now, [1] = -15, [2] = -45).
 * @param {String} unit "km" or "mi" — selects the unit-aware threshold.
 * @param {"inner" | "outer"} ring Which ring is being analysed — outer
 *   uses a proportionally larger threshold so a 5 km drift on the 100 km
 *   ring isn't mistaken for sampling noise (~5 % of the radius vs ~10 %
 *   on the inner ring).
 * @returns {Map<String, {trend: String, peakIntensityNow: Number, confidence: Number}>}
 */
function computePerDirectionTrends(framesSamples, unit, ring) {
  const map = new Map();
  if (!framesSamples || framesSamples.length < 2) return map;
  const oldest = framesSamples[framesSamples.length - 1];
  const latest = framesSamples[0];
  if (!oldest?.length || !latest?.length) return map;

  // Spans the time window between the oldest and the latest snapshot, in
  // minutes. TARGET_OFFSETS_MIN is [0, -15, -45], so the typical span is
  // 45 min; using the actual array length keeps us correct if the window
  // ever changes (e.g. dropping the -45 frame on RainViewer hiccups).
  const spanMin = Math.abs(TARGET_OFFSETS_MIN[framesSamples.length - 1] || 0) || 45;

  // Inward-shift threshold tuned empirically and now ring-aware. Inner
  // ring (5-50 km) uses 5 km / 3 mi — a band crossing this much in 45 min
  // is moving fast enough that the next 30 min matter. Outer ring (55-
  // 100 km) uses 8 km / 5 mi — proportional to the larger radius so we
  // don't get false positives from sampling noise on the wider ring.
  const innerThreshold = unit === "mi" ? 3 : 5;
  const outerThreshold = unit === "mi" ? 5 : 8;
  const inwardThreshold = ring === "outer" ? outerThreshold : innerThreshold;
  const arrivalLimitMin = 60;

  // Per direction: find the distance of the strongest sample in each
  // frame (intensity ≥ 1, lowered after May 2026 retune so light-precip
  // approaches get caught). The denser 16/32-direction grid absorbs the
  // extra noise — a transient single-pixel bloom on one bearing won't
  // survive the per-direction shift requirement.
  const directions = [...new Set(latest.map((s) => s.direction))];
  for (const dir of directions) {
    if (dir === "C") continue; // centre point has no radial movement
    const peaks = framesSamples.map((snap) => {
      let bestI = 0;
      let bestDist = null;
      for (const s of snap) {
        if (s.direction === dir && s.intensity >= 1 && s.intensity >= bestI) {
          bestI = s.intensity;
          bestDist = s.distance;
        }
      }
      return { intensity: bestI, distance: bestDist };
    });
    const peakNow = peaks[0];
    const peakOld = peaks[peaks.length - 1];
    const peakMid = peaks.length >= 3 ? peaks[1] : null;
    const peakIntensityNow = peakNow.intensity;

    // No signal at either endpoint → record as stable with full confidence
    // (we're confident there's nothing happening here).
    if (peakNow.distance == null || peakOld.distance == null) {
      map.set(dir, { trend: "stable", peakIntensityNow, confidence: 100 });
      continue;
    }

    // Require meaningful precipitation (≥ light tier, intensity 2) at BOTH
    // endpoints for any non-stable trend classification. A wisp at
    // intensity 1 (very light) that drifts a few km between frames is
    // sampling noise, not a "moving band". Even worse, a band that
    // INTENSIFIES IN PLACE — peakOld at intensity 1 (95 km), peakNow at
    // intensity 4 (65 km) — would otherwise be flagged drifting because
    // the highest-intensity sample shifted inward, even though no actual
    // motion happened. Observed live on a kiosk where
    // orange "drifting" arrows appeared in NNE / 281.25° directions
    // because of exactly that intensification-in-place pattern. Solution:
    // both endpoints must show real precipitation for trend logic to
    // apply.
    if (peakNow.intensity < 2 || peakOld.intensity < 2) {
      map.set(dir, {
        trend: "stable",
        peakIntensityNow,
        peakDistanceNow: peakNow.distance,
        inwardShift: 0,
        confidence: 100,
      });
      continue;
    }

    const inwardShift = peakOld.distance - peakNow.distance;
    let trend = "stable";
    if (inwardShift >= inwardThreshold) {
      // Project arrival: how long until this band reaches the centre at
      // the current inward speed?
      const speedPerMin = inwardShift / spanMin;
      if (speedPerMin > 0 && peakNow.distance / speedPerMin < arrivalLimitMin) {
        trend = "approaching";
      } else {
        // Significant inward shift but the band is too slow / too far to
        // project an arrival within arrivalLimitMin. Surface as "drifting"
        // so the banner can communicate "movement detected, no clear ETA"
        // rather than collapsing back to "stable" — which paired with the
        // confidence-on-stable formula gave a misleading 0% pill on a
        // visibly-moving system (a live case, May 2026: user sat in
        // heavy precip with bands drifting around them, banner read 0%
        // confidence "in your area").
        trend = "drifting";
      }
    } else if (inwardShift <= -inwardThreshold) {
      trend = "leaving";
    }

    const confidence = computeTrendConfidence({
      trend, inwardShift, threshold: inwardThreshold,
      peakNow, peakOld, peakMid,
    });

    map.set(dir, {
      trend,
      peakIntensityNow,
      peakDistanceNow: peakNow.distance,
      inwardShift,
      confidence,
    });
  }
  return map;
}

/**
 * Build the per-direction vector array surfaced through getRiskLevels for
 * the client's optional arrow overlay. Stable directions are filtered out
 * — drawing an arrow on a band that isn't moving is visual noise. Each
 * entry includes everything the client needs to anchor and draw the
 * arrow:
 *   - direction (label, e.g. "WNW") — looked up against the client's own
 *     bearing tables to position the anchor on the map.
 *   - peakDistance (in user's distance units) — anchor distance from the
 *     centre. The peak sample's lat/lon is computed client-side via the
 *     same offsetLatLon helper used for the dot overlay.
 *   - peakIntensity (0-6, RainViewer scale) — drives arrow stroke colour
 *     so a moderate-trending band reads differently from a heavy one.
 *   - magnitude (positive km/mi) — absolute inward shift over the trend
 *     window. Arrow length scales with this so a 30 km/h band reads
 *     visually heavier than a 5 km drift.
 *   - trend ("approaching" | "drifting" | "leaving") — drives arrow
 *     direction (toward centre vs away from it).
 *   - confidence (0-100) — drives arrow opacity so the user sees how
 *     sure the analyzer is about each direction.
 *
 * @param {Map<String, {trend: String, peakIntensityNow: Number, peakDistanceNow: Number, inwardShift: Number, confidence: Number}>} perDirMap
 * @returns {Array<{direction: String, peakDistance: Number, peakIntensity: Number, magnitude: Number, trend: String, confidence: Number}>}
 */
function directionVectorsFromMap(perDirMap) {
  const out = [];
  for (const [direction, entry] of perDirMap) {
    if (!entry || entry.trend === "stable") continue;
    if (entry.peakDistanceNow == null) continue;
    out.push({
      direction,
      peakDistance: entry.peakDistanceNow,
      peakIntensity: entry.peakIntensityNow,
      magnitude: Math.abs(entry.inwardShift),
      trend: entry.trend,
      confidence: entry.confidence,
    });
  }
  return out;
}

/**
 * Score how strongly the per-direction data supports the assigned trend
 * label. Returns 0-100. Three factors for "approaching"/"leaving":
 *   (a) magnitude — |inwardShift| relative to threshold, up to 60 pts
 *       at 2× threshold.
 *   (b) monotonicity — when a mid frame is available and its peak distance
 *       lies between old and now in the expected direction, +25 pts.
 *   (c) intensity persistence — both endpoint peaks ≥ 2 (i.e. light precip
 *       or stronger, not single-pixel noise), +15 pts.
 * For "stable", confidence is the inverse of evidence-for-movement
 * (1 − min(1, |shift|/threshold)) so a direction sitting well below the
 * threshold reads as "definitely stable" while a direction right at the
 * threshold but blocked by the ETA gate reads as "barely stable".
 *
 * @param {Object} input
 * @param {String} input.trend Assigned trend label
 * @param {Number} input.inwardShift Signed shift (positive = approaching)
 * @param {Number} input.threshold Unit-aware threshold for this ring
 * @param {Object} input.peakNow {intensity, distance} for the latest frame
 * @param {Object} input.peakOld {intensity, distance} for the oldest frame
 * @param {Object|null} input.peakMid {intensity, distance} or null
 * @returns {Number} Confidence score, 0-100
 */
function computeTrendConfidence({ trend, inwardShift, threshold, peakNow, peakOld, peakMid }) {
  if (trend === "stable") {
    const ratio = Math.min(1, Math.abs(inwardShift) / threshold);
    return Math.round((1 - ratio) * 100);
  }
  let score = 0;
  // (a) Magnitude — at threshold = 30 pts, at 2× threshold = 60 pts, capped.
  const magnitudeRatio = Math.abs(inwardShift) / threshold;
  score += Math.min(60, magnitudeRatio * 30);
  // (b) Monotonicity — does the mid frame confirm direction?
  // Approaching and drifting both move inward (head closer than tail);
  // leaving moves outward. The mid frame should sit between the old and
  // now positions in the expected direction.
  if (peakMid && peakMid.distance != null) {
    const inward = trend === "approaching" || trend === "drifting";
    const monotonic = inward
      ? (peakMid.distance < peakOld.distance && peakMid.distance > peakNow.distance)
      : (peakMid.distance > peakOld.distance && peakMid.distance < peakNow.distance);
    if (monotonic) score += 25;
  }
  // (c) Intensity persistence — both endpoints have light-or-stronger precip
  if (peakNow.intensity >= 2 && peakOld.intensity >= 2) score += 15;
  return Math.min(100, Math.round(score));
}

/**
 * Collapse a per-direction trend map into a single ring-level label
 * weighted by intensity. The dominant direction (highest peakIntensityNow)
 * dictates the ring's trend — same band that drives the displayed tier.
 * Tie-breaker on equal intensity: approaching > drifting > leaving > stable.
 *
 * Why intensity-weighted? Before May 2026 the rule was "any approaching
 * wins, then any leaving wins, else stable". This let a weak dispersing
 * band on one bearing override an intense stable/approaching band on
 * another (a live case: WNW very-heavy at 45 km classified stable due to
 * the old 30-min ETA gate, while a SW light band moving outward flipped
 * the ring summary to "leaving" — banner read "Précipitations sévères
 * mais s'éloignent" while the very-heavy threat sat on the doorstep).
 * Intensity weighting closes that loophole: the band that defines the
 * tier also dictates the trend.
 *
 * Also returns the chosen direction's confidence score (0-100), so the
 * banner / debug surface can hedge wording when the data only weakly
 * supports the label.
 *
 * @param {Map<String, {trend: String, peakIntensityNow: Number, confidence: Number}>} perDirMap
 *   Map produced by computePerDirectionTrends
 * @returns {{trend: String, confidence: Number}} Ring-level trend + confidence
 */
function summarizeRingTrend(perDirMap) {
  if (!perDirMap || perDirMap.size === 0) return { trend: "stable", confidence: 0 };
  // Tie-break order on equal peak intensity: approaching wins first
  // (clear inward motion + ETA), then drifting (clear motion, no ETA),
  // then leaving (clear outward motion), then stable.
  const trendRank = { approaching: 3, drifting: 2, leaving: 1, stable: 0 };
  let dominant = null;
  for (const entry of perDirMap.values()) {
    if (!dominant) { dominant = entry; continue; }
    if (entry.peakIntensityNow > dominant.peakIntensityNow) {
      dominant = entry;
    } else if (entry.peakIntensityNow === dominant.peakIntensityNow
        && trendRank[entry.trend] > trendRank[dominant.trend]) {
      dominant = entry;
    }
  }
  return { trend: dominant.trend, confidence: dominant.confidence };
}

/**
 * Down-weight a sample's intensity by one tier when its direction is
 * trending "leaving". Symmetric to the existing tier-bump on approaching
 * rings: just as we treat an inbound band as more dangerous than its raw
 * intensity suggests, we treat an outbound one as less dangerous. Used
 * by the per-ring tier decision so a heavy sample at NE-leaving counts
 * the same as a moderate sample at NE-stable, while an equally-heavy
 * sample at NW-approaching keeps full weight.
 *
 * Caps below 0 — a sample with no precipitation stays clear regardless.
 *
 * @param {{direction: String, intensity: Number}} sample
 * @param {Map<String, String>} perDirMap
 * @returns {Number} The effective intensity for tier decisions
 */
function effectiveIntensityFor(sample, perDirMap) {
  if (!sample || sample.intensity <= 0) return 0;
  const entry = perDirMap.get(sample.direction);
  if (entry?.trend === "leaving") return Math.max(0, sample.intensity - 1);
  return sample.intensity;
}

/**
 * Compact "a→A/l→L/s→S" string for the per-direction trend distribution
 * — used in the diagnostic log so grep on "leaving" or "dirs=a" can pull
 * the relevant samples without parsing JSON.
 *
 * @param {Map<String, String>} perDirMap
 * @returns {String}
 */
function trendDistribution(perDirMap) {
  let a = 0, l = 0, s = 0;
  for (const entry of perDirMap.values()) {
    const t = entry?.trend;
    if (t === "approaching") a++;
    else if (t === "leaving") l++;
    else s++;
  }
  return `a${a}/l${l}/s${s}`;
}

/**
 * Compute current radar-risk levels for the inner and (optionally) outer
 * sampling rings around a location. Reuses the same sampling pipeline as
 * analyzeRadar — and now also reuses its 3-frame sequence (now / -15 min /
 * -45 min) so the tier can be bumped one notch when a band is moving
 * inward fast enough to reach the user within ~60 min ("trend-aware
 * risk colouring", roadmap v2).
 *
 * Returns an object the WeatherMap consumes to colour its dashed circles.
 * Both rings carry the (possibly tier-bumped) worst-case intensity sampled
 * on that ring (see RISK_LEVELS), plus a `trend` label for diagnostics
 * and future UI. When the outer ring isn't requested or its samples all
 * fail, the outer field is null and the client just doesn't tint its
 * outer circle.
 *
 * @param {Number} lat
 * @param {Number} lon
 * @param {Object} [options]
 * @param {Boolean} [options.extendedRadius] Also evaluate the outer ring
 * @param {String}  [options.distanceUnit] "km" (default) or "mi" — selects
 *   the geometry table so the same radii are sampled the client draws
 * @returns {Promise<{
 *   inner: { level: String, maxIntensity: Number, trend: String, trendConfidence: Number, bumped: Boolean, samples: Array, directionVectors: Array },
 *   outer: { level: String, maxIntensity: Number, trend: String, trendConfidence: Number, bumped: Boolean, samples: Array, directionVectors: Array } | null,
 *   timestamp: Number
 * } | null>} null when RainViewer is unreachable
 */
async function getRiskLevels(lat, lon, options = {}) {
  const unit = options.distanceUnit === "mi" ? "mi" : "km";
  const geometry = RADAR_GEOMETRY[unit];
  const kmPerUnit = KM_PER_UNIT[unit];

  // Cache key encodes geometry mode + extended flag — same shape as the
  // analyzer cache key so the two stay aligned.
  const cacheKey = `${lat.toFixed(3)}:${lon.toFixed(3)}:${unit}:${options.extendedRadius ? "x" : "s"}`;
  const cached = riskCache.get(cacheKey);
  if (cached && Date.now() < cached.freshUntil) return cached.result;

  let frames;
  try {
    frames = await fetchRadarFrames();
  } catch (err) {
    recordServiceCall("RainViewer (risk)", err?.response?.status || 500, "fetch frames failed");
    return null;
  }
  if (!frames.length) {
    recordServiceCall("RainViewer (risk)", 200, "no frames available");
    return null;
  }

  // Same frame-signature revalidation as analyzeRadar: soft-expired
  // but this run would select the exact frames the cached result was
  // computed from → extend freshness (capped at the hard expiry),
  // skip the recompute.
  const nowRisk = Date.now();
  const frameSigRisk = frameSignature(frames, nowRisk);
  if (cached && nowRisk < cached.expiresAt && cached.frameSig === frameSigRisk) {
    cached.freshUntil = Math.min(nowRisk + ANALYSIS_CACHE_TTL, cached.expiresAt);
    return cached.result;
  }

  // Build sample geometry once — same direction × distance grid is sampled
  // on every frame in the trend window. First inner point is the user's
  // exact location so a small cell sitting on the marker still bumps the
  // inner-ring max-intensity score; centre point is excluded from trend
  // analysis since "movement toward the centre" doesn't apply to it.
  const innerPoints = [{ direction: "C", distance: 0, bearing: 0, distanceKm: 0 }];
  for (const dir of INNER_DIRECTIONS) {
    for (const distance of geometry.inner) {
      innerPoints.push({ direction: dir.name, distance, bearing: dir.bearing, distanceKm: distance * kmPerUnit });
    }
  }
  const outerPoints = [];
  if (options.extendedRadius) {
    for (const dir of OUTER_DIRECTIONS) {
      for (const distance of geometry.outer) {
        outerPoints.push({ direction: dir.name, distance, bearing: dir.bearing, distanceKm: distance * kmPerUnit });
      }
    }
  }

  // Capture the same 3-frame sequence the AI summary uses (now, -15 min,
  // -45 min). Building all three snapshots in parallel keeps the latency
  // close to a single-frame fetch since most tile reads will hit the
  // shared tile cache (the analyzer for the AI summary already populated
  // them on its 5-minute schedule). Reuses the revalidation timestamp so
  // the frames sampled are exactly the ones the stored signature names.
  const now = nowRisk;
  const frameJobs = TARGET_OFFSETS_MIN.map((offsetMin) => {
    const targetMs = now + offsetMin * 60 * 1000;
    const frame = findFrameNear(frames, targetMs);
    if (!frame) return Promise.resolve(null);
    return Promise.all([
      buildSnapshot(lat, lon, frame.path, innerPoints),
      outerPoints.length
        ? buildSnapshot(lat, lon, frame.path, outerPoints)
        : Promise.resolve([]),
    ])
      .then(([inner, outer]) => ({ frame, inner, outer }))
      .catch(() => null);
  });

  let snapshots;
  try {
    snapshots = (await Promise.all(frameJobs)).filter(Boolean);
  } catch (err) {
    recordServiceCall("RainViewer (risk)", err?.response?.status || 500, "snapshot failed");
    return null;
  }
  if (!snapshots.length) {
    recordServiceCall("RainViewer (risk)", 200, "no snapshots");
    return null;
  }

  // snapshots[0] is the latest frame (TARGET_OFFSETS_MIN[0] = 0). The
  // displayed tier and the per-sample dot colours both come from this
  // frame; the older frames feed only the trend computation.
  const latest = snapshots[0];
  const innerSamples = latest.inner;
  const outerSamples = latest.outer;
  const innerMax = innerSamples.reduce((m, s) => Math.max(m, s.intensity), 0);
  const outerMax = outerSamples.reduce((m, s) => Math.max(m, s.intensity), 0);

  // Per-direction trend maps drive both the ring-level trend label AND
  // the directional-weighting refinement: a sample whose direction is
  // trending "leaving" is downgraded one intensity tier when computing
  // the tier-deciding intensity. Symmetric to the existing tier-bump on
  // approaching rings — same evidence bar (the unit-aware threshold over
  // the 45-minute window) on both sides of the inbound/outbound axis.
  const innerDirTrends = computePerDirectionTrends(snapshots.map((s) => s.inner), unit, "inner");
  const outerDirTrends = outerPoints.length
    ? computePerDirectionTrends(snapshots.map((s) => s.outer), unit, "outer")
    : new Map();
  const innerSummary = summarizeRingTrend(innerDirTrends);
  const outerSummary = outerPoints.length ? summarizeRingTrend(outerDirTrends) : { trend: "stable", confidence: 0 };
  const innerTrend = innerSummary.trend;
  const outerTrend = outerSummary.trend;
  const innerTrendConfidence = innerSummary.confidence;
  const outerTrendConfidence = outerSummary.confidence;

  // Tier-deciding intensity uses the N-th highest sample
  // (TIER_HYSTERESIS_N = 2) so a lone rogue pixel can't single-handedly
  // escalate the ring (D, May 2026). Building on top: each sample is
  // mapped to its effective intensity (E, May 2026) so directionally-
  // departing cells contribute less weight than directionally-incoming
  // ones at the same raw intensity. maxIntensity stays untouched as the
  // diagnostic ground truth.
  const innerEffective = innerSamples.map((s) => ({
    ...s, intensity: effectiveIntensityFor(s, innerDirTrends),
  }));
  const outerEffective = outerSamples.map((s) => ({
    ...s, intensity: effectiveIntensityFor(s, outerDirTrends),
  }));
  const innerTierIntensity = nthHighestIntensity(innerEffective, TIER_HYSTERESIS_N);
  const outerTierIntensity = nthHighestIntensity(outerEffective, TIER_HYSTERESIS_N);

  // Bump tier one notch when the ring trend is "approaching" and the
  // tier-deciding (i.e. hysteretic, post-down-weighting) intensity is
  // ≥ 2. Light-precip approaches (raw intensity 1) don't warrant raising
  // the banner tier — the AI summary still mentions them in its
  // narrative when relevant. Past data showed ~25 % of bumps were max=1
  // events that read as alarmist for what was essentially drizzle.
  const innerBaseLevel = RISK_LEVELS[innerTierIntensity];
  const outerBaseLevel = RISK_LEVELS[outerTierIntensity];
  const BUMP_MIN_INTENSITY = 2;
  const innerLevel = innerTrend === "approaching" && innerTierIntensity >= BUMP_MIN_INTENSITY
    ? TIER_BUMP[innerBaseLevel] : innerBaseLevel;
  const outerLevel = outerTrend === "approaching" && outerTierIntensity >= BUMP_MIN_INTENSITY
    ? TIER_BUMP[outerBaseLevel] : outerBaseLevel;

  // `bumped` is exposed directly so the AlertBanner doesn't have to
  // reverse-engineer it from `level vs naturalTier(maxIntensity)` — that
  // derivation breaks once hysteresis decouples the displayed tier from
  // raw max intensity (a max=4 / tier=2 ring bumped to orange by trend
  // would compare equal to naturalTier(max=4)=orange and the client
  // would miss the bump). The client reads `bumped` and picks the softer
  // "alert.approaching" wording when set.
  const innerBumped = innerLevel !== innerBaseLevel;
  const outerBumped = outerLevel !== outerBaseLevel;

  // Per-sample intensities ride along with the ring summary so the
  // WeatherMap can colour each visible sampling-point dot by its own
  // intensity (same tier mapping as the ring stroke). Each sample is
  // {direction, distance, intensity}; the client matches them to its
  // own buildSamplingPoints output by `${direction}:${distance}` key.
  const innerDirectionVectors = directionVectorsFromMap(innerDirTrends);
  const outerDirectionVectors = outerPoints.length
    ? directionVectorsFromMap(outerDirTrends)
    : [];

  const result = {
    inner: {
      level: innerLevel, maxIntensity: innerMax,
      trend: innerTrend, trendConfidence: innerTrendConfidence,
      bumped: innerBumped, samples: innerSamples,
      directionVectors: innerDirectionVectors,
    },
    outer: outerPoints.length
      ? {
        level: outerLevel, maxIntensity: outerMax,
        trend: outerTrend, trendConfidence: outerTrendConfidence,
        bumped: outerBumped, samples: outerSamples,
        directionVectors: outerDirectionVectors,
      }
      : null,
    timestamp: latest.frame.time,
  };

  // Diagnostic line — every server-side risk computation gets logged
  // with the decision values so post-mortem on a "why did the banner
  // fire then?" question can use journalctl. Compact one-line format
  // for grep-friendly analysis. Surfaces:
  //   - raw max AND hysteretic tier intensity (so a "why did the banner
  //     stay quiet?" question confirms hysteresis fired: max ≥ 4 but
  //     tier < 4 → ring stayed yellow).
  //   - per-direction trend distribution (so "why did the tier drop?"
  //     can confirm the per-direction down-weighting on leaving cells:
  //     a→2/l→4/s→10 means 2 dirs approaching, 4 leaving, 10 stable).
  const innerBumpMark = innerBumped ? "↑" : "·";
  const outerBumpMark = outerBumped ? "↑" : "·";
  const innerDist = trendDistribution(innerDirTrends);
  const outerDist = trendDistribution(outerDirTrends);
  const outerLog = outerPoints.length
    ? `outer=${outerLevel}${outerBumpMark}(max=${outerMax},tier=${outerTierIntensity},trend=${outerTrend}@${outerTrendConfidence}%,dirs=${outerDist})`
    : "outer=n/a";
  console.log(`[risk] ${cacheKey}: inner=${innerLevel}${innerBumpMark}(max=${innerMax},tier=${innerTierIntensity},trend=${innerTrend}@${innerTrendConfidence}%,dirs=${innerDist}) ${outerLog}`);

  riskCache.set(cacheKey, {
    result,
    frameSig: frameSigRisk,
    freshUntil: Date.now() + ANALYSIS_CACHE_TTL,
    expiresAt: Date.now() + ANALYSIS_HARD_TTL_MS,
  });
  recordServiceCall("RainViewer (risk)", 200, "OK");
  increment("rainviewer", "risk");
  return result;
}

// ── Sense HAT radar grid ────────────────────────────────────────────────────
// Reproject the polar "now"-frame samples ({direction, distance, intensity})
// onto a square N×N grid so the Sense HAT LED matrix can show a coarse
// top-down view of precipitation around the user. The analysis disk is
// *inscribed* in the square: its radius (the farthest sampled distance)
// maps to the half-width of the matrix, so the four corners fall outside
// the disk and stay dark — the lit area reads as a circular blob. North is
// up (row 0), east is right (col N-1); the Python renderer applies the
// physical ROTATION on top of this logical north-up grid.
const RADAR_GRID_SIZE = 8;

/**
 * Reproject polar radar samples onto a square intensity grid for the LED matrix.
 *
 * Each sample is binned into the pixel its (bearing, distance) lands in, and
 * each pixel keeps the MAX intensity of the samples that fall in it — the same
 * worst-case rule the dashed risk rings use, so a pixel never under-reports the
 * heaviest echo passing through its ~radius/4-km cell. Cells with no sample (or
 * only intensity-0 samples) stay 0, which the renderer paints as "off".
 *
 * @param {Array<{direction: String, distance: Number, intensity: Number}>} samples
 *   The latest-frame samples from getRiskLevels (inner + outer concatenated).
 *   `distance` is in display units; the centre sample has direction "C".
 * @param {Object} [options]
 * @param {String} [options.distanceUnit] "km" or "mi" — converts `distance`
 *   to km for the radius normalisation (the grid is unit-agnostic once
 *   normalised).
 * @param {Number} [options.size] Grid edge length in pixels (default 8).
 * @returns {{grid: Number[], size: Number, radiusKm: Number, litCells: Number}}
 *   `grid` is a row-major flat array of length size² holding intensities 0-6
 *   (grid[row*size + col], row 0 = north, col 0 = west). `radiusKm` is the
 *   disk radius the matrix represents (the farthest sampled distance).
 *   `litCells` counts cells with intensity ≥ 1.
 */
function buildRadarGrid(samples, options = {}) {
  const unit = options.distanceUnit === "mi" ? "mi" : "km";
  const size = options.size || RADAR_GRID_SIZE;
  const half = size / 2;
  const kmPerUnit = KM_PER_UNIT[unit];
  const grid = new Array(size * size).fill(0);

  // The matrix radius is the farthest distance actually sampled — adapts to
  // the geometry mode automatically: inner-only (extendedRadius off) fills
  // the matrix with the 50 km / 30 mi disk at ~radius/4 km per pixel; with
  // the outer ring it represents the full 100 km / 60 mi disk.
  let radiusKm = 0;
  for (const s of samples) {
    const dKm = s.distance * kmPerUnit;
    if (dKm > radiusKm) radiusKm = dKm;
  }
  if (radiusKm === 0) return { grid, size, radiusKm: 0, litCells: 0 };

  for (const s of samples) {
    if (!s || s.intensity <= 0) continue;
    let east; let north; // normalised [-1, 1], +north = up, +east = right
    if (s.direction === "C") {
      east = 0; north = 0;
    } else {
      const bearing = BEARING_BY_NAME.get(s.direction);
      if (bearing == null) continue;
      const r = (s.distance * kmPerUnit) / radiusKm; // 0 (centre) … 1 (rim)
      const rad = bearing * Math.PI / 180;
      east = r * Math.sin(rad);
      north = r * Math.cos(rad);
    }
    // Map [-1, 1] → [0, size); clamp the +1 rim so a due-E/S sample at the
    // exact radius lands on the last pixel instead of falling off the grid.
    const col = Math.min(size - 1, Math.floor((east + 1) * half));
    const row = Math.min(size - 1, Math.floor((1 - north) * half));
    const idx = row * size + col;
    if (s.intensity > grid[idx]) grid[idx] = s.intensity;
  }

  const litCells = grid.reduce((n, v) => (v > 0 ? n + 1 : n), 0);
  return { grid, size, radiusKm, litCells };
}

module.exports = {
  analyzeRadar, getRiskLevels, buildRadarGrid,
  // Exported for regression testing only — internal helpers, not part
  // of the public surface. See test/radarTrend.test.js,
  // test/radarPalette.test.js and test/rainViewerTiles.test.js.
  __test: {
    computePerDirectionTrends,
    summarizeRingTrend,
    computeTrendConfidence,
    dbzToIntensity,
    classifyTile,
    decodeTile,
    isZoomPlaceholderPng,
    readPixelIntensity,
    rainViewerTileUrl,
    // For tools/compare-radar-sources.js, which probes another source's
    // tiles at the very points the analyzer reads.
    offsetLatLon,
    latLonToTilePixel,
    RADAR_GEOMETRY,
    TIER_HYSTERESIS_N,
    DBZ_LEVEL_FLOORS,
    OFF_PALETTE_REJECT_PIXELS,
    ZOOM,
    TILE_SIZE,
    // Cross-file contract tables — the client mirror in
    // test/radarGeometry.test.js compares its copies against THESE
    // (not against hardcoded literals), so a drift on either side
    // fails mechanically.
    RISK_LEVELS,
    COMPASS_16,
    INNER_DIRECTIONS,
    OUTER_DIRECTIONS,
  },
};
