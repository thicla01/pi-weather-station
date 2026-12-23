// Revalidation of LibreWXR's "now" tiles (client/src/ui/
// radarTileRevalidation.js, RadarTileLayer#revalidateTiles, WeatherMap's
// recheck timer).
//
// LibreWXR gives a forecast frame and, once its time is observed, the past
// frame the same tile URLs, cached 300 s by its CDN and by browsers. A tile
// loaded right after a frame turned "past" can be the forecast's copy, and at
// rest the page keeps a frame for 10 minutes. So 320 s after a new newest
// frame arrives, its layer asks the network again for its tiles and swaps the
// answers in place. Measured on 2026-12-22 (docs/librewxr-radar.md).
//
// What gives no signal when it breaks, hence these pins:
//   - the request must be the tile's exact URL, with no cache-busting
//     parameter (it would defeat the CDN of a volunteer-run instance), and
//     must really ask the network (`cache: "no-cache"`);
//   - a failed revalidation must leave the tile on screen untouched;
//   - the swap must replace the element, not set its `src`: Leaflet's load
//     handler on the old element would fade the whole radar in from 0;
//   - the delay must stay longer than the 300 s cache lifetime, and only
//     LibreWXR needs any of this.
//
// Run: `npm test`.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  RADAR_TILE_REVALIDATE_TIMEOUT_MS,
  createTileRevalidator,
} = require("../client/src/ui/radarTileRevalidation");
const { frameRecheckDelayMs, RADAR_SOURCE_VALUES } = require("../client/src/ui/radarSources");

const SRC = path.join(__dirname, "..", "client", "src");
const MAP_FILE = path.join(SRC, "components", "WeatherMap", "index.js");
const LAYER_FILE = path.join(SRC, "components", "WeatherMap", "RadarTileLayer.js");

const TILE_URL = "https://api.librewxr.net/v2/radar/1798001400/512/7/37/45/2/1_0.webp";
// LibreWXR's `cache-control: public, max-age=300` on a frame's tiles.
const LIBREWXR_TILE_CACHE_SECONDS = 300;

/**
 * A source file with its comment lines blanked.
 *
 * @param {string} file absolute path
 * @returns {string} comment-masked source
 */
