// Tests for what the reverse-geocode proxy answers when LocationIQ fails
// (server/proxyCtrl.js: `reverseGeoFailure` and the GET /api/reverse-geocode
// handler).
//
// History (2026-11-29): ten kiosks relaunched within 5 s, several of them on
// the same LocationIQ key; two were answered 429 `Rate Limited Second`. The
// proxy turned every failure but a 404 into a bare 500, so the page could
// not tell a rate limit that clears in a second from a refused key. It now
// passes the class of the failure on, which is what lets the page retry the
// first and not the second (client/src/ui/placeLookup.js,
// test/placeLookup.test.js).
//
// The handler is called with a hand-built req / res (not the Express route
// or its rate limiter). No call leaves the machine: axios.get is mocked in
// every test that reaches it, and the settings come from a throwaway
// settings.json in the OS temp dir. Run: `npm test`.

const { test, mock } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const axios = require("axios").default;
const { __test: { setSettingsPathForTest } } = require("../server/settingsCtrl");
const { reverseGeocode, __test: { reverseGeoFailure } } = require("../server/proxyCtrl");
const { getServiceStatus } = require("../server/serviceStatus");
const { getCounters } = require("../server/requestCounter");

const TEST_KEY = "pk.test-key-not-a-real-one";
const MONTREAL = { lat: "45.50884", lon: "-73.58781" };
const ADDRESS = {
  display_name: "Montréal, Québec, Canada",
  address: { city: "Montréal", state: "Québec", country: "Canada", country_code: "ca" },
};

/** An axios-shaped failure with LocationIQ's status and `{ error }` body. */
const locationIqError = (status, error) => ({
  response: { status, data: error === undefined ? {} : { error } },
  message: `Request failed with status code ${status}`,
});

const geocodeCallsToday = () => getCounters().locationiq?.endpoints?.geocode?.day || 0;

/**
 * Call the GET /api/reverse-geocode handler once.
 *
 * @param {object} options
 * @param {Function} options.upstream what axios.get does: resolves with
 *   LocationIQ's answer or throws its failure
 * @param {object} [options.query] the request's query string
 * @param {object} [options.settings] the content of settings.json
 * @returns {Promise<{status: number, body: *, headers: object, ended: boolean, calls: Array}>}
 *   what the handler sent, and the upstream calls it made
 */
