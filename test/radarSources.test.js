// Radar sources of the map (client/src/ui/radarSources.js) and the LibreWXR
// frame layer of WeatherMap.
//
// LibreWXR (librewxr.net) serves RainViewer's v2 contract, so the map draws
// it through the same frame window, refresh hold and tile cooldown, as a
// second <RadarTileLayer> element. Two things then have to stay true and
// give no signal when they stop being true:
//   - The two layers share their tile geometry (tile size, zoom offset,
//     native-zoom cap, max zoom, update and buffer options). The LibreWXR
//     element repeats the RainViewer element's props; a change made to one
//     and not the other would give the two sources different zoom
//     behaviour. test/rainViewerTiles.test.js pins the values on the first
//     element; this file pins that every element carries the same ones.
//   - A frame path is appended to a fixed host. framesFromIndex drops any
//     entry whose path does not start with "/", because such a path could
//     move the tile URL to another host.
//
// Source-level where it reads the component, like test/mapAttribution.test.js.
// Run: `npm test`.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  RADAR_SOURCE_VALUES,
  DEFAULT_RADAR_SOURCE,
  ANALYZER_RADAR_SOURCE,
  isFrameRadarSource,
  frameIndexSource,
  frameIndexUrl,
  frameSourceLabel,
  framesFromIndex,
  newestPastFrameMs,
} = require("../client/src/ui/radarSources");
const { RADAR_MAX_ZOOM } = require("../client/src/ui/radarFrameStack");
const { __test: radar } = require("../server/radarAnalyzerCtrl");

const SRC = path.join(__dirname, "..", "client", "src");
const MAP_FILE = path.join(SRC, "components", "WeatherMap", "index.js");
const MAP_CSS = path.join(SRC, "components", "WeatherMap", "styles.css");
const SETTINGS_FILE = path.join(SRC, "components", "ambient", "SettingsPanel", "index.js");
const APP_CONTEXT_FILE = path.join(SRC, "AppContext.js");

/**
 * A source file with its comment lines blanked (same masking as
 * test/mapAttribution.test.js), so prose never passes for code.
 *
 * @param {string} file absolute path
 * @returns {string} comment-masked source
 */
