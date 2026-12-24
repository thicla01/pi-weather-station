// Tests for what a refused request leaves behind (server/debugCtrl.js,
// `logSecurityEvent`, called by the `localhostOnly` gate of server/index.js):
// one `server.log` line and one entry in the events the Debug panel lists.
//
// History (2026-12): both carried the request's whole URL. The remote client
// chooses that text, and Node accepts a request line of several kilobytes, so
// each refusal could write that much to the log. They now carry the path,
// without its query string and cut at 200 characters: `pathForLog`, the rule
// the error log already followed (server/errorHandler.js).
//
// Nothing is sent anywhere: the function is called directly and console.log
// is captured. Run: `npm test`.

const { test, mock } = require("node:test");
const assert = require("node:assert/strict");

const { logSecurityEvent, __test: { securityEvents } } = require("../server/debugCtrl");
const { pathForLog } = require("../server/errorHandler");

const PEER = "192.0.2.10";
const MAX_PATH = 200;
// Node's default limit for a request line and its headers together.
const LONGEST_URL = 16 * 1024;

/**
 * Call logSecurityEvent once and return what it logged and stored.
 *
 * @param {string} method HTTP method of the refused request
 * @param {string} url its URL, as the gate passes it
 * @returns {{lines: Array<string>, event: Object}} the console lines and the
 *   newest stored event
 */
function refuse(method, url) {
  const lines = [];
  const logMock = mock.method(console, "log", (...args) => { lines.push(args.join(" ")); });
  try {
    logSecurityEvent(PEER, method, url);
  } finally {
    logMock.mock.restore();
  }
  return { lines, event: securityEvents[0] };
}

test("pathForLog: the path alone, cut at 200 characters", () => {
  assert.equal(pathForLog("/settings"), "/settings");
  assert.equal(pathForLog("/setting?key=weatherApiKey"), "/setting");
  assert.equal(pathForLog("/a?b?c"), "/a");
  assert.equal(pathForLog(`/${"x".repeat(MAX_PATH - 1)}`), `/${"x".repeat(MAX_PATH - 1)}`);
  assert.equal(pathForLog(`/${"x".repeat(MAX_PATH)}`), `/${"x".repeat(MAX_PATH - 1)}…`);
  for (const nothing of [undefined, null, "", "?x=1"]) assert.equal(pathForLog(nothing), "?");
});

test("a refusal logs one line: method, path and peer", () => {
  const { lines, event } = refuse("POST", "/settings");
  assert.deepEqual(lines, [`[security] BLOCKED POST /settings from ${PEER}`]);
  assert.equal(event.method, "POST");
  assert.equal(event.url, "/settings");
  assert.equal(event.ip, PEER);
  assert.ok(!Number.isNaN(Date.parse(event.time)));
});

test("the query string is neither logged nor stored", () => {
  const { lines, event } = refuse("DELETE", "/setting?key=weatherApiKey&token=SECRET-QUERY-7c1e");
  assert.deepEqual(lines, [`[security] BLOCKED DELETE /setting from ${PEER}`]);
  assert.equal(event.url, "/setting");
});

test("the longest URL Node accepts costs a line of a few hundred bytes", () => {
  const { lines, event } = refuse("POST", `/${"a".repeat(LONGEST_URL)}?${"b".repeat(LONGEST_URL)}`);
  assert.equal(lines.length, 1);
  assert.equal(event.url.length, MAX_PATH + 1, "200 characters and the ellipsis");
  assert.ok(lines[0].length < 260, `the line is ${lines[0].length} characters long`);
  assert.ok(!lines[0].includes("b"), "part of the query string reached the log");
});

test("the Debug panel's list holds 50 events at most, newest first", () => {
  for (let i = 0; i < 60; i++) refuse("POST", `/api/update?n=${i}`);
  const { event } = refuse("PUT", "/settings");
  assert.equal(securityEvents.length, 50);
  assert.equal(event.method, "PUT");
  assert.equal(securityEvents[1].url, "/api/update");
});
