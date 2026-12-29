// Regression tests for the radar frame window in
// `client/src/ui/radarFrameStack.js` — which RainViewer frames keep a
// mounted TileLayer while the timeline plays or scrubs, which layer slot
// each one uses, and the refresh hold (the frame on screen kept in its
// slot while a frame a refresh brought in loads in another). The module
// is CommonJS so these tests exercise the real code. Run: `npm test`.

const { test } = require("node:test");
const assert = require("node:assert/strict");

const { RADAR_PRELOAD_REACH, framesToMount } = require("../client/src/ui/radarFrameStack");

// 13 past frames, like RainViewer's index (2 h at 10-min steps).
const frames = (n = 13, from = 0) =>
  Array.from({ length: n }, (_, i) => ({ path: `/v2/radar/f${from + i}`, kind: "past" }));
const idxOf = (list) => list.map((f) => Number(f.path.slice("/v2/radar/f".length)));

test("reach default is 2 frames on each side (5 layers at most)", () => {
  assert.equal(RADAR_PRELOAD_REACH, 2);
  assert.equal(framesToMount(frames(), 6, true).length, 5);
});

test("inactive: the displayed frame alone, wherever the playhead is", () => {
  const f = frames();
  assert.deepEqual(framesToMount(f, 12, false), [f[12]]);
  assert.deepEqual(framesToMount(f, 0, false), [f[0]]);
  assert.deepEqual(framesToMount(f, 5, false), [f[5]]);
});

test("no frames: nothing to mount, active or not", () => {
  assert.deepEqual(framesToMount(null, 0, true), []);
  assert.deepEqual(framesToMount([], 0, true), []);
  assert.deepEqual(framesToMount(undefined, 0, false), []);
});

test("active mounts the playhead ± reach, wrapping like playback, nearest-first", () => {
  // 12 is "now": playback goes 12 → 0 → 1, a scrub goes 12 → 11 → 10.
  // Displayed first, so its layer is added and its tiles requested first.
  assert.deepEqual(idxOf(framesToMount(frames(), 12, true)), [12, 0, 11, 1, 10]);
  assert.deepEqual(idxOf(framesToMount(frames(), 0, true)), [0, 1, 12, 2, 11]);
  assert.deepEqual(idxOf(framesToMount(frames(), 6, true)), [6, 7, 5, 8, 4]);
});

test("the window never exceeds 2 × reach + 1 frames, however long playback runs", () => {
  const f = frames();
  for (let loop = 0; loop < 3; loop += 1) {
    for (let idx = 0; idx < f.length; idx += 1) {
      const mounted = framesToMount(f, idx, true);
      assert.equal(mounted.length, 2 * RADAR_PRELOAD_REACH + 1);
      assert.ok(mounted.includes(f[idx]), "the displayed frame is always mounted");
    }
  }
});

test("each playback step mounts exactly one new frame and drops exactly one", () => {
  const f = frames();
  for (let idx = 0; idx < f.length; idx += 1) {
    const before = new Set(framesToMount(f, idx, true).map((x) => x.path));
    const after = new Set(framesToMount(f, (idx + 1) % f.length, true).map((x) => x.path));
    const added = [...after].filter((p) => !before.has(p));
    const dropped = [...before].filter((p) => !after.has(p));
    assert.equal(added.length, 1, `step ${idx} → ${idx + 1} mounts one frame`);
    assert.equal(dropped.length, 1, `step ${idx} → ${idx + 1} drops one frame`);
    // The frame a step lands on was already mounted `reach` steps before.
    assert.ok(before.has(f[(idx + 1) % f.length].path));
  }
});

test("after the 10-minute frame refresh the window follows the new list", () => {
  const refreshed = frames(13, 1); // f0 dropped, f13 appended
  const mounted = framesToMount(refreshed, 12, true).map((x) => x.path);
  assert.ok(!mounted.includes("/v2/radar/f0"));
  assert.ok(mounted.includes("/v2/radar/f13"));
});

test("reach is clamped and short lists mount each frame once", () => {
  const f = frames(3);
  assert.deepEqual(idxOf(framesToMount(f, 0, true, 50)), [0, 1, 2]);
  assert.deepEqual(idxOf(framesToMount(frames(4), 0, true, 2)), [0, 1, 3, 2]);
  assert.deepEqual(idxOf(framesToMount(f, 1, true, 0)), [1]);
  assert.deepEqual(idxOf(framesToMount(f, 1, true, -3)), [1]);
  assert.deepEqual(idxOf(framesToMount(frames(1), 0, true)), [0]);
});

