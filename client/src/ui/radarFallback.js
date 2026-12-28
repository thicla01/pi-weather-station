// Stand-in for a radar frame source that is out — the rule only.
//
// LibreWXR's public instance is one volunteer's server (no SLA, and its
// terms say it can stop without notice): on 2026-12-27 its rack was down for
// maintenance and every request answered 530. A map set to LibreWXR then
// kept its last frame list under a warning chip, or drew no radar at all
// when the page had loaded during the outage. While that lasts the map now
// draws RainViewer instead, says so, and goes back by itself.
//
// What this module decides, from what the page reads of the two indexes
// (WeatherMap/index.js does the reading and the drawing):
//
//   - WHEN to stand in. The watched source's index could not be read (no
//     answer, an error, or an answer without one observed frame) twice in a
//     row — the second read is a retry RADAR_FALLBACK_RETRY_MS after the
//     first, so a blip costs nothing. Once is enough for a page that never
//     read that index (it loaded during the outage and has no radar on
//     screen). Or the index answers but its newest observed frame is more
//     than RADAR_FALLBACK_STALE_MS older than RainViewer's: frozen data.
//     The two newest frames are compared with each other, never with the
//     clock: no clock read, and a Pi whose clock is wrong decides the same.
//     Once standing in, the lag must come down to RADAR_FALLBACK_RETURN_MS
//     before the map goes back, so a source that runs half an hour behind
//     does not flip the map at every refresh.
//   - ONLY IF the stand-in is usable: RainViewer's own index was read, with
//     an observed frame. With both out nothing changes: the last list stays.
//   - WHEN to go back: the first read of the watched index that is fresh.
//     After a return the page has read that index, so two failures in a row
//     are needed again: alternating failures and good reads never flip the
//     map, and two flips are at least one retry apart.
//
// The user's setting is never changed: the stand-in is a state of the
// display. The server's radar analysis reads RainViewer in every mode, so
// rings, the RADAR alert and the AI summary are not concerned.
//
// MODULE FORMAT: CommonJS on purpose, like ui/radarSources.js, so
// test/radarFallback.test.js runs the real module under `node --test`.

/** Wait before the one early retry that follows a first failed read. */
const RADAR_FALLBACK_RETRY_MS = 60 * 1000;

/** How much older than RainViewer's the watched source's newest observed frame may be: three 10-minute frames. */
const RADAR_FALLBACK_STALE_MS = 30 * 60 * 1000;

/** The lag at or under which a map that stands in goes back: two frames. */
const RADAR_FALLBACK_RETURN_MS = 20 * 60 * 1000;

/** Failed reads in a row before the map stands in, for a page that has read the index before. */
const RADAR_FALLBACK_FAILURES = 2;

/** Which frame source stands in for which. A source without an entry is never replaced. */
const RADAR_FALLBACK_SOURCES = new Map([
  ["librewxr", "rainviewer"],
]);

/**
 * The state of a watch that has seen nothing yet.
 *
 * `forSource`: the `radarSource` setting this state is about (a state left
 * by another setting counts for nothing). `failures`: failed reads in a
 * row. `seen`: the page has read that source's index at least once.
 * `active`: the map draws the stand-in.
 *
 * @param {?string} forSource - The watched `radarSource` value.
 * @returns {{forSource: ?string, failures: number, seen: boolean, active: boolean}} A fresh state.
 */
function initialRadarFallback(forSource = null) {
  return { forSource, failures: 0, seen: false, active: false };
}

/**
 * The frame source that stands in for a radar source when it is out.
 *
 * @param {string} source - A `radarSource` value.
 * @returns {?string} The stand-in ("rainviewer" for "librewxr"), or null when the source has none.
 */
function radarFallbackSourceFor(source) {
  return RADAR_FALLBACK_SOURCES.get(source) ?? null;
}

/**
 * The state as it stands for a setting: itself when it is about that
 * setting, a fresh one otherwise (the user picked another source since).
 *
 * @param {?object} state - A fallback state, or null.
 * @param {string} source - The current `radarSource` setting.
 * @returns {{forSource: ?string, failures: number, seen: boolean, active: boolean}} The state to reason from.
 */
