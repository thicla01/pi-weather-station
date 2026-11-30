// Tests for the place-name lookup (the reverse geocode of the map's
// position): `client/src/ui/placeLookup.js` decides which failed requests
// are asked again and when, `client/src/services/reverseGeocode.js` makes
// the request, and AppContext's reverse-geo effect wires the two.
//
// History (2026-11-29): ten kiosks relaunched within 5 s, several of them on
// the same LocationIQ key (2 requests a second for a key). Two were answered
// 429 `Rate Limited Second`, and showed raw coordinates instead of their
// city until they were relaunched again: a failed lookup was never asked
// again.
//
// The lookup takes its request, callbacks, random draw and timers as
// arguments, so every path runs here without React, a clock or a network.
// The module is CommonJS so these tests exercise the real code; the service
// is ESM, and is run here from its source with a fake axios. Run: `npm test`.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { AxiosHeaders } = require("axios");

const {
  PLACE_RETRY_BASE_DELAYS_MS,
  PLACE_STEADY_RETRY_BASE_MS,
  PLACE_RETRY_JITTER,
  MAX_RETRY_AFTER_MS,
  isRetryableLookupError,
  retryAfterMs,
  placeRetryBaseMs,
  placeRetryDelayMs,
  startPlaceLookup,
} = require("../client/src/ui/placeLookup");

const SRC = path.join(__dirname, "..", "client", "src");
const MONTREAL = { address: { city: "Montréal", country: "Canada", country_code: "ca" } };
const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** An axios-shaped failure that carries an HTTP status, and headers if any. */
const httpError = (status, headers = {}) => ({
  response: { status, headers },
  message: `Request failed with status code ${status}`,
});
/** axios failures without an HTTP answer: they have no `response`. */
const networkError = () => ({ code: "ERR_NETWORK", message: "Network Error" });
const timeoutError = () => ({ code: "ECONNABORTED", message: "timeout of 15000ms exceeded" });

/**
 * A lookup wired to fakes: `lookup` returns promises the test settles by
 * hand, timers are captured instead of armed, and the random draw is a
 * variable (0 = the shortest wait of each window).
 */
function harness({ draw = 0 } = {}) {
  const h = { tries: [], results: [], failures: [], timers: [], cleared: [], draw };
  h.stop = startPlaceLookup({
    lookup: () => new Promise((resolve, reject) => { h.tries.push({ resolve, reject }); }),
    onResult: (result) => { h.results.push(result); },
    onFailure: (err) => { h.failures.push(err); },
    random: () => h.draw,
    setTimer: (fn, ms) => { const id = { fn, ms }; h.timers.push(id); return id; },
    clearTimer: (id) => { if (id) h.cleared.push(id); },
  });
  /** Timers armed and neither fired nor cancelled. */
  h.pending = () => h.timers.filter((t) => !h.cleared.includes(t));
  /** Fire the one pending retry timer. */
  h.fireRetry = () => {
    const waiting = h.pending();
    assert.equal(waiting.length, 1, "exactly one retry must be pending");
    h.cleared.push(waiting[0]);
    waiting[0].fn();
  };
  return h;
}

/** Let the promise callbacks chained on a settled `lookup` run. */
const settle = () => new Promise((resolve) => { setImmediate(resolve); });

// ── The constants ─────────────────────────────────────────────────────────

test("waits: bases of 3 s, 10 s, 30 s, 2 min, 5 min, then 15 min; each drawn up to three times its base", () => {
  assert.deepEqual(
    [...PLACE_RETRY_BASE_DELAYS_MS],
    [3 * SECOND, 10 * SECOND, 30 * SECOND, 2 * MINUTE, 5 * MINUTE],
  );
  assert.equal(PLACE_STEADY_RETRY_BASE_MS, 15 * MINUTE);
  assert.equal(PLACE_RETRY_JITTER, 2);
  assert.equal(MAX_RETRY_AFTER_MS, 60 * MINUTE);
  assert.ok(Object.isFrozen(PLACE_RETRY_BASE_DELAYS_MS));
});

// ── Which failures are asked again ────────────────────────────────────────

