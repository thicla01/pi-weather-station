// Tests for the stand-in rule of a radar frame source that is out
// (client/src/ui/radarFallback.js): when a map set to LibreWXR draws
// RainViewer instead, and when it goes back.
//
// The outage that prompted it: 2026-12-27, LibreWXR's public instance
// answered 530 on its frame index for hours (its rack was down for
// maintenance). The rule is pure; the reading of the two indexes and the
// drawing are WeatherMap's, pinned at the end of this file.
//
// Run: `npm test` (Node's built-in `node --test` runner, no deps).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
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
} = require("../client/src/ui/radarFallback");

const MIN = 60 * 1000;
const T0 = Date.UTC(2026, 11, 27, 15, 30);          // RainViewer's newest observed frame
const fresh = { newestMs: T0, standInNewestMs: T0 };
const out = { standInNewestMs: T0 };                // LibreWXR fails, RainViewer usable
const bothOut = { standInNewestMs: null };          // nothing to stand in with
const start = () => initialRadarFallback("librewxr");
const seen = () => afterRadarIndexRead(start(), fresh);

test("constants: one retry after a minute, three frames of lag to stand in, two to go back", () => {
  assert.equal(RADAR_FALLBACK_RETRY_MS, 60 * 1000);
  assert.equal(RADAR_FALLBACK_STALE_MS, 30 * MIN);
  assert.equal(RADAR_FALLBACK_RETURN_MS, 20 * MIN);
  assert.equal(RADAR_FALLBACK_FAILURES, 2);
  assert.ok(RADAR_FALLBACK_RETURN_MS < RADAR_FALLBACK_STALE_MS, "going back needs less lag than standing in");
});

test("only LibreWXR has a stand-in, and it is RainViewer", () => {
  assert.equal(radarFallbackSourceFor("librewxr"), "rainviewer");
  assert.equal(radarFallbackSourceFor("rainviewer"), null);
  assert.equal(radarFallbackSourceFor("eccc"), null);
  assert.equal(radarFallbackSourceFor("constructor"), null, "a name every object inherits finds nothing");
  assert.equal(radarFallbackSourceFor(undefined), null);
});

test("a page that never read the index stands in at the first failure", () => {
  // Loaded during the outage: no radar on screen, nothing to lose.
  const s = afterRadarIndexFailure(start(), out);
  assert.equal(s.active, true);
  assert.equal(s.failures, 1);
});

test("a page that has a list waits for a second failure in a row", () => {
  const first = afterRadarIndexFailure(seen(), out);
  assert.equal(first.active, false);
  assert.equal(radarFallbackRetryMs(first), RADAR_FALLBACK_RETRY_MS, "the second read is an early retry");
  const second = afterRadarIndexFailure(first, out);
  assert.equal(second.active, true);
  assert.equal(radarFallbackRetryMs(second), null, "no early retry once standing in");
});

test("an answer without one observed frame is a failure", () => {
  const s = afterRadarIndexRead(start(), { newestMs: null, standInNewestMs: T0 });
  assert.equal(s.active, true);
  assert.equal(s.seen, false, "nothing was read");
  assert.equal(afterRadarIndexRead(seen(), { newestMs: undefined, standInNewestMs: T0 }).failures, 1);
  assert.equal(afterRadarIndexRead(seen(), { newestMs: NaN, standInNewestMs: T0 }).failures, 1);
});

test("with RainViewer out too, nothing stands in: today's behaviour stays", () => {
  let s = afterRadarIndexFailure(start(), bothOut);
  assert.equal(s.active, false);
  assert.equal(radarFallbackRetryMs(s), RADAR_FALLBACK_RETRY_MS);
  s = afterRadarIndexFailure(s, bothOut);
  s = afterRadarIndexFailure(s, bothOut);
  assert.equal(s.active, false);
  assert.equal(radarFallbackRetryMs(s), null, "one early retry, then the regular refresh only");
  // RainViewer comes back while LibreWXR is still out.
  assert.equal(afterRadarIndexFailure(s, out).active, true);
});

test("a fresh read brings the map back at once and clears the count", () => {
  const standing = afterRadarIndexFailure(afterRadarIndexFailure(seen(), out), out);
  const back = afterRadarIndexRead(standing, fresh);
  assert.deepEqual(back, { forSource: "librewxr", failures: 0, seen: true, active: false });
});

