// Radar sources of the map — the values of the per-device "Radar source"
// setting, and what the frame sources among them have in common.
//
// Two kinds of source:
//   - FRAME sources (RainViewer, LibreWXR) publish a frame index
//     (`/public/weather-maps.json`: `radar.past[]` and `radar.nowcast[]`,
//     each `{ time, path }`) and serve every frame as tiles under its
//     `path`. The map draws them through the frame window, the refresh hold
//     (ui/radarFrameStack.js) and the failed-tile cooldown
//     (ui/radarTileCooldown.js), with the timeline and the legend.
//     LibreWXR (librewxr.net, open source, AGPL-3.0) serves RainViewer's v2
//     contract, so both go through the same code; what differs is the host,
//     the image format, the colours behind the scheme number, the snow
//     option, a recheck of each new frame's tiles (see
//     docs/librewxr-radar.md) and the 60 minutes of nowcast frames that
//     RainViewer's free tier stopped sending.
//   - ECCC GeoMet is a WMS layer with no frame list: the current image only.
//
// The server's radar analyzer (server/radarAnalyzerCtrl.js) reads RainViewer
// whatever this setting says: rings, trends, the RADAR alert and the AI
// summary's radar paragraph never depend on the map's source. That is why
// the freshness signal of the nowcast line (radarFrameTs) stays on
// RainViewer's index (ANALYZER_RADAR_SOURCE) in every mode.
//
// The tile URL templates and the attribution strings stay in
// WeatherMap/index.js, next to the layers: test/rainViewerTiles.test.js,
// test/mapAttribution.test.js and test/radarSources.test.js read them there.
//
// MODULE FORMAT: CommonJS on purpose, like ui/radarFrameStack.js, so
// test/radarSources.test.js runs the real module under `node --test`.

/** Values of the per-device `radarSource` setting (localStorage), in the Settings panel's order. */
const RADAR_SOURCE_VALUES = Object.freeze(["rainviewer", "librewxr", "eccc"]);

/** The source of a device with no stored choice. */
const DEFAULT_RADAR_SOURCE = "rainviewer";

/** The source the server's radar analyzer reads, whatever the map shows. */
const ANALYZER_RADAR_SOURCE = "rainviewer";

/** Frame index of each frame source. The host is fixed here: the index's own `host` field is not followed. */
const FRAME_INDEX_URLS = new Map([
  ["rainviewer", "https://api.rainviewer.com/public/weather-maps.json"],
  ["librewxr", "https://api.librewxr.net/public/weather-maps.json"],
]);

/** Name each frame source shows on the timeline's source chip. */
const FRAME_SOURCE_LABELS = new Map([
  ["rainviewer", "RainViewer"],
  ["librewxr", "LibreWXR"],
]);

/**
 * How long after a frame list brought a new newest frame its tiles are
 * asked for again, per frame source (none: never).
 *
 * LibreWXR names a frame after its time, so a forecast frame and, once
 * that time is observed, the past frame share their tile URLs, and its
 * tiles are cached 300 s (`cache-control: public, max-age=300`) by its CDN
 * and by browsers. A tile somebody loaded as a forecast shortly before can
 * therefore still be served as the observation: measured 2026-12-22, a
 * copy cached 254 s earlier came back byte for byte right after the frame
 * turned "past", and the observation 61 s later (docs/librewxr-radar.md).
 * Any forecast copy was cached before the frame turned past, hence before
 * the page saw it as past: 300 s after that, none is left. 20 s of margin.
 * RainViewer's forecast frames had ids of their own: nothing to recheck.
 */
const FRAME_RECHECK_DELAYS_MS = new Map([
  ["librewxr", 320_000],
]);

/**
 * Colour scheme, by NAME, in which a frame source draws snow in colours of
 * its own that read on a coloured basemap (none: the source's snow keeps
 * the map's default treatment).
 *
 * LibreWXR's snow colours are a ramp of very pale blues that, on the
 * default light basemap (streets-v12), composite to that map's own water
 * colour: the layer therefore asks for snow in the RAIN colours
 * (docs/librewxr-radar.md). "Universal Blue: Enhanced Snow" (LibreWXR
 * PR 78, proposed from this project and merged 2026-12-27) keeps scheme
 * 2's rain colours and draws snow in a violet ramp that reads there.
 *
 * By name, never by number: an instance numbers its schemes itself (the
 * new one is 15 on LibreWXR's `main`; a self-hosted instance with an
 * external scheme file may differ), and a number it does not know is not
 * refused: it silently draws another scheme (7), whose colours the legend
 * would not match. The instance's frame index lists what it serves, as
 * `radar.colorSchemes: [{ id, name }]` (read on the public instance
 * 2026-12-28: 15 schemes, ids 0 to 14, this one not deployed yet).
 */
const FRAME_SNOW_SCHEME_NAMES = new Map([
  ["librewxr", "Universal Blue: Enhanced Snow"],
]);

/** Largest scheme number a tile URL may carry: 255 is the raw (greyscale dBZ) mode, not a colour scheme. */
const MAX_COLOUR_SCHEME_ID = 254;

/**
 * The number under which a frame source's index offers its snow scheme
 * (FRAME_SNOW_SCHEME_NAMES), to put in the tile URL.
 *
 * The number comes from the network and goes into a URL: only a whole
 * number from 0 to 254 is accepted, as a number (a string "15" is not).
 * The first entry with the exact name decides; if its number is not
 * acceptable the answer is null, not the next entry's.
 *
 * @param {string} source - A frame source.
 * @param {unknown} data - The parsed index payload (anything).
 * @returns {?number} The scheme number, or null when the source has no snow scheme or its index does not offer it.
 */