test("isRetryableLookupError: no HTTP answer (network error, timeout) is retried", () => {
  assert.equal(isRetryableLookupError(networkError()), true);
  assert.equal(isRetryableLookupError(timeoutError()), true);
  assert.equal(isRetryableLookupError(new Error("socket hang up")), true);
  assert.equal(isRetryableLookupError(undefined), true);
  assert.equal(isRetryableLookupError(null), true);
});

test("isRetryableLookupError: a 429 and every 5xx are retried", () => {
  for (const status of [429, 500, 502, 503, 504, 599]) {
    assert.equal(isRetryableLookupError(httpError(status)), true, `${status} should be retried`);
  }
});

test("isRetryableLookupError: a 4xx other than 429 is never retried, 408 included", () => {
  // The rule is literal. server/geolocationCtrl.js retries a 408 from
  // ipapi.co; this lookup does not.
  for (const status of [400, 401, 403, 404, 408, 409, 422, 428, 430, 499]) {
    assert.equal(isRetryableLookupError(httpError(status)), false, `${status} must not be retried`);
  }
});

test("isRetryableLookupError: any other status is not retried", () => {
  for (const status of [301, 304, 600]) {
    assert.equal(isRetryableLookupError(httpError(status)), false, `${status} must not be retried`);
  }
});

// ── The server's Retry-After ──────────────────────────────────────────────

test("retryAfterMs: a whole number of seconds, as text or number", () => {
  assert.equal(retryAfterMs(httpError(429, { "retry-after": "1" })), 1 * SECOND);
  assert.equal(retryAfterMs(httpError(429, { "retry-after": "60" })), 60 * SECOND);
  assert.equal(retryAfterMs(httpError(429, { "retry-after": " 60 " })), 60 * SECOND);
  assert.equal(retryAfterMs(httpError(429, { "retry-after": 60 })), 60 * SECOND);
  assert.equal(retryAfterMs(httpError(429, { "retry-after": "0" })), 0);
  assert.equal(retryAfterMs(httpError(429, { "retry-after": "3600" })), 60 * MINUTE);
});

test("retryAfterMs: reads the headers object axios really hands over", () => {
  // AxiosHeaders stores a name as it was given; only `get` is
  // case-insensitive.
  const headers = new AxiosHeaders({ "Retry-After": "60" });
  assert.equal(headers["retry-after"], undefined);
  assert.equal(retryAfterMs(httpError(429, headers)), 60 * SECOND);
  assert.equal(retryAfterMs(httpError(429, new AxiosHeaders({ "content-type": "text/plain" }))), null);
});

test("retryAfterMs: a wait longer than an hour is cut to an hour", () => {
  assert.equal(retryAfterMs(httpError(429, { "retry-after": "7200" })), MAX_RETRY_AFTER_MS);
  assert.equal(retryAfterMs(httpError(429, { "retry-after": "86400" })), MAX_RETRY_AFTER_MS);
  assert.equal(retryAfterMs(httpError(429, { "retry-after": "999999999" })), MAX_RETRY_AFTER_MS);
});

test("retryAfterMs: no header, or anything but whole seconds, is no wait at all", () => {
  assert.equal(retryAfterMs(httpError(429)), null);
  assert.equal(retryAfterMs(networkError()), null);
  assert.equal(retryAfterMs({ response: { status: 429 } }), null);
  assert.equal(retryAfterMs(undefined), null);
  const unreadable = [
    "Wed, 21 Oct 2026 07:28:00 GMT", // the HTTP-date form is not read
    "-5", "1.5", "1e3", "", " ", "soon", "60s", "0x10", "9999999999",
    null, undefined, true, {}, [], NaN,
  ];
  for (const value of unreadable) {
    assert.equal(
      retryAfterMs(httpError(429, { "retry-after": value })), null,
      `${JSON.stringify(value)} must not be read as a wait`,
    );
  }
});

// ── The waits ─────────────────────────────────────────────────────────────

test("placeRetryBaseMs: the five growing bases, then 15 min for every later retry", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 50].map(placeRetryBaseMs),
    [3 * SECOND, 10 * SECOND, 30 * SECOND, 2 * MINUTE, 5 * MINUTE, 15 * MINUTE, 15 * MINUTE, 15 * MINUTE],
  );
});

