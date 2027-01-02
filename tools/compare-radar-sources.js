#!/usr/bin/env node
/**
 * RainViewer against LibreWXR at the points the radar analysis reads.
 *
 * The server's radar analysis (server/radarAnalyzerCtrl.js) always reads
 * RainViewer, whatever source the map draws. With LibreWXR (or ECCC) on the
 * map, the analysis rings, the RADAR alert and the Sense HAT grid can
 * therefore show precipitation the map does not. This tool measures that
 * gap: for the newest frame both sources publish under the same time, it
 * reads each source's tiles at the analyzer's own sampling points (16
 * directions × 10 distances out to 50 km, 32 × 10 from 55 to 100 km, same
 * 3×3 window, same level floors) and reports where they disagree, down to
 * the colour each ring would take from that frame alone (the analyzer's rule:
 * the second-highest sample decides, so one lit point leaves a ring calm).
 * The server's trend adjustments, which need several frames, are not applied.
 *
 * Maintainer tool. Nothing here runs on a Pi and the server never calls it.
 *
 * USAGE
 *   node tools/compare-radar-sources.js                       # Montréal, newest common frame
 *   node tools/compare-radar-sources.js --point ottawa:45.42,-75.70 --point mtl:45.50,-73.57
 *   node tools/compare-radar-sources.js --frames 3            # the 3 newest common frames
 *   node tools/compare-radar-sources.js --out log.jsonl       # append one JSON line per point and frame
 *                                                             # (every point's level for both sources; failed reads too)
 *   node tools/compare-radar-sources.js --out log.jsonl --until 2027-01-10
 *                                                             # does nothing from that day on (for a scheduler)
 *   node tools/compare-radar-sources.js --report log.jsonl    # summary of a log, no network
 *
 * HOW EACH SOURCE IS READ
 *   RainViewer: the analyzer's own tiles and decoder (`rainViewerTileUrl`,
 *   `decodeTile`), so a level here is the level the server computed.
 *   LibreWXR: raw mode (scheme 255, options `0_0`), where the grey value
 *   encodes the reflectivity, dBZ = ⌊grey / 2⌋ − 32 (read in LibreWXR's
 *   `colors/schemes.py`, see docs/librewxr-radar.md), cut at the analyzer's
 *   floors. Two differences remain and are not corrected: RainViewer's
 *   tiles are smoothed (`1_0`), LibreWXR's raw tiles are not; and the raw
 *   mode carries no rain/snow distinction.
 *
 * WHAT IT SENDS
 *   Two frame-index requests and, per point and frame, the tiles under the
 *   sampling points (at most four per source at zoom 7). Tile numbers only:
 *   no coordinate leaves the machine. LibreWXR's public instance is a
 *   volunteer's, meant for ordinary interactive use: keep a scheduled run
 *   slow (one frame and two points every 30 minutes is at most 36 requests
 *   an hour, half of them to LibreWXR).
 *
 * WHAT IT DOES NOT TELL
 *   Which source is right. A sample lit in one source only is a
 *   disagreement, not an error of either; `--report` shows how often each
 *   sampling point disagrees, which separates a fixed echo (the same points,
 *   run after run) from weather one composite sees and the other does not.
 */

const fs = require("fs");
const axios = require("axios").default;
const { PNG } = require("pngjs");
const { __test: analyzer } = require("../server/radarAnalyzerCtrl");

const {
  decodeTile, readPixelIntensity, dbzToIntensity, rainViewerTileUrl,
  offsetLatLon, latLonToTilePixel,
  RADAR_GEOMETRY, INNER_DIRECTIONS, OUTER_DIRECTIONS, ZOOM, TILE_SIZE,
  RISK_LEVELS, TIER_HYSTERESIS_N,
} = analyzer;

const RAINVIEWER_INDEX_URL = "https://api.rainviewer.com/public/weather-maps.json";
const LIBREWXR_INDEX_URL = "https://api.librewxr.net/public/weather-maps.json";
const LIBREWXR_RAW_SCHEME = 255;
const LIBREWXR_RAW_OPTIONS = "0_0";
// dBZ = ⌊grey / RAW_GREY_PER_DBZ⌋ + RAW_DBZ_OFFSET in LibreWXR's raw mode.
const RAW_GREY_PER_DBZ = 2;
const RAW_DBZ_OFFSET = -32;
const TIMEOUT_MS = 10_000;
const RETRY_DELAY_MS = 2_000;
const DEFAULT_POINT = { name: "montreal", lat: 45.5, lon: -73.57 };
const RINGS = ["inner", "outer"];
const REPORT_TOP_POINTS = 12;
const LISTED_SAMPLES = 8;

