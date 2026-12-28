// Tests for the limiters of remote peers (server/remoteLimiter.js) and for
// their place in server/index.js: one in front of `GET /settings` and
// `GET /api/cert.pem`, one BEFORE the locality gate of every localhost-only
// route.
//
// History (2026-12): those routes had no limiter. The two reads answered a
// remote client as often as it asked, and a remote request to a gated route,
// refused every time, cost one `server.log` line each with nothing to bound
// their number.
//
// A limiter is built here as server/index.js builds it,
// `rateLimit(remoteLimiterOptions(isLocal, max))`, and mounted in a real
// Express app that receives real HTTP requests on a loopback port. Every such
// request arrives from 127.0.0.1, which the server's own locality test calls
// local, so each test passes a locality test of its own. What server/index.js
// passes and where it puts the limiters is pinned on its source at the end.
// Nothing leaves the machine. Run: `npm test`.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
  remoteLimiterOptions, REMOTE_LIMIT_WINDOW_MS, REMOTE_READ_LIMIT_MAX, GATE_LIMIT_MAX,
} = require("../server/remoteLimiter");
const { socketPeerKeyGenerator } = require("../server/rateLimitKey");

const REMOTE = () => false;
const LOCAL = () => true;
const EXTRA = 40;

/**
 * Start `app` on a loopback port, hand `fn` a request helper, then close.
 *
 * @param {Object} app Express app
 * @param {Function} fn async (send) => *, where `send(method, path, headers)`
 *   resolves to `{ status, body, headers }`
 * @returns {Promise<*>} whatever `fn` resolves to
 */
