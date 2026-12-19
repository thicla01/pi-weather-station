// Tests for the style check of the Mapbox tile proxy (server/proxyCtrl.js,
// GET /api/tiles/:style/:z/:x/:y).
//
// History (2026-12): the check was
// `ALLOWED_STYLES.includes(style) || CUSTOM_STYLES[style]`, and CUSTOM_STYLES
// is a plain object, so the names every object inherits (`constructor`,
// `__proto__`, `toString`…) passed it. The proxy then asked Mapbox, with the
// owner's token, for `/styles/v1/function Object() { [native code] }/tiles/…`
// and answered 500. The served styles are now a Map, and the URL is built from
// the Map's value, never from the request's text.
//
// The handler is called with a hand-built req / res (not the Express route or
// its rate limiter). No call leaves the machine: axios.get is mocked, and the
// settings come from a throwaway settings.json in the OS temp dir.
// Run: `npm test`.

const { test, mock } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const axios = require("axios").default;
const { __test: { setSettingsPathForTest } } = require("../server/settingsCtrl");
const { mapTile, MAP_STYLE_NAMES } = require("../server/proxyCtrl");

const TEST_KEY = "pk.test-key-not-a-real-one";
const TILE = { z: "3", x: "2", y: "1" };

/**
 * Call the tile handler once, Mapbox answering with a PNG.
 *
 * @param {String} style the `:style` path segment
 * @param {Object} [coords] the `:z/:x/:y` path segments
 * @returns {Promise<{status: number, body: *, urls: Array<String>}>} what the
 *   handler sent, and the URLs it asked Mapbox for
 */
async function requestTile(style, coords = TILE) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "map-tile-styles-"));
  const file = path.join(dir, "settings.json");
  fs.writeFileSync(file, JSON.stringify({ mapApiKey: TEST_KEY }));
  const previous = setSettingsPathForTest(file);
  const urls = [];
  const getMock = mock.method(axios, "get", async (url) => {
    urls.push(url);
    return { headers: { "content-type": "image/png" }, data: Buffer.from("png") };
  });
  try {
    const sent = { status: null, body: undefined };
    const res = {
      setHeader: () => {},
      status: (s) => { sent.status = s; return res; },
      json: (b) => { sent.body = b; return res; },
      send: (b) => { sent.body = b; return res; },
      end: () => res,
    };
    await mapTile({ params: { style, ...coords } }, res);
    return { ...sent, urls };
  } finally {
    getMock.mock.restore();
    setSettingsPathForTest(previous);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("the served styles are the six Mapbox ones and the custom light style", () => {
  assert.deepEqual([...MAP_STYLE_NAMES].sort(), [
    "custom-light", "dark-v10", "dark-v11", "light-v10", "light-v11", "navigation-day-v1", "streets-v12",
  ]);
  assert.ok(Object.isFrozen(MAP_STYLE_NAMES), "the list is shared with the response-time table");
});

test("a Mapbox style is fetched from mapbox/<style>, without a tile size", async () => {
  const { status, urls } = await requestTile("dark-v11");
  assert.equal(status, 200);
  assert.deepEqual(urls, [`https://api.mapbox.com/styles/v1/mapbox/dark-v11/tiles/3/2/1?access_token=${TEST_KEY}`]);
});

test("the custom style is fetched from its own account path, with the 256 tile size", async () => {
  const { status, urls } = await requestTile("custom-light");
  assert.equal(status, 200);
  assert.equal(urls.length, 1);
  assert.match(urls[0], /^https:\/\/api\.mapbox\.com\/styles\/v1\/[a-z0-9]+\/[a-z0-9]+\/tiles\/256\/3\/2\/1\?access_token=/);
  assert.ok(!urls[0].includes("/mapbox/"), urls[0]);
});

test("every served style makes exactly one request to api.mapbox.com", async () => {
  for (const style of MAP_STYLE_NAMES) {
    const { status, urls } = await requestTile(style);
    assert.equal(status, 200, style);
    assert.equal(urls.length, 1, style);
    assert.equal(new URL(urls[0]).host, "api.mapbox.com", style);
  }
});

test("a name every object inherits is not a style: 400, and nothing is asked of Mapbox", async () => {
  const inherited = [
    "constructor", "__proto__", "toString", "toLocaleString", "valueOf", "hasOwnProperty",
    "isPrototypeOf", "propertyIsEnumerable", "__defineGetter__", "__lookupSetter__",
  ];
  for (const style of inherited) {
    const { status, body, urls } = await requestTile(style);
    assert.equal(status, 400, style);
    assert.equal(body, "Invalid map style", style);
    assert.deepEqual(urls, [], `${style} reached Mapbox`);
  }
});

test("an unknown style, the wrong case and an empty one are refused the same way", async () => {
  for (const style of ["satellite-v9", "Dark-v11", "dark-v11 ", "mapbox/dark-v11", "", undefined]) {
    const { status, urls } = await requestTile(style);
    assert.equal(status, 400, JSON.stringify(style));
    assert.deepEqual(urls, [], JSON.stringify(style));
  }
});

test("a served style with coordinates that are not numbers is refused before Mapbox", async () => {
  const { status, body, urls } = await requestTile("dark-v11", { z: "a", x: "2", y: "1" });
  assert.equal(status, 400);
  assert.equal(body, "Invalid tile coordinates");
  assert.deepEqual(urls, []);
});