/**
 * Classify a decoded LibreWXR raw-mode tile into the analyzer's intensity
 * levels, in the shape `readPixelIntensity` reads.
 *
 * @param {{width: Number, height: Number, data: Buffer}} png Decoded RGBA tile (pngjs)
 * @returns {{width: Number, height: Number, levels: Uint8Array}} One level (0-6) per pixel, row-major;
 *   a transparent pixel is 0
 */
function rawTileToLevels(png) {
  const { width, height, data } = png;
  const levels = new Uint8Array(width * height);
  for (let p = 0, i = 0; p < levels.length; p++, i += 4) {
    if (data[i + 3] === 0) continue;
    levels[p] = dbzToIntensity(Math.floor(data[i] / RAW_GREY_PER_DBZ) + RAW_DBZ_OFFSET);
  }
  return { width, height, levels };
}

/**
 * The analyzer's sampling points around a location, in kilometres: the
 * centre, the inner ring's 16 directions and the outer ring's 32.
 *
 * @param {Number} lat Latitude of the location
 * @param {Number} lon Longitude of the location
 * @returns {Array<{ring: String, key: String, tileX: Number, tileY: Number, pixelX: Number, pixelY: Number}>}
 *   One entry per point; `key` is "<direction>@<km>" ("C@0" for the centre)
 */
function samplingPoints(lat, lon) {
  const points = [{ ring: "inner", key: "C@0", ...latLonToTilePixel(lat, lon) }];
  const rings = [
    ["inner", INNER_DIRECTIONS, RADAR_GEOMETRY.km.inner],
    ["outer", OUTER_DIRECTIONS, RADAR_GEOMETRY.km.outer],
  ];
  for (const [ring, directions, distances] of rings) {
    for (const { name, bearing } of directions) {
      for (const km of distances) {
        const at = offsetLatLon(lat, lon, km, bearing);
        points.push({ ring, key: `${name}@${km}`, ...latLonToTilePixel(at.lat, at.lon) });
      }
    }
  }
  return points;
}

/**
 * Compare the two sources' levels at the same sampling points.
 *
 * @param {Array<{ring: String, key: String}>} points Sampling points
 * @param {Array<Number>} rvLevels RainViewer level at each point
 * @param {Array<Number>} lwLevels LibreWXR level at each point
 * @returns {Object} Per ring: points read, lit in each source, lit in both (and how many of those
 *   at the same level), lit in one only (with the keys and levels of those), each source's
 *   highest level, and the tier each source would give the ring from this frame alone
 *   (`RISK_LEVELS` of the TIER_HYSTERESIS_N-th highest level, as in `getRiskLevels`, without
 *   its trend adjustments)
 */
function compareSamples(points, rvLevels, lwLevels) {
  const out = {};
  for (const ring of RINGS) {
    out[ring] = { points: 0, rvLit: 0, lwLit: 0, both: 0, sameLevel: 0, rvMax: 0, lwMax: 0, rvOnly: [], lwOnly: [] };
  }
  points.forEach(({ ring, key }, i) => {
    const r = out[ring];
    const rv = rvLevels[i];
    const lw = lwLevels[i];
    r.points++;
    if (rv > 0) r.rvLit++;
    if (lw > 0) r.lwLit++;
    if (rv > 0 && lw > 0) r.both++;
    if (rv > 0 && rv === lw) r.sameLevel++;
    if (rv > 0 && lw === 0) r.rvOnly.push([key, rv]);
    if (lw > 0 && rv === 0) r.lwOnly.push([key, lw]);
    r.rvMax = Math.max(r.rvMax, rv);
    r.lwMax = Math.max(r.lwMax, lw);
  });
  const tier = (levels, ring) => {
    const sorted = levels.filter((_, i) => points[i].ring === ring).sort((a, b) => b - a);
    return RISK_LEVELS[sorted[TIER_HYSTERESIS_N - 1] || 0];
  };
  for (const ring of RINGS) {
    out[ring].rvTier = tier(rvLevels, ring);
    out[ring].lwTier = tier(lwLevels, ring);
  }
  return out;
}