test("while standing in, failed reads keep it so", () => {
  let s = afterRadarIndexFailure(start(), out);
  for (let i = 0; i < 5; i += 1) s = afterRadarIndexFailure(s, out);
  assert.equal(s.active, true);
  // Even if RainViewer's index is missed at one refresh.
  assert.equal(afterRadarIndexFailure(s, bothOut).active, true);
});

test("alternating failures and good reads never flip the map", () => {
  let s = seen();
  for (let i = 0; i < 20; i += 1) {
    s = afterRadarIndexFailure(s, out);
    assert.equal(s.active, false, `failure ${i}`);
    s = afterRadarIndexRead(s, fresh);
    assert.equal(s.active, false, `read ${i}`);
    assert.equal(s.failures, 0);
  }
});

test("after a return, the page has read the index: two failures are needed again", () => {
  // A page loaded during the outage, then the instance comes back.
  let s = afterRadarIndexFailure(start(), out);
  s = afterRadarIndexRead(s, fresh);
  assert.equal(s.seen, true);
  s = afterRadarIndexFailure(s, out);
  assert.equal(s.active, false, "one failure right after the return does not flip the map back");
  assert.equal(radarFallbackRetryMs(s), RADAR_FALLBACK_RETRY_MS);
  assert.equal(afterRadarIndexFailure(s, out).active, true);
});

test("frozen data: the index answers, its newest frame lags RainViewer's by more than 30 min", () => {
  const lag = (minutes) => ({ newestMs: T0 - minutes * MIN, standInNewestMs: T0 });
  assert.equal(afterRadarIndexRead(seen(), lag(0)).active, false);
  assert.equal(afterRadarIndexRead(seen(), lag(10)).active, false);
  assert.equal(afterRadarIndexRead(seen(), lag(30)).active, false, "30 min is still within the limit");
  const frozen = afterRadarIndexRead(seen(), lag(40));
  assert.equal(frozen.active, true);
  assert.equal(frozen.failures, 0, "a read that answers is not a failed read");
  // Ahead of RainViewer is never stale.
  assert.equal(afterRadarIndexRead(seen(), lag(-20)).active, false);
});

test("frozen data: the map goes back only once the lag is down to 20 min", () => {
  const lag = (minutes) => ({ newestMs: T0 - minutes * MIN, standInNewestMs: T0 });
  const frozen = afterRadarIndexRead(seen(), lag(40));
  assert.equal(afterRadarIndexRead(frozen, lag(40)).active, true);
  assert.equal(afterRadarIndexRead(frozen, lag(30)).active, true, "30 min would flip back and forth at the threshold");
  assert.equal(afterRadarIndexRead(frozen, lag(20)).active, false);
  // The same holds after an outage: the instance answers again but is still catching up.
  const standing = afterRadarIndexFailure(start(), out);
  assert.equal(afterRadarIndexRead(standing, lag(30)).active, true);
  assert.equal(afterRadarIndexRead(standing, lag(10)).active, false);
});

test("frozen data cannot be judged, nor replaced, without RainViewer's index", () => {
  const s = afterRadarIndexRead(seen(), { newestMs: T0 - 90 * MIN, standInNewestMs: null });
  assert.equal(s.active, false);
  assert.equal(s.failures, 0);
});

test("a state left by another setting counts for nothing", () => {
  const standing = afterRadarIndexFailure(start(), out);
  assert.equal(isRadarFallbackActive(standing, "librewxr"), true);
  // The user picked another source since.
  assert.equal(isRadarFallbackActive(standing, "eccc"), false);
  assert.equal(isRadarFallbackActive(standing, "rainviewer"), false);
  assert.deepEqual(radarFallbackFor(standing, "eccc"), initialRadarFallback("eccc"));
  assert.equal(radarFallbackFor(standing, "librewxr"), standing);
  // No state at all.
  assert.equal(isRadarFallbackActive(null, "librewxr"), false);
  assert.equal(isRadarFallbackActive(undefined, "librewxr"), false);
});

test("a source without a stand-in is never replaced, whatever the state says", () => {
  const forged = { forSource: "rainviewer", failures: 9, seen: true, active: true };
  assert.equal(isRadarFallbackActive(forged, "rainviewer"), false);
});

test("the rule never mutates the state it is given", () => {
  const s = Object.freeze(seen());
  afterRadarIndexFailure(s, out);
  afterRadarIndexRead(s, fresh);
  assert.deepEqual(s, { forSource: "librewxr", failures: 0, seen: true, active: false });
});