test("placeRetryDelayMs: each wait lies between its base and three times its base", () => {
  const almostOne = 1 - Number.EPSILON; // the largest value Math.random() can return
  for (let failedTries = 0; failedTries <= 7; failedTries += 1) {
    const base = placeRetryBaseMs(failedTries);
    assert.equal(placeRetryDelayMs(failedTries, 0), base, `try ${failedTries}: the shortest wait is the base`);
    assert.equal(placeRetryDelayMs(failedTries, 0.5), 2 * base, `try ${failedTries}: the middle of the window`);
    const longest = placeRetryDelayMs(failedTries, almostOne);
    assert.ok(longest <= 3 * base, `try ${failedTries}: ${longest} ms is past three times the base`);
    assert.ok(longest > 2.99 * base, `try ${failedTries}: the window must reach three times the base`);
    for (const draw of [0, 0.001, 0.25, 0.5, 0.75, almostOne]) {
      const wait = placeRetryDelayMs(failedTries, draw);
      assert.ok(wait >= base, `try ${failedTries}, draw ${draw}: ${wait} ms is under the base`);
      assert.ok(Number.isInteger(wait), `try ${failedTries}, draw ${draw}: ${wait} is not a whole number of ms`);
    }
  }
});

test("placeRetryDelayMs: a Retry-After longer than the base replaces it as the shortest wait", () => {
  assert.equal(placeRetryDelayMs(0, 0, 60 * SECOND), 60 * SECOND);
  // The random part keeps the width of the try's own window (two bases).
  assert.equal(placeRetryDelayMs(0, 0.5, 60 * SECOND), 63 * SECOND);
  assert.equal(placeRetryDelayMs(1, 0.5, 60 * SECOND), 70 * SECOND);
  assert.equal(placeRetryDelayMs(0, 0, MAX_RETRY_AFTER_MS), 60 * MINUTE);
});

test("placeRetryDelayMs: a Retry-After shorter than the base, or none, changes nothing", () => {
  assert.equal(placeRetryDelayMs(0, 0, 1 * SECOND), 3 * SECOND);
  assert.equal(placeRetryDelayMs(0, 0.5, 1 * SECOND), 6 * SECOND);
  assert.equal(placeRetryDelayMs(2, 0, 10 * SECOND), 30 * SECOND);
  assert.equal(placeRetryDelayMs(0, 0, 0), 3 * SECOND);
  assert.equal(placeRetryDelayMs(0, 0, null), 3 * SECOND);
  assert.equal(placeRetryDelayMs(0, 0, undefined), 3 * SECOND);
  assert.equal(placeRetryDelayMs(0, 0), 3 * SECOND);
});

test("the first window fits ten kiosks on one key at LocationIQ's 2 requests a second", () => {
  // Sized for ten kiosks on one key: if they fail in the same second, they
  // need 5 s of spread to come back at 2 requests a second or less on
  // average. The first window is two bases wide, and starts after the
  // per-second limit has cleared.
  const KIOSKS = 10;
  const REQUESTS_PER_SECOND = 2;
  const width = PLACE_RETRY_BASE_DELAYS_MS[0] * PLACE_RETRY_JITTER;
  assert.ok(width >= (KIOSKS / REQUESTS_PER_SECOND) * SECOND, `a ${width} ms window is too narrow`);
  assert.ok(PLACE_RETRY_BASE_DELAYS_MS[0] > 1 * SECOND, "the first retry must wait out the one-second limit");
  for (let i = 1; i < PLACE_RETRY_BASE_DELAYS_MS.length; i += 1) {
    assert.ok(
      PLACE_RETRY_BASE_DELAYS_MS[i] > PLACE_RETRY_BASE_DELAYS_MS[i - 1],
      "each base must be longer than the one before",
    );
  }
  assert.ok(PLACE_STEADY_RETRY_BASE_MS > PLACE_RETRY_BASE_DELAYS_MS[PLACE_RETRY_BASE_DELAYS_MS.length - 1]);
});

// ── The lookup ────────────────────────────────────────────────────────────

