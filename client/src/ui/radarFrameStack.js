// Radar frame window — which RainViewer frames keep a mounted TileLayer.
//
// Swapping one TileLayer's `url` per timeline step makes Leaflet drop and
// re-create every visible tile for the new frame: the map blanks between
// frames and storms pop in and out instead of moving. The classic radar-
// loop fix is one layer per frame, kept mounted, with playback flipping
// `opacity`. Technique adapted from the Sweep fork (github.com/Aryeh95,
// commits 7e27e15 and 2b0d0d1).
//
// The fork mounts every frame. Here only a small window around the
// playhead is mounted, because every mounted layer is a full Leaflet
// TileLayer, hidden or not:
//   - Each one fetches its whole viewport when it mounts, the newly
//     exposed tiles on every pan, and its whole viewport again on a zoom.
//     Leaflet's GridLayer never checks opacity, and a programmatic view
//     change (recenter, radar-focus resize) loads tiles synchronously,
//     before React could unmount anything.
//   - RainViewer rate-limits per public IP (500 requests/min, 300 in a
//     burst, shared by every kiosk behind the same router and by their
//     servers' radar analysis). A 34" panel shows ~30 tiles per frame, so
//     13 mounted frames would overrun the burst on one zoom.
//   - Leaflet never retries a failed tile while its layer stays mounted
//     (WeatherMap/RadarTileLayer.js holds a refused tile's URL past
//     RainViewer's 60 s window, then retries it).
//   - Memory on a 1 GB Pi 3B.
// So:
//   - Inactive (timeline closed, open but paused on "now" — the newest
//     past frame — or the Pi MAX view): only the displayed frame, exactly
//     as before (plus, for a few seconds after a frame-list refresh, the
//     frame it replaces: see "Refresh hold" below). Opening the bar costs
//     nothing (it is open by default on the non-priority layouts, so a
//     preload there would be a standing cost).
//   - Active (timeline shown and either playing or parked off "now"): the
//     displayed frame plus RADAR_PRELOAD_REACH frames on each side,
//     wrapping like playback. In playback and frame-by-frame scrubbing,
//     each step brings in the frame entering the window, which has
//     RADAR_PRELOAD_REACH steps to load before it shows, and lets go of
//     the one leaving it: the step itself is an opacity flip onto a loaded
//     layer, and the network and tile work per step equal the old url
//     swap (one frame, from the browser's HTTP cache after the first
//     pass: RainViewer sends max-age=172800).
//   - Slots (assignSlots): the frames live in a fixed set of
//     RADAR_SLOT_COUNT layers. The frame entering the window takes the
//     slot of the one leaving it, so the step retargets a hidden layer
//     (a url change) instead of destroying one layer and creating
//     another. Creating and destroying a Leaflet layer per step cost a
//     second, forced layout per step (a new GridLayer reads offsetWidth
//     when it creates its zoom level) and ~35 % more main-thread time
//     than the url swap; with slots, a headless-Chrome benchmark (800×480,
//     4×, 60 s)
//     measured the url swap's one layout per step, ~11 % more
//     main-thread time and ~9 % less renderer + GPU time overall.
//   - Entering the window mounts up to 2 × reach new frames at once:
//     pressing play mounts them at the press, so the first tick lands on
//     frame +1, requested a tick earlier (first, being nearest); the first
//     scrub step off "now" lands on a frame that is not loaded yet, as the
//     url swap always did. A jump of more than RADAR_PRELOAD_REACH frames
//     (a tap on the track, a fast drag) also lands cold and mounts up to
//     2 × reach + 1 frames. The window is returned nearest-first, so the
//     displayed frame's layer is added, and its tiles requested, before
//     the preloads. A pan, zoom or resize costs at most 2 × reach + 1
//     frames.
//   - Refresh hold (shouldHoldRadarFrame, keepsRadarHold, withHeldFrame).
//     The 10-minute refresh of RainViewer's frame index makes a new frame
//     the displayed one, usually while the window is inactive. Handing it
//     the old frame's slot changed the url of the VISIBLE layer, and
//     Leaflet's setUrl removes every tile before it requests the new
//     frame's: the radar went blank, then refilled tile by tile from the
//     network (this browser has never fetched the new frame). So the
//     displayed frame is held instead: it keeps its slot and stays on
//     screen, and the new frame takes a free slot as a NEW layer at
//     opacity 0, which loads its tiles all the same (Leaflet ignores
//     opacity). WeatherMap flips the two (new layer opaque, held frame
//     unmounted, in one effect flush) once the new layer has fired
//     `load` with no failed tile outstanding, RADAR_HOLD_SETTLE_MS later;
//     or at RADAR_HOLD_DEADLINE_MS, loaded or not. Sequence: ["f12"] →
//     ["f12", "f13"] → [null, "f13"] → ["f14", "f13"], 2 layers at most.
//     The rule is narrow on purpose: a new frame list, a displayed frame
//     that changed to one not already mounted, a frame shown before (not
//     the first load), an inactive window, a frame source (RainViewer or
//     LibreWXR, ui/radarSources.js), and a zoom at which the radar is
//     drawn (RADAR_MAX_ZOOM). A timeline step
//     never holds: a scrub 11 → 12 lands on a frame that is already
//     loaded, and hiding the timeline while parked off "now" must show
//     "now" at once, not keep a frame up to 2 h old with no time label.
//     The hold ends early when the window turns active or the source or
//     the zoom no longer draws frame radar. A switch between two frame
//     sources ends it too: WeatherMap hands no frame list (hence no
//     target frame) until the new source's index has arrived. Request cost in the
//     normal case: the new frame's tiles once, as the url change fetched
//     them; the held layer requests nothing more unless the view moves
//     (or one of its refused tiles comes due for its cooldown retry).
//     Not covered: a refresh while playback sits on "now" shows the new
//     frame cold, as before (the window is active).
//   - Playback waits for the frame it steps onto (frameLoadState,
//     playbackStepAdvances, paceNextStep). The window gives a frame
//     RADAR_PRELOAD_REACH steps to load, which is a number of steps and
//     not a time: 2 s at 1×, 500 ms at 4×. That is enough while the tiles
//     come from the browser's cache, and not when they come from the
//     network: after a change of zoom, of position or of source no frame
//     is cached, LibreWXR's forecast frames are for 5 minutes only, and a
//     kiosk at rest holds its past frames with that same validity (each
//     was loaded as the newest frame, served with max-age=300; a playback
//     stores them anew for 2 hours). On a Pi 4 at 4× (1920×1080, 15 tiles a frame, tiles in
//     0.4 to 1.0 s), 13 of the first 18 steps then showed a frame with
//     tiles missing, some with none (2026-12-28). So a step is no longer
//     taken on the clock alone: when it comes due, WeatherMap asks the
//     layer of the next frame whether its tiles are in, and otherwise asks
//     again every RADAR_STEP_POLL_MS until they are, RADAR_STEP_MAX_WAIT_MS
//     at most. The first pass then runs at the network's pace (evened
//     out: paceNextStep), the next ones at the chosen speed. Nothing more is mounted or requested: the
//     window, the slots and the layers are the same. A tile the cooldown
//     holds back (no request out) or that failed does not hold a step, so
//     a rate-limit episode costs holes, as before, never the limit on every
//     step.
//
// MODULE FORMAT: CommonJS on purpose, like ui/autoTabSelector.js, so
// test/radarFrameStack.test.js runs the real module under `node --test`.