function radarFallbackFor(state, source) {
  return state != null && state.forSource === source ? state : initialRadarFallback(source);
}

/**
 * Whether the map draws the stand-in for this setting.
 *
 * @param {?object} state - A fallback state, or null.
 * @param {string} source - The current `radarSource` setting.
 * @returns {boolean} True while the stand-in is drawn.
 */
function isRadarFallbackActive(state, source) {
  return radarFallbackSourceFor(source) !== null && radarFallbackFor(state, source).active;
}

/**
 * The state after a read of the watched index that gave nothing usable: no
 * answer, an error, or an answer without one observed frame.
 *
 * @param {object} state - The state before (already `radarFallbackFor` the setting).
 * @param {object} read - What is known at that moment.
 * @param {?number} read.standInNewestMs - Time (ms) of the newest observed frame of the stand-in's index, or null when that index is not usable.
 * @returns {{forSource: ?string, failures: number, seen: boolean, active: boolean}} The next state.
 */
function afterRadarIndexFailure(state, { standInNewestMs }) {
  const failures = state.failures + 1;
  const needed = state.seen ? RADAR_FALLBACK_FAILURES : 1;
  const usable = Number.isFinite(standInNewestMs);
  return { ...state, failures, active: state.active || (usable && failures >= needed) };
}

/**
 * The state after the watched index was read.
 *
 * @param {object} state - The state before (already `radarFallbackFor` the setting).
 * @param {object} read - What the two indexes say.
 * @param {?number} read.newestMs - Time (ms) of the watched index's newest observed frame, or null when it has none.
 * @param {?number} read.standInNewestMs - The same for the stand-in's index, or null when it is not usable.
 * @returns {{forSource: ?string, failures: number, seen: boolean, active: boolean}} The next state.
 */
function afterRadarIndexRead(state, { newestMs, standInNewestMs }) {
  if (!Number.isFinite(newestMs)) return afterRadarIndexFailure(state, { standInNewestMs });
  // Without a usable stand-in there is nothing to compare with, and nothing
  // to stand in with either: the read counts as fresh.
  const lagMs = Number.isFinite(standInNewestMs) ? standInNewestMs - newestMs : null;
  const limitMs = state.active ? RADAR_FALLBACK_RETURN_MS : RADAR_FALLBACK_STALE_MS;
  if (lagMs !== null && lagMs > limitMs) {
    // The index answers with data that lags. It was read, so `seen`; the
    // failure count is left as it is (this is not a failed read).
    return { ...state, seen: true, active: true };
  }
  return { ...state, failures: 0, seen: true, active: false };
}

/**
 * Wait before reading the watched index again, out of the regular refresh:
 * one early retry after a first failure, nothing otherwise (the regular
 * refresh does the rest, standing in or not).
 *
 * @param {object} state - A fallback state.
 * @returns {?number} Milliseconds, or null for no early retry.
 */
function radarFallbackRetryMs(state) {
  return !state.active && state.failures === 1 ? RADAR_FALLBACK_RETRY_MS : null;
}

/**
 * Whether two states say the same thing, so that a read which changes
 * nothing need not be published.
 *
 * @param {?object} a - A fallback state, or null.
 * @param {?object} b - Another one.
 * @returns {boolean} True when the four fields are equal (two nulls are equal).
 */
function sameRadarFallback(a, b) {
  if (a == null || b == null) return a == null && b == null;
  return a.forSource === b.forSource
    && a.failures === b.failures
    && a.seen === b.seen
    && a.active === b.active;
}

module.exports = {
  RADAR_FALLBACK_RETRY_MS,
  RADAR_FALLBACK_STALE_MS,
  RADAR_FALLBACK_RETURN_MS,
  RADAR_FALLBACK_FAILURES,
  initialRadarFallback,
  radarFallbackSourceFor,
  radarFallbackFor,
  isRadarFallbackActive,
  afterRadarIndexFailure,
  afterRadarIndexRead,
  radarFallbackRetryMs,
  sameRadarFallback,
};