test("a lookup that succeeds at once: one request, one result, nothing armed", async () => {
  const h = harness();
  assert.equal(h.tries.length, 1, "the request goes out when the lookup starts");
  h.tries[0].resolve(MONTREAL);
  await settle();
  assert.deepEqual(h.results, [MONTREAL]);
  assert.equal(h.failures.length, 0);
  assert.equal(h.timers.length, 0);
});

test("a place without an address (null) is a result, not a failure", async () => {
  const h = harness();
  h.tries[0].resolve(null);
  await settle();
  assert.deepEqual(h.results, [null]);
  assert.equal(h.failures.length, 0);
  assert.equal(h.timers.length, 0);
});

test("the incident: a 429 is reported, asked again after 3 to 9 s, and the name comes back", async () => {
  const h = harness({ draw: 0.5 });
  const rateLimited = httpError(429, { "retry-after": "1" }); // `Rate Limited Second`, through the proxy
  h.tries[0].reject(rateLimited);
  await settle();
  assert.deepEqual(h.failures, [rateLimited], "the caller shows its fallback while waiting");
  assert.equal(h.results.length, 0);
  assert.deepEqual(h.pending().map((t) => t.ms), [6 * SECOND]);
  assert.equal(h.tries.length, 1, "nothing is asked before the wait is over");

  h.fireRetry();
  assert.equal(h.tries.length, 2);
  h.tries[1].resolve(MONTREAL);
  await settle();
  assert.deepEqual(h.results, [MONTREAL], "the retry's answer goes through the same onResult");
  assert.equal(h.failures.length, 1);
  assert.equal(h.pending().length, 0, "a lookup that succeeded asks no more");
});

test("every kind of failure worth retrying arms one retry", async () => {
  for (const failure of [networkError(), timeoutError(), httpError(429), httpError(500), httpError(503)]) {
    const h = harness();
    h.tries[0].reject(failure);
    await settle();
    assert.deepEqual(h.failures, [failure]);
    assert.deepEqual(h.pending().map((t) => t.ms), [3 * SECOND], failure.message);
  }
});

test("a 4xx other than 429 is reported once and never asked again", async () => {
  for (const status of [400, 401, 403, 404, 408]) {
    const h = harness();
    const refused = httpError(status, { "retry-after": "1" });
    h.tries[0].reject(refused);
    await settle();
    assert.deepEqual(h.failures, [refused], `${status} must reach the caller`);
    assert.equal(h.timers.length, 0, `${status} must not arm a retry`);
    assert.equal(h.tries.length, 1);
  }
});

test("a lookup that keeps failing: the waits grow, then one try per 15 to 45 min, with no end", async () => {
  const h = harness({ draw: 0 });
  const waits = [];
  for (let i = 0; i < 12; i += 1) {
    h.tries[i].reject(httpError(503));
    await settle();
    assert.equal(h.pending().length, 1, "one retry pending at a time, never two");
    waits.push(h.pending()[0].ms);
    h.fireRetry();
  }
  assert.deepEqual(waits, [
    3 * SECOND, 10 * SECOND, 30 * SECOND, 2 * MINUTE, 5 * MINUTE,
    15 * MINUTE, 15 * MINUTE, 15 * MINUTE, 15 * MINUTE, 15 * MINUTE, 15 * MINUTE, 15 * MINUTE,
  ]);
  assert.equal(h.tries.length, 13, "the first try and twelve retries");
  assert.equal(h.failures.length, 12, "each failure is reported");
  assert.equal(h.results.length, 0);

  // The longest waits: just under three times each base.
  const slow = harness({ draw: 1 - Number.EPSILON });
  const longest = [];
  for (let i = 0; i < 7; i += 1) {
    slow.tries[i].reject(networkError());
    await settle();
    longest.push(slow.pending()[0].ms);
    slow.fireRetry();
  }
  assert.deepEqual(longest, [
    9 * SECOND, 30 * SECOND, 90 * SECOND, 6 * MINUTE, 15 * MINUTE, 45 * MINUTE, 45 * MINUTE,
  ]);
});