test("an out-of-range playhead index is wrapped instead of throwing", () => {
  assert.deepEqual(idxOf(framesToMount(frames(), 14, true, 0)), [1]);
  assert.deepEqual(idxOf(framesToMount(frames(), -1, true, 0)), [12]);
  assert.deepEqual(idxOf(framesToMount(frames(), 13, false)), [0]);
});

// ── assignSlots: fixed layer slots, retargeted instead of remounted ──

const { RADAR_SLOT_COUNT, NO_SLOTS, assignSlots } = require("../client/src/ui/radarFrameStack");

const pathsAt = (idx, active = true) => framesToMount(frames(), idx, active).map((f) => f.path);

test("slot count is the largest window (2 × reach + 1)", () => {
  assert.equal(RADAR_SLOT_COUNT, 2 * RADAR_PRELOAD_REACH + 1);
});

test("first activation fills slots nearest-first; unchanged input keeps the same array", () => {
  const s1 = assignSlots(NO_SLOTS, pathsAt(12));
  assert.deepEqual(s1, ["/v2/radar/f12", "/v2/radar/f0", "/v2/radar/f11", "/v2/radar/f1", "/v2/radar/f10"]);
  assert.equal(assignSlots(s1, pathsAt(12)), s1);
});

test("a playback step retargets exactly one slot: the leaving frame's slot gets the entering frame", () => {
  let slots = assignSlots(NO_SLOTS, pathsAt(12));
  for (let step = 0; step < 26; step += 1) {
    const idx = step % 13;
    const next = assignSlots(slots, pathsAt(idx));
    const changed = next.map((p, i) => (p !== slots[i] ? i : -1)).filter((i) => i >= 0);
    assert.equal(next.length, RADAR_SLOT_COUNT);
    assert.ok(changed.length <= 1, `step to ${idx} changes at most one slot (changed ${changed})`);
    assert.ok(next.includes(frames()[idx].path), "the displayed frame is in a slot");
    // Frames still in the window never move to another slot.
    for (let i = 0; i < slots.length; i += 1) {
      if (slots[i] && next.includes(slots[i])) assert.equal(next[i], slots[i]);
    }
    slots = next;
  }
});

test("deactivating keeps the displayed frame in its slot and frees the others", () => {
  const active = assignSlots(NO_SLOTS, pathsAt(12));
  const inactive = assignSlots(active, pathsAt(12, false));
  assert.deepEqual(inactive, ["/v2/radar/f12"]);
  // Displayed frame in a middle slot: the slot index is kept, earlier ones are freed.
  let slots = assignSlots(NO_SLOTS, pathsAt(12));
  slots = assignSlots(slots, pathsAt(11));
  const parked = assignSlots(slots, pathsAt(11, false));
  assert.equal(parked.indexOf("/v2/radar/f11"), slots.indexOf("/v2/radar/f11"));
  assert.equal(parked.filter(Boolean).length, 1);
  assert.equal(parked[parked.length - 1], "/v2/radar/f11", "trailing free slots are dropped");
});

test("a jump frees every slot and refills them nearest-first, displayed frame first", () => {
  const slots = assignSlots(NO_SLOTS, pathsAt(12));
  const jumped = assignSlots(slots, pathsAt(5));
  assert.equal(jumped[0], "/v2/radar/f5");
  assert.deepEqual([...jumped].sort(), pathsAt(5).sort());
});

test("no frames: no slots", () => {
  assert.deepEqual(assignSlots(NO_SLOTS, []), []);
  assert.deepEqual(assignSlots(["/v2/radar/f1"], []), []);
});

// ── Refresh hold: the frame on screen stays until the new one has loaded ──

const {
  RADAR_MAX_ZOOM,
  RADAR_HOLD_SETTLE_MS,
  RADAR_HOLD_DEADLINE_MS,
  withHeldFrame,
  onlyMountedPath,
  radarDrawnAtZoom,
  shouldHoldRadarFrame,
  keepsRadarHold,
} = require("../client/src/ui/radarFrameStack");
const { RADAR_TILE_COOLDOWN_MS } = require("../client/src/ui/radarTileCooldown");