async function callProxy({ upstream, query = MONTREAL, settings = { reverseGeoApiKey: TEST_KEY } }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "reverse-geocode-proxy-"));
  const file = path.join(dir, "settings.json");
  fs.writeFileSync(file, JSON.stringify(settings));
  const previous = setSettingsPathForTest(file);
  const calls = [];
  const getMock = mock.method(axios, "get", async (url, options) => {
    calls.push({ url, options });
    return upstream(url, options);
  });
  try {
    const sent = { status: null, body: undefined, headers: {}, ended: false };
    const res = {
      setHeader: (name, value) => { sent.headers[name.toLowerCase()] = value; },
      status: (s) => { sent.status = s; return res; },
      json: (b) => { sent.body = b; return res; },
      end: () => { sent.ended = true; return res; },
    };
    await reverseGeocode({ query }, res);
    return { ...sent, calls };
  } finally {
    getMock.mock.restore();
    setSettingsPathForTest(previous);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// ── The mapping ───────────────────────────────────────────────────────────

test("reverseGeoFailure: a 429 stays a 429, with the wait LocationIQ's message implies", () => {
  assert.deepEqual(reverseGeoFailure(429, "Rate Limited Second"), { status: 429, retryAfterS: 1 });
  assert.deepEqual(reverseGeoFailure(429, "Rate Limited Minute"), { status: 429, retryAfterS: 60 });
  assert.deepEqual(reverseGeoFailure(429, "Rate Limited Day"), { status: 429, retryAfterS: 3600 });
});

test("reverseGeoFailure: a 429 with any other message gets no Retry-After, not a guessed one", () => {
  const unknown = [
    "Rate Limited", "rate limited second", "Rate Limited Second ", "Too Many Requests",
    "Reverse geocoding failed", "", undefined, null, 1, {}, ["Rate Limited Second"],
    // Names every object has: the table is a Map, so they are not found.
    "constructor", "toString", "__proto__", "hasOwnProperty",
  ];
  for (const message of unknown) {
    assert.deepEqual(
      reverseGeoFailure(429, message), { status: 429, retryAfterS: null },
      `${JSON.stringify(message)} must not produce a wait`,
    );
  }
});

test("reverseGeoFailure: any other 4xx goes through as it is, without a wait", () => {
  for (const status of [400, 401, 403, 408, 422, 499]) {
    assert.deepEqual(reverseGeoFailure(status, "Invalid key"), { status, retryAfterS: null });
    // Only a 429 reads the message.
    assert.deepEqual(reverseGeoFailure(status, "Rate Limited Second"), { status, retryAfterS: null });
  }
});

test("reverseGeoFailure: everything else is a 500", () => {
  for (const status of [500, 502, 503, 504, 599, 302, 304, 0, undefined, null, NaN]) {
    assert.deepEqual(
      reverseGeoFailure(status, "Unknown error - Please try again after some time"),
      { status: 500, retryAfterS: null },
      `${status} should become a 500`,
    );
  }
});

// ── The handler ───────────────────────────────────────────────────────────

test("a place LocationIQ knows: its JSON goes through, and the call carries the key and a timeout", async () => {
  const sent = await callProxy({ upstream: async () => ({ status: 200, data: ADDRESS }) });
  assert.equal(sent.status, 200);
  assert.deepEqual(sent.body, ADDRESS);
  assert.equal(sent.headers["retry-after"], undefined);
  assert.equal(sent.calls.length, 1);
  assert.equal(
    sent.calls[0].url,
    `https://us1.locationiq.com/v1/reverse.php?key=${TEST_KEY}&lat=45.50884&lon=-73.58781&format=json`,
  );
  assert.equal(sent.calls[0].options.timeout, 10_000);
  assert.equal(getServiceStatus().LocationIQ.status, 200);
});

test("the incident: `Rate Limited Second` leaves as a 429 that says to wait 1 s", async () => {
  const before = geocodeCallsToday();
  const sent = await callProxy({
    upstream: async () => { throw locationIqError(429, "Rate Limited Second"); },
  });
  assert.equal(sent.status, 429, "the page must see a rate limit, not a 500");
  assert.equal(sent.headers["retry-after"], "1");
  assert.equal(sent.body, "Reverse geocoding failed");
  assert.equal(sent.ended, true);
  // The line seen in server.log on the two kiosks.
  const recorded = getServiceStatus().LocationIQ;
  assert.equal(recorded.status, 429);
  assert.equal(recorded.comment, "Rate Limited Second");
  assert.equal(geocodeCallsToday(), before + 1, "the refused call is counted against the daily quota");
});

test("the per-minute and daily limits ask for a minute and an hour", async () => {
  const minute = await callProxy({
    upstream: async () => { throw locationIqError(429, "Rate Limited Minute"); },
  });
  assert.equal(minute.status, 429);
  assert.equal(minute.headers["retry-after"], "60");

  const day = await callProxy({
    upstream: async () => { throw locationIqError(429, "Rate Limited Day"); },
  });
  assert.equal(day.status, 429);
  assert.equal(day.headers["retry-after"], "3600");
});

test("a 429 the proxy cannot read is still a 429, without Retry-After", async () => {
  for (const failure of [
    locationIqError(429, "Rate Limited"),
    locationIqError(429),
    { response: { status: 429, data: "<html>Too Many Requests</html>" } },
    { response: { status: 429 } },
  ]) {
    const sent = await callProxy({ upstream: async () => { throw failure; } });
    assert.equal(sent.status, 429);
    assert.equal(sent.headers["retry-after"], undefined);
    assert.equal(sent.body, "Reverse geocoding failed");
  }
});

test("a refused request or key goes through as its own 4xx: the page will not ask again", async () => {
  const refusals = [
    [400, "Invalid Request"],
    [401, "Invalid key"],
    [401, "Key not active"],
    [403, "Access restricted"],
    [403, "Service not enabled"],
  ];
  for (const [status, error] of refusals) {
    const sent = await callProxy({ upstream: async () => { throw locationIqError(status, error); } });
    assert.equal(sent.status, status, `${error} must reach the page as a ${status}`);
    assert.equal(sent.headers["retry-after"], undefined);
    assert.equal(sent.body, "Reverse geocoding failed");
    assert.equal(getServiceStatus().LocationIQ.status, status);
    assert.equal(getServiceStatus().LocationIQ.comment, error);
  }
});

test("a LocationIQ outage, a timeout and a network error are a 500, which the page retries", async () => {
  const failures = [
    locationIqError(500, "Unknown error - Please try again after some time"),
    locationIqError(502),
    locationIqError(503),
    { code: "ECONNABORTED", message: "timeout of 10000ms exceeded" },
    { code: "ETIMEDOUT", message: "connect ETIMEDOUT 203.0.113.7:443" },
    { code: "EAI_AGAIN", message: "getaddrinfo EAI_AGAIN us1.locationiq.com" },
    new Error("socket hang up"),
  ];
  for (const failure of failures) {
    const sent = await callProxy({ upstream: async () => { throw failure; } });
    assert.equal(sent.status, 500, failure.message);
    assert.equal(sent.headers["retry-after"], undefined);
    assert.equal(sent.body, "Reverse geocoding failed");
  }
});

test("no address for the place (LocationIQ's 404) is still a 204, not a failure", async () => {
  const sent = await callProxy({
    upstream: async () => { throw locationIqError(404, "Unable to geocode"); },
  });
  assert.equal(sent.status, 204);
  assert.equal(sent.body, undefined);
  assert.equal(sent.headers["retry-after"], undefined);
  assert.equal(sent.ended, true);
  assert.equal(getServiceStatus().LocationIQ.status, 200, "the service answered: the health chip stays green");
});

test("the proxy never retries by itself: one call to LocationIQ per request, whatever the failure", async () => {
  for (const failure of [
    locationIqError(429, "Rate Limited Second"),
    locationIqError(429, "Rate Limited Minute"),
    locationIqError(500),
    locationIqError(503),
    { code: "ECONNABORTED", message: "timeout of 10000ms exceeded" },
  ]) {
    const before = geocodeCallsToday();
    const sent = await callProxy({ upstream: async () => { throw failure; } });
    assert.equal(sent.calls.length, 1, `${failure.message}: the page retries, not the proxy`);
    assert.equal(geocodeCallsToday(), before + 1);
  }
});

test("a failure's answer never carries the key or the upstream URL", async () => {
  // An axios error holds the request's URL, key included, in `config`.
  const leaky = locationIqError(429, "Rate Limited Second");
  leaky.config = { url: `https://us1.locationiq.com/v1/reverse.php?key=${TEST_KEY}&lat=1&lon=2&format=json` };
  const sent = await callProxy({ upstream: async () => { throw leaky; } });
  // The whole answer is one fixed string and one header, compared exactly:
  // nothing of the error can ride along.
  assert.equal(sent.status, 429);
  assert.equal(sent.body, "Reverse geocoding failed");
  assert.deepEqual(sent.headers, { "retry-after": "1" });
});

test("requests the proxy refuses itself never reach LocationIQ", async () => {
  const unexpected = async (url) => { throw new Error(`unexpected upstream call: ${url}`); };

  for (const query of [{}, { lat: "abc", lon: "1" }, { lat: "91", lon: "0" }, { lat: "0", lon: "-181" }]) {
    const invalid = await callProxy({ upstream: unexpected, query });
    assert.equal(invalid.status, 400, JSON.stringify(query));
    assert.equal(invalid.calls.length, 0);
  }

  for (const settings of [{}, { reverseGeoApiKey: "" }, { reverseGeoApiKey: null }]) {
    const noKey = await callProxy({ upstream: unexpected, settings });
    assert.equal(noKey.status, 503, JSON.stringify(settings));
    assert.equal(noKey.calls.length, 0);
  }
});