test("two states are the same when their four fields are, and null only equals null", () => {
  const state = { forSource: "librewxr", failures: 1, seen: true, active: false };
  assert.equal(sameRadarFallback(state, { ...state }), true);
  assert.equal(sameRadarFallback(null, null), true);
  assert.equal(sameRadarFallback(undefined, null), true);
  assert.equal(sameRadarFallback(null, state), false);
  assert.equal(sameRadarFallback(state, null), false);
  for (const change of [{ forSource: "eccc" }, { failures: 2 }, { seen: false }, { active: true }]) {
    assert.equal(sameRadarFallback(state, { ...state, ...change }), false, JSON.stringify(change));
  }
});

// ═══ Wiring — where the map applies the rule ════════════════════════
//
// The rule alone changes nothing on screen. These read the sources (comments
// removed) and pin that whatever draws frames follows the source the map
// DRAWS, never the setting, and that the reads feed the rule.

const SRC = path.join(__dirname, "..", "client", "src");
/**
 * A source file without its comments, so prose that names an identifier
 * doesn't count as code.
 *
 * @param {...string} parts path under client/src
 * @returns {string} the code
 */
const code = (...parts) => fs.readFileSync(path.join(SRC, ...parts), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const MAP = code("components", "WeatherMap", "index.js");
const { ANALYZER_RADAR_SOURCE, frameIndexUrl, isFrameRadarSource } = require("../client/src/ui/radarSources");

test("the stand-in is the analyzer's source, a frame source with an index of its own", () => {
  // WeatherMap writes it as that constant (see `drawnSource` there).
  assert.equal(radarFallbackSourceFor("librewxr"), ANALYZER_RADAR_SOURCE);
  assert.equal(isFrameRadarSource(ANALYZER_RADAR_SOURCE), true);
  assert.notEqual(frameIndexUrl(ANALYZER_RADAR_SOURCE), frameIndexUrl("librewxr"));
});

test("map: the drawn source is the setting, or the analyzer's source while the rule stands in", () => {
  assert.match(MAP, /const radarFallbackActive = isRadarFallbackActive\(radarFallback, radarSource\);/);
  assert.match(MAP, /const drawnSource = radarFallbackActive \? ANALYZER_RADAR_SOURCE : radarSource;/);
  assert.match(MAP, /const radarIndexSource = frameIndexSource\(drawnSource\);/);
});

test("map: whatever draws frames follows the drawn source, never the setting", () => {
  assert.match(MAP, /const radarFrameSource = isFrameRadarSource\(drawnSource\);/);
  assert.match(MAP, /source: drawnSource,/);
  assert.match(MAP, /\{drawnSource === "eccc" \? \(/);
  assert.match(MAP, /\(path \? \(drawnSource !== "librewxr" \? \(/);
  assert.match(MAP, /const radarRecheckDelayMs = frameRecheckDelayMs\(radarIndexSource\);/);
  assert.match(MAP, /sourceName=\{frameSourceLabel\(radarIndexSource\)\}/);
  // The setting is never compared with a source name any more: only the rule reads it.
  assert.doesNotMatch(MAP, /\bradarSource\s*[!=]==\s*"/);
});

test("map: the timeline is told which source is out, by its name", () => {
  assert.match(MAP, /standsInFor=\{radarFallbackActive \? frameSourceLabel\(radarSource\) : undefined\}/);
  const timeline = code("components", "WeatherMap", "RadarTimeline.js");
  // Both copies are rendered, each in its own span; the stylesheet shows
  // the full one on LayoutDesktop only (the bar is too narrow elsewhere:
  // at 800×600 the full copy pushed the time out of the bar).
  assert.match(timeline, /<span className=\{styles\.rtStandInFull\}>\s*\{t\("radar\.timeline\.standIn", \{ name: sourceName, source: standsInFor \}\)\}\s*<\/span>/);
  assert.match(timeline, /<span className=\{styles\.rtStandInShort\}>\s*\{t\("radar\.timeline\.standInShort", \{ name: sourceName \}\)\}\s*<\/span>/);
  const css = fs.readFileSync(path.join(SRC, "components", "WeatherMap", "styles.css"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  assert.match(css, /\.rt-stand-in-full \{\s*display: none;\s*\}/);
  assert.match(css, /:global\(\.ambientRoot\[data-layout="desktop"\]\) \.rt-stand-in-full \{\s*display: inline;\s*\}/);
  assert.match(css, /:global\(\.ambientRoot\[data-layout="desktop"\]\) \.rt-stand-in-short \{\s*display: none;\s*\}/);
  // No other rule shows the full copy.
  assert.equal(css.match(/\.rt-stand-in-full\b/g).length, 2);
  assert.match(timeline, /standsInFor: PropTypes\.string,/);
  for (const lang of ["en", "fr", "es"]) {
    const { timeline: keys } = JSON.parse(fs.readFileSync(path.join(SRC, "i18n", "locales", `${lang}.json`), "utf8")).radar;
    for (const key of ["standIn", "standInTitle"]) {
      assert.match(keys[key], /\{\{name\}\}/, `${lang}.${key} names the source drawn`);
      assert.match(keys[key], /\{\{source\}\}/, `${lang}.${key} names the source that is out`);
    }
    assert.match(keys.standInShort, /^\{\{name\}\} \(\S+\)$/, `${lang}.standInShort is the name and one word`);
  }
});

test("map: a watched read feeds the rule, and the one early retry is cleared with the effect", () => {
  assert.match(MAP, /const radarWatched = !radarFallbackActive && radarFallbackSourceFor\(radarSource\) !== null;/);
  assert.match(MAP, /const usable = Boolean\(frames\) && \(!radarWatched \|\| newestMs != null\);/);
  assert.match(MAP, /afterRadarIndexRead\(before, \{ newestMs, standInNewestMs \}\)/);
  assert.match(MAP, /afterRadarIndexFailure\(before, \{ standInNewestMs \}\)/);
  assert.match(MAP, /const retryMs = radarFallbackRetryMs\(next\);\s*if \(retryMs != null\) \{\s*clearTimeout\(retryTimer\);\s*retryTimer = setTimeout\(updateTimeStamps, retryMs\);/);
  assert.match(MAP, /clearInterval\(mapTimestampsInterval\);\s*clearTimeout\(retryTimer\);/);
});

test("map: a state is published unless it equals what is PUBLISHED, whatever the ref held", () => {
  // Settings clears the published state alone when the option already
  // selected is tapped again. A read that leaves the map's own copy as it
  // was (a frozen index read twice gives two equal states) must still
  // publish it: compared with the copy, the map kept drawing the frozen
  // source with no warning.
  assert.match(MAP, /setRadarFallback\(\(published\) => \(sameRadarFallback\(published, next\) \? published : next\)\);/);
  assert.doesNotMatch(MAP, /sameRadarFallback\((?!published, next\))/);
  // The rule's side of it: such a read changes nothing in the state.
  const standing = afterRadarIndexRead(
    { forSource: "librewxr", failures: 1, seen: false, active: true },
    { newestMs: T0 - 40 * MIN, standInNewestMs: T0 },
  );
  assert.equal(standing.active, true);
  const again = afterRadarIndexRead(standing, { newestMs: T0 - 40 * MIN, standInNewestMs: T0 });
  assert.equal(sameRadarFallback(standing, again), true);
  assert.equal(sameRadarFallback(null, again), false);
});

test("map: the return probe runs only while standing in, at the regular refresh rate", () => {
  assert.match(MAP, /if \(!radarFallbackActive\) return undefined;\s*let cancelled = false;\s*const probe = \(\) => \{\s*getMapTimestamps\(radarSource\)/);
  assert.match(MAP, /const probeInterval = setInterval\(probe, MAP_TIMESTAMP_REFRESH_FREQUENCY\);/);
  assert.match(MAP, /clearInterval\(probeInterval\);/);
});

test("map: both index reads have a timeout", () => {
  assert.match(MAP, /axios\.get\(frameIndexUrl\(source\), \{ timeout: FRAME_INDEX_TIMEOUT_MS \}\)/);
  assert.match(MAP, /const FRAME_INDEX_TIMEOUT_MS = 10_000;/);
});

test("a choice of source in Settings clears the stand-in, and Settings says when one is drawn", () => {
  const ctx = code("AppContext.js");
  assert.match(ctx, /const saveRadarSource = useCallback\(\(newVal\) => \{\s*if \(!RADAR_SOURCE_VALUES\.includes\(newVal\)\) return;\s*setRadarSource\(newVal\);\s*setRadarFallback\(null\);/);
  const settings = code("components", "ambient", "SettingsPanel", "index.js");
  assert.match(settings, /const radarStandInNote = isRadarFallbackActive\(radarFallback, radarSource\)/);
});