// A 10-minute refresh while the window is inactive: f12 on screen, the
// new list's newest past frame is f13, which no layer has loaded.
const refresh = (overrides = {}) => ({
  framesChanged: true,
  shownPath: "/f12",
  targetPath: "/f13",
  mountedPaths: ["/f12"],
  windowActive: false,
  source: "rainviewer",
  zoom: 8,
  ...overrides,
});

test("without a hold the new frame takes the old frame's slot (a url change on the visible layer)", () => {
  // What the hold exists to avoid: the same layer, setUrl, Leaflet blanks it.
  assert.deepEqual(assignSlots(["/f12"], ["/f13"]), ["/f13"]);
});

test("constants: the hold's deadline is past the tile cooldown, the flip waits out Leaflet's 200 ms tile fade", () => {
  assert.equal(RADAR_HOLD_DEADLINE_MS, RADAR_TILE_COOLDOWN_MS + 5_000);
  assert.equal(RADAR_HOLD_DEADLINE_MS, 70_000);
  assert.ok(RADAR_HOLD_SETTLE_MS > 200, "Leaflet fades in tiles loaded < 200 ms before an opacity change");
  assert.ok(RADAR_HOLD_SETTLE_MS < 1_000);
  assert.equal(RADAR_MAX_ZOOM, 12);
});

test("withHeldFrame appends the held frame last, and leaves the list alone otherwise", () => {
  const paths = ["/f13"];
  assert.equal(withHeldFrame(paths, null), paths);
  assert.equal(withHeldFrame(paths, "/f13"), paths);
  assert.deepEqual(withHeldFrame(paths, "/f12"), ["/f13", "/f12"]);
  assert.deepEqual(paths, ["/f13"], "input not mutated");
});

test("hold sequence: [f12] → [f12, f13] → [null, f13] → [f14, f13]", () => {
  const s0 = assignSlots(NO_SLOTS, ["/f12"]);
  assert.deepEqual(s0, ["/f12"]);
  // Refresh: f12 held in its slot, f13 in a free slot (a new layer).
  const s1 = assignSlots(s0, withHeldFrame(["/f13"], "/f12"));
  assert.deepEqual(s1, ["/f12", "/f13"]);
  // f13 loaded: the hold ends, f12's slot is freed, f13 keeps its slot.
  const s2 = assignSlots(s1, withHeldFrame(["/f13"], null));
  assert.deepEqual(s2, [null, "/f13"]);
  // Next refresh: f13 held, f14 takes the free slot 0.
  const s3 = assignSlots(s2, withHeldFrame(["/f14"], "/f13"));
  assert.deepEqual(s3, ["/f14", "/f13"]);
  const s4 = assignSlots(s3, withHeldFrame(["/f14"], null));
  assert.deepEqual(s4, ["/f14"]);
  for (const s of [s0, s1, s2, s3, s4]) assert.ok(s.length <= RADAR_SLOT_COUNT);
  // The frame on screen never changes slot while it is on screen.
  assert.equal(s1.indexOf("/f12"), s0.indexOf("/f12"));
  assert.equal(s2.indexOf("/f13"), s1.indexOf("/f13"));
  assert.equal(s3.indexOf("/f13"), s2.indexOf("/f13"));
  assert.equal(s4.indexOf("/f14"), s3.indexOf("/f14"));
});

test("hold sequence after playback stopped on 'now' with the frame in a later slot", () => {
  // Only trailing free slots are dropped, so the shown frame can sit in slot 2.
  const parked = [null, null, "/f12"];
  const held = assignSlots(parked, withHeldFrame(["/f13"], "/f12"));
  assert.deepEqual(held, ["/f13", null, "/f12"]);
  assert.deepEqual(assignSlots(held, ["/f13"]), ["/f13"]);
});

test("many refreshes in a row never mount more than 2 layers", () => {
  let slots = assignSlots(NO_SLOTS, ["/f0"]);
  for (let i = 1; i < 40; i += 1) {
    slots = assignSlots(slots, withHeldFrame([`/f${i}`], `/f${i - 1}`));
    assert.equal(slots.filter(Boolean).length, 2);
    slots = assignSlots(slots, [`/f${i}`]);
    assert.equal(slots.filter(Boolean).length, 1);
    assert.ok(slots.length <= 2);
  }
});

test("onlyMountedPath: the frame of the only occupied slot, else null", () => {
  assert.equal(onlyMountedPath(NO_SLOTS), null);
  assert.equal(onlyMountedPath(["/f12"]), "/f12");
  assert.equal(onlyMountedPath([null, null, "/f12"]), "/f12");
  assert.equal(onlyMountedPath(["/f12", "/f13"]), null);
  assert.equal(onlyMountedPath(assignSlots(NO_SLOTS, pathsAt(12))), null);
});