test("a kiosk whose lookup fails all day asks about 48 times", () => {
  // Rule 3's price, pinned: after the five growing waits, one try per
  // 15 to 45 min, 30 min on average.
  const averageWait = PLACE_STEADY_RETRY_BASE_MS * (1 + PLACE_RETRY_JITTER / 2);
  assert.equal(averageWait, 30 * MINUTE);
  assert.equal((24 * 60 * MINUTE) / averageWait, 48);
});

test("the answer that ends the failures stops the retries, at any point of the series", async () => {
  const h = harness();
  for (let i = 0; i < 7; i += 1) {
    h.tries[i].reject(httpError(500));
    await settle();
    h.fireRetry();
  }
  h.tries[7].resolve(MONTREAL);
  await settle();
  assert.deepEqual(h.results, [MONTREAL]);
  assert.equal(h.pending().length, 0);
  assert.equal(h.tries.length, 8);
});

test("a retry answered by a 4xx ends the lookup", async () => {
  const h = harness();
  h.tries[0].reject(httpError(429));
  await settle();
  h.fireRetry();
  h.tries[1].reject(httpError(401));
  await settle();
  assert.equal(h.failures.length, 2);
  assert.equal(h.pending().length, 0, "a refused key is not asked again");
  assert.equal(h.tries.length, 2);
});

test("the server's Retry-After lengthens the wait, never shortens it", async () => {
  const minute = harness({ draw: 0 });
  minute.tries[0].reject(httpError(429, { "retry-after": "60" })); // `Rate Limited Minute`
  await settle();
  assert.deepEqual(minute.pending().map((t) => t.ms), [60 * SECOND]);

  const drawn = harness({ draw: 0.5 });
  drawn.tries[0].reject(httpError(429, new AxiosHeaders({ "Retry-After": "60" })));
  await settle();
  assert.deepEqual(drawn.pending().map((t) => t.ms), [63 * SECOND]);

  const day = harness({ draw: 0 });
  day.tries[0].reject(httpError(429, { "retry-after": "3600" })); // `Rate Limited Day`
  await settle();
  assert.deepEqual(day.pending().map((t) => t.ms), [60 * MINUTE]);

  const second = harness({ draw: 0 });
  second.tries[0].reject(httpError(429, { "retry-after": "1" })); // `Rate Limited Second`
  await settle();
  assert.deepEqual(second.pending().map((t) => t.ms), [3 * SECOND], "1 s is under the 3 s base");

  // Asked for on every answer: an hour between tries while the day's quota is spent.
  day.fireRetry();
  day.tries[1].reject(httpError(429, { "retry-after": "3600" }));
  await settle();
  assert.deepEqual(day.pending().map((t) => t.ms), [60 * MINUTE]);
});

test("ten kiosks that fail in the same second ask again at ten different moments", async () => {
  const waits = [];
  for (let kiosk = 0; kiosk < 10; kiosk += 1) {
    const h = harness({ draw: kiosk / 10 });
    h.tries[0].reject(httpError(429, { "retry-after": "1" }));
    await settle();
    waits.push(h.pending()[0].ms);
  }
  assert.equal(new Set(waits).size, 10, "no two kiosks share a wait");
  assert.ok(Math.min(...waits) >= 3 * SECOND);
  assert.ok(Math.max(...waits) < 9 * SECOND);
  assert.ok(Math.max(...waits) - Math.min(...waits) >= 5 * SECOND, "spread over at least 5 s");
});

test("the random draw is taken once per failure, from the injected source", async () => {
  const draws = [0, 0.5, 0.25];
  let asked = 0;
  const timers = [];
  const tries = [];
  startPlaceLookup({
    lookup: () => new Promise((resolve, reject) => { tries.push({ resolve, reject }); }),
    onResult: () => undefined,
    onFailure: () => undefined,
    random: () => { asked += 1; return draws[asked - 1]; },
    setTimer: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimer: () => undefined,
  });
  for (let i = 0; i < 3; i += 1) {
    tries[i].reject(httpError(500));
    await settle();
    timers[i].fn();
  }
  assert.equal(asked, 3);
  assert.deepEqual(timers.map((t) => t.ms), [3 * SECOND, 20 * SECOND, 45 * SECOND]);
});