const { RADAR_TILE_COOLDOWN_MS } = require("./radarTileCooldown");
const { isFrameRadarSource } = require("./radarSources");

/** Frames mounted on each side of the playhead while the window is active. */
const RADAR_PRELOAD_REACH = 2;

/**
 * Highest map zoom at which the RainViewer layers draw: their `maxZoom`.
 * WeatherMap passes it to each layer as the literal 12, which
 * test/rainViewerTiles.test.js pins and checks against this constant.
 */
const RADAR_MAX_ZOOM = 12;

/**
 * Delay between the new frame's clean `load` and the end of a refresh
 * hold. Leaflet's GridLayer#_updateOpacity, run by the opacity change
 * that reveals the new layer, sets each tile to
 * min(1, (now − tile.loaded) / 200 ms) and fades the rest in, even with
 * fadeAnimation off: flipping at `load` would fade in the last tiles to
 * arrive, over a map the held frame has already left.
 */
const RADAR_HOLD_SETTLE_MS = 250;

/**
 * Longest refresh hold: the new frame is shown after this whatever its
 * state. Past the tile cooldown, so a tile of the new frame refused once
 * gets its first retry before the flip; holes left after that fill in
 * as later retries succeed, as they did before the hold.
 */
const RADAR_HOLD_DEADLINE_MS = RADAR_TILE_COOLDOWN_MS + 5_000;