/**
 * Summarise a log of comparison rows. A frame compared more than once for a
 * location (two runs inside one 10-minute frame) counts once, its last row.
 *
 * @param {Array<Object>} rows Parsed JSONL rows (comparison rows and error rows)
 * @returns {Object} Per location: rows, failed reads by source, and per ring the rows where
 *   both sources are clear, both lit, only one lit, the rows by pair of tiers
 *   ("<RainViewer tier>/<LibreWXR tier>"), plus the sampling points most often lit in one
 *   source only (key, rows, highest level)
 */
function summarize(rows) {
  const byPoint = new Map();
  const entry = (name) => {
    if (!byPoint.has(name)) {
      const rings = {};
      for (const ring of RINGS) {
        rings[ring] = {
          bothClear: 0, bothLit: 0, rvOnlyRows: 0, lwOnlyRows: 0, mixedRows: 0, tiers: {},
          rvOnlyPoints: new Map(), lwOnlyPoints: new Map(),
        };
      }
      byPoint.set(name, { rows: 0, first: null, last: null, errors: {}, rings });
    }
    return byPoint.get(name);
  };
  const tally = (map, list) => {
    for (const [key, level] of list) {
      const e = map.get(key) || { rows: 0, max: 0 };
      e.rows++;
      e.max = Math.max(e.max, level);
      map.set(key, e);
    }
  };
  const lastRowOfFrame = new Map();
  for (const row of rows) {
    if (!row.error) lastRowOfFrame.set(`${row.point}|${row.frame}`, row);
  }
  for (const row of rows) {
    const e = entry(row.point);
    if (row.error) {
      e.errors[row.source] = (e.errors[row.source] || 0) + 1;
      continue;
    }
    if (lastRowOfFrame.get(`${row.point}|${row.frame}`) !== row) continue;
    e.rows++;
    e.first = e.first === null ? row.frame : Math.min(e.first, row.frame);
    e.last = e.last === null ? row.frame : Math.max(e.last, row.frame);
    for (const ring of RINGS) {
      const r = row[ring];
      const s = e.rings[ring];
      const rvOnly = r.rvOnly.length > 0;
      const lwOnly = r.lwOnly.length > 0;
      if (rvOnly && lwOnly) s.mixedRows++;
      else if (rvOnly) s.rvOnlyRows++;
      else if (lwOnly) s.lwOnlyRows++;
      else if (r.both > 0) s.bothLit++;
      else s.bothClear++;
      const pair = `${r.rvTier}/${r.lwTier}`;
      s.tiers[pair] = (s.tiers[pair] || 0) + 1;
      tally(s.rvOnlyPoints, r.rvOnly);
      tally(s.lwOnlyPoints, r.lwOnly);
    }
  }
  const top = (map) => [...map]
    .sort((a, b) => b[1].rows - a[1].rows || b[1].max - a[1].max)
    .slice(0, REPORT_TOP_POINTS)
    .map(([key, v]) => ({ key, rows: v.rows, max: v.max }));
  const result = {};
  for (const [name, e] of byPoint) {
    result[name] = { rows: e.rows, first: e.first, last: e.last, errors: e.errors, rings: {} };
    for (const ring of RINGS) {
      const { rvOnlyPoints, lwOnlyPoints, ...counts } = e.rings[ring];
      result[name].rings[ring] = { ...counts, rvOnlyTop: top(rvOnlyPoints), lwOnlyTop: top(lwOnlyPoints) };
    }
  }
  return result;
}

/**
 * Parse the command line.
 *
 * @param {Array<String>} argv Arguments after the script name
 * @returns {{points: Array<{name: String, lat: Number, lon: Number}>, frames: Number,
 *   out: (String|null), until: (String|null), report: (String|null)}} The options
 * @throws {Error} On an unknown option or a malformed value
 */