test("each lookup is its own series: a new place starts again from the first wait", async () => {
  const first = harness();
  first.tries[0].reject(httpError(500));
  await settle();
  first.fireRetry();
  first.tries[1].reject(httpError(500));
  await settle();
  assert.deepEqual(first.pending().map((t) => t.ms), [10 * SECOND]);
  first.stop(); // the map moved: the effect's cleanup

  const second = harness();
  second.tries[0].reject(httpError(500));
  await settle();
  assert.deepEqual(second.pending().map((t) => t.ms), [3 * SECOND]);
});

// ── Stopping (the effect's cleanup) ───────────────────────────────────────

test("stop cancels the pending retry", async () => {
  const h = harness();
  h.tries[0].reject(httpError(429));
  await settle();
  const [armed] = h.pending();
  assert.ok(armed, "a retry was armed");
  h.stop();
  assert.equal(h.pending().length, 0);
  assert.ok(h.cleared.includes(armed), "the armed timer itself was cleared");
  assert.equal(h.tries.length, 1);
});

test("stop makes a late answer harmless, good or bad", async () => {
  const good = harness();
  good.stop();
  good.tries[0].resolve(MONTREAL);
  await settle();
  assert.equal(good.results.length, 0, "a place the map has left must not be named");

  const bad = harness();
  bad.stop();
  bad.tries[0].reject(httpError(503));
  await settle();
  assert.equal(bad.failures.length, 0, "nor overwrite the new place with a failure");
  assert.equal(bad.timers.length, 0, "nor arm a retry for the old place");
});

test("stop during a retry's request: its answer is ignored too", async () => {
  const h = harness();
  h.tries[0].reject(httpError(500));
  await settle();
  h.fireRetry();
  h.stop();
  h.tries[1].resolve(MONTREAL);
  await settle();
  assert.equal(h.results.length, 0);
  assert.equal(h.pending().length, 0);
});

test("stop is safe to call twice and before any failure", () => {
  const h = harness();
  h.stop();
  h.stop();
  assert.equal(h.timers.length, 0);
});

test("without injected timers or draw: the real setTimeout is armed, and stop clears it", async () => {
  // AppContext passes neither timers nor a random source. The globals are
  // wrapped (not replaced) for the length of this test, to see what the
  // lookup hands them.
  const realSetTimeout = global.setTimeout;
  const realClearTimeout = global.clearTimeout;
  const armed = [];
  const cleared = [];
  global.setTimeout = (fn, ms, ...rest) => {
    const id = realSetTimeout(fn, ms, ...rest);
    armed.push({ id, ms });
    return id;
  };
  global.clearTimeout = (id) => {
    cleared.push(id);
    return realClearTimeout(id);
  };
  let asked = 0;
  try {
    let fail;
    const stop = startPlaceLookup({
      lookup: () => new Promise((resolve, reject) => { asked += 1; fail = reject; }),
      onResult: () => undefined,
      onFailure: () => undefined,
    });
    fail(httpError(429));
    await settle();
    assert.equal(armed.length, 1, "one real timer for the retry");
    assert.ok(armed[0].ms >= 3 * SECOND && armed[0].ms <= 9 * SECOND, `${armed[0].ms} ms is outside 3 to 9 s`);
    stop();
    assert.ok(cleared.includes(armed[0].id), "stop must clear the timer it armed");
  } finally {
    global.setTimeout = realSetTimeout;
    global.clearTimeout = realClearTimeout;
  }
  assert.equal(asked, 1);
});

// ── The request (client/src/services/reverseGeocode.js) ───────────────────

/**
 * The real service, built from its source with a fake axios: its `import`
 * and `export` lines are the only ESM in the file. A change of shape makes
 * the asserts below fail loudly instead of passing on an empty function.
 *
 * @param {{get: Function}} axios the fake
 * @returns {(coords: {lat: number, lon: number}) => Promise<*>} reverseGeocode
 */
function loadService(axios) {
  const src = fs.readFileSync(path.join(SRC, "services", "reverseGeocode.js"), "utf8");
  assert.match(src, /^import axios from "axios";$/m);
  assert.match(src, /^export default reverseGeocode;$/m);
  const body = src
    .replace(/^import axios from "axios";$/m, "")
    .replace(/^export default reverseGeocode;$/m, "return reverseGeocode;");
  assert.ok(!/^\s*(import|export)\s/m.test(body), "the service has another import or export");
  return new Function("axios", body)(axios);
}