/**
 * Frames that get a mounted TileLayer: the displayed frame alone when
 * inactive, else the displayed frame and `reach` frames on each side of
 * it, wrapping around the end of the list like playback does. Ordered
 * nearest-first (displayed, +1, −1, +2, −2): react-leaflet adds new
 * layers in render order and Leaflet requests a layer's tiles as soon as
 * it is added, so the displayed frame's tiles go out first.
 *
 * @param {Array<{path: string}>|null} frames - Frames in time order.
 * @param {number} currentIdx - Resolved index of the displayed frame.
 * @param {boolean} active - True while the timeline is shown and either playing or parked off "now".
 * @param {number} [reach] - Frames to mount on each side of the playhead.
 * @returns {Array<{path: string}>} The frames to mount, nearest-first (empty without frames).
 */
function framesToMount(frames, currentIdx, active, reach = RADAR_PRELOAD_REACH) {
  if (!Array.isArray(frames) || frames.length === 0) return [];
  const n = frames.length;
  const idx = ((Math.trunc(currentIdx) % n) + n) % n;
  if (!active) return [frames[idx]];
  const span = Math.min(Math.max(0, Math.trunc(reach)), n);
  const order = [idx];
  for (let k = 1; k <= span; k += 1) {
    for (const i of [(idx + k) % n, (((idx - k) % n) + n) % n]) {
      if (!order.includes(i)) order.push(i);
    }
  }
  return order.map((i) => frames[i]);
}

/** Layer slots: the largest window framesToMount can return. */
const RADAR_SLOT_COUNT = 2 * RADAR_PRELOAD_REACH + 1;

/** Shared "no slots yet" identity. Never mutated. */
const NO_SLOTS = Object.freeze([]);

/**
 * Places the frames to mount into a fixed set of layer slots, so a layer
 * is retargeted (its url changes) instead of being destroyed and created
 * (see the header: one layout per step instead of two).
 * A frame already in a slot keeps it; a slot whose frame left the window
 * is freed and handed to the next new frame, nearest-first. Returns
 * `prevSlots` itself when nothing changes, so a caller that stores the
 * result in state and writes it back only on a new reference converges.
 *
 * @param {ReadonlyArray<?string>} prevSlots - Previous slot contents (frame paths, or null for a free slot).
 * @param {Array<string>} paths - Frame paths to mount, nearest-first (framesToMount order).
 * @param {number} [slotCount] - Number of slots.
 * @returns {ReadonlyArray<?string>} Slot contents: `prevSlots` when unchanged, else a new array.
 */
function assignSlots(prevSlots, paths, slotCount = RADAR_SLOT_COUNT) {
  const wanted = new Set(paths.slice(0, slotCount));
  const next = [];
  for (let i = 0; i < slotCount; i += 1) {
    const p = i < prevSlots.length ? prevSlots[i] : null;
    next.push(p != null && wanted.has(p) ? p : null);
  }
  for (const p of wanted) {
    if (!next.includes(p)) next[next.indexOf(null)] = p;
  }
  // Trailing free slots are dropped so an inactive window renders one slot.
  while (next.length > 0 && next[next.length - 1] === null) next.pop();
  if (next.length === prevSlots.length && next.every((p, i) => p === prevSlots[i])) return prevSlots;
  return next;
}

/**
 * The frame paths to place in slots during a refresh hold: `paths`
 * (framesToMount order) with the held frame appended last, so it stays
 * in the slot it already has (assignSlots keeps a frame's slot while the
 * frame is wanted) and the new frame takes a free slot.
 *
 * @param {Array<string>} paths - Frame paths to mount, nearest-first.
 * @param {?string} held - Path of the frame held on screen, or null.
 * @returns {Array<string>} `paths` itself without a hold (or when it already holds the frame), else a new array.
 */
function withHeldFrame(paths, held) {
  if (held == null || paths.includes(held)) return paths;
  return [...paths, held];
}

/**
 * The frame of the only occupied slot: the frame on screen when the
 * window was inactive and nothing was held. Null when no slot or several
 * slots are occupied (an active window: which frame showed is not known
 * from the slots alone).
 *
 * @param {ReadonlyArray<?string>} slots - Slot contents (assignSlots).
 * @returns {?string} The path of the only mounted frame, or null.
 */
function onlyMountedPath(slots) {
  let found = null;
  for (const p of slots) {
    if (p == null) continue;
    if (found != null) return null;
    found = p;
  }
  return found;
}

/**
 * Whether the RainViewer layers draw at a map zoom. Leaflet rounds the
 * zoom and creates no tile above the layer's maxZoom. An unknown zoom
 * counts as drawn: a hold then costs at worst its deadline.
 *
 * @param {number} zoom - Map zoom (may be fractional during a pinch).
 * @param {number} [maxZoom] - The layers' maxZoom.
 * @returns {boolean} True when radar tiles are drawn at that zoom.
 */
