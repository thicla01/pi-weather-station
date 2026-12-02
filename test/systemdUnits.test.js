// Where the systemd units of deploy/ put their start-limit keys, and the
// retry policy each one is meant to have.
//
// systemd reads StartLimitIntervalSec= and StartLimitBurst= under [Unit].
// Under [Service] it still accepts the legacy StartLimitInterval= and
// StartLimitBurst=, but not StartLimitIntervalSec=, which it ignores as an
// unknown key (src/core/load-fragment-gperf.gperf.in; read in systemd's
// source, not observed on a Pi). The Sense HAT units set
// StartLimitIntervalSec=120 under [Service] from 2026-04 to 2026-12: the
// 120 s never applied and their comment described a limit that didn't
// exist, with nothing in the build or the tests to say so.
//
// The decision (maintainer, 2026-12-01; docs/performance-rules.md ›
// Deployment and the fleet):
//   - the Sense HAT units retry without end, written in the unit
//     (StartLimitIntervalSec=0 under [Unit]);
//   - pi-weather-server.service sets no start limit and retries 5 s after
//     each failure without end (systemd's default, 5 starts in 10 s, is
//     never reached at that pace). It is not edited to say so: the updater
//     hashes that unit, so any edit turns the next update into a manual
//     one on every kiosk.
// Changing either is a decision to revisit with the doc, not a test to
// loosen.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const DEPLOY_DIR = path.join(__dirname, "..", "deploy");
const SENSE_HAT_UNITS = ["pi-sensehat.service", "pi-sensehat-clock.service"];
const SERVER_UNIT = "pi-weather-server.service";

/**
 * Parse a systemd unit file into its assignments, each with its section.
 * Comments (`#`, `;`) and blank lines are skipped; continuation lines are not
 * used in deploy/ and not handled.
 *
 * @param {string} text unit file content
 * @returns {{ section: string|null, key: string, value: string, line: number }[]} every `Key=value` line
 */
const parseUnit = (text) => {
  const out = [];
  let section = null;
  text.split("\n").forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith(";")) return;
    const header = line.match(/^\[([^\]]+)\]$/);
    if (header) {
      [, section] = header;
      return;
    }
    const eq = line.indexOf("=");
    if (eq > 0) out.push({ section, key: line.slice(0, eq).trim(), value: line.slice(eq + 1).trim(), line: i + 1 });
  });
  return out;
};

const unitFiles = () => fs.readdirSync(DEPLOY_DIR).filter((name) => name.endsWith(".service"));

const read = (name) => parseUnit(fs.readFileSync(path.join(DEPLOY_DIR, name), "utf8"));

test("deploy/ ships the units this test is about", () => {
  const names = unitFiles();
  for (const name of [...SENSE_HAT_UNITS, SERVER_UNIT]) {
    assert.ok(names.includes(name), `deploy/${name} is gone — update this test and docs/performance-rules.md`);
  }
});

test("every start-limit key of every unit sits under [Unit]", () => {
  for (const name of unitFiles()) {
    for (const { section, key, line } of read(name)) {
      if (!/^StartLimit/.test(key)) continue;
      assert.equal(
        section,
        "Unit",
        `deploy/${name}:${line}: ${key}= is under [${section}]. systemd reads the start-limit keys under [Unit]; ` +
          "under [Service] it ignores StartLimitIntervalSec= and only takes the legacy names."
      );
    }
  }
});

test("the Sense HAT units retry without end, and say so under [Unit]", () => {
  for (const name of SENSE_HAT_UNITS) {
    const entries = read(name);
    const interval = entries.filter(({ key }) => key === "StartLimitIntervalSec");
    assert.deepEqual(
      interval.map(({ section, value }) => [section, value]),
      [["Unit", "0"]],
      `deploy/${name}: expected exactly one StartLimitIntervalSec=0 under [Unit]`
    );
    assert.ok(
      !entries.some(({ key }) => key === "StartLimitBurst" || key === "StartLimitInterval"),
      `deploy/${name}: no burst or legacy interval next to StartLimitIntervalSec=0`
    );
    const restart = entries.find(({ section, key }) => section === "Service" && key === "Restart");
    assert.equal(restart?.value, "on-failure", `deploy/${name}: the retry policy assumes Restart=on-failure`);
  }
});

test("the server unit sets no start limit (decided; editing it costs a manual update on every kiosk)", () => {
  const keys = read(SERVER_UNIT)
    .filter(({ key }) => /^StartLimit/.test(key))
    .map(({ key, line }) => `${key} (line ${line})`);
  assert.deepEqual(keys, [], "see the header of this test and docs/performance-rules.md before capping the server");
  const restart = read(SERVER_UNIT).find(({ section, key }) => section === "Service" && key === "Restart");
  assert.equal(restart?.value, "on-failure");
});

test("the parser sees sections, skips comments and keeps values", () => {
  const entries = parseUnit("[Unit]\n# StartLimitBurst=9\nStartLimitIntervalSec=0\n\n[Service]\n; x=1\nRestart=on-failure\n");
  assert.deepEqual(
    entries.map(({ section, key, value }) => [section, key, value]),
    [
      ["Unit", "StartLimitIntervalSec", "0"],
      ["Service", "Restart", "on-failure"],
    ]
  );
});