function parseArgs(argv) {
  const opts = { points: [], frames: 1, out: null, until: null, report: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      if (i + 1 >= argv.length) throw new Error(`${arg} needs a value`);
      return argv[++i];
    };
    if (arg === "--point") {
      const m = /^([\w-]+):(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(value());
      if (!m) throw new Error("--point takes name:lat,lon (e.g. ottawa:45.42,-75.70)");
      const [, name, lat, lon] = m;
      if (Math.abs(Number(lat)) > 85 || Math.abs(Number(lon)) > 180) throw new Error(`--point ${name}: out of range`);
      opts.points.push({ name, lat: Number(lat), lon: Number(lon) });
    } else if (arg === "--frames") {
      opts.frames = Number(value());
      if (!Number.isInteger(opts.frames) || opts.frames < 1 || opts.frames > 12) throw new Error("--frames takes 1 to 12");
    } else if (arg === "--out") {
      opts.out = value();
    } else if (arg === "--until") {
      opts.until = value();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(opts.until)) throw new Error("--until takes YYYY-MM-DD");
    } else if (arg === "--report") {
      opts.report = value();
    } else {
      throw new Error(`unknown option ${arg}`);
    }
  }
  if (opts.points.length === 0) opts.points.push(DEFAULT_POINT);
  return opts;
}

/**
 * Local calendar day as YYYY-MM-DD.
 *
 * @param {Date} date The instant
 * @returns {String} Its local day
 */