function masked(file) {
  return fs.readFileSync(file, "utf8")
    .replace(/^[ \t]*(?:\/\/|\/\*|\*|\{\/\*).*$/gm, (line) => " ".repeat(line.length));
}

/**
 * Every `<RadarTileLayer … />` element of the map component.
 *
 * @returns {string[]} each element's source text
 */
function radarLayerTags() {
  const code = masked(MAP_FILE);
  return [...code.matchAll(/<RadarTileLayer(?=[\s/>])/g)].map((m) =>
    code.slice(m.index, code.indexOf("/>", m.index) + 2));
}

/**
 * The value of a `prop={…}` in an element's text, as written.
 *
 * @param {string} tag element source
 * @param {string} prop prop name
 * @returns {string|null} the expression between the braces, or null when absent
 */
function propText(tag, prop) {
  const m = new RegExp(`\\b${prop}=\\{\\s*([^}]*?)\\s*\\}`).exec(tag);
  return m ? m[1] : null;
}

test("the setting's values: RainViewer by default, LibreWXR and ECCC as choices", () => {
  assert.deepEqual([...RADAR_SOURCE_VALUES], ["rainviewer", "librewxr", "eccc"]);
  assert.equal(DEFAULT_RADAR_SOURCE, "rainviewer");
  assert.ok(Object.isFrozen(RADAR_SOURCE_VALUES));
});

test("frame sources: RainViewer and LibreWXR, not ECCC, not a name every object inherits", () => {
  assert.equal(isFrameRadarSource("rainviewer"), true);
  assert.equal(isFrameRadarSource("librewxr"), true);
  assert.equal(isFrameRadarSource("eccc"), false);
  for (const name of ["constructor", "__proto__", "toString", "", undefined, null]) {
    assert.equal(isFrameRadarSource(name), false, String(name));
    assert.equal(frameIndexUrl(name), null, String(name));
  }
});

test("the map follows its own index for a frame source and RainViewer's in ECCC mode", () => {
  assert.equal(frameIndexSource("rainviewer"), "rainviewer");
  assert.equal(frameIndexSource("librewxr"), "librewxr");
  assert.equal(frameIndexSource("eccc"), "rainviewer");
  assert.equal(frameIndexSource(undefined), "rainviewer");
  assert.equal(frameIndexUrl("rainviewer"), "https://api.rainviewer.com/public/weather-maps.json");
  assert.equal(frameIndexUrl("librewxr"), "https://api.librewxr.net/public/weather-maps.json");
});

test("the analyzer's source is the one the server reads", () => {
  // The nowcast line's freshness signal follows ANALYZER_RADAR_SOURCE; it
  // must name the host server/radarAnalyzerCtrl.js fetches its tiles from.
  assert.equal(ANALYZER_RADAR_SOURCE, "rainviewer");
  assert.match(radar.rainViewerTileUrl("/v2/radar/abc123", 37, 46), /^https:\/\/tilecache\.rainviewer\.com\//);
});

test("the timeline's source chip names the source of its frames", () => {
  assert.equal(frameSourceLabel("rainviewer"), "RainViewer");
  assert.equal(frameSourceLabel("librewxr"), "LibreWXR");
  assert.equal(frameSourceLabel("eccc"), "RainViewer");
});

test("framesFromIndex: past frames then nowcast frames, each tagged with its kind", () => {
  // The shape of both indexes (LibreWXR's read 2026-12-22: 12 past frames,
  // 6 nowcast frames, paths "/v2/radar/<unix time>").
  const frames = framesFromIndex({
    version: "2.0",
    host: "https://api.librewxr.net",
    radar: {
      past: [{ time: 1797996600, path: "/v2/radar/1797996600" }, { time: 1797997200, path: "/v2/radar/1797997200" }],
      nowcast: [{ time: 1797997800, path: "/v2/radar/1797997800" }],
    },
  });
  assert.deepEqual(frames, [
    { time: 1797996600, path: "/v2/radar/1797996600", kind: "past" },
    { time: 1797997200, path: "/v2/radar/1797997200", kind: "past" },
    { time: 1797997800, path: "/v2/radar/1797997800", kind: "nowcast" },
  ]);
});

test("framesFromIndex: RainViewer's index without nowcast frames ends on its last past frame", () => {
  const frames = framesFromIndex({ radar: { past: [{ time: 10, path: "/v2/radar/abc123" }], nowcast: [] } });
  assert.deepEqual(frames, [{ time: 10, path: "/v2/radar/abc123", kind: "past" }]);
});

test("framesFromIndex: a malformed payload gives no frame, never a throw", () => {
  for (const data of [undefined, null, "", "<html>", 42, [], {}, { radar: null }, { radar: "x" }, { radar: { past: "x", nowcast: 3 } }]) {
    assert.deepEqual(framesFromIndex(data), [], JSON.stringify(data));
  }
});

test("framesFromIndex: an entry whose path could move the tile URL off its host is dropped", () => {
  const frames = framesFromIndex({
    radar: {
      past: [
        { time: 1, path: "@elsewhere.example/v2/radar/1" },
        { time: 2, path: ".elsewhere.example/v2/radar/2" },
        { time: 3, path: "v2/radar/3" },
        { time: 4, path: "" },
        { time: 5 },
        { time: "6", path: "/v2/radar/6" },
        { time: NaN, path: "/v2/radar/7" },
        null,
        "/v2/radar/8",
        { time: 9, path: "/v2/radar/9" },
      ],
    },
  });
  assert.deepEqual(frames, [{ time: 9, path: "/v2/radar/9", kind: "past" }]);
  // What the guard is for: the template puts the path right after the host.
  const url = new URL(`https://api.librewxr.net${frames[0].path}/512/7/37/45/2/1_0.webp`);
  assert.equal(url.host, "api.librewxr.net");
  assert.equal(new URL("https://api.librewxr.net@elsewhere.example/v2/radar/1/512/7/37/45/2/1_0.webp").host, "elsewhere.example");
});

test("newestPastFrameMs: the last past frame in ms, forecast frames ignored", () => {
  const frames = framesFromIndex({
    radar: {
      past: [{ time: 100, path: "/a" }, { time: 700, path: "/b" }],
      nowcast: [{ time: 1300, path: "/c" }],
    },
  });
  assert.equal(newestPastFrameMs(frames), 700_000);
  assert.equal(newestPastFrameMs(frames.filter((f) => f.kind === "nowcast")), null);
  assert.equal(newestPastFrameMs([]), null);
  assert.equal(newestPastFrameMs(null), null);
});

test("client: the LibreWXR tile URL has RainViewer's path shape, size and scheme, as WebP, with snow in the rain colours", () => {
  const code = masked(MAP_FILE);
  const libre = /const libreWxrTileUrl = \(path\) => `([^`]*)`;/.exec(code);
  const rain = /const rainViewerTileUrl = \(path\) => `([^`]*)`;/.exec(code);
  assert.ok(libre, "libreWxrTileUrl template not found in WeatherMap/index.js");
  assert.ok(rain, "rainViewerTileUrl template not found in WeatherMap/index.js");
  // `1_0`: smoothed, snow in the rain colours. LibreWXR's snow colours are
  // very pale blues that all but vanish on the default light basemap,
  // streets-v12 (a tile of snow looked nearly empty on 2026-12-23; they
  // read on light-v10 / v11 and on the dark styles, but the rule is the
  // same for every basemap, docs/librewxr-radar.md), and the legend shows
  // the rain colours.
  assert.equal(libre[1], "https://api.librewxr.net${path}/512/{z}/{x}/{y}/2/1_0.webp");
  // Same template but for the host, the snow option and the image format.
  assert.equal(
    libre[1].replace("https://api.librewxr.net", "").replace(/\/1_0\.webp$/, ""),
    rain[1].replace("https://tilecache.rainviewer.com", "").replace(/\/1_1\.png$/, ""),
  );
  // Both hosts are those of the two frame indexes.
  assert.equal(new URL(libre[1].replace("${path}", "/v2/radar/1")).host, new URL(frameIndexUrl("librewxr")).host);
});

test("client: one RainViewer layer and one LibreWXR layer, each with its own url, key and credit", () => {
  const tags = radarLayerTags();
  assert.equal(tags.length, 2, "expected the RainViewer and the LibreWXR <RadarTileLayer> elements");
  const [rain, libre] = tags;
  assert.equal(propText(rain, "url"), "rainViewerTileUrl(path)");
  assert.equal(propText(libre, "url"), "libreWxrTileUrl(path)");
  assert.equal(propText(libre, "attribution"), "LIBREWXR_ATTRIBUTION");
  // A switch of source must build new Leaflet layers, not retarget the
  // other source's: react-leaflet does not move a layer's attribution.
  assert.match(rain, /key=\{`rainviewer-slot-\$\{slot\}`\}/);
  // LibreWXR names a frame after its time, so a forecast frame keeps its
  // path once observed: the key carries the kind, and the layer is rebuilt
  // (tiles asked for again) when its frame turns from forecast to observed.
  assert.match(libre, /key=\{`librewxr-slot-\$\{slot\}\$\{forecastPaths\.has\(path\) \? "-forecast" : ""\}`\}/);
  const credit = /const LIBREWXR_ATTRIBUTION = "([^"]*)";/.exec(masked(MAP_FILE));
  assert.ok(credit, "LIBREWXR_ATTRIBUTION not found in WeatherMap/index.js");
  assert.match(credit[1], /LibreWXR/);
  assert.doesNotMatch(credit[1], /<a\b|href=/, "plain text only: the kiosk has no way back from a link");
});