test("radarDrawnAtZoom follows Leaflet: rounded zoom against maxZoom 12", () => {
  assert.equal(radarDrawnAtZoom(12), true);
  assert.equal(radarDrawnAtZoom(12.4), true);
  assert.equal(radarDrawnAtZoom(12.5), false);
  assert.equal(radarDrawnAtZoom(13), false);
  assert.equal(radarDrawnAtZoom(3), true);
  assert.equal(radarDrawnAtZoom(undefined), true, "unknown zoom: a hold costs at worst its deadline");
  assert.equal(radarDrawnAtZoom(NaN), true);
});

test("shouldHoldRadarFrame: a refresh that brings a new frame while the window is inactive holds", () => {
  assert.equal(shouldHoldRadarFrame(refresh()), true);
  // Timeline open, paused on "now", same answer: the window is inactive.
  const f = frames(13, 0);
  const g = frames(13, 1);
  const before = assignSlots(NO_SLOTS, framesToMount(f, 12, false).map((x) => x.path));
  assert.equal(shouldHoldRadarFrame(refresh({
    shownPath: onlyMountedPath(before),
    targetPath: framesToMount(g, 12, false)[0].path,
    mountedPaths: before,
  })), true);
});

test("shouldHoldRadarFrame: each condition alone prevents the hold", () => {
  assert.equal(shouldHoldRadarFrame(refresh({ framesChanged: false })), false, "same frame list");
  assert.equal(shouldHoldRadarFrame(refresh({ targetPath: "/f12" })), false, "refresh with no new frame");
  assert.equal(shouldHoldRadarFrame(refresh({ shownPath: null, mountedPaths: [] })), false, "first load");
  assert.equal(shouldHoldRadarFrame(refresh({ targetPath: null })), false, "no frame to show");
  assert.equal(shouldHoldRadarFrame(refresh({ mountedPaths: ["/f12", "/f13"] })), false, "new frame already mounted");
  assert.equal(shouldHoldRadarFrame(refresh({ windowActive: true })), false, "playback / parked off now");
  assert.equal(shouldHoldRadarFrame(refresh({ source: "eccc" })), false, "ECCC source");
  assert.equal(shouldHoldRadarFrame(refresh({ source: "librewxr" })), true, "LibreWXR is a frame source too");
  assert.equal(shouldHoldRadarFrame(refresh({ zoom: 13 })), false, "radar not drawn above zoom 12");
  assert.equal(shouldHoldRadarFrame(refresh({ zoom: 12 })), true, "zoom 12 still draws radar");
});

test("no hold on a scrub step 11 → 12: the window turns inactive on a frame already loaded", () => {
  const f = frames();
  const scrubbing = assignSlots(NO_SLOTS, framesToMount(f, 11, true).map((x) => x.path));
  const input = {
    shownPath: f[11].path,
    targetPath: f[12].path,
    mountedPaths: scrubbing,
    windowActive: false,
    source: "rainviewer",
    zoom: 8,
  };
  assert.equal(shouldHoldRadarFrame({ ...input, framesChanged: false }), false);
  // Even on a pass that also saw a new list, f12 is mounted: no hold.
  assert.equal(shouldHoldRadarFrame({ ...input, framesChanged: true }), false);
});

test("no hold when the timeline is hidden while parked off 'now'", () => {
  // Parked on frame 5 (window active), then the bar is closed: the display
  // jumps to "now" (f12), which is not mounted. It must show at once, not
  // keep a frame 70 min old with no time label: the frame list didn't change.
  const f = frames();
  const parked = assignSlots(NO_SLOTS, framesToMount(f, 5, true).map((x) => x.path));
  assert.ok(!parked.includes(f[12].path));
  assert.equal(shouldHoldRadarFrame({
    framesChanged: false,
    shownPath: f[5].path,
    targetPath: f[12].path,
    mountedPaths: parked,
    windowActive: false,
    source: "rainviewer",
    zoom: 8,
  }), false);
});