async function withServer(app, fn) {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const { port } = server.address();
  const send = (method, requestPath, headers = {}) => new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: requestPath, method, headers, agent: false }, (res) => {
      let body = "";
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => resolve({ status: res.statusCode, body, headers: res.headers }));
    });
    req.on("error", reject);
    req.end();
  });
  try {
    return await fn(send);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

/**
 * Send `count` requests one after the other and tally the statuses.
 *
 * @param {Function} send the helper `withServer` hands out
 * @param {number} count how many requests
 * @param {string} method HTTP method
 * @param {string} requestPath path to ask for
 * @param {Object} [headers] request headers
 * @returns {Promise<Object>} status → number of answers
 */
async function tally(send, count, method, requestPath, headers) {
  const statuses = {};
  for (let i = 0; i < count; i++) {
    const { status } = await send(method, requestPath, headers);
    statuses[status] = (statuses[status] || 0) + 1;
  }
  return statuses;
}

/**
 * A stand-in for `localhostOnly`: refuses with a 403 and counts its refusals,
 * as the real gate writes one log line for each.
 *
 * @returns {Function} Express middleware with a `refusals` counter
 */
function countingGate() {
  const gate = (req, res) => {
    gate.refusals += 1;
    res.status(403).json("Settings can only be modified from the Pi itself.");
  };
  gate.refusals = 0;
  return gate;
}

// ── The options ───────────────────────────────────────────────────────────

test("the limits: 120 a minute for the two reads, 60 a minute at the gates", () => {
  assert.equal(REMOTE_LIMIT_WINDOW_MS, 60_000);
  assert.equal(REMOTE_READ_LIMIT_MAX, 120);
  assert.equal(GATE_LIMIT_MAX, 60);
});

test("the options: the given limit per minute, keyed on the socket peer", () => {
  for (const max of [REMOTE_READ_LIMIT_MAX, GATE_LIMIT_MAX]) {
    const options = remoteLimiterOptions(REMOTE, max);
    assert.equal(options.max, max);
    assert.equal(options.windowMs, REMOTE_LIMIT_WINDOW_MS);
    assert.equal(options.keyGenerator, socketPeerKeyGenerator, "the counter must not be keyed on req.ip");
    assert.equal(options.standardHeaders, true);
    assert.equal(options.legacyHeaders, false);
    assert.equal(options.message, "Too many requests");
  }
});

test("the options need the server's locality test and a limit", () => {
  for (const missing of [undefined, null, true, "socketIsLocal", {}]) {
    assert.throws(() => remoteLimiterOptions(missing, GATE_LIMIT_MAX), TypeError, JSON.stringify(missing));
  }
  // express-rate-limit takes a missing `max` for its default and 0 for "block
  // everything": neither may come from a forgotten argument.
  for (const max of [undefined, null, 0, -1, 1.5, "60", Infinity]) {
    assert.throws(() => remoteLimiterOptions(REMOTE, max), TypeError, String(max));
  }
});

test("a request is exempt only when the locality test answers true", () => {
  const req = { socket: { remoteAddress: "192.0.2.10" } };
  assert.equal(remoteLimiterOptions(() => true, GATE_LIMIT_MAX).skip(req), true);
  for (const answer of [false, undefined, null, 1, "true", {}]) {
    assert.equal(remoteLimiterOptions(() => answer, GATE_LIMIT_MAX).skip(req), false, JSON.stringify(answer));
  }
});

test("the locality test is asked about the request itself", () => {
  const seen = [];
  const req = { socket: { remoteAddress: "192.0.2.10" } };
  remoteLimiterOptions((r) => { seen.push(r); return false; }, GATE_LIMIT_MAX).skip(req);
  assert.deepEqual(seen, [req]);
});

// ── Behaviour, in a real Express app ──────────────────────────────────────

test("the local peer is never limited", async () => {
  const limiter = rateLimit(remoteLimiterOptions(LOCAL, GATE_LIMIT_MAX));
  const app = express();
  app.get("/settings", limiter, (req, res) => res.json({ ok: true }));
  await withServer(app, async (send) => {
    assert.deepEqual(await tally(send, 3 * GATE_LIMIT_MAX, "GET", "/settings"), { 200: 3 * GATE_LIMIT_MAX });
  });
});

test("a remote peer gets 120 answers a minute from a read, then 429", async () => {
  const limiter = rateLimit(remoteLimiterOptions(REMOTE, REMOTE_READ_LIMIT_MAX));
  const app = express();
  app.get("/settings", limiter, (req, res) => res.json({ ok: true }));
  await withServer(app, async (send) => {
    assert.deepEqual(
      await tally(send, REMOTE_READ_LIMIT_MAX + EXTRA, "GET", "/settings"),
      { 200: REMOTE_READ_LIMIT_MAX, 429: EXTRA },
    );
    const refused = await send("GET", "/settings");
    assert.equal(refused.status, 429);
    assert.equal(refused.body, "Too many requests");
  });
});

test("before the gate, the limiter bounds the refusals; the handler is never reached", async () => {
  const limiter = rateLimit(remoteLimiterOptions(REMOTE, GATE_LIMIT_MAX));
  const gate = countingGate();
  let handled = 0;
  const app = express();
  app.post("/settings", limiter, gate, (req, res) => { handled += 1; res.json({}); });
  await withServer(app, async (send) => {
    assert.deepEqual(
      await tally(send, GATE_LIMIT_MAX + EXTRA, "POST", "/settings"),
      { 403: GATE_LIMIT_MAX, 429: EXTRA },
    );
  });
  assert.equal(gate.refusals, GATE_LIMIT_MAX, "one log line per refusal, so no more than the limit");
  assert.equal(handled, 0);
});

test("behind the gate, the limiter bounds nothing: that order is the one to avoid", async () => {
  const limiter = rateLimit(remoteLimiterOptions(REMOTE, GATE_LIMIT_MAX));
  const gate = countingGate();
  const app = express();
  app.post("/settings", gate, limiter, (req, res) => res.json({}));
  await withServer(app, async (send) => {
    assert.deepEqual(await tally(send, GATE_LIMIT_MAX + EXTRA, "POST", "/settings"), { 403: GATE_LIMIT_MAX + EXTRA });
  });
  assert.equal(gate.refusals, GATE_LIMIT_MAX + EXTRA);
});

test("refusals at the gates do not use up what the reads may answer", async () => {
  // A remote page posts its map position to a localhost-only route after
  // every move and swallows the 403; its next load still needs GET /settings.
  const gateLimiter = rateLimit(remoteLimiterOptions(REMOTE, GATE_LIMIT_MAX));
  const readLimiter = rateLimit(remoteLimiterOptions(REMOTE, REMOTE_READ_LIMIT_MAX));
  const app = express();
  app.post("/api/kiosk-location", gateLimiter, countingGate());
  app.get("/settings", readLimiter, (req, res) => res.json({ ok: true }));
  await withServer(app, async (send) => {
    assert.deepEqual(
      await tally(send, GATE_LIMIT_MAX + EXTRA, "POST", "/api/kiosk-location"),
      { 403: GATE_LIMIT_MAX, 429: EXTRA },
    );
    assert.deepEqual(
      await tally(send, REMOTE_READ_LIMIT_MAX, "GET", "/settings"),
      { 200: REMOTE_READ_LIMIT_MAX },
    );
  });
});

test("a remote peer at its limit does not slow the local one on the same route", async () => {
  // Locality is the socket peer in the server; a header stands in for it here.
  const isLocal = (req) => req.headers["x-test-peer"] !== "remote";
  const limiter = rateLimit(remoteLimiterOptions(isLocal, GATE_LIMIT_MAX));
  const app = express();
  app.get("/settings", limiter, (req, res) => res.json({ ok: true }));
  await withServer(app, async (send) => {
    const remote = await tally(send, GATE_LIMIT_MAX + EXTRA, "GET", "/settings", { "x-test-peer": "remote" });
    assert.equal(remote[429], EXTRA);
    assert.deepEqual(await tally(send, GATE_LIMIT_MAX + EXTRA, "GET", "/settings"), { 200: GATE_LIMIT_MAX + EXTRA });
    assert.equal((await send("GET", "/settings", { "x-test-peer": "remote" })).status, 429);
  });
});

// ── Where server/index.js puts them ───────────────────────────────────────

const INDEX_SOURCE = fs.readFileSync(path.join(__dirname, "..", "server", "index.js"), "utf8");
const ROUTE_LINES = INDEX_SOURCE.split("\n").filter((line) => /^app\.(get|post|put|patch|delete|all)\(/.test(line));
const GATE = /\b(localhostOnly|debugLocalhostOnly)\b/;

test("server/index.js builds each limiter around the server's locality test, with its own limit", () => {
  // `isLocalRequest` (server/localGate.js): a loopback socket peer AND not a
  // request of another site. The limiters and the gates ask the same test, so
  // what a gate refuses is what the limiter before it counts.
  const expected = {
    remoteReadLimiter: "rateLimit(remoteLimiterOptions(isLocalRequest, REMOTE_READ_LIMIT_MAX))",
    gateLimiter: "rateLimit(remoteLimiterOptions(isLocalRequest, GATE_LIMIT_MAX))",
  };
  for (const [name, call] of Object.entries(expected)) {
    assert.ok(INDEX_SOURCE.includes(`const ${name} = ${call};`), `${name} is not built as ${call}`);
  }
  assert.match(INDEX_SOURCE, /^const socketIsLocal = \(req\) => isLocalhostIp\(req\.socket\?\.remoteAddress\);$/m);
  assert.match(
    INDEX_SOURCE,
    /^const \{ isLocalRequest, localhostOnly, debugLocalhostOnly \} = createLocalGates\(\{ socketIsLocal, logSecurityEvent \}\);$/m,
  );
});

test("every gated route has gateLimiter right before its gate", () => {
  const gated = ROUTE_LINES.filter((line) => GATE.test(line));
  assert.ok(gated.length >= 16, `only ${gated.length} gated routes found: the route lines changed shape`);
  for (const line of gated) {
    assert.match(
      line, /^app\.[a-z]+\("[^"]+",\s*gateLimiter, (localhostOnly|debugLocalhostOnly),/,
      `no gateLimiter before the gate: ${line}`,
    );
  }
});

test("no gate is passed to a route anywhere else in the file", () => {
  // A route written over several lines would escape the line-by-line check
  // above: count every use of a gate as an argument instead. The line that
  // builds the gates (`createLocalGates`) names them too and is not a route.
  const built = /^const \{ isLocalRequest, localhostOnly, debugLocalhostOnly \} = createLocalGates\(.*$/m;
  assert.match(INDEX_SOURCE, built);
  const routes = INDEX_SOURCE.replace(built, "");
  const uses = routes.match(/\b(localhostOnly|debugLocalhostOnly),/g) || [];
  const limited = routes.match(/\bgateLimiter, (localhostOnly|debugLocalhostOnly),/g) || [];
  assert.ok(uses.length >= 16);
  assert.equal(limited.length, uses.length, "a gate is used as a route argument without gateLimiter before it");
});

test("the two reads that answer remote clients carry remoteReadLimiter", () => {
  assert.ok(ROUTE_LINES.includes('app.get("/settings", remoteReadLimiter, getSettings);'));
  assert.ok(ROUTE_LINES.some((line) => line.startsWith('app.get("/api/cert.pem", remoteReadLimiter, ')));
});
