// Tests for the response-time table (server/responseTimer.js): what a request
// is filed under, and that a client cannot add rows to it.
//
// History (2026-12): the key was the request path with the tile coordinates
// collapsed, so `GET /api/tiles/<anything>/1/2/3` made a permanent row out of
// every distinct `<anything>`, and a 429 from the tile limiter was recorded
// like any other answer. 3 000 such requests left 3 000 rows; nothing bounded
// the table on an ALLOW_REMOTE install. The key is now the pattern of the
// route that handled the request, so the table can't outgrow the route table.
//
// Each test mounts the real middleware in a real Express app and sends real
// HTTP requests to it on a loopback port. Nothing leaves the machine. The
// table is module state, so every test starts by emptying it.
// Run: `npm test`.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
  responseTimerMiddleware, getResponseTimeStats, keepParamValues,
  __test: { resetForTest },
} = require("../server/responseTimer");

const TILE_ROUTE = "/api/tiles/:style/:z/:x/:y";

/**
 * Start `app` on a loopback port, hand `fn` a GET helper, then close.
 *
 * @param {Object} app Express app
 * @param {Function} fn async (get) => *, where `get(path)` resolves to the
 *   response's status code
 * @returns {Promise<*>} whatever `fn` resolves to
 */
async function withServer(app, fn) {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const { port } = server.address();
  const get = (requestPath) => new Promise((resolve, reject) => {
    http.get({ host: "127.0.0.1", port, path: requestPath, agent: false }, (res) => {
      res.resume();
      res.on("end", () => resolve(res.statusCode));
    }).on("error", reject);
  });
  try {
    return await fn(get);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

/**
 * An app with the middleware under test and a tile route shaped like the
 * server's: any style matches the route, the handler refuses it with a 400.
 *
 * @param {Array<Function>} [routeMiddlewares] run inside the tile route,
 *   before its handler
 * @returns {Object} Express app
 */
function tileApp(routeMiddlewares = []) {
  const app = express();
  app.use(responseTimerMiddleware);
  app.get(TILE_ROUTE, ...routeMiddlewares, (req, res) => res.status(400).json("Invalid map style"));
  return app;
}

const endpoints = () => getResponseTimeStats().map((row) => row.endpoint).sort();
const rowFor = (endpoint) => getResponseTimeStats().find((row) => row.endpoint === endpoint);

test("distinct values of a route param are one row, not one each", async () => {
  resetForTest();
  await withServer(tileApp(), async (get) => {
    for (let i = 0; i < 50; i++) assert.equal(await get(`/api/tiles/probe-${i}/1/2/3`), 400);
    // A tail that is not numbers: the old coordinate regex left it in the key.
    for (let i = 0; i < 10; i++) assert.equal(await get(`/api/tiles/a/b/c/tail-${i}`), 400);
  });
  assert.deepEqual(endpoints(), [TILE_ROUTE]);
  assert.equal(rowFor(TILE_ROUTE).count, 60);
});

test("a rate limiter's 429 is recorded, under the same row", async () => {
  resetForTest();
  const limiter = rateLimit({ windowMs: 60_000, max: 2, standardHeaders: true, legacyHeaders: false, message: "Too many requests" });
  const statuses = [];
  await withServer(tileApp([limiter]), async (get) => {
    for (let i = 0; i < 6; i++) statuses.push(await get(`/api/tiles/limited-${i}/1/2/3`));
  });
  assert.deepEqual(statuses, [400, 400, 429, 429, 429, 429]);
  assert.deepEqual(endpoints(), [TILE_ROUTE]);
  assert.equal(rowFor(TILE_ROUTE).count, 6);
});

test("a kept param gets one row per listed value, and nothing else gets one", async () => {
  resetForTest();
  keepParamValues("style", ["dark-v11", "streets-v12"]);
  await withServer(tileApp(), async (get) => {
    await get("/api/tiles/dark-v11/3/2/1");
    await get("/api/tiles/dark-v11/4/5/6");
    await get("/api/tiles/streets-v12/3/2/1");
    // Not listed: the wrong case, a prefix, and names every object has.
    for (const style of ["Dark-v11", "dark-v1", "dark-v11x", "constructor", "__proto__", "toString", "hasOwnProperty"]) {
      await get(`/api/tiles/${style}/3/2/1`);
    }
  });
  assert.deepEqual(endpoints(), [
    TILE_ROUTE,
    "/api/tiles/dark-v11/:z/:x/:y",
    "/api/tiles/streets-v12/:z/:x/:y",
  ]);
  assert.equal(rowFor("/api/tiles/dark-v11/:z/:x/:y").count, 2);
  assert.equal(rowFor("/api/tiles/streets-v12/:z/:x/:y").count, 1);
  assert.equal(rowFor(TILE_ROUTE).count, 7);
});

test("only the listed param is kept: the coordinates stay placeholders", async () => {
  resetForTest();
  keepParamValues("style", ["dark-v11"]);
  await withServer(tileApp(), async (get) => {
    for (let z = 0; z < 5; z++) await get(`/api/tiles/dark-v11/${z}/${z + 1}/${z + 2}`);
  });
  assert.deepEqual(endpoints(), ["/api/tiles/dark-v11/:z/:x/:y"]);
});

test("every spelling Express accepts for a route is the same row", async () => {
  resetForTest();
  const app = express();
  app.use(responseTimerMiddleware);
  app.get("/api/health", (req, res) => res.json({ ok: true }));
  await withServer(app, async (get) => {
    for (const spelling of ["/api/health", "/API/Health", "/api/HEALTH", "/api/health/", "/api/health?x=1", "/api/health/?y=2"]) {
      assert.equal(await get(spelling), 200, spelling);
    }
  });
  assert.deepEqual(endpoints(), ["/api/health"]);
  assert.equal(rowFor("/api/health").count, 6);
});

test("a URL no route handled leaves no row, whatever the answer", async () => {
  resetForTest();
  const app = express();
  app.use(responseTimerMiddleware);
  // A middleware that answers by itself, as a gate mounted with app.use would.
  app.use("/gated", (req, res) => res.status(403).json("no"));
  app.get("/api/health", (req, res) => res.json({ ok: true }));
  await withServer(app, async (get) => {
    for (let i = 0; i < 20; i++) assert.equal(await get(`/scan-${i}`), 404);
    for (let i = 0; i < 20; i++) assert.equal(await get(`/gated/scan-${i}`), 403);
  });
  assert.deepEqual(endpoints(), []);
});

test("a route that answers 404 is not timed", async () => {
  resetForTest();
  const app = express();
  app.use(responseTimerMiddleware);
  app.get("/settings", (req, res) => res.status(404).json("settings.json not found!"));
  await withServer(app, async (get) => {
    assert.equal(await get("/settings"), 404);
  });
  assert.deepEqual(endpoints(), []);
});

test("an error handed to the error handler is still filed under its route", async () => {
  resetForTest();
  keepParamValues("style", ["dark-v11"]);
  const app = express();
  app.use(responseTimerMiddleware);
  app.get(TILE_ROUTE, (req, res, next) => next(new Error("boom")));
  // eslint-disable-next-line no-unused-vars -- Express tells an error handler by its four arguments
  app.use((err, req, res, next) => res.status(500).end());
  await withServer(app, async (get) => {
    assert.equal(await get("/api/tiles/dark-v11/3/2/1"), 500);
    assert.equal(await get("/api/tiles/whatever/3/2/1"), 500);
  });
  // By then Express has handed the request to the error handler's layer, which
  // has no params: the style is no longer known, so both land in the route's
  // own row. What matters is that neither adds one.
  assert.deepEqual(endpoints(), [TILE_ROUTE]);
  assert.equal(rowFor(TILE_ROUTE).count, 2);
});

test("a row reports count, average, min and max, busiest first", async () => {
  resetForTest();
  const app = express();
  app.use(responseTimerMiddleware);
  app.get("/api/a", (req, res) => res.json(1));
  app.get("/api/b", (req, res) => res.json(2));
  await withServer(app, async (get) => {
    await get("/api/a");
    await get("/api/b");
    await get("/api/b");
    await get("/api/b");
  });
  const rows = getResponseTimeStats();
  assert.deepEqual(rows.map((row) => [row.endpoint, row.count]), [["/api/b", 3], ["/api/a", 1]]);
  for (const row of rows) {
    assert.deepEqual(Object.keys(row).sort(), ["avgMs", "count", "endpoint", "maxMs", "minMs"]);
    for (const field of ["avgMs", "minMs", "maxMs"]) {
      assert.ok(Number.isInteger(row[field]) && row[field] >= 0, `${row.endpoint}.${field} = ${row[field]}`);
    }
    assert.ok(row.minMs <= row.avgMs && row.avgMs <= row.maxMs, JSON.stringify(row));
  }
});

test("server/index.js lists the served map styles before it mounts the middleware", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "server", "index.js"), "utf8");
  const keep = source.indexOf('keepParamValues("style", MAP_STYLE_NAMES);');
  const mount = source.indexOf("app.use(responseTimerMiddleware);");
  assert.ok(keep !== -1, "index.js no longer lists the map styles for the response-time table");
  assert.ok(mount !== -1, "index.js no longer mounts responseTimerMiddleware");
  assert.ok(keep < mount, "the styles must be listed before the middleware is mounted");
});