test("keepsRadarHold: an ongoing hold ends when playback, ECCC or a zoom past the radar takes over", () => {
  const held = { held: "/f12", targetPath: "/f13", windowActive: false, source: "rainviewer", zoom: 8 };
  assert.equal(keepsRadarHold(held), true);
  assert.equal(keepsRadarHold({ ...held, held: null }), false, "no hold");
  assert.equal(keepsRadarHold({ ...held, windowActive: true }), false, "play pressed / scrubbed off now");
  assert.equal(keepsRadarHold({ ...held, source: "eccc" }), false, "switched to ECCC");
  assert.equal(keepsRadarHold({ ...held, source: "librewxr" }), true, "LibreWXR is a frame source too");
  assert.equal(keepsRadarHold({ ...held, zoom: 13 }), false, "zoomed past the radar's range");
  assert.equal(keepsRadarHold({ ...held, targetPath: "/f12" }), false, "back on the held frame");
  assert.equal(keepsRadarHold({ ...held, targetPath: null }), false, "no frame to show");
});

test("a hold cancelled by playback keeps the held frame's loaded layer in its slot", () => {
  // Hold in place ([f12, f13]); play is pressed on the new list's "now" (f13):
  // the window around it includes f12 (now index 11), which keeps slot 0.
  const g = frames(13, 1); // f1 … f13
  const holding = ["/v2/radar/f12", "/v2/radar/f13"];
  const playing = assignSlots(holding, framesToMount(g, 12, true).map((x) => x.path));
  assert.equal(playing[0], "/v2/radar/f12");
  assert.equal(playing[1], "/v2/radar/f13");
});