function snowSchemeFromIndex(source, data) {
  const name = FRAME_SNOW_SCHEME_NAMES.get(source);
  if (name === undefined) return null;
  const radar = data != null && typeof data === "object" ? data.radar : null;
  const schemes = radar != null && typeof radar === "object" && Array.isArray(radar.colorSchemes)
    ? radar.colorSchemes
    : [];
  const entry = schemes.find((s) => s != null && typeof s === "object" && s.name === name);
  if (!entry) return null;
  const { id } = entry;
  return Number.isInteger(id) && id >= 0 && id <= MAX_COLOUR_SCHEME_ID ? id : null;
}

/**
 * Delay before the tiles of a newly arrived newest frame are revalidated.
 *
 * @param {string} source - A frame source.
 * @returns {?number} Milliseconds, or null when the source needs no recheck.
 */
function frameRecheckDelayMs(source) {
  return FRAME_RECHECK_DELAYS_MS.get(source) ?? null;
}

/**
 * Whether a radar source is a frame source (frame index + per-frame tiles,
 * hence a timeline and a legend).
 *
 * @param {string} source - A `radarSource` value.
 * @returns {boolean} True for RainViewer and LibreWXR.
 */
function isFrameRadarSource(source) {
  return FRAME_INDEX_URLS.has(source);
}

/**
 * The frame index the map follows for a radar source: its own for a frame
 * source, the analyzer's for any other (ECCC mode keeps RainViewer's index
 * loaded, as it always did, for the nowcast line's freshness signal).
 *
 * @param {string} source - A `radarSource` value.
 * @returns {string} A frame source.
 */
function frameIndexSource(source) {
  return isFrameRadarSource(source) ? source : ANALYZER_RADAR_SOURCE;
}

/**
 * URL of a frame source's index.
 *
 * @param {string} source - A frame source.
 * @returns {?string} The index URL, or null for anything else.
 */
function frameIndexUrl(source) {
  return FRAME_INDEX_URLS.get(source) ?? null;
}

/**
 * Name of a frame source, for the timeline's source chip.
 *
 * @param {string} source - A frame source.
 * @returns {string} Its name; RainViewer's for anything else.
 */
function frameSourceLabel(source) {
  return FRAME_SOURCE_LABELS.get(source) ?? FRAME_SOURCE_LABELS.get(DEFAULT_RADAR_SOURCE);
}

/**
 * Whether an index entry can be drawn: a numeric time and a path that
 * starts with "/". The path is appended to a fixed host to build the tile
 * URL, and a path that does not start with "/" could change that URL's
 * host (`https://host` + `@elsewhere/…`).
 *
 * @param {unknown} frame - One entry of `radar.past` or `radar.nowcast`.
 * @returns {boolean} True when the entry is usable.
 */
function isUsableFrame(frame) {
  return frame != null
    && typeof frame === "object"
    && Number.isFinite(frame.time)
    && typeof frame.path === "string"
    && frame.path.startsWith("/");
}

/**
 * The frames of a `weather-maps.json` payload as one time-ordered list,
 * past frames first, each tagged with its kind. Past frames are
 * observations, 10 minutes apart; nowcast frames are the source's
 * short-range forecast (LibreWXR: 6 frames, 10 to 60 minutes ahead;
 * RainViewer's free tier has sent none since at least 2026-10-10). The
 * timeline draws the two kinds apart, and "now" is always the newest
 * past frame. LibreWXR names a frame after its time, so a forecast frame
 * keeps its path once observed: path alone does not tell the two apart
 * (WeatherMap's `forecastPaths`, docs/librewxr-radar.md).
 *
 * @param {unknown} data - The parsed payload (anything: a malformed one gives an empty list).
 * @returns {Array<{time: number, path: string, kind: "past"|"nowcast"}>} The usable frames.
 */
function framesFromIndex(data) {
  const radar = data != null && typeof data === "object" ? data.radar : null;
  const list = (frames, kind) => (Array.isArray(frames) ? frames : [])
    .filter(isUsableFrame)
    .map((f) => ({ ...f, kind }));
  return [...list(radar?.past, "past"), ...list(radar?.nowcast, "nowcast")];
}

/**
 * Time of the newest observed (past) frame of a list, in milliseconds.
 * Nowcast frames are in the future and say nothing about freshness.
 *
 * @param {?Array<{time: number, kind: string}>} frames - A framesFromIndex list.
 * @returns {?number} UNIX time in ms, or null without a past frame.
 */
function newestPastFrameMs(frames) {
  let newestSec = null;
  for (const f of frames || []) {
    if (f.kind === "past" && typeof f.time === "number") newestSec = f.time;
  }
  return newestSec != null ? newestSec * 1000 : null;
}

module.exports = {
  RADAR_SOURCE_VALUES,
  DEFAULT_RADAR_SOURCE,
  ANALYZER_RADAR_SOURCE,
  isFrameRadarSource,
  frameIndexSource,
  frameIndexUrl,
  frameSourceLabel,
  frameRecheckDelayMs,
  snowSchemeFromIndex,
  framesFromIndex,
  newestPastFrameMs,
};
