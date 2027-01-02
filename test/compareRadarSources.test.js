// tools/compare-radar-sources.js — the pure parts of the maintainer tool that
// compares RainViewer and LibreWXR at the radar analysis's sampling points.
// No network: the fetches are not exercised here.
const { test } = require("node:test");
const assert = require("node:assert/strict");

const tool = require("../tools/compare-radar-sources");
const { __test: analyzer } = require("../server/radarAnalyzerCtrl");

test("a raw LibreWXR tile is cut at the analyzer's floors: dBZ = floor(grey / 2) - 32", () => {
  // grey → dBZ: 82 → 9, 84 → 10, 85 → 10, 104 → 20, 134 → 35, 154 → 45, 174 → 55.
  const greys = [82, 84, 85, 104, 134, 154, 174];
  const data = Buffer.alloc((greys.length + 1) * 4);
  greys.forEach((g, i) => data.set([g, g, g, 255], i * 4));
  // Last pixel: a grey that would be "extreme", but fully transparent.
  data.set([255, 255, 255, 0], greys.length * 4);
  const tile = tool.rawTileToLevels({ width: greys.length + 1, height: 1, data });
  assert.deepEqual([...tile.levels], [0, 1, 1, 2, 3, 5, 6, 0]);
  assert.equal(tile.width, greys.length + 1);
  assert.equal(tile.height, 1);
  // Same cut as the analyzer's own table.
  assert.equal(tile.levels[3], analyzer.dbzToIntensity(20));
});

test("the sampling points are the analyzer's: centre, 16 × 10 inner, 32 × 10 outer, in km", () => {
  const points = tool.samplingPoints(45.5, -73.57);
  assert.equal(points.filter((p) => p.ring === "inner").length, 1 + 16 * 10);
  assert.equal(points.filter((p) => p.ring === "outer").length, 32 * 10);
  assert.equal(points[0].key, "C@0");
  assert.deepEqual(
    { tileX: points[0].tileX, tileY: points[0].tileY },
    (({ tileX, tileY }) => ({ tileX, tileY }))(analyzer.latLonToTilePixel(45.5, -73.57)),
  );
  const keys = new Set(points.map((p) => `${p.ring}:${p.key}`));
  assert.equal(keys.size, points.length, "every point has its own key");
  assert.ok(keys.has("inner:N@50") && keys.has("outer:SSW@70") && keys.has("outer:N@100"));
  for (const p of points) {
    assert.ok(p.pixelX >= 0 && p.pixelX < analyzer.TILE_SIZE && p.pixelY >= 0 && p.pixelY < analyzer.TILE_SIZE);
  }
});

test("compareSamples counts, per ring, what each source lights alone and together", () => {
  const points = [
    { ring: "inner", key: "C@0" }, { ring: "inner", key: "N@5" }, { ring: "inner", key: "N@10" },
    { ring: "outer", key: "SSW@70" }, { ring: "outer", key: "N@55" },
  ];
  const result = tool.compareSamples(points, [0, 2, 3, 2, 0], [0, 2, 1, 0, 4]);
  assert.deepEqual(result.inner, {
    points: 3, rvLit: 2, lwLit: 2, both: 2, sameLevel: 1, rvMax: 3, lwMax: 2, rvOnly: [], lwOnly: [],
    rvTier: "yellow", lwTier: "yellow",
  });
  // One lit point does not colour a ring: the second-highest sample decides.
  assert.deepEqual(result.outer, {
    points: 2, rvLit: 1, lwLit: 1, both: 0, sameLevel: 0, rvMax: 2, lwMax: 4,
    rvOnly: [["SSW@70", 2]], lwOnly: [["N@55", 4]],
    rvTier: "calm", lwTier: "calm",
  });
});

test("a ring's tier is the analyzer's: RISK_LEVELS of the second-highest level", () => {
  const points = ["a", "b", "c", "d"].map((key) => ({ ring: "inner", key }));
  const tiers = (rv, lw) => {
    const { inner } = tool.compareSamples(points, rv, lw);
    return [inner.rvTier, inner.lwTier];
  };
  assert.equal(analyzer.TIER_HYSTERESIS_N, 2);
  assert.deepEqual(tiers([6, 0, 0, 0], [0, 0, 0, 0]), ["calm", "calm"]);
  assert.deepEqual(tiers([6, 1, 0, 0], [4, 4, 0, 0]), ["yellow", "orange"]);
  assert.deepEqual(tiers([5, 6, 1, 0], [3, 3, 3, 3]), ["red", "yellow"]);
});

