// Regression tests for two faults of the NWS alert source, both found on the
// live feed of 2026-12-24 02:51 UTC (897 features, `/alerts/active`):
//
//   1. 36 features only announced the END of their event ("The Flood Watch has
//      been cancelled.", "…has been replaced. Please see the latest
//      information…") and were shown as alerts in effect. Their P-VTEC action
//      (CAN / EXP / UPG) is the only field that tells them from a live message.
//   2. `expiresAt` read `expires` (end of the MESSAGE's validity) before `ends`
//      (end of the EVENT): 78 of the 861 live alerts carried an end time
//      already past, a Winter Storm Warning in effect until the next noon
//      among them.
//
// Every fixture below keeps the values of a real feature of that feed (event,
// severity, message type, times, P-VTEC string); the text is cut short. The
// cases marked synthetic are not from the feed: it had no feature with more
// than one string in `parameters.VTEC`, no H-VTEC string and no test message
// with a P-VTEC.
//
// Run: `npm test` (Node's built-in `node --test` runner, no deps).

const { test } = require("node:test");
const assert = require("node:assert/strict");

const { __test: nwsTest } = require("../server/govAlertSources/nws");

const { normalize, isTerminalVtecMessage } = nwsTest;

/**
 * Build a feature of the `/alerts/active` shape.
 *
 * @param {Object} props properties of the feature
 * @param {Array<string>} [vtec] P-VTEC strings; omitted → no `VTEC` parameter
 * @returns {Object} GeoJSON feature
 */
const feature = (props, vtec) => ({
  id: "https://api.weather.gov/alerts/urn:oid:fixture",
  geometry: null,
  properties: {
    status: "Actual",
    ...props,
    parameters: vtec ? { VTEC: vtec } : {},
  },
});

// "The Flood Watch has been cancelled." — NWS Mobile AL.
const CANCELLED = feature({
  event: "Flood Watch",
  severity: "Minor",
  messageType: "Alert",
  sent: "2026-12-23T20:06:00-06:00",
  expires: "2026-12-23T20:21:12-06:00",
  ends: "2026-12-24T00:00:00-06:00",
  headline: "The Flood Watch has been cancelled.",
  description: "The Flood Watch has been cancelled and is no longer in effect.",
}, ["/O.CAN.KMOB.FA.A.0006.000000T0000Z-261224T0600Z/"]);

// "Winds have decreased below advisory criteria." — NWS Aberdeen SD.
const EXPIRED = feature({
  event: "Wind Advisory",
  severity: "Moderate",
  messageType: "Update",
  sent: "2026-12-23T20:41:00-06:00",
  expires: "2026-12-23T21:45:00-06:00",
  ends: "2026-12-23T21:00:00-06:00",
  headline: "Wind Advisory issued December 23 at 8:41PM CST until December 23 at 9:00PM CST by NWS Aberdeen SD",
  description: "Winds have decreased below advisory criteria.",
}, ["/O.EXP.KABR.WI.Y.0026.000000T0000Z-261224T0300Z/"]);

// "The Winter Weather Advisory has been replaced." — NWS Spokane WA.
const UPGRADED = feature({
  event: "Winter Weather Advisory",
  severity: "Moderate",
  messageType: "Alert",
  sent: "2026-12-23T15:04:00-08:00",
  expires: "2026-12-23T15:19:26-08:00",
  ends: "2026-12-25T16:00:00-08:00",
  headline: "The Winter Weather Advisory has been replaced. Please see the latest information from NWS Spokane WA on this developing situation.",
}, ["/O.UPG.KOTX.WW.Y.0031.261224T1200Z-261226T0000Z/"]);

// Still in effect, `expires` already past when the feed was read — NWS La Crosse WI.
const CONTINUED = feature({
  event: "Winter Storm Warning",
  severity: "Severe",
  messageType: "Update",
  sent: "2026-12-23T12:21:00-06:00",
  expires: "2026-12-23T20:30:00-06:00",
  ends: "2026-12-24T12:00:00-06:00",
  headline: "Winter Storm Warning issued December 23 at 12:21PM CST until December 24 at 12:00PM CST by NWS La Crosse WI",
}, ["/O.CON.KARX.WS.W.0005.000000T0000Z-261224T1800Z/"]);

// A new short-fuse warning, `ends` equal to `expires` — NWS Tallahassee FL.
const NEW_WARNING = feature({
  event: "Flash Flood Warning",
  severity: "Severe",
  messageType: "Alert",
  sent: "2026-12-23T21:50:00-05:00",
  expires: "2026-12-24T01:15:00-05:00",
  ends: "2026-12-24T01:15:00-05:00",
}, ["/O.NEW.KTAE.FF.W.0083.261224T0250Z-261224T0615Z/"]);

// Until further notice: no `ends` — NWS Melbourne FL.
const NO_ENDS = feature({
  event: "Flood Warning",
  severity: "Severe",
  messageType: "Update",
  sent: "2026-12-23T21:48:00-05:00",
  expires: "2026-12-24T12:15:00-05:00",
  ends: null,
}, ["/O.CON.KMLB.FL.W.0003.000000T0000Z-000000T0000Z/"]);

// No P-VTEC at all — NWS Jacksonville FL.
const NO_VTEC = feature({
  event: "Special Weather Statement",
  severity: "Moderate",
  messageType: "Alert",
  sent: "2026-12-23T21:38:00-05:00",
  expires: "2026-12-23T22:45:00-05:00",
  ends: null,
});

test("isTerminalVtecMessage: CAN, EXP and UPG messages are terminal", () => {
  assert.equal(isTerminalVtecMessage(CANCELLED), true);
  assert.equal(isTerminalVtecMessage(EXPIRED), true);
  assert.equal(isTerminalVtecMessage(UPGRADED), true);
});

