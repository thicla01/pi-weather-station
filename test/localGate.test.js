// Tests for the locality gates (server/localGate.js).
//
// The fault they pin (reproduced 2026-12-26 in a real browser, on the code
// before this file existed): the gates looked at the socket peer only, so a
// page of ANOTHER SITE open in a browser on the same machine reached
// `localhostOnly` and `debugLocalhostOnly` routes like the kiosk's own page —
// a scratch page on another origin sent a GET and a POST to gated routes and
// no refusal was logged.
//
// Three parts:
//   - the cross-origin test alone, on header sets (those of the app's own
//     page were measured in Chromium 156; see the module's header);
//   - the real gates in an Express app, on a real loopback socket;
//   - the gates behind the remote limiter of server/remoteLimiter.js: a flood
//     from another site is bounded, and the kiosk's own page is not slowed.
// The last tests pin how server/index.js wires them.
//
// Run: `npm test` (Node's built-in `node --test` runner, no deps).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const express = require("express");
const rateLimit = require("express-rate-limit");

const { isCrossOriginBrowserRequest, createLocalGates } = require("../server/localGate");
const { remoteLimiterOptions, GATE_LIMIT_MAX } = require("../server/remoteLimiter");

const crossOrigin = (headers) => isCrossOriginBrowserRequest({ headers });

// ═══ The cross-origin test ══════════════════════════════════════════

test("the app's own page passes: the header sets measured in Chromium", () => {
  // XHR GET, XHR POST, page load, and the same behind a tunnel on another port.
  assert.equal(crossOrigin({ "sec-fetch-site": "same-origin", host: "localhost:8443" }), false);
  assert.equal(crossOrigin({ "sec-fetch-site": "same-origin", origin: "https://localhost:8443", host: "localhost:8443" }), false);
  assert.equal(crossOrigin({ "sec-fetch-site": "none", host: "localhost:8443" }), false);
  assert.equal(crossOrigin({ "sec-fetch-site": "same-origin", origin: "http://localhost:8081", host: "localhost:8081" }), false);
});

test("a client that is not a browser sends neither header and passes", () => {
  // curl, the Sense HAT daemons, the deploy scripts.
  assert.equal(crossOrigin({ host: "localhost:8443", "user-agent": "curl/8.7.1" }), false);
  assert.equal(crossOrigin({}), false);
  assert.equal(crossOrigin(), false);
  assert.equal(isCrossOriginBrowserRequest(null), false);
});

test("another site is refused: cross-site, and same-site (another port of this machine)", () => {
  assert.equal(crossOrigin({ "sec-fetch-site": "cross-site", host: "localhost:8443" }), true);
  assert.equal(crossOrigin({ "sec-fetch-site": "same-site", host: "localhost:8443" }), true);
  // With an Origin that would match: Sec-Fetch-Site decides alone.
  assert.equal(crossOrigin({ "sec-fetch-site": "cross-site", origin: "https://localhost:8443", host: "localhost:8443" }), true);
});

test("Sec-Fetch-Site decides alone when present, whatever Origin says", () => {
  // `Origin: null` on a same-origin request (some non-CORS submissions under
  // `Referrer-Policy: no-referrer`) is not evidence of another site.
  assert.equal(crossOrigin({ "sec-fetch-site": "same-origin", origin: "null", host: "localhost:8443" }), false);
  assert.equal(crossOrigin({ "sec-fetch-site": "none", origin: "https://elsewhere.example", host: "localhost:8443" }), false);
});

test("an unknown or malformed Sec-Fetch-Site is refused", () => {
  for (const value of ["", "cross-origin", "SAME-ORIGINS", "same-origin, cross-site", "null"]) {
    assert.equal(crossOrigin({ "sec-fetch-site": value, host: "localhost:8443" }), true, JSON.stringify(value));
  }
  assert.equal(crossOrigin({ "sec-fetch-site": ["same-origin", "cross-site"], host: "localhost:8443" }), true);
  // Case and surrounding spaces are tolerated.
  assert.equal(crossOrigin({ "sec-fetch-site": " Same-Origin ", host: "localhost:8443" }), false);
});

test("without Sec-Fetch-Site, Origin must name the Host (host and port)", () => {
  assert.equal(crossOrigin({ origin: "https://localhost:8443", host: "localhost:8443" }), false);
  assert.equal(crossOrigin({ origin: "https://LOCALHOST:8443", host: "localhost:8443" }), false);
  assert.equal(crossOrigin({ origin: "https://elsewhere.example", host: "localhost:8443" }), true);
  assert.equal(crossOrigin({ origin: "https://localhost:9443", host: "localhost:8443" }), true, "another port is another origin");
  assert.equal(crossOrigin({ origin: "http://127.0.0.1:8080", host: "localhost:8080" }), true, "another name is another origin");
  // Default ports: `https://pi.local` is `pi.local:443`.
  assert.equal(crossOrigin({ origin: "https://pi.local", host: "pi.local:443" }), false);
  assert.equal(crossOrigin({ origin: "http://pi.local:80", host: "pi.local" }), false);
  assert.equal(crossOrigin({ origin: "http://[::1]:8080", host: "[::1]:8080" }), false);
});

