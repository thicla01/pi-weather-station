// Regression tests for the single-flight guard (server/singleFlight.js),
// which protects /api/update from overlapping `git pull` + `npm ci` runs.
// The contract: first request passes through; a request arriving while one is
// in flight gets a 409; the lock releases when the HANDLER ends its response
// (so a failed run, which answers, can be retried at once) and NOT when the
// client disconnects — a closed tab does not stop a `git pull`. Until 2026-12
// a `close` released it too; the HTTP tests at the end of this file reproduce
// that fault on a real socket.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");

const { createSingleFlightGuard, createPerPeerConcurrencyGuard } = require("../server/singleFlight");

// Minimal Express req stand-in for the per-peer guard (reads socket peer + isLocal).
const fakeReq = ({ peer, isLocal = false } = {}) => ({ socket: { remoteAddress: peer }, isLocal });

// Minimal Express res stand-in: an EventEmitter (so finish/close listeners
// work) that records status + json, the way the guard's 409 path needs, with
// an `end` that counts its calls and emits `finish` like a response whose
// client is still there.
function fakeRes() {
  const res = new EventEmitter();
  res.statusCode = 200;
  res.body = undefined;
  res.ended = 0;
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (payload) => { res.body = payload; return res; };
  res.end = () => { res.ended += 1; res.emit("finish"); return res; };
  return res;
}

test("first request passes through and marks the guard busy", () => {
  const guard = createSingleFlightGuard();
  const res = fakeRes();
  let nexted = false;
  guard({}, res, () => { nexted = true; });
  assert.ok(nexted, "first request must call next()");
  assert.equal(guard.isBusy(), true);
});

test("a concurrent request gets a 409 and does not call next()", () => {
  const guard = createSingleFlightGuard({ reason: "update-in-progress", message: "busy" });
  const res1 = fakeRes();
  guard({}, res1, () => {});           // first holds the lock
  const res2 = fakeRes();
  let nexted2 = false;
  guard({}, res2, () => { nexted2 = true; });
  assert.equal(nexted2, false, "second request must be rejected, not passed through");
  assert.equal(res2.statusCode, 409);
  assert.deepEqual(res2.body, { error: true, reason: "update-in-progress", message: "busy" });
});

test("the lock releases when the handler ends the first response, allowing a retry", () => {
  const guard = createSingleFlightGuard();
  const res1 = fakeRes();
  guard({}, res1, () => {});
  assert.equal(guard.isBusy(), true);

  res1.end();                          // the handler answers (success or failure)
  assert.equal(res1.ended, 1, "the response's own end() still runs");
  assert.equal(guard.isBusy(), false);

  // A subsequent request now passes through.
  const res2 = fakeRes();
  let nexted2 = false;
  guard({}, res2, () => { nexted2 = true; });
  assert.ok(nexted2);
  assert.equal(res2.statusCode, 200);
});

test("a client disconnect (close event) does NOT release the lock; the handler's end() does", () => {
  const guard = createSingleFlightGuard();
  const res1 = fakeRes();
  guard({}, res1, () => {});
  res1.emit("close");                  // closed tab, reload, kiosk relaunch, dropped tunnel
  assert.equal(guard.isBusy(), true, "the operation is still running: the lock must hold");

  const res2 = fakeRes();
  let nexted2 = false;
  guard({}, res2, () => { nexted2 = true; });
  assert.equal(nexted2, false, "a retry during the first run is refused");
  assert.equal(res2.statusCode, 409);

  res1.end();                          // the first run ends at last
  assert.equal(guard.isBusy(), false);
});

test("a `finish` event alone does not release the lock: only the handler's end() counts", () => {
  const guard = createSingleFlightGuard();
  const res1 = fakeRes();
  guard({}, res1, () => {});
  res1.emit("finish");
  assert.equal(guard.isBusy(), true);
});

test("a second end() or a late event of a finished response cannot release a later request's lock", () => {
  const guard = createSingleFlightGuard();
  const res1 = fakeRes();
  guard({}, res1, () => {});
  res1.end();                          // first response ends → lock released
  assert.equal(guard.isBusy(), false);

  const res2 = fakeRes();              // a second update acquires the lock
  guard({}, res2, () => {});
  assert.equal(guard.isBusy(), true);

  res1.end();                          // stray second end() of the OLD response
  res1.emit("close");                  // and its late events
  res1.emit("finish");
  assert.equal(guard.isBusy(), true, "the second request's lock must survive whatever res1 does next");
});