test("client: the LibreWXR layer has the RainViewer layer's geometry and behaviour, prop for prop", () => {
  const [rain, libre] = radarLayerTags();
  const shared = [
    "tileSize", "zoomOffset", "maxNativeZoom", "maxZoom",
    "updateWhenIdle", "updateWhenZooming", "keepBuffer",
    "opacity", "eventHandlers",
  ];
  for (const prop of shared) {
    const value = propText(rain, prop);
    assert.notEqual(value, null, `${prop} missing on the RainViewer layer`);
    assert.equal(
      (propText(libre, prop) || "").replace(/\s+/g, " "),
      value.replace(/\s+/g, " "),
      `${prop} differs between the two radar layers`,
    );
  }
  // Beyond key, url and credit, the LibreWXR layer adds one prop of its
  // own: `revalidate` (test/radarTileRevalidation.test.js), which has
  // nothing to do with the tile grid or the zoom.
  const names = (tag) => [...tag.matchAll(/\b([A-Za-z]+)=\{/g)].map((m) => m[1]).sort();
  assert.deepEqual(
    names(libre),
    names(rain).filter((n) => n !== "attribution").concat("attribution", "revalidate").sort(),
  );
  // The values test/rainViewerTiles.test.js pins on the first element.
  assert.equal(propText(libre, "tileSize"), "512");
  assert.equal(propText(libre, "zoomOffset"), "-1");
  assert.equal(propText(libre, "maxNativeZoom"), "8");
  assert.equal(Number(propText(libre, "maxZoom")), RADAR_MAX_ZOOM);
});

test("client: the Settings panel offers every radar source, and AppContext takes the list from the module", () => {
  const settings = masked(SETTINGS_FILE);
  for (const value of RADAR_SOURCE_VALUES) {
    assert.match(settings, new RegExp(`\\{ v: "${value}", l: "[^"]+" \\}`), `no "${value}" option in the radar source control`);
  }
  const context = masked(APP_CONTEXT_FILE);
  assert.match(context, /import \{[^}]*\bRADAR_SOURCE_VALUES\b[^}]*\} from "~\/ui\/radarSources";/);
  assert.doesNotMatch(context, /const RADAR_SOURCE_VALUES\s*=/, "a second list in AppContext would drift from ui/radarSources.js");
});

