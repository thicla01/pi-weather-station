// Regression tests for the OpenAQ source's redirect policy
// (server/airQualitySources/openaq.js).
//
// OpenAQ v3 takes its API key in an `X-API-Key` header. axios follows
// redirects by default, and when a redirect leaves the host its redirect
// layer (follow-redirects) strips `Authorization` but forwards a custom
// header such as `X-API-Key`: a 3xx answer would hand the key to whatever
// origin its `Location` names. Both keyed calls therefore refuse redirects
// (`maxRedirects: 0`).
//
// A stubbed `axios.get` skips the redirect layer and would only prove that
// an option is present. These tests run the real axios against two local
// HTTP servers on ephemeral ports: "upstream" stands in for api.openaq.org,
// "elsewhere" is the other origin a redirect points to. `axios.get` is
// wrapped only to swap the origin of the URL; the options the source passes
// go through untouched. The assertion that fails without the fix is
// "elsewhere received no request" — `tryAqi` returns null either way.
//
// node --test runs each file in its own process, so the source's cache and
// the service-status map start empty here.
//
// Run: `npm test` (uses Node's built-in `node --test` runner, no deps).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

const axios = require("axios").default;

const openaq = require("../server/airQualitySources/openaq");
const { getServiceStatus } = require("../server/serviceStatus");

const OPENAQ_ORIGIN = "https://api.openaq.org";
// Not a key: only a value the fake servers can recognise.
const FAKE_KEY = "test-value-not-an-openaq-key";
const LOCATION_ID = 4242;
const SENSOR_ID = 7;

/**
 * Start an HTTP server on an ephemeral loopback port.
 *
 * @param {Function} handler `(req, res)` request listener
 * @returns {Promise<{server: http.Server, origin: String}>}
 */