function radarDrawnAtZoom(zoom, maxZoom = RADAR_MAX_ZOOM) {
  return !Number.isFinite(zoom) || Math.round(zoom) <= maxZoom;
}

/**
 * Whether a render starts a refresh hold: keep `shownPath` on screen
 * while the newly displayed frame loads in a layer of its own (see
 * "Refresh hold" in the header). Every condition must hold.
 *
 * @param {object} input - The render's state.
 * @param {boolean} input.framesChanged - The frame list differs from the one the previous decision saw.
 * @param {?string} input.shownPath - Frame on screen before this render (the held one, else onlyMountedPath of the slots); null on the first load.
 * @param {?string} input.targetPath - Frame the playhead now resolves to.
 * @param {ReadonlyArray<?string>} input.mountedPaths - Slot contents before this render.
 * @param {boolean} input.windowActive - The frame window is active (timeline playing or parked off "now").
 * @param {string} input.source - Radar source (a frame source, ui/radarSources.js, or "eccc").
 * @param {number} input.zoom - Current map zoom.
 * @returns {boolean} True to hold `shownPath`.
 */
function shouldHoldRadarFrame({
  framesChanged,
  shownPath,
  targetPath,
  mountedPaths,
  windowActive,
  source,
  zoom,
}) {
  return Boolean(framesChanged)
    && isFrameRadarSource(source)
    && !windowActive
    && radarDrawnAtZoom(zoom)
    && shownPath != null
    && targetPath != null
    && targetPath !== shownPath
    && !mountedPaths.includes(targetPath);
}

/**
 * Whether a refresh hold already in place goes on in this render. It
 * ends at once when the window turns active (playback or scrubbing takes
 * over), the source is no longer a frame source, the zoom leaves the range
 * where radar is drawn (nothing to keep on screen), or the playhead is
 * back on the held frame. Its normal ends (the new frame loaded, the
 * deadline) are WeatherMap's timers.
 *
 * @param {object} input - The render's state.
 * @param {?string} input.held - Frame currently held, or null.
 * @param {?string} input.targetPath - Frame the playhead now resolves to.
 * @param {boolean} input.windowActive - The frame window is active.
 * @param {string} input.source - Radar source (a frame source, ui/radarSources.js, or "eccc").
 * @param {number} input.zoom - Current map zoom.
 * @returns {boolean} True to keep holding `held`.
 */
function keepsRadarHold({ held, targetPath, windowActive, source, zoom }) {
  return held != null
    && targetPath != null
    && targetPath !== held
    && isFrameRadarSource(source)
    && !windowActive
    && radarDrawnAtZoom(zoom);
}

/**
 * Longest time playback stays on a frame, past the moment its step was
 * due, because the next frame's tiles are not in. Measured cold loads of
 * one frame: 0.4 to 1.0 s on a Pi 4 from LibreWXR's public instance, up to
 * 2.0 s for the four frames a press on play mounts at once. Past the
 * limit the step is taken on whatever has arrived, as every step was
 * before.
 */
const RADAR_STEP_MAX_WAIT_MS = 2_500;

/**
 * How often a step that is due asks again whether the next frame is in.
 * This timer runs only while a frame is late, RADAR_STEP_MAX_WAIT_MS at
 * most per step.
 */
const RADAR_STEP_POLL_MS = 50;

/** A pace this close to the chosen speed's step is that step again. */
const RADAR_PACE_SNAP_MS = 10;

/**
 * How far the tiles of one mounted frame layer are, as playback needs it.
 * "loading" while a tile whose request is out has not answered, or while
 * the last tile to arrive is still inside Leaflet's fade
 * (RADAR_HOLD_SETTLE_MS: stepping onto the layer then would fade that tile
 * in over the map). "ready" otherwise, which includes a layer that draws
 * nothing at this zoom, a tile that failed (Leaflet counts it as loaded;
 * its retry belongs to the cooldown) and a tile the cooldown holds back
 * with no request out (up to 65 s: waiting for it would hold every step
 * of a rate-limit episode at the limit).
 *
 * @param {object} input - The layer's state, read by the layer itself.
 * @param {boolean} input.onMap - The layer has been added to the map.
 * @param {boolean} input.drawn - The layer draws tiles at the map's zoom.
 * @param {Array<{loadedAt: ?number, requested: boolean}>} input.tiles - The tiles of the view: when each
 *   finished loading (ms, Leaflet's clock; null while it has not) and whether its request is out.
 * @param {number} input.now - Current time, on the same clock as `loadedAt`.
 * @param {number} [input.settleMs] - Time a tile needs after loading before the layer is shown.
 * @returns {"ready"|"loading"} The layer's state.
 */
