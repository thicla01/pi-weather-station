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
  snowSchemeFromIndex,
} = require("../client/src/ui/radarSources");
const { RADAR_MAX_ZOOM } = require("../client/src/ui/radarFrameStack");
const { __test: radar } = require("../server/radarAnalyzerCtrl");

const SRC = path.join(__dirname, "..", "client", "src");
const MAP_FILE = path.join(SRC, "components", "WeatherMap", "index.js");
const MAP_CSS = path.join(SRC, "components", "WeatherMap", "styles.css");
const SETTINGS_FILE = path.join(SRC, "components", "ambient", "SettingsPanel", "index.js");
const APP_CONTEXT_FILE = path.join(SRC, "AppContext.js");
const LEGEND_FILE = path.join(SRC, "components", "WeatherMap", "RadarLegend.js");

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

test("client: the LibreWXR tile URL has RainViewer's path shape and size, as WebP, in one of two forms", () => {
  const code = masked(MAP_FILE);
  const libre = /const libreWxrTileUrl = \(path, snowScheme\) => \(snowScheme == null\s*\? `([^`]*)`\s*: `([^`]*)`\);/.exec(code);
  const rain = /const rainViewerTileUrl = \(path\) => `([^`]*)`;/.exec(code);
  assert.ok(libre, "libreWxrTileUrl (two templates on `snowScheme == null`) not found in WeatherMap/index.js");
  assert.ok(rain, "rainViewerTileUrl template not found in WeatherMap/index.js");
  const [, plain, withSnow] = libre;
  // Without the snow scheme: scheme 2, `1_0` (smoothed, snow in the rain
  // colours). Scheme 2's own snow colours are very pale blues that all but
  // vanish on the default light basemap, streets-v12 (a tile of snow
  // looked nearly empty on 2026-12-23), docs/librewxr-radar.md.
  assert.equal(plain, "https://api.librewxr.net${path}/512/{z}/{x}/{y}/2/1_0.webp");
  // With it: the number the index gave, `1_1` (smoothed, snow in that
  // scheme's own ramp). The number is never written in the code.
  assert.equal(withSnow, "https://api.librewxr.net${path}/512/{z}/{x}/{y}/${snowScheme}/1_1.webp");
  assert.doesNotMatch(code, /\/15\/1_1|\/1[0-9]\/1_[01]\.webp/, "a scheme number written in the code would outlive the instance's numbering");
  // Same template as RainViewer's but for the host, the scheme, the snow
  // option and the image format.
  const shape = (template) => template
    .replace(/^https:\/\/[^/$]+/, "")
    .replace(/\/(?:2|\$\{snowScheme\})\/1_[01]\.(?:webp|png)$/, "");
  assert.equal(shape(plain), shape(rain[1]));
  assert.equal(shape(withSnow), shape(rain[1]));
  assert.equal(shape(plain), "${path}/512/{z}/{x}/{y}");
  // Both hosts are those of the two frame indexes.
  for (const template of [plain, withSnow]) {
    assert.equal(new URL(template.replace("${path}", "/v2/radar/1").replace("${snowScheme}", "15")).host, new URL(frameIndexUrl("librewxr")).host);
  }
});

test("snowSchemeFromIndex: the number listed under the scheme's exact name, for LibreWXR only", () => {
  // The public instance's list as read on 2026-12-28 (ids 0 to 14), then
  // with the scheme as LibreWXR's `main` numbers it.
  const today = [
    { id: 0, name: "Black and White" }, { id: 2, name: "Universal Blue" }, { id: 14, name: "Windy" },
  ];
  const index = (colorSchemes) => ({ radar: { past: [], nowcast: [], colorSchemes } });
  assert.equal(snowSchemeFromIndex("librewxr", index(today)), null);
  assert.equal(snowSchemeFromIndex("librewxr", index([...today, { id: 15, name: "Universal Blue: Enhanced Snow" }])), 15);
  // By name: another instance may number it otherwise, and list it anywhere.
  assert.equal(snowSchemeFromIndex("librewxr", index([{ id: 3, name: "Universal Blue: Enhanced Snow" }, ...today])), 3);
  assert.equal(snowSchemeFromIndex("librewxr", index([{ id: 0, name: "Universal Blue: Enhanced Snow" }])), 0);
  // The exact name only: the plain scheme, a renamed one and another case are not it.
  for (const name of ["Universal Blue", "Universal Blue (Violet Snow)", "universal blue: enhanced snow", "Universal Blue: Enhanced Snow "]) {
    assert.equal(snowSchemeFromIndex("librewxr", index([{ id: 15, name }])), null, name);
  }
  // No other source has a snow scheme, whatever its index says.
  const offered = index([{ id: 15, name: "Universal Blue: Enhanced Snow" }]);
  for (const source of ["rainviewer", "eccc", "", undefined, "constructor", "__proto__"]) {
    assert.equal(snowSchemeFromIndex(source, offered), null, String(source));
  }
});

test("snowSchemeFromIndex: the number goes into a URL, so only a whole number from 0 to 254 passes", () => {
  const withId = (id) => ({ radar: { colorSchemes: [{ id, name: "Universal Blue: Enhanced Snow" }] } });
  for (const id of [0, 1, 15, 254]) assert.equal(snowSchemeFromIndex("librewxr", withId(id)), id);
  // 255 is the raw (greyscale dBZ) mode, not a colour scheme.
  for (const id of [255, 256, -1, 15.5, NaN, Infinity, "15", "15/../x", null, undefined, true, [15], { id: 15 }]) {
    assert.equal(snowSchemeFromIndex("librewxr", withId(id)), null, JSON.stringify(id) ?? String(id));
  }
  // The first entry with the name decides: a bad number is not skipped for a later entry.
  assert.equal(snowSchemeFromIndex("librewxr", { radar: { colorSchemes: [
    { id: "15", name: "Universal Blue: Enhanced Snow" },
    { id: 9, name: "Universal Blue: Enhanced Snow" },
  ] } }), null);
});

test("snowSchemeFromIndex: a missing or malformed list offers nothing", () => {
  for (const data of [
    null, undefined, "", 42, [], {}, { radar: null }, { radar: [] }, { radar: {} },
    { radar: { colorSchemes: null } }, { radar: { colorSchemes: {} } }, { radar: { colorSchemes: "Universal Blue: Enhanced Snow" } },
    { radar: { colorSchemes: [null, undefined, 15, "Universal Blue: Enhanced Snow", [], {}] } },
    { colorSchemes: [{ id: 15, name: "Universal Blue: Enhanced Snow" }] },
  ]) {
    assert.equal(snowSchemeFromIndex("librewxr", data), null, JSON.stringify(data) ?? String(data));
  }
});

test("client: the snow scheme is read with the drawn source's own index and kept with its frame list", () => {
  const code = masked(MAP_FILE);
  // Read where the index is read, by the module's rule, from the payload itself.
  assert.match(code, /function getFrameIndex\(source\) \{\s*return axios\.get\(frameIndexUrl\(source\), \{ timeout: FRAME_INDEX_TIMEOUT_MS \}\)\.then\(\(res\) => \(\{\s*frames: framesFromIndex\(res\.data\),\s*snowScheme: snowSchemeFromIndex\(source, res\.data\),\s*\}\)\);\s*\}/);
  // Stored in the same object as the frames: at a switch of source or a
  // stand-in the list is dropped, and the scheme with it.
  assert.match(code, /setRadarFrameIndex\(\{ source: radarIndexSource, frames, snowScheme \}\);/);
  assert.equal(code.match(/setRadarFrameIndex\(/g).length, 1, "one writer of the frame list");
  assert.match(code, /const radarSnowScheme = radarFrameIndex && radarFrameIndex\.source === radarIndexSource\s*\? radarFrameIndex\.snowScheme\s*: null;/);
  // The legend's snow scale follows what the tiles are drawn in.
  assert.match(code, /const legendSnowScale = radarSnowScheme != null;/);
  assert.match(code, /snowScale=\{legendSnowScale\}/);
});

test("client: one RainViewer layer and one LibreWXR layer, each with its own url, key and credit", () => {
  const tags = radarLayerTags();
  assert.equal(tags.length, 2, "expected the RainViewer and the LibreWXR <RadarTileLayer> elements");
  const [rain, libre] = tags;
  assert.equal(propText(rain, "url"), "rainViewerTileUrl(path)");
  assert.equal(propText(libre, "url"), "libreWxrTileUrl(path, radarSnowScheme)");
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

test("client: the legend has a snow bar in the snow scheme's own colours, shown only while the tiles are drawn in it", () => {
  // The snow ramp of LibreWXR's "Universal Blue: Enhanced Snow", its six
  // 5 dBZ steps from 10 to 35 dBZ (where most snow echoes are), read from
  // src/librewxr/colors/color_table.csv on its `main` on 2026-12-28. Not
  // the rain bar's levels: at 49 and 59 dBZ the ramp's colours are ones
  // snow hardly reaches, and they vanish on the night cards. Its rain
  // rows equal scheme 2's, so the six rain tokens above hold for it too.
  const css = fs.readFileSync(MAP_CSS, "utf8");
  const block = /\.map-wrapper\[data-radar-palette="librewxr"\]\s*\{([^}]*)\}/.exec(css);
  assert.ok(block);
  const tokens = Object.fromEntries(
    [...block[1].matchAll(/(--rc-snow-\d):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]),
  );
  assert.deepEqual(tokens, {
    "--rc-snow-1": "#c9b8ff",
    "--rc-snow-2": "#b39dff",
    "--rc-snow-3": "#9d82fb",
    "--rc-snow-4": "#8a69f0",
    "--rc-snow-5": "#7a50e0",
    "--rc-snow-6": "#6b3acd",
  });
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (let i = 1; i <= 6; i += 1) {
    assert.match(plain, new RegExp(`\\.precip-scale-snow \\.t${i} \\{ background: var\\(--rc-snow-${i}\\); \\}`));
  }
  // Declared after the rain bar's rules: equal specificity, the later wins.
  assert.ok(plain.indexOf(".precip-scale-snow .t1") > plain.indexOf(".precip-scale .t6"));

  const legend = masked(LEGEND_FILE);
  // One conditional: the two named bars with it, the one unnamed bar without.
  assert.match(legend, /\{snowScale \? \(\s*<div className=\{styles\.precipRows\}>/);
  assert.equal(legend.match(/<SnowScale \/>/g).length, 1, "the snow bar is in the sections only, not in the chip or the mobile strip");
  assert.match(legend, /t\("radar\.legendRain"\)/);
  assert.match(legend, /t\("radar\.legendSnow"\)/);
  assert.match(legend, /snowScale: PropTypes\.bool,/);
  for (const lang of ["en", "fr", "es"]) {
    const { radar } = JSON.parse(fs.readFileSync(path.join(SRC, "i18n", "locales", `${lang}.json`), "utf8"));
    assert.ok(radar.legendRain && radar.legendSnow, `${lang}: legendRain and legendSnow`);
    assert.notEqual(radar.legendRain, radar.legendSnow);
  }
});