function listen(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, origin: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

/**
 * Answer a request with a JSON body.
 *
 * @param {http.ServerResponse} res
 * @param {Number} status
 * @param {Object} body
 */
function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

/**
 * Answer a request with a 302 to another URL.
 *
 * @param {http.ServerResponse} res
 * @param {String} location Absolute URL
 */
function redirectTo(res, location) {
  res.writeHead(302, { Location: location });
  res.end();
}

/**
 * What a fake server keeps of a request it received.
 *
 * @param {http.IncomingMessage} req
 * @returns {{path: String, apiKey: ?String}}
 */
function seen(req) {
  return { path: req.url, apiKey: req.headers["x-api-key"] ?? null };
}

/**
 * Stand up the two servers and send the source's OpenAQ requests to the
 * first one. `respond(req, res, elsewhereOrigin)` scripts the upstream;
 * "elsewhere" answers every request with an empty, well-formed OpenAQ
 * body, so that without the fix a followed redirect ends quietly (as it
 * would in production) and only the request log tells.
 *
 * @param {Object} t node:test context (mock + cleanup are tied to it)
 * @param {Function} respond Upstream request handler
 * @returns {Promise<{upstreamRequests: Array, elsewhereRequests: Array}>}
 */
async function fakeOpenAq(t, respond) {
  const elsewhereRequests = [];
  const elsewhere = await listen((req, res) => {
    elsewhereRequests.push(seen(req));
    sendJson(res, 200, { results: [] });
  });
  const upstreamRequests = [];
  const upstream = await listen((req, res) => {
    upstreamRequests.push(seen(req));
    respond(req, res, elsewhere.origin);
  });
  t.after(() => {
    for (const { server } of [upstream, elsewhere]) {
      server.closeAllConnections();
      server.close();
    }
  });

  const realGet = axios.get.bind(axios);
  t.mock.method(axios, "get", (url, options) => {
    assert.ok(url.startsWith(`${OPENAQ_ORIGIN}/`), `unexpected upstream URL: ${url}`);
    return realGet(upstream.origin + url.slice(OPENAQ_ORIGIN.length), options);
  });

  return { upstreamRequests, elsewhereRequests };
}

/**
 * The OpenAQ entry of the service-status map (a copy), or an empty object
 * before the first recorded call.
 *
 * @returns {Object}
 */
const openAqStatus = () => ({ ...getServiceStatus()[openaq.SERVICE_NAME] });

/**
 * A refused redirect must count as a failure. serviceStatus (and the
 * health classifier after it) take any status from 200 to 399 for a
 * success, so the raw 302 would refresh `lastSuccess` and reset the
 * failure count.
 *
 * @param {Object} before `openAqStatus()` taken before the call
 * @param {RegExp} comment Expected comment
 */
function assertRecordedAsFailure(before, comment) {
  const entry = openAqStatus();
  assert.ok(entry.status >= 400, `recorded under a success status: ${entry.status}`);
  assert.equal(entry.consecutiveFailures, (before.consecutiveFailures || 0) + 1);
  assert.equal(entry.lastSuccess, before.lastSuccess ?? null);
  assert.match(entry.comment, comment);
}

/**
 * Path of a logged request, without its query string.
 *
 * @param {{path: String}} request
 * @returns {String}
 */
const pathOf = (request) => request.path.split("?")[0];

// One station with one PM2.5 sensor, at the coordinates the tests ask for.
const locationAt = (latitude, longitude) => ({
  id: LOCATION_ID,
  name: "Fixture station",
  coordinates: { latitude, longitude },
  sensors: [{ id: SENSOR_ID, parameter: { name: "pm25", units: "µg/m³" } }],
});

// Each test uses its own coordinates: the source caches per 0.1° cell.

test("locations search: a 302 is refused, the key never reaches the redirect target", async (t) => {
  const { upstreamRequests, elsewhereRequests } = await fakeOpenAq(t, (req, res, elsewhereOrigin) => {
    redirectTo(res, `${elsewhereOrigin}${req.url}`);
  });
  const before = openAqStatus();

  const result = await openaq.tryAqi(-10.5, 20.5, { openAqApiKey: FAKE_KEY });

  // The keyed request went to the upstream it was meant for…
  assert.equal(upstreamRequests.length, 1);
  assert.equal(pathOf(upstreamRequests[0]), "/v3/locations");
  assert.equal(upstreamRequests[0].apiKey, FAKE_KEY);
  // …and nothing followed the redirect.
  assert.deepEqual(elsewhereRequests, []);
  // The source's usual failure result: null, no exception.
  assert.equal(result, null);
  assertRecordedAsFailure(before, /^locations search failed \(redirect 302 refused\)$/);
});

test("latest measurements: a 302 on the second keyed call is refused too", async (t) => {
  const lat = 30.5;
  const lon = 40.5;
  const { upstreamRequests, elsewhereRequests } = await fakeOpenAq(t, (req, res, elsewhereOrigin) => {
    const path = pathOf(seen(req));
    if (path === "/v3/locations") return sendJson(res, 200, { results: [locationAt(lat, lon)] });
    if (path === `/v3/locations/${LOCATION_ID}/latest`) return redirectTo(res, `${elsewhereOrigin}${req.url}`);
    return sendJson(res, 404, {});
  });
  const before = openAqStatus();

  const result = await openaq.tryAqi(lat, lon, { openAqApiKey: FAKE_KEY });

  assert.deepEqual(upstreamRequests.map(pathOf), ["/v3/locations", `/v3/locations/${LOCATION_ID}/latest`]);
  assert.ok(upstreamRequests.every((request) => request.apiKey === FAKE_KEY));
  assert.deepEqual(elsewhereRequests, []);
  assert.equal(result, null);
  assertRecordedAsFailure(
    before,
    new RegExp(`^latest measurements failed for location ${LOCATION_ID} \\(redirect 302 refused\\)$`)
  );
});

test("control: answered directly, the same two keyed calls still yield a reading", async (t) => {
  const lat = -50.5;
  const lon = 60.5;
  const { upstreamRequests, elsewhereRequests } = await fakeOpenAq(t, (req, res) => {
    const path = pathOf(seen(req));
    if (path === "/v3/locations") return sendJson(res, 200, { results: [locationAt(lat, lon)] });
    if (path === `/v3/locations/${LOCATION_ID}/latest`) {
      // 9.0 µg/m³ is the top of EPA's "Good" PM2.5 band: AQI 50.
      return sendJson(res, 200, {
        results: [{ sensorsId: SENSOR_ID, value: 9.0, datetime: { utc: new Date().toISOString() } }],
      });
    }
    return sendJson(res, 404, {});
  });

  const result = await openaq.tryAqi(lat, lon, { openAqApiKey: FAKE_KEY });

  assert.equal(upstreamRequests.length, 2);
  assert.deepEqual(elsewhereRequests, []);
  assert.equal(result.source, "OpenAQ");
  assert.equal(result.value, 50);
  assert.equal(result.pollutant, "pm25");
  assert.equal(result.stationDistanceKm, 0);
  assert.equal(openAqStatus().status, 200);
});