test("client: the legend's scale has LibreWXR's own six colours", () => {
  // LibreWXR's "Universal Blue" at the dBZ of each RainViewer legend token
  // (17, 27, 37, 42, 49, 59), read from src/librewxr/colors/color_table.csv
  // in its repository on 2026-12-22.
  const css = fs.readFileSync(MAP_CSS, "utf8");
  const block = /\.map-wrapper\[data-radar-palette="librewxr"\]\s*\{([^}]*)\}/.exec(css);
  assert.ok(block, "no [data-radar-palette=\"librewxr\"] block in WeatherMap/styles.css");
  const tokens = Object.fromEntries(
    [...block[1].matchAll(/(--rc-tile-\d):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]),
  );
  assert.deepEqual(tokens, {
    "--rc-tile-1": "#0099cc",
    "--rc-tile-2": "#005588",
    "--rc-tile-3": "#ffaa00",
    "--rc-tile-4": "#ff7700",
    "--rc-tile-5": "#ff4400",
    "--rc-tile-6": "#990000",
  });
  // The palette follows the source the map DRAWS, not the setting: while
  // RainViewer stands in for LibreWXR the legend shows RainViewer's colours.
  assert.match(masked(MAP_FILE), /data-radar-palette=\{drawnSource === "librewxr" \? "librewxr" : undefined\}/);
});