function frameLoadState({ onMap, drawn, tiles, now, settleMs = RADAR_HOLD_SETTLE_MS }) {
  if (!onMap) return "loading";
  if (!drawn) return "ready";
  let newest = -Infinity;
  for (const tile of tiles) {
    if (tile.loadedAt == null) {
      if (tile.requested) return "loading";
    } else if (tile.loadedAt > newest) {
      newest = tile.loadedAt;
    }
  }
  return now - newest < settleMs ? "loading" : "ready";
}

/**
 * Whether a playback step that has come due is taken now. It is when the
 * next frame's layer is ready, and when the wait has reached its limit.
 * It is also when no layer shows the next frame and at most one radar
 * layer is on the map: the window is inactive (playback under a hidden
 * timeline), nothing is preloaded and the step is a url change, as it
 * always was. With several layers on the map, a next frame no layer shows
 * yet is a slot whose url change has not been applied: wait for it.
 *
 * @param {object} input - What the step sees.
 * @param {"ready"|"loading"|"absent"} input.nextFrame - State of the next frame's layer ("absent": no layer on the map shows it).
 * @param {number} input.layersOnMap - Radar frame layers currently on the map.
 * @param {number} input.lateMs - Time since the step was due.
 * @param {number} [input.maxWaitMs] - Longest wait.
 * @returns {boolean} True to step onto the next frame.
 */
function playbackStepAdvances({ nextFrame, layersOnMap, lateMs, maxWaitMs = RADAR_STEP_MAX_WAIT_MS }) {
  if (nextFrame === "ready") return true;
  if (nextFrame === "absent" && layersOnMap <= 1) return true;
  return lateMs >= maxWaitMs;
}

/**
 * When the step after the one just taken is due, and the pace playback
 * is on (the time between two steps, never under the chosen speed's).
 *
 * A step that waited for its frame starts the beat again from now, at
 * the pace that frame showed the network can hold: the time it took from
 * entering the window to being shown, shared over the
 * RADAR_PRELOAD_REACH steps a frame has to load. A step taken on time,
 * or late by no more than a quarter of the chosen step (a busy main
 * thread), keeps the beat, so the delay does not add up over a loop, and
 * brings the pace half of the way back to the chosen speed.
 *
 * With the plain beat after every step, each on-time step was followed
 * by one that waited and a cold pass limped (250 ms, 700 ms, 250 ms,
 * 800 ms at 4×, measured 2026-12-29). Carried over like this, the pass
 * runs at a slower step that follows the network, and is back on the
 * chosen speed a few steps after the frames come from the cache. The
 * slower step is bounded, so one frame that hit the limit does not stall
 * the frames after it.
 *
 * @param {object} input - The step just taken.
 * @param {number} input.due - When it was due.
 * @param {number} input.now - When it was taken.
 * @param {number} input.stepMs - Time between two steps at the chosen speed.
 * @param {number} input.requestedAt - When the frame just shown entered the window (the step taken
 *   RADAR_PRELOAD_REACH steps earlier, or the start of playback).
 * @param {number} input.pace - The pace before this step (`stepMs` at the start of playback).
 * @returns {{due: number, pace: number}} When the next step is due, on the same clock, and the pace from here on.
 */
function paceNextStep({ due, now, stepMs, requestedAt, pace }) {
  if (now - due <= stepMs / 4) {
    const relaxed = stepMs + (pace - stepMs) / 2;
    const next = relaxed - stepMs < RADAR_PACE_SNAP_MS ? stepMs : relaxed;
    return { due: due + next, pace: next };
  }
  const shown = (now - requestedAt) / RADAR_PRELOAD_REACH;
  const next = Math.min(Math.max(stepMs, shown), stepMs + RADAR_STEP_MAX_WAIT_MS / 2);
  return { due: now + next, pace: next };
}

module.exports = {
  RADAR_PRELOAD_REACH,
  RADAR_SLOT_COUNT,
  RADAR_MAX_ZOOM,
  RADAR_HOLD_SETTLE_MS,
  RADAR_HOLD_DEADLINE_MS,
  RADAR_STEP_MAX_WAIT_MS,
  RADAR_STEP_POLL_MS,
  NO_SLOTS,
  frameLoadState,
  playbackStepAdvances,
  paceNextStep,
  framesToMount,
  assignSlots,
  withHeldFrame,
  onlyMountedPath,
  radarDrawnAtZoom,
  shouldHoldRadarFrame,
  keepsRadarHold,
};