test("isTerminalVtecMessage: every action that leaves the event in effect is kept", () => {
  assert.equal(isTerminalVtecMessage(CONTINUED), false);
  assert.equal(isTerminalVtecMessage(NEW_WARNING), false);
  assert.equal(isTerminalVtecMessage(NO_ENDS), false);
  // The other live actions seen in the feed (EXT, EXA, EXB) and the two it did
  // not show (COR, ROU).
  for (const action of ["EXT", "EXA", "EXB", "COR", "ROU"]) {
    const f = feature({ event: "Gale Warning" }, [`/O.${action}.PAJK.GL.W.0167.000000T0000Z-261224T1500Z/`]);
    assert.equal(isTerminalVtecMessage(f), false, `${action} must stay`);
  }
});

test("isTerminalVtecMessage: a message without P-VTEC is never terminal", () => {
  assert.equal(isTerminalVtecMessage(NO_VTEC), false);
  assert.equal(isTerminalVtecMessage(feature({ event: "Air Quality Alert" }, [])), false);
  assert.equal(isTerminalVtecMessage({ properties: { parameters: { VTEC: "not-an-array" } } }), false);
  assert.equal(isTerminalVtecMessage({ properties: {} }), false);
  assert.equal(isTerminalVtecMessage(null), false);
  assert.equal(isTerminalVtecMessage(undefined), false);
});

test("isTerminalVtecMessage: one live action among several keeps the message (synthetic)", () => {
  // A message that upgrades a watch while it issues the warning.
  const mixed = feature({ event: "Winter Storm Warning" }, [
    "/O.UPG.KGRR.WS.A.0003.261224T0900Z-261225T0000Z/",
    "/O.NEW.KGRR.WS.W.0004.261224T0900Z-261225T0000Z/",
  ]);
  assert.equal(isTerminalVtecMessage(mixed), false);
  // Two terminal actions and nothing else: still terminal.
  const allOver = feature({ event: "Winter Storm Watch" }, [
    "/O.CAN.KGRR.WS.A.0003.000000T0000Z-261225T0000Z/",
    "/O.EXP.KGRR.WW.Y.0011.000000T0000Z-261224T0600Z/",
  ]);
  assert.equal(isTerminalVtecMessage(allOver), true);
});

test("isTerminalVtecMessage: strings that are not P-VTEC do not count (synthetic)", () => {
  // An H-VTEC string beside a cancellation: the P-VTEC action decides alone.
  const withHvtec = feature({ event: "Flood Warning" }, [
    "/O.CAN.KMLB.FL.W.0003.000000T0000Z-000000T0000Z/",
    "/ASTF1.1.ER.261220T0000Z.261222T1200Z.261223T0600Z.NO/",
  ]);
  assert.equal(isTerminalVtecMessage(withHvtec), true);
  // Nothing parseable: not terminal.
  assert.equal(isTerminalVtecMessage(feature({ event: "Flood Warning" }, ["", "CAN", 42, null])), false);
  // Leading and trailing spaces are tolerated.
  assert.equal(isTerminalVtecMessage(feature({ event: "Flood Watch" }, ["  /O.CAN.KMOB.FA.A.0006.000000T0000Z-261224T0600Z/  "])), true);
});

test("normalize: a terminal message is dropped, like a feature without an event", () => {
  assert.equal(normalize(CANCELLED), null);
  assert.equal(normalize(EXPIRED), null);
  assert.equal(normalize(UPGRADED), null);
});

test("normalize: live messages keep their tier and severity", () => {
  const warning = normalize(CONTINUED);
  assert.equal(warning.eventType, "Winter Storm Warning");
  assert.equal(warning.severity, "severe");
  assert.equal(warning.tier, "red");
  assert.equal(normalize(NEW_WARNING).tier, "red");
  assert.equal(normalize(NO_VTEC).tier, "orange");
});

test("normalize: expiresAt is the end of the event, not of the message", () => {
  // `expires` 20:30 had passed while the warning ran until the next noon.
  assert.equal(normalize(CONTINUED).expiresAt, "2026-12-24T12:00:00-06:00");
  assert.equal(normalize(NEW_WARNING).expiresAt, "2026-12-24T01:15:00-05:00");
});

test("normalize: without `ends`, expiresAt falls back to `expires`", () => {
  assert.equal(normalize(NO_ENDS).expiresAt, "2026-12-24T12:15:00-05:00");
  assert.equal(normalize(NO_VTEC).expiresAt, "2026-12-23T22:45:00-05:00");
  assert.equal(normalize(feature({ event: "Flood Advisory", ends: "", expires: "2026-12-24T03:00:00-05:00" })).expiresAt, "2026-12-24T03:00:00-05:00");
});

test("normalize: neither `ends` nor `expires` gives a null expiresAt", () => {
  assert.equal(normalize(feature({ event: "Air Quality Alert" })).expiresAt, null);
});

test("normalize: a terminal TEST message is dropped too (synthetic)", () => {
  // Nothing to reveal behind the localhost-only "Show test alerts" toggle: the
  // message says its event is over.
  const overTest = feature(
    { event: "Tsunami Warning", severity: "Extreme", status: "Test" },
    ["/T.CAN.PAAQ.TS.W.0001.000000T0000Z-261224T0600Z/"],
  );
  assert.equal(normalize(overTest), null);
  const liveTest = feature(
    { event: "Tsunami Warning", severity: "Extreme", status: "Test" },
    ["/T.NEW.PAAQ.TS.W.0001.261224T0000Z-261224T0600Z/"],
  );
  assert.equal(normalize(liveTest).isTest, true);
});