test("the WeatherMap passes the hold's handlers to the radar layer as a memoised variable", () => {
  // Source-level: test/rainViewerTiles.test.js and test/mapAttribution.test.js
  // cut the <RadarTileLayer> tag at its first "/>", and a new handlers object
  // per render would re-bind the Leaflet events on every render.
  const fs = require("node:fs");
  const path = require("node:path");
  const src = fs.readFileSync(
    path.join(__dirname, "..", "client", "src", "components", "WeatherMap", "index.js"),
    "utf8",
  );
  const start = src.indexOf("<RadarTileLayer");
  const tag = src.slice(start, src.indexOf("/>", start) + 2);
  const m = /eventHandlers=\{([^}]*)\}/.exec(tag);
  assert.ok(m, "eventHandlers prop not found on <RadarTileLayer>");
  assert.doesNotMatch(m[1], /=>|\{|\bfunction\b/, "no inline object or function");
  assert.match(tag, /maxZoom=\{12\}/, "the whole tag is still before the first '/>'");
  assert.match(src, /const radarHoldHandlers = useMemo\(/);
});

test("the WeatherMap wires the hold into the slots and the layer opacity", () => {
  // The helpers above are pure; these lines are what actually keep the old
  // image on screen. Without the first, the unloaded new frame's layer goes to
  // full opacity at a refresh; without the second, the new frame takes the held
  // frame's slot through setUrl. Either brings back the blank-then-refill.
  const fs = require("node:fs");
  const path = require("node:path");
  const src = fs.readFileSync(
    path.join(__dirname, "..", "client", "src", "components", "WeatherMap", "index.js"),
    "utf8",
  );
  const start = src.indexOf("<RadarTileLayer");
  const tag = src.slice(start, src.indexOf("/>", start) + 2);
  assert.match(
    tag,
    /opacity=\{path === \(radarHold \?\? /,
    "the layer shown is the held frame while a hold lasts",
  );
  assert.match(
    src,
    /assignSlots\(radarSlots, withHeldFrame\(/,
    "the held frame is fed to assignSlots so it keeps its slot",
  );
  assert.match(src, /shouldHoldRadarFrame\(\{/, "a refresh can start a hold");
  assert.match(src, /keepsRadarHold\(\{/, "an ongoing hold is re-checked every render");
  // The frame list seen is written with the slots, never in a pass that has
  // just queued a playhead snap (the design's "not updated on a skipped pass").
  const guard = src.indexOf("if (!playheadSnapPending) {");
  assert.ok(guard >= 0, "playhead-snap guard not found");
  const block = src.slice(guard, src.indexOf("}", guard));
  assert.match(block, /setRadarSlots\(nextRadarSlots\)/);
  assert.match(block, /setHeldRadarPath\(radarHold\)/);
  assert.match(block, /setRadarFramesSeen\(mapTimestamps\)/);
});

// ── Playback waits for the frame it steps onto ──────────────────────────

const {
  RADAR_HOLD_SETTLE_MS: SETTLE_MS,
  RADAR_STEP_MAX_WAIT_MS,
  RADAR_STEP_POLL_MS,
  frameLoadState,
  playbackStepAdvances,
  paceNextStep,
} = require("../client/src/ui/radarFrameStack");

// A layer on the map, drawn at this zoom, seen at t = 10 000 ms.
const layerAt = (tiles, extra = {}) => ({ onMap: true, drawn: true, tiles, now: 10_000, ...extra });
const loaded = (msAgo) => ({ loadedAt: 10_000 - msAgo, requested: true });
const PENDING = { loadedAt: null, requested: true };
const HELD_BY_COOLDOWN = { loadedAt: null, requested: false };

test("constants: a step waits 2.5 s at most and asks again every 50 ms", () => {
  assert.equal(RADAR_STEP_MAX_WAIT_MS, 2_500);
  assert.equal(RADAR_STEP_POLL_MS, 50);
  // A wait that polls is only worth it if the poll is much finer than the
  // fastest step (250 ms at 4×).
  assert.ok(RADAR_STEP_POLL_MS * 4 <= 250);
});

test("frameLoadState: ready once every requested tile is in and Leaflet's fade is over", () => {
  assert.equal(frameLoadState(layerAt([loaded(900), loaded(700), loaded(SETTLE_MS)])), "ready");
  assert.equal(frameLoadState(layerAt([loaded(900), PENDING])), "loading", "one tile still on its way");
  assert.equal(
    frameLoadState(layerAt([loaded(900), loaded(SETTLE_MS - 1)])),
    "loading",
    "the last tile to arrive would fade in over the map",
  );
});

test("frameLoadState: a layer not on the map yet is loading, one that draws nothing here is ready", () => {
  // A layer React has created but Leaflet has not added (its effect has
  // not run): its tiles are not even requested.
  assert.equal(frameLoadState(layerAt([], { onMap: false })), "loading");
  // Zoom past the radar's range: no tile will ever come, nothing to wait for.
  assert.equal(frameLoadState(layerAt([PENDING], { drawn: false })), "ready");
  // On the map, in range, no tile in the view (a map with no size).
  assert.equal(frameLoadState(layerAt([])), "ready");
});

test("frameLoadState: a tile the cooldown holds back, or one that failed, does not hold the step", () => {
  // No request is out for a held tile until its hold ends (up to 65 s):
  // waiting for it would hold every step of a rate-limit episode.
  assert.equal(frameLoadState(layerAt([loaded(900), HELD_BY_COOLDOWN])), "ready");
  assert.equal(frameLoadState(layerAt([HELD_BY_COOLDOWN, HELD_BY_COOLDOWN])), "ready");
  // Leaflet stamps a failed tile as loaded: it counts like any other.
  assert.equal(frameLoadState(layerAt([loaded(900), loaded(600)])), "ready");
  // A held tile next to one still on its way: the one on its way decides.
  assert.equal(frameLoadState(layerAt([HELD_BY_COOLDOWN, PENDING])), "loading");
});

test("playbackStepAdvances: a ready frame is stepped onto at once, a loading one is waited for", () => {
  assert.equal(playbackStepAdvances({ nextFrame: "ready", layersOnMap: 5, lateMs: 0 }), true);
  assert.equal(playbackStepAdvances({ nextFrame: "loading", layersOnMap: 5, lateMs: 0 }), false);
  assert.equal(playbackStepAdvances({ nextFrame: "loading", layersOnMap: 5, lateMs: RADAR_STEP_MAX_WAIT_MS - 1 }), false);
});

test("playbackStepAdvances: the wait ends at the limit, whatever the frame's state", () => {
  assert.equal(playbackStepAdvances({ nextFrame: "loading", layersOnMap: 5, lateMs: RADAR_STEP_MAX_WAIT_MS }), true);
  assert.equal(playbackStepAdvances({ nextFrame: "absent", layersOnMap: 5, lateMs: RADAR_STEP_MAX_WAIT_MS }), true);
});

test("playbackStepAdvances: a frame no layer shows is waited for only while other frames are mounted", () => {
  // Window active (several layers): the slot's url change has not been
  // applied yet. Wait.
  assert.equal(playbackStepAdvances({ nextFrame: "absent", layersOnMap: 5, lateMs: 0 }), false);
  assert.equal(playbackStepAdvances({ nextFrame: "absent", layersOnMap: 2, lateMs: 0 }), false);
  // Window inactive (the displayed frame alone, or no radar layer at all):
  // nothing is preloaded, the step is a url change as it always was.
  assert.equal(playbackStepAdvances({ nextFrame: "absent", layersOnMap: 1, lateMs: 0 }), true);
  assert.equal(playbackStepAdvances({ nextFrame: "absent", layersOnMap: 0, lateMs: 0 }), true);
});

test("paceNextStep: a step that waited sets the pace its frame showed", () => {
  // 4×: a step every 250 ms. The frame took 800 ms from entering the
  // window to being shown, over the 2 steps a frame has: 400 ms a step.
  assert.deepEqual(
    paceNextStep({ due: 1_000, now: 1_300, stepMs: 250, requestedAt: 500, pace: 250 }),
    { due: 1_300 + 400, pace: 400 },
  );
  // Never faster than the chosen speed.
  assert.deepEqual(
    paceNextStep({ due: 1_000, now: 1_100, stepMs: 250, requestedAt: 900, pace: 250 }),
    { due: 1_100 + 250, pace: 250 },
  );
  // Never slower than a step plus half the longest wait: one frame that
  // hit the limit does not stall the frames after it.
  const slowest = 250 + RADAR_STEP_MAX_WAIT_MS / 2;
  assert.deepEqual(
    paceNextStep({ due: 1_000, now: 9_000, stepMs: 250, requestedAt: 0, pace: 250 }),
    { due: 9_000 + slowest, pace: slowest },
  );
});

test("paceNextStep: a step taken on time keeps the beat and eases the pace back to the chosen speed", () => {
  // At the chosen speed: on the beat, whether on time or a little late (a
  // busy main thread, up to a quarter of a step), so the delay does not
  // add up over a loop.
  assert.deepEqual(paceNextStep({ due: 1_000, now: 1_000, stepMs: 250, requestedAt: 500, pace: 250 }), { due: 1_250, pace: 250 });
  assert.deepEqual(paceNextStep({ due: 1_000, now: 1_060, stepMs: 250, requestedAt: 500, pace: 250 }), { due: 1_250, pace: 250 });
  // On a slower pace: half of the way back at each step taken on time,
  // not a jump to the beat (the next frame would wait again: the limp).
  assert.deepEqual(paceNextStep({ due: 1_000, now: 1_000, stepMs: 250, requestedAt: 0, pace: 650 }), { due: 1_450, pace: 450 });
  assert.deepEqual(paceNextStep({ due: 1_450, now: 1_450, stepMs: 250, requestedAt: 0, pace: 450 }), { due: 1_800, pace: 350 });
  // Within 10 ms of the chosen step, it is that step again.
  assert.deepEqual(paceNextStep({ due: 1_000, now: 1_000, stepMs: 250, requestedAt: 0, pace: 266 }), { due: 1_250, pace: 250 });
});

// A playback at 4× where each frame takes `loads[i]` ms to arrive, counted
// from the step that brings it into the window, RADAR_PRELOAD_REACH steps
// before the one that shows it. Returns, per step, when it was taken and
// whether its frame was in.
const play = (loads) => {
  const stepMs = 250;
  const stepTimes = [0, 0]; // frames 0 and 1: on screen / requested at the press
  const shown = [];
  let due = stepMs;
  let pace = stepMs;
  let now = stepMs;
  loads.forEach((loadMs, i) => {
    const frame = i + 1;
    const requestedAt = stepTimes[Math.max(0, frame - RADAR_PRELOAD_REACH)];
    const readyAt = requestedAt + loadMs + SETTLE_MS;
    while (!playbackStepAdvances({
      nextFrame: now >= readyAt ? "ready" : "loading",
      layersOnMap: 5,
      lateMs: now - due,
    })) now += RADAR_STEP_POLL_MS;
    shown.push({ at: now, complete: now >= readyAt });
    stepTimes[frame] = now;
    ({ due, pace } = paceNextStep({ due, now, stepMs, requestedAt, pace }));
    now = Math.max(now, due);
  });
  return shown;
};
const gaps = (shown) => shown.map((s, i) => s.at - (i ? shown[i - 1].at : 0));

test("a warm pass runs at the chosen speed", () => {
  // Tiles from the cache in 60 ms. The first step after the press lets
  // its frame settle (requested at the press, 60 + 250 ms: one or two
  // polls past the 250 ms beat), then every step is on the beat.
  const warm = gaps(play(Array(12).fill(60)));
  assert.ok(warm[0] >= 310 && warm[0] <= 310 + RADAR_STEP_POLL_MS, `first step at ${warm[0]} ms`);
  assert.deepEqual(warm.slice(1), Array(11).fill(250));
});

test("a cold pass never steps onto an incomplete frame, and runs at an even, slower step", () => {
  // 600 ms a frame: (600 + 250) / 2 = 425 ms a step is what the network holds.
  const cold = play(Array(14).fill(600));
  assert.ok(cold.every((s) => s.complete), "no step onto a frame with tiles missing");
  const coldGaps = gaps(cold).slice(2);
  assert.ok(
    coldGaps.every((gap) => Math.abs(gap - 425) <= RADAR_STEP_POLL_MS),
    `cold steps ${coldGaps.join(", ")} ms apart`,
  );
});

test("a cold pass on an uneven network does not limp, and is back at speed once the cache answers", () => {
  // Load times of one frame's tiles as measured on a Mac from LibreWXR's
  // public instance (2026-12-29, 15 tiles a frame, the slowest tile of
  // each frame), then the second pass from the cache. With the plain beat
  // after every on-time step, this series stepped 675, 250, 450, 350,
  // 700, 525, 250, 700 ms: a step on the beat, then one that waits.
  const loads = [1084, 834, 464, 433, 520, 793, 942, 103, 685, 541, 567, 541, 632, 584, 531, 507];
  const shown = play([...loads, ...Array(8).fill(8)]);
  assert.ok(shown.slice(0, loads.length).every((s) => s.complete), "no step onto a frame with tiles missing");
  const all = gaps(shown);
  const cold = all.slice(2, loads.length);
  assert.ok(Math.min(...cold) >= 300, `no cold step on the plain 250 ms beat: ${cold.join(", ")}`);
  const jumps = cold.slice(1).map((gap, i) => Math.abs(gap - cold[i]));
  assert.ok(Math.max(...jumps) <= 250, `two cold steps in a row differ by ${Math.max(...jumps)} ms at most`);
  // From the cache again: at the chosen speed within 6 steps.
  assert.deepEqual(all.slice(loads.length + 5), [250, 250, 250]);
});

test("a frame that never arrives is stepped onto at the limit", () => {
  const stuck = play([60_000]);
  assert.equal(stuck[0].at, 250 + RADAR_STEP_MAX_WAIT_MS);
  assert.equal(stuck[0].complete, false);
});

test("the WeatherMap playback timer asks the next frame's layer before it steps", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const dir = path.join(__dirname, "..", "client", "src", "components", "WeatherMap");
  const src = fs.readFileSync(path.join(dir, "index.js"), "utf8");
  const layer = fs.readFileSync(path.join(dir, "RadarTileLayer.js"), "utf8");
  // The step is decided by the rule, on what the layers report, in the timer.
  assert.match(src, /const probe = radarFrameLoadState\(radarNextUrlRef\.current, Date\.now\(\)\);/);
  assert.match(src, /if \(!playbackStepAdvances\(\{ \.\.\.probe, lateMs: now - due \}\)\) \{\s*timer = setTimeout\(tick, RADAR_STEP_POLL_MS\);/);
  assert.match(src, /\(\{ due, pace \} = paceNextStep\(\{ due, now, stepMs, requestedAt: stepTimes\.shift\(\), pace \}\)\);/);
  // No fixed-interval playback left beside it.
  assert.doesNotMatch(src, /setInterval\(\(\) => \{\s*setRadarFrameIdx/);
  // The next frame's URL is built by the calls the two layers' `url` props use.
  assert.match(src, /radarNextUrlRef\.current = drawnSource === "librewxr"\s*\? libreWxrTileUrl\(radarNextPath, radarSnowScheme\)\s*: rainViewerTileUrl\(radarNextPath\);/);
  // The timer is not rebuilt at every step: the playhead is not among its deps.
  assert.match(src, /\}, \[animateWeatherMap, mapTimestamps, radarSpeed, lastPastIdx, mapLayoutState\]\);/);
  // The layer registers itself while it is on the map and reports through the rule.
  assert.match(layer, /onAdd\(map\) \{\s*layersOnMap\.add\(this\);/);
  assert.match(layer, /onRemove\(map\) \{\s*layersOnMap\.delete\(this\);/);
  assert.match(layer, /requested: Boolean\(tile\.el\.getAttribute\("src"\)\)/);
});