function masked(file) {
  return fs.readFileSync(file, "utf8")
    .replace(/^[ \t]*(?:\/\/|\/\*|\*|\{\/\*).*$/gm, (line) => " ".repeat(line.length));
}

/**
 * Fake browser APIs for createTileRevalidator, recording what it does.
 *
 * @param {object} [options] behaviour of the fakes
 * @param {function(string, object): Promise<object>} [options.fetch] replaces the fetch
 * @param {boolean} [options.decodeFails] the image fails to decode
 * @returns {{io: object, log: object}} the injected APIs and what they recorded
 */
function fakeBrowser({ fetch, decodeFails = false } = {}) {
  const log = { fetches: [], created: [], revoked: [], images: [], timers: [], cleared: [], aborted: 0 };
  const io = {
    fetch: (url, init) => {
      log.fetches.push({ url, init });
      return fetch ? fetch(url, init) : Promise.resolve({ ok: true, blob: () => Promise.resolve({ size: 27328 }) });
    },
    createObjectURL: (blob) => {
      const url = `blob:fake/${log.created.length}`;
      log.created.push({ url, blob });
      return url;
    },
    revokeObjectURL: (url) => log.revoked.push(url),
    createImage: () => {
      const image = { src: "", decode: () => (decodeFails ? Promise.reject(new Error("decode")) : Promise.resolve()) };
      log.images.push(image);
      return image;
    },
    createAbortController: () => ({ signal: { fake: true }, abort: () => { log.aborted += 1; } }),
    setTimeout: (fn, ms) => {
      log.timers.push({ fn, ms });
      return log.timers.length;
    },
    clearTimeout: (id) => log.cleared.push(id),
  };
  return { io, log };
}

test("the tile is asked for at its exact URL, from the network, without credentials", async () => {
  const { io, log } = fakeBrowser();
  await createTileRevalidator(io)(TILE_URL);
  assert.equal(log.fetches.length, 1);
  const [{ url, init }] = log.fetches;
  // No cache-busting parameter, no fragment, nothing appended.
  assert.equal(url, TILE_URL);
  assert.equal(new URL(url).search, "");
  assert.equal(init.cache, "no-cache", "a fresh copy held by the browser must not answer for the network");
  assert.equal(init.credentials, "omit");
  assert.equal(init.mode, "cors");
  assert.deepEqual(init.signal, { fake: true });
});

test("success: a decoded image of the answer, its object URL revoked, the time limit cancelled", async () => {
  const { io, log } = fakeBrowser();
  const image = await createTileRevalidator(io)(TILE_URL);
  assert.equal(image, log.images[0]);
  assert.equal(image.src, "blob:fake/0");
  assert.deepEqual(log.created.map((c) => c.blob), [{ size: 27328 }]);
  assert.deepEqual(log.revoked, ["blob:fake/0"]);
  assert.deepEqual(log.timers.map((t) => t.ms), [RADAR_TILE_REVALIDATE_TIMEOUT_MS]);
  assert.deepEqual(log.cleared, [1]);
  assert.equal(log.aborted, 0);
});

test("a refused or failed request gives null and creates nothing", async () => {
  for (const fetch of [
    () => Promise.resolve({ ok: false, blob: () => Promise.resolve({}) }),
    () => Promise.resolve(undefined),
    () => Promise.reject(new TypeError("Failed to fetch")),
    () => { throw new Error("synchronous"); },
  ]) {
    const { io, log } = fakeBrowser({ fetch });
    assert.equal(await createTileRevalidator(io)(TILE_URL), null);
    assert.deepEqual(log.created, []);
    assert.deepEqual(log.images, []);
    assert.deepEqual(log.cleared, [1], "the time limit is cancelled on failure too");
  }
});

test("an answer that does not decode gives null and its object URL is revoked", async () => {
  const { io, log } = fakeBrowser({ decodeFails: true });
  assert.equal(await createTileRevalidator(io)(TILE_URL), null);
  assert.deepEqual(log.revoked, ["blob:fake/0"]);
});

test("a request that hangs is aborted at the time limit and gives null", async () => {
  let abortRequest;
  const { io, log } = fakeBrowser({
    fetch: () => new Promise((resolve, reject) => { abortRequest = () => reject(new Error("aborted")); }),
  });
  io.createAbortController = () => ({ signal: {}, abort: () => { log.aborted += 1; abortRequest(); } });
  const pending = createTileRevalidator({ ...io, timeoutMs: 1234 })(TILE_URL);
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(log.timers.map((t) => t.ms), [1234]);
  log.timers[0].fn();
  assert.equal(await pending, null);
  assert.equal(log.aborted, 1);
});

test("without an AbortController the request simply has no time limit", async () => {
  const { io, log } = fakeBrowser();
  delete io.createAbortController;
  const image = await createTileRevalidator(io)(TILE_URL);
  assert.equal(image, log.images[0]);
  assert.deepEqual(log.timers, []);
  assert.equal(log.fetches[0].init.signal, undefined);
});

test("only LibreWXR is rechecked, and later than its tiles' cache lifetime", () => {
  const delay = frameRecheckDelayMs("librewxr");
  assert.equal(delay, 320_000);
  assert.ok(delay > LIBREWXR_TILE_CACHE_SECONDS * 1000, "a recheck inside the cache lifetime can be answered by the same stale copy");
  // Well inside the 10-minute refresh cycle, or the next frame would arrive first.
  assert.ok(delay < 10 * 60 * 1000);
  for (const source of RADAR_SOURCE_VALUES.filter((s) => s !== "librewxr")) {
    assert.equal(frameRecheckDelayMs(source), null, source);
  }
  for (const name of ["constructor", "__proto__", "", undefined]) {
    assert.equal(frameRecheckDelayMs(name), null, String(name));
  }
});

test("client: the layer swaps a revalidated tile's element in, and never sets the old element's src", () => {
  const code = masked(LAYER_FILE);
  const start = code.indexOf("revalidateTiles() {");
  assert.ok(start !== -1, "revalidateTiles() not found in RadarTileLayer.js");
  const body = code.slice(start, code.indexOf("\n  },", start));
  assert.match(body, /el\.parentNode\.replaceChild\(fresh, el\)/);
  assert.match(body, /tile\.el = fresh/);
  // Leaflet's load handler stays on the old element: giving it a new src
  // would run _tileReady again (a fade from 0, `tileload`, `load`).
  assert.doesNotMatch(body, /\bel\.src\s*=|el\.setAttribute\(\s*["']src/);
  // A tile gone or replaced while its answer was on the way is left alone.
  assert.match(body, /tile\.el !== el/);
  // Only a new value of the prop triggers it, never the layer's creation.
  assert.match(code, /props\.revalidate != null && props\.revalidate !== prevProps\.revalidate/);
});

test("client: WeatherMap rechecks the newest past frame of the source that needs it, on the LibreWXR layer only", () => {
  const code = masked(MAP_FILE);
  assert.match(code, /const radarRecheckDelayMs = frameRecheckDelayMs\(radarIndexSource\);/);
  assert.match(
    code,
    /setTimeout\(\(\) => setRadarRecheckPath\(newestPastPath\), radarRecheckDelayMs\)/,
    "the recheck must be timed from the arrival of the new newest past frame",
  );
  assert.match(code, /return \(\) => clearTimeout\(timer\);/);
  const layers = [...code.matchAll(/<RadarTileLayer(?=[\s/>])/g)].map((m) =>
    code.slice(m.index, code.indexOf("/>", m.index) + 2));
  assert.equal(layers.length, 2);
  assert.doesNotMatch(layers[0], /\brevalidate=/, "the RainViewer layer needs no recheck");
  assert.match(layers[1], /revalidate=\{path === radarRecheckPath \? path : undefined\}/);
});