test("summarize ranks the points that disagree most often, and counts a frame once", () => {
  const ring = (over = {}) => ({
    points: 1, rvLit: 0, lwLit: 0, both: 0, sameLevel: 0, rvMax: 0, lwMax: 0, rvOnly: [], lwOnly: [],
    rvTier: "calm", lwTier: "calm", ...over,
  });
  const rows = [
    { point: "a", frame: 100, inner: ring(), outer: ring({ rvOnly: [["SSW@70", 1]] }) },
    // Frame 100 read again by a later run: only this row counts.
    { point: "a", frame: 100, inner: ring(), outer: ring({ rvOnly: [["SSW@70", 2]] }) },
    { point: "a", frame: 700, inner: ring({ both: 1 }), outer: ring({ rvOnly: [["SSW@70", 5], ["S@60", 1]], rvTier: "yellow" }) },
    { point: "a", frame: 1300, inner: ring(), outer: ring({ rvOnly: [["S@60", 1]], lwOnly: [["N@55", 1]] }) },
    { point: "a", frame: 1900, error: "timeout of 10000ms exceeded", source: "librewxr-tile" },
    { point: "b", error: "timeout of 10000ms exceeded", source: "librewxr-index" },
  ];
  const { a, b } = tool.summarize(rows);
  assert.equal(a.rows, 3);
  assert.equal(a.first, 100);
  assert.equal(a.last, 1300);
  assert.deepEqual(a.errors, { "librewxr-tile": 1 });
  assert.deepEqual(
    (({ bothClear, bothLit, rvOnlyRows, lwOnlyRows, mixedRows }) => ({ bothClear, bothLit, rvOnlyRows, lwOnlyRows, mixedRows }))(a.rings.inner),
    { bothClear: 2, bothLit: 1, rvOnlyRows: 0, lwOnlyRows: 0, mixedRows: 0 },
  );
  assert.deepEqual(
    (({ bothClear, bothLit, rvOnlyRows, lwOnlyRows, mixedRows }) => ({ bothClear, bothLit, rvOnlyRows, lwOnlyRows, mixedRows }))(a.rings.outer),
    { bothClear: 0, bothLit: 0, rvOnlyRows: 2, lwOnlyRows: 0, mixedRows: 1 },
  );
  assert.deepEqual(a.rings.outer.rvOnlyTop, [
    { key: "SSW@70", rows: 2, max: 5 },
    { key: "S@60", rows: 2, max: 1 },
  ]);
  assert.deepEqual(a.rings.outer.lwOnlyTop, [{ key: "N@55", rows: 1, max: 1 }]);
  assert.deepEqual(a.rings.inner.tiers, { "calm/calm": 3 });
  assert.deepEqual(a.rings.outer.tiers, { "calm/calm": 2, "yellow/calm": 1 });
  assert.equal(b.rows, 0);
  assert.deepEqual(b.errors, { "librewxr-index": 1 });
});

test("parseArgs: defaults, named points, and refusals", () => {
  assert.deepEqual(tool.parseArgs([]), {
    points: [{ name: "montreal", lat: 45.5, lon: -73.57 }], frames: 1, out: null, until: null, report: null,
  });
  const opts = tool.parseArgs(["--point", "ottawa:45.42,-75.70", "--frames", "3", "--out", "x.jsonl", "--until", "2027-01-10"]);
  assert.deepEqual(opts.points, [{ name: "ottawa", lat: 45.42, lon: -75.7 }]);
  assert.equal(opts.frames, 3);
  assert.equal(opts.out, "x.jsonl");
  assert.equal(opts.until, "2027-01-10");
  assert.throws(() => tool.parseArgs(["--point", "45.42,-75.70"]), /name:lat,lon/);
  assert.throws(() => tool.parseArgs(["--point", "pole:89,0"]), /out of range/);
  assert.throws(() => tool.parseArgs(["--frames", "0"]), /1 to 12/);
  assert.throws(() => tool.parseArgs(["--until", "tomorrow"]), /YYYY-MM-DD/);
  assert.throws(() => tool.parseArgs(["--out"]), /needs a value/);
  assert.throws(() => tool.parseArgs(["--watch"]), /unknown option/);
});

test("localDay is the local calendar day, which --until is compared with", () => {
  assert.equal(tool.localDay(new Date(2027, 0, 9, 23, 59)), "2027-01-09");
  assert.equal(tool.localDay(new Date(2027, 0, 10, 0, 0)), "2027-01-10");
});