test("the request: same-origin URL, and a timeout longer than the proxy's 10 s", async () => {
  const calls = [];
  const reverseGeocode = loadService({
    get: async (url, options) => { calls.push({ url, options }); return { status: 200, data: MONTREAL }; },
  });
  assert.equal(await reverseGeocode({ lat: 45.50884, lon: -73.58781 }), MONTREAL);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/api/reverse-geocode?lat=45.50884&lon=-73.58781");
  // server/proxyCtrl.js gives LocationIQ API_TIMEOUT_MS (10 s). A shorter
  // wait here would fail requests the proxy was about to answer; none at
  // all would let a request that never settles go without a retry.
  assert.ok(Number.isFinite(calls[0].options.timeout), "the request must carry a timeout");
  assert.ok(calls[0].options.timeout > 10 * SECOND, "longer than the proxy's own wait for LocationIQ");
  assert.ok(calls[0].options.timeout <= 30 * SECOND);
});

test("the request: a failure is never remembered, the last success is", async () => {
  const answers = [
    () => { throw httpError(429, { "retry-after": "1" }); },
    () => ({ status: 200, data: MONTREAL }),
  ];
  let asked = 0;
  const reverseGeocode = loadService({
    get: async () => { asked += 1; return answers[asked - 1](); },
  });
  const place = { lat: 45.50884, lon: -73.58781 };

  await assert.rejects(
    reverseGeocode(place),
    (err) => err.response.status === 429 && err.response.headers["retry-after"] === "1",
    "the failure reaches the lookup whole, status and headers",
  );
  assert.equal(await reverseGeocode(place), MONTREAL, "the retry asks the server again");
  assert.equal(asked, 2);
  assert.equal(await reverseGeocode(place), MONTREAL, "the same place again is answered from memory");
  assert.equal(asked, 2);
});

test("the request: a 204 (no address for this place) resolves with null", async () => {
  const reverseGeocode = loadService({ get: async () => ({ status: 204, data: "" }) });
  assert.equal(await reverseGeocode({ lat: 40, lon: -40 }), null);
});

// ── The wiring (AppContext) ───────────────────────────────────────────────

test("the app goes through the lookup: effect wired, cleanup returned, no second copy of the request", () => {
  const ctx = fs.readFileSync(path.join(SRC, "AppContext.js"), "utf8");
  assert.match(ctx, /import \{ startPlaceLookup \} from "~\/ui\/placeLookup";/);

  // The effect returns what startPlaceLookup returns: the function that
  // cancels the pending retry and ignores a late answer.
  const effect = ctx.match(
    /useEffect\(\(\) => \{\n\s+if \(!mapGeo \|\| !reverseGeoApiKey\) \{[\s\S]*?\}, \[mapGeo, reverseGeoApiKey\]\);/,
  );
  assert.ok(effect, "the reverse-geo effect was not found: was it renamed or reshaped?");
  assert.match(effect[0], /return startPlaceLookup\(\{/, "the effect must return the lookup's stop function");
  assert.match(
    effect[0],
    /lookup: \(\) => reverseGeocode\(\{ lat: mapGeo\.latitude, lon: mapGeo\.longitude \}\),/,
  );
  assert.match(effect[0], /onFailure: \(\) => setReverseGeoRaw\(null\),/, "a failure shows the coordinates");
  // A retry's answer runs the same code as a first-try answer: the name on
  // screen and the one-time capture of the home label.
  assert.match(effect[0], /onResult: \(res\) => \{\n\s+setReverseGeoRaw\(res \|\| null\);/);
  assert.match(effect[0], /setHomeLabel\(label\);/);
  assert.ok(!/setTimeout|setInterval/.test(effect[0]), "the timers belong to ui/placeLookup.js");

  assert.equal(
    ctx.match(/reverseGeocode\(\{/g).length, 1,
    "AppContext must ask for a place name in one place only, through the lookup",
  );
});