test("the lock is released even when the response's own end() throws", () => {
  const guard = createSingleFlightGuard();
  const res1 = fakeRes();
  res1.end = () => { throw new Error("write after destroy"); };
  guard({}, res1, () => {});
  assert.throws(() => res1.end(), /write after destroy/, "the error still reaches the caller");
  assert.equal(guard.isBusy(), false);
});

test("the 409 of a refused request does not touch the lock of the run in flight", () => {
  const guard = createSingleFlightGuard();
  const res1 = fakeRes();
  guard({}, res1, () => {});
  const res2 = fakeRes();
  guard({}, res2, () => {});           // refused: 409
  res2.end();                          // the refused response ends
  assert.equal(guard.isBusy(), true, "only the request that holds the lock can free it");
});

test("two guard instances are independent", () => {
  const a = createSingleFlightGuard();
  const b = createSingleFlightGuard();
  a({}, fakeRes(), () => {});
  assert.equal(a.isBusy(), true);
  assert.equal(b.isBusy(), false, "guard b must not be affected by guard a");
});

// === per-peer concurrency guard (bounds in-flight fan-out per remote peer) ===

test("per-peer guard: caps concurrent in-flight requests from one peer at `max`", () => {
  const guard = createPerPeerConcurrencyGuard({ max: 2, reason: "busy", message: "busy" });
  const peer = "203.0.113.5";
  // Two concurrent requests pass (held open — never settled).
  let nexted = 0;
  guard(fakeReq({ peer }), fakeRes(), () => { nexted++; });
  guard(fakeReq({ peer }), fakeRes(), () => { nexted++; });
  assert.equal(nexted, 2);
  assert.equal(guard.inFlightFor(peer), 2);
  // Third concurrent request from the same peer is rejected.
  const res3 = fakeRes();
  let nexted3 = false;
  guard(fakeReq({ peer }), res3, () => { nexted3 = true; });
  assert.equal(nexted3, false);
  assert.equal(res3.statusCode, 429);
  assert.deepEqual(res3.body, { error: true, reason: "busy", message: "busy" });
});

test("per-peer guard: a different peer has its own independent budget", () => {
  const guard = createPerPeerConcurrencyGuard({ max: 1 });
  guard(fakeReq({ peer: "10.0.0.1" }), fakeRes(), () => {});
  assert.equal(guard.inFlightFor("10.0.0.1"), 1);
  // Peer A is at its cap; peer B still passes.
  let nextedB = false;
  guard(fakeReq({ peer: "10.0.0.2" }), fakeRes(), () => { nextedB = true; });
  assert.ok(nextedB);
  assert.equal(guard.inFlightFor("10.0.0.2"), 1);
});

test("per-peer guard: the count releases (and the entry is deleted at zero) when a response settles", () => {
  const guard = createPerPeerConcurrencyGuard({ max: 1 });
  const peer = "198.51.100.9";
  const res1 = fakeRes();
  guard(fakeReq({ peer }), res1, () => {});
  assert.equal(guard.inFlightFor(peer), 1);
  res1.emit("finish");                 // response settles
  assert.equal(guard.inFlightFor(peer), 0, "in-flight count returns to zero");
  // A subsequent request from the same peer now passes again.
  let nexted = false;
  guard(fakeReq({ peer }), fakeRes(), () => { nexted = true; });
  assert.ok(nexted);
});

test("per-peer guard: the local kiosk is exempt (never counted, never rejected)", () => {
  const guard = createPerPeerConcurrencyGuard({ max: 1 });
  let nexted = 0;
  for (let i = 0; i < 5; i++) {
    guard(fakeReq({ peer: "127.0.0.1", isLocal: true }), fakeRes(), () => { nexted++; });
  }
  assert.equal(nexted, 5, "local requests always pass through");
  assert.equal(guard.inFlightFor("127.0.0.1"), 0, "local requests are not counted");
});

// === single-flight guard over a real HTTP connection ===
//
// The fake `res` above only checks which events the guard listens to. These
// run the guard in an Express app, on a socket, with a handler that ends when
// the test says so — the shape of /api/update, whose `git pull` + `npm ci`
// keep running whatever happens to the client's connection.

const http = require("node:http");
const express = require("express");

/**
 * Start an Express app with one guarded route, `POST /op`. Its handler
 * starts an "operation" that ends only when `finishOp()` is called.
 *
 * @returns {Promise<Object>} `{ port, guard, state, started(), closed(), finishOp(status), stop() }`
 */