test("without Sec-Fetch-Site, a null, unparsable or host-less Origin is refused", () => {
  assert.equal(crossOrigin({ origin: "null", host: "localhost:8443" }), true);
  assert.equal(crossOrigin({ origin: "", host: "localhost:8443" }), true);
  assert.equal(crossOrigin({ origin: "not a url", host: "localhost:8443" }), true);
  assert.equal(crossOrigin({ origin: "file://", host: "localhost:8443" }), true);
  assert.equal(crossOrigin({ origin: ["https://localhost:8443"], host: "localhost:8443" }), true);
  assert.equal(crossOrigin({ origin: "https://localhost:8443" }), true, "no Host to compare with");
  assert.equal(crossOrigin({ origin: "https://localhost:8443", host: "localhost:8443/evil" }), true);
  assert.equal(crossOrigin({ origin: "https://localhost:8443", host: "evil@localhost:8443" }), true);
});

// ═══ The real gates, on a real loopback socket ══════════════════════

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const socketIsLocal = (req) => LOOPBACK.has(req.socket?.remoteAddress);

/**
 * Start an Express app wired like server/index.js: `req.isLocal` from the
 * locality test, one route per gate, one ungated route that reports
 * `req.isLocal`.
 *
 * @param {Object} [opts]
 * @param {Boolean} [opts.limited] put the gate limiter before `localhostOnly`
 * @returns {Promise<Object>} `{ port, blocked, stop() }`; `blocked` lists the
 *   refusals `localhostOnly` logged
 */
async function startApp({ limited = false } = {}) {
  const blocked = [];
  const { isLocalRequest, localhostOnly, debugLocalhostOnly } = createLocalGates({
    socketIsLocal,
    logSecurityEvent: (peer, method, url) => { blocked.push({ peer, method, url }); },
  });
  const app = express();
  app.use((req, res, next) => { req.isLocal = isLocalRequest(req); next(); });
  const before = limited ? [rateLimit(remoteLimiterOptions(isLocalRequest, GATE_LIMIT_MAX))] : [];
  app.all("/gated", ...before, localhostOnly, (req, res) => res.json({ ok: true }));
  app.get("/debug", debugLocalhostOnly, (req, res) => res.json({ ok: true }));
  app.get("/who", (req, res) => res.json({ isLocal: req.isLocal }));
  const server = http.createServer(app);
  await new Promise((resolve) => { server.listen(0, "127.0.0.1", resolve); });
  return {
    port: server.address().port,
    blocked,
    stop: () => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }),
  };
}

/**
 * One request to the test app, from loopback.
 *
 * @param {Number} port server port
 * @param {String} route path
 * @param {Object} [headers] request headers to add
 * @param {String} [method] HTTP method
 * @returns {Promise<Object>} `{ status, body }`
 */
function send(port, route, headers = {}, method = "GET") {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: route, method, headers, agent: false }, (res) => {
      let raw = "";
      res.on("data", (c) => { raw += c; });
      res.on("end", () => {
        let body = raw;
        try { body = JSON.parse(raw); } catch { /* plain text (429) */ }
        resolve({ status: res.statusCode, body });
      });
    });
    req.on("error", reject);
    req.end();
  });
}

const OTHER_SITE = { "Sec-Fetch-Site": "cross-site", Origin: "https://elsewhere.example" };
const OTHER_PORT = { "Sec-Fetch-Site": "same-site", Origin: "http://localhost:8082" };
const OWN_PAGE = { "Sec-Fetch-Site": "same-origin" };

test("gates: the kiosk's own page and a plain local client pass both gates", async () => {
  const app = await startApp();
  try {
    for (const headers of [OWN_PAGE, {}, { "Sec-Fetch-Site": "none" }]) {
      assert.equal((await send(app.port, "/gated", headers, "POST")).status, 200);
      assert.equal((await send(app.port, "/debug", headers)).status, 200);
      assert.deepEqual((await send(app.port, "/who", headers)).body, { isLocal: true });
    }
    assert.deepEqual(app.blocked, []);
  } finally {
    await app.stop();
  }
});

test("gates: a page of another site, sent from this machine, is refused at both gates", async () => {
  const app = await startApp();
  try {
    for (const headers of [OTHER_SITE, OTHER_PORT]) {
      const post = await send(app.port, "/gated", headers, "POST");
      assert.equal(post.status, 403);
      assert.equal(post.body, "Settings can only be modified from the Pi itself.");
      // A body-less GET needs no preflight either (`/api/update-check/force` takes any method).
      assert.equal((await send(app.port, "/gated", { "Sec-Fetch-Site": headers["Sec-Fetch-Site"] })).status, 403);
      const debug = await send(app.port, "/debug", headers);
      assert.equal(debug.status, 403);
      assert.equal(debug.body, "Debug endpoint is only accessible from the Pi itself.");
    }
  } finally {
    await app.stop();
  }
});