function localDay(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * GET with the tool's timeout and one retry.
 *
 * @param {String} url The URL
 * @param {Object} [options] Extra axios options
 * @returns {Promise<Object>} The axios response
 */
async function fetchWithRetry(url, options = {}) {
  try {
    return await axios.get(url, { timeout: TIMEOUT_MS, ...options });
  } catch {
    await new Promise((resolve) => { setTimeout(resolve, RETRY_DELAY_MS); });
    return axios.get(url, { timeout: TIMEOUT_MS, ...options });
  }
}

/**
 * Levels of one source at the sampling points, one tile fetch per tile.
 *
 * @param {Array<{tileX: Number, tileY: Number, pixelX: Number, pixelY: Number}>} points Sampling points
 * @param {Function} tileUrl (tileX, tileY) → tile URL
 * @param {Function} decode (Buffer, label) → classified tile
 * @returns {Promise<Array<Number>>} The level at each point
 */
async function readLevels(points, tileUrl, decode) {
  const tiles = new Map();
  for (const { tileX, tileY } of points) {
    const key = `${tileX}/${tileY}`;
    if (tiles.has(key)) continue;
    const response = await fetchWithRetry(tileUrl(tileX, tileY), { responseType: "arraybuffer" });
    tiles.set(key, decode(Buffer.from(response.data), `z${ZOOM}/${key}`));
  }
  return points.map((p) => readPixelIntensity(tiles.get(`${p.tileX}/${p.tileY}`), p.pixelX, p.pixelY));
}

/**
 * One line of the console output for a ring.
 *
 * @param {String} ring Ring name
 * @param {Object} r The ring's comparison
 * @returns {String} The line
 */
function ringLine(ring, r) {
  const list = (items) => (items.length
    ? ` (${items.slice(0, LISTED_SAMPLES).map(([key, level]) => `${key}:${level}`).join(" ")}${items.length > LISTED_SAMPLES ? " …" : ""})`
    : "");
  return `  ${ring.padEnd(5)} ring ${r.rvTier} / ${r.lwTier} | ${r.points} points | RainViewer lit ${r.rvLit} (max ${r.rvMax}) | LibreWXR lit ${r.lwLit} (max ${r.lwMax})`
    + ` | both ${r.both} (same level ${r.sameLevel}) | RainViewer only ${r.rvOnly.length}${list(r.rvOnly)} | LibreWXR only ${r.lwOnly.length}${list(r.lwOnly)}`;
}

/**
 * Print the summary of a log.
 *
 * @param {String} file Path of the JSONL log
 * @returns {void}
 */
function printReport(file) {
  const rows = fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
  const summary = summarize(rows);
  const iso = (t) => (t === null ? "-" : new Date(t * 1000).toISOString().slice(0, 16));
  for (const [name, s] of Object.entries(summary)) {
    console.log(`${name}: ${s.rows} frames compared, ${iso(s.first)} → ${iso(s.last)} UTC; failed reads ${JSON.stringify(s.errors)}`);
    for (const ring of RINGS) {
      const r = s.rings[ring];
      console.log(`  ${ring}: both clear ${r.bothClear} | both lit, no one-sided point ${r.bothLit} | RainViewer-only points ${r.rvOnlyRows}`
        + ` | LibreWXR-only points ${r.lwOnlyRows} | both kinds ${r.mixedRows}`);
      console.log(`    ring colour, RainViewer / LibreWXR: ${Object.entries(r.tiers).map(([pair, n]) => `${pair} ×${n}`).join(", ")}`);
      const top = (label, items) => {
        if (items.length) console.log(`    most often ${label}: ${items.map((p) => `${p.key} ×${p.rows} (max ${p.max})`).join(", ")}`);
      };
      top("RainViewer only", r.rvOnlyTop);
      top("LibreWXR only", r.lwOnlyTop);
    }
  }
}

/**
 * Run the comparison.
 *
 * @param {ReturnType<typeof parseArgs>} opts The options
 * @returns {Promise<void>} When every point and frame is done
 */
async function run(opts) {
  const append = (row) => {
    if (opts.out) fs.appendFileSync(opts.out, `${JSON.stringify(row)}\n`);
  };
  const ranAt = Math.round(Date.now() / 1000);
  let rv;
  let lw;
  try {
    rv = (await fetchWithRetry(RAINVIEWER_INDEX_URL)).data;
  } catch (err) {
    for (const { name } of opts.points) append({ ranAt, point: name, error: err.message, source: "rainviewer-index" });
    throw new Error(`RainViewer index: ${err.message}`);
  }
  try {
    lw = (await fetchWithRetry(LIBREWXR_INDEX_URL)).data;
  } catch (err) {
    for (const { name } of opts.points) append({ ranAt, point: name, error: err.message, source: "librewxr-index" });
    throw new Error(`LibreWXR index: ${err.message}`);
  }
  const lwByTime = new Map(lw.radar.past.map((f) => [f.time, f]));
  const common = rv.radar.past.filter((f) => lwByTime.has(f.time)).slice(-opts.frames);
  if (common.length === 0) {
    for (const { name } of opts.points) append({ ranAt, point: name, error: "no frame with the same time in both indexes", source: "index" });
  }
  const newest = (frames) => new Date(frames.at(-1).time * 1000).toISOString().slice(11, 16);
  console.log(`newest frame: RainViewer ${newest(rv.radar.past)} UTC, LibreWXR ${newest(lw.radar.past)} UTC; ${common.length} common frame(s) read`);
  for (const { name, lat, lon } of opts.points) {
    const points = samplingPoints(lat, lon);
    for (const frame of common) {
      const lwFrame = lwByTime.get(frame.time);
      const base = { ranAt, point: name, frame: frame.time };
      let rvLevels;
      let lwLevels;
      try {
        rvLevels = await readLevels(points, (x, y) => rainViewerTileUrl(frame.path, x, y), decodeTile);
      } catch (err) {
        append({ ...base, error: err.message, source: "rainviewer-tile" });
        console.log(`${name} ${new Date(frame.time * 1000).toISOString().slice(11, 16)}: RainViewer tile failed (${err.message})`);
        continue;
      }
      try {
        lwLevels = await readLevels(
          points,
          (x, y) => `${lw.host}${lwFrame.path}/${TILE_SIZE}/${ZOOM}/${x}/${y}/${LIBREWXR_RAW_SCHEME}/${LIBREWXR_RAW_OPTIONS}.png`,
          (buffer) => rawTileToLevels(PNG.sync.read(buffer)),
        );
      } catch (err) {
        append({ ...base, error: err.message, source: "librewxr-tile" });
        console.log(`${name} ${new Date(frame.time * 1000).toISOString().slice(11, 16)}: LibreWXR tile failed (${err.message})`);
        continue;
      }
      const comparison = compareSamples(points, rvLevels, lwLevels);
      // Every point's level, in samplingPoints() order (centre, inner, outer),
      // one digit each: whatever a later question needs can be recomputed.
      append({ ...base, ...comparison, levels: { rv: rvLevels.join(""), lw: lwLevels.join("") } });
      console.log(`${name} ${new Date(frame.time * 1000).toISOString().slice(0, 16)} UTC`);
      for (const ring of RINGS) console.log(ringLine(ring, comparison[ring]));
    }
  }
}

if (require.main === module) {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`${err.message}\nSee the header of tools/compare-radar-sources.js for the options.`);
    process.exit(2);
  }
  if (opts.report) {
    printReport(opts.report);
  } else if (opts.until && localDay(new Date()) >= opts.until) {
    console.log(`--until ${opts.until} reached: nothing read.`);
  } else {
    run(opts).catch((err) => {
      console.error(err.message);
      process.exit(1);
    });
  }
}

module.exports = { rawTileToLevels, samplingPoints, compareSamples, summarize, parseArgs, localDay };