async function startGuardedServer() {
  const guard = createSingleFlightGuard({ reason: "update-in-progress", message: "busy" });
  const app = express();
  const state = { running: 0, maxRunning: 0, handlerRuns: 0 };
  let finish = null;
  let onStarted = null;
  let onClosed = null;
  app.post("/op", guard, (req, res) => {
    state.running += 1;
    state.handlerRuns += 1;
    state.maxRunning = Math.max(state.maxRunning, state.running);
    res.on("close", () => { if (onClosed) onClosed(); });
    finish = (status) => {
      state.running -= 1;
      res.status(status).json({ ok: status === 200 });
    };
    if (onStarted) onStarted();
  });
  app.post("/throws", guard, () => { throw new Error("handler failed before answering"); });
  // Quiet stand-in for the server's terminal error handler.
  app.use((err, req, res, next) => { res.status(500).json({ error: true }); }); // eslint-disable-line no-unused-vars -- Express reads the arity
  const server = http.createServer(app);
  await new Promise((resolve) => { server.listen(0, "127.0.0.1", resolve); });
  return {
    port: server.address().port,
    guard,
    state,
    started: () => new Promise((resolve) => { onStarted = resolve; }),
    closed: () => new Promise((resolve) => { onClosed = resolve; }),
    finishOp: (status = 200) => finish(status),
    stop: () => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }),
  };
}

/**
 * `POST path` on the test server.
 *
 * @param {Number} port server port
 * @param {String} path route
 * @returns {Object} `{ request, response }`: the ClientRequest (to hang up
 *   with `destroy()`) and a promise of `{ status, body }`
 */
function post(port, path) {
  const request = http.request({ host: "127.0.0.1", port, path, method: "POST", agent: false });
  const response = new Promise((resolve, reject) => {
    request.on("response", (res) => {
      let raw = "";
      res.on("data", (c) => { raw += c; });
      res.on("end", () => resolve({ status: res.statusCode, body: raw ? JSON.parse(raw) : null }));
    });
    request.on("error", reject);
  });
  request.end();
  return { request, response };
}

test("HTTP: a second request during the operation gets 409; a failed run can be retried at once", async () => {
  const srv = await startGuardedServer();
  try {
    const started = srv.started();
    const first = post(srv.port, "/op");
    await started;
    const second = await post(srv.port, "/op").response;
    assert.equal(second.status, 409);
    assert.deepEqual(second.body, { error: true, reason: "update-in-progress", message: "busy" });
    srv.finishOp(500);                       // the run fails and answers
    assert.equal((await first.response).status, 500);
    const startedAgain = srv.started();
    const retry = post(srv.port, "/op");
    await startedAgain;                      // the retry reaches the handler
    srv.finishOp(200);
    assert.equal((await retry.response).status, 200);
    assert.equal(srv.state.maxRunning, 1);
  } finally {
    await srv.stop();
  }
});

test("HTTP: the client hangs up while the operation runs — the lock is HELD until the operation ends", async () => {
  const srv = await startGuardedServer();
  try {
    const started = srv.started();
    const closed = srv.closed();
    const first = post(srv.port, "/op");
    first.response.catch(() => {});          // the hang-up rejects it; expected
    await started;
    first.request.destroy();                 // closed tab, dropped link, kiosk relaunch
    await closed;                            // the server has seen the disconnect

    assert.equal(srv.guard.isBusy(), true, "a disconnect does not stop the operation, so it must not free the lock");
    const second = await post(srv.port, "/op").response;
    assert.equal(second.status, 409, "a retry while the first run is still going must be refused");
    assert.equal(srv.state.handlerRuns, 1, "the handler must not start a second, overlapping run");

    srv.finishOp(200);                       // the operation ends; its answer goes to a closed socket
    assert.equal(srv.guard.isBusy(), false, "the lock is released when the handler ends its response");
    const startedAgain = srv.started();
    const third = post(srv.port, "/op");
    await startedAgain;
    srv.finishOp(200);
    assert.equal((await third.response).status, 200);
    assert.equal(srv.state.maxRunning, 1, "never two operations at once");
  } finally {
    await srv.stop();
  }
});

test("HTTP: a handler that throws before answering still releases the lock", async () => {
  const srv = await startGuardedServer();
  try {
    assert.equal((await post(srv.port, "/throws").response).status, 500);
    assert.equal(srv.guard.isBusy(), false);
    assert.equal((await post(srv.port, "/throws").response).status, 500, "not a 409: the lock was released");
  } finally {
    await srv.stop();
  }
});