test("gates: such a request is not local for the rest of the server either (req.isLocal)", async () => {
  const app = await startApp();
  try {
    assert.deepEqual((await send(app.port, "/who", OTHER_SITE)).body, { isLocal: false });
    assert.deepEqual((await send(app.port, "/who", OTHER_PORT)).body, { isLocal: false });
    assert.deepEqual((await send(app.port, "/who", OWN_PAGE)).body, { isLocal: true });
  } finally {
    await app.stop();
  }
});

test("gates: a refusal logs the peer, the method and the path — never the Origin text", async () => {
  const app = await startApp();
  try {
    await send(app.port, "/gated?x=1", { "Sec-Fetch-Site": "cross-site", Origin: "https://[security]-BLOCKED-forged.example" }, "POST");
    assert.equal(app.blocked.length, 1);
    const [event] = app.blocked;
    assert.equal(event.method, "POST");
    assert.equal(event.url, "/gated?x=1");
    assert.ok(LOOPBACK.has(event.peer), "the peer is this machine");
    assert.doesNotMatch(JSON.stringify(event), /forged/);
  } finally {
    await app.stop();
  }
});

test("gates: an old browser (no Sec-Fetch-Site) is refused on its Origin; its GET without Origin passes", async () => {
  const app = await startApp();
  try {
    const host = `127.0.0.1:${app.port}`;
    assert.equal((await send(app.port, "/gated", { Origin: "https://elsewhere.example" }, "POST")).status, 403);
    assert.equal((await send(app.port, "/gated", { Origin: `http://${host}` }, "POST")).status, 200);
    // The known limit: nothing in such a GET says where it comes from.
    assert.equal((await send(app.port, "/gated")).status, 200);
  } finally {
    await app.stop();
  }
});

test("createLocalGates needs both dependencies", () => {
  assert.throws(() => createLocalGates({ socketIsLocal }), TypeError);
  assert.throws(() => createLocalGates({ logSecurityEvent: () => {} }), TypeError);
  assert.throws(() => createLocalGates({ socketIsLocal: true, logSecurityEvent: () => {} }), TypeError);
});

test("a remote peer is refused whatever its headers say", () => {
  const { isLocalRequest } = createLocalGates({ socketIsLocal: () => false, logSecurityEvent: () => {} });
  assert.equal(isLocalRequest({ headers: { "sec-fetch-site": "same-origin" } }), false);
  assert.equal(isLocalRequest({ headers: {} }), false);
  // Only a plain `true` from the socket test counts.
  const loose = createLocalGates({ socketIsLocal: () => "yes", logSecurityEvent: () => {} });
  assert.equal(loose.isLocalRequest({ headers: {} }), false);
});

// ═══ Behind the remote limiter ══════════════════════════════════════

test("a flood from another site is bounded: 60 refusals logged a minute, then 429, and the kiosk's page still passes", async () => {
  const app = await startApp({ limited: true });
  try {
    const statuses = [];
    for (let i = 0; i < GATE_LIMIT_MAX + 15; i += 1) {
      statuses.push((await send(app.port, "/gated", OTHER_SITE, "POST")).status);
    }
    assert.equal(statuses.filter((s) => s === 403).length, GATE_LIMIT_MAX);
    assert.equal(statuses.filter((s) => s === 429).length, 15);
    assert.equal(app.blocked.length, GATE_LIMIT_MAX, "one log line per refusal at the gate, none past the limit");
    // Same socket peer, same route, in the same minute: the kiosk's own page is not counted.
    assert.equal((await send(app.port, "/gated", OWN_PAGE, "POST")).status, 200);
    assert.equal((await send(app.port, "/gated", {}, "POST")).status, 200);
  } finally {
    await app.stop();
  }
});

// ═══ Wiring in server/index.js ══════════════════════════════════════

const INDEX_SOURCE = fs.readFileSync(path.join(__dirname, "..", "server", "index.js"), "utf8");

test("server/index.js builds its gates from createLocalGates, on the socket peer", () => {
  assert.match(INDEX_SOURCE, /^const \{ createLocalGates \} = require\("\.\/localGate"\);$/m);
  assert.match(
    INDEX_SOURCE,
    /^const \{ isLocalRequest, localhostOnly, debugLocalhostOnly \} = createLocalGates\(\{ socketIsLocal, logSecurityEvent \}\);$/m,
  );
  assert.match(INDEX_SOURCE, /^const socketIsLocal = \(req\) => isLocalhostIp\(req\.socket\?\.remoteAddress\);$/m);
  // No second definition of a gate left behind.
  assert.equal((INDEX_SOURCE.match(/\bconst localhostOnly\b/g) || []).length, 0);
  assert.equal((INDEX_SOURCE.match(/\bconst debugLocalhostOnly\b/g) || []).length, 0);
});

test("server/index.js: req.isLocal is the locality test; remote clients are listed by socket peer", () => {
  assert.match(
    INDEX_SOURCE,
    /app\.use\(\(req, res, next\) => \{\s*req\.isLocal = isLocalRequest\(req\);\s*if \(!socketIsLocal\(req\)\) recordClient\(req\.socket\?\.remoteAddress\);\s*next\(\);\s*\}\);/,
  );
  assert.equal((INDEX_SOURCE.match(/req\.isLocal = /g) || []).length, 1, "one place decides req.isLocal");
});
