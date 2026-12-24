// Wiring guard for the idle watcher behind sleep mode
// (`client/src/hooks/useIdleDetection.js`).
//
// The fault it pins (seen 2026-12-23 on a stubbed backlight): while sleep is
// off the hook has no listeners, and it used to keep the time of the last
// activity seen before sleep went off. Switched back on hours later, the first
// tick found the kiosk idle past both thresholds and sent it straight to stage
// 2, under the finger that had just touched the toggle.
//
// The hook is a React hook (ESM, state and effects), which this runner cannot
// execute, so these tests read its source: they pin WHERE the last-activity
// time is written, not the effect at run time. The run-time check was made by
// hand, on the same stub (see the CHANGELOG).
//
// Run: `npm test` (Node's built-in `node --test` runner, no deps).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const HOOK_FILE = path.join(__dirname, "..", "client", "src", "hooks", "useIdleDetection.js");

/**
 * Source with block and line comments removed, so prose that names the ref
 * doesn't count as code.
 *
 * @param {string} src JavaScript source
 * @returns {string} the source without comments
 */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

const SRC = stripComments(fs.readFileSync(HOOK_FILE, "utf8"));

test("sleep off: the effect forgets the last activity before it returns", () => {
  assert.match(
    SRC,
    /useEffect\(\(\) => \{\s*if \(!enabled\) \{\s*lastActivityRef\.current = 0;\s*return undefined;\s*\}/,
    "with sleep off the last-activity time must go back to 0, so that switching sleep on starts a fresh idle period",
  );
});

test("arming stamps a new baseline only when none is kept", () => {
  assert.match(
    SRC,
    /if \(lastActivityRef\.current === 0\) \{\s*lastActivityRef\.current = Date\.now\(\);\s*\}/,
    "an arm with a kept time (a settings change while sleep stays on) must not re-stamp it",
  );
});

test("the last-activity time has three writers: sleep off, the arm, a user input", () => {
  const writes = SRC.match(/lastActivityRef\.current = [^;]+;/g) || [];
  assert.deepEqual(writes, [
    "lastActivityRef.current = 0;",
    "lastActivityRef.current = Date.now();",
    "lastActivityRef.current = Date.now();",
  ]);
  // The third one is the input listener, which also wakes the page at once.
  assert.match(
    SRC,
    /const markActive = \(\) => \{\s*lastActivityRef\.current = Date\.now\(\);\s*setStage\(\(current\) => \(current === 0 \? current : 0\)\);\s*\};/,
  );
});

test("the effect re-arms on the master toggle and on each delay", () => {
  assert.match(SRC, /\}, \[enabled, stage1Delay, stage2Enabled, stage2Delay\]\);/);
});
