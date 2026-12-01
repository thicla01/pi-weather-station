// Locks in the kiosk-performance rule "no `infinite` animation on a surface
// that can stay on screen" (CLAUDE.md › Kiosk performance, detail in
// docs/performance-rules.md) over ALL of client/src.
//
// Why: an animation that never ends keeps the compositor producing a frame at
// every vsync, so the Pi's GPU never goes idle. The update badge's pulse — a
// 7 px dot, `animation: … infinite` — kept a kiosk ~12 °C hotter until it was
// made finite (CHANGELOG 3.2.0, "Update-available badge no longer pins the Pi
// GPU"; see the comment above `update-pulse` in ControlButtons/styles.css). Nothing in the
// build, lint or console notices it: the page just runs hot. The overlay
// shell's own stylesheets already ban `infinite` (test/piShellGeometry.test.js);
// this guard covers every other surface, and any new one.
//
// What it flags, comments stripped:
//   - CSS (`.css` files): the keyword `infinite` (an `animation` shorthand or
//     `animation-iteration-count`);
//   - markup (`index.html`, `.svg` files): `infinite` in an inline style, and
//     `indefinite` (SVG SMIL `repeatCount` / `repeatDur`);
//   - JS (`.js` / `.jsx`): the word `infinite` in code (an inline style or a
//     CSS string, e.g. `style={{ animation: "spin 1s linear infinite" }}`),
//     `iterations: Infinity` (Web Animations API, `element.animate`), and
//     `indefinite` (SVG SMIL `repeatCount` / `repeatDur`).
//
// The one exception, as the rule words it: a wait indicator mounted while a
// request runs and removed when it ends. The two that exist are listed in
// ALLOWED with their exact count — the mobile layout's pull-to-refresh spinner
// (`.ptrSpinning`, set only while `refreshing`) and the Debug panel's tool
// icons (`.spin`, set only while a refresh / update check is in flight;
// localhost-only). The list is shrink-only in spirit: adding a file, or a
// second occurrence to a listed one, is a deliberate edit here that a review
// must justify; when one goes away, strike it.
//
// Same spirit as react19Guards.test.js: mechanical, source-level, loud.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const SRC_DIR = path.join(__dirname, "..", "client", "src");

// file (relative to client/src) → exact number of occurrences allowed.
const ALLOWED = {
  // Pull-to-refresh spinner: `.ptrSpinning` is set only while `refreshing`.
  "components/ambient/LayoutMobile/styles.css": 1,
  // Refresh / update-check icons: `.spin` is set only while a request is in flight (localhost-only panel).
  "components/ambient/DebugPanel/styles.css": 1,
};

const RULE_POINTER = "CLAUDE.md › Kiosk performance, docs/performance-rules.md";

/**
 * Recursively collect the files under a directory whose name passes `keep`.
 *
 * @param {string} dir directory to walk
 * @param {(name: string) => boolean} keep file-name filter
 * @returns {string[]} absolute paths of the files kept
 */
const walk = (dir, keep) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(p, keep);
    return keep(entry.name) ? [p] : [];
  });

/**
 * Path relative to client/src, forward slashes on every OS.
 *
 * @param {string} file absolute path
 * @returns {string} e.g. "components/ambient/LayoutMobile/styles.css"
 */
const rel = (file) => path.relative(SRC_DIR, file).split(path.sep).join("/");

/**
 * Remove CSS block comments.
 *
 * @param {string} css raw stylesheet
 * @returns {string} the stylesheet without its comments
 */
const stripCssComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

// A string or template literal (kept), or a comment (dropped). A `//` right
// after `:` or `\` is not a comment (a URL in JSX text, an escaped slash in a
// regex literal).
const JS_LITERAL_OR_COMMENT =
  /("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\/\*[\s\S]*?\*\/|(?<![:\\])\/\/[^\n]*/g;

/**
 * Remove JS comments in one left-to-right pass that steps over string and
 * template literals, so a `//` or a slash-star inside a literal stays code
 * (a `"url(//cdn…)"` would otherwise hide the rest of its line, and an
 * `Accept` header's star-slash-star everything up to the next comment's end).
 * Regex literals are not parsed: this guard only needs the words.
 *
 * @param {string} code raw source
 * @returns {string} the source without its comments
 */
const stripJsComments = (code) => code.replace(JS_LITERAL_OR_COMMENT, (match, literal) => literal ?? "");

/**
 * Remove HTML comments, then CSS comments (for inline `<style>` blocks). A
 * plain scan rather than a `<!--…-->` regex replace, which CodeQL reads as an
 * incomplete HTML sanitizer (js/incomplete-multi-character-sanitization) —
 * this only feeds a word count. An unclosed `<!--` is kept, so whatever
 * follows it is still counted (a loud failure, never a hidden occurrence).
 *
 * @param {string} html raw document
 * @returns {string} the document without its comments
 */
const stripHtmlComments = (html) => {
  let out = "";
  let from = 0;
  for (;;) {
    const open = html.indexOf("<!--", from);
    const close = open === -1 ? -1 : html.indexOf("-->", open + 4);
    if (close === -1) return stripCssComments(out + html.slice(from));
    out += html.slice(from, open);
    from = close + 3;
  }
};

const CSS_PATTERNS = [/\binfinite\b/g];
const JS_PATTERNS = [/\binfinite\b/g, /\biterations\s*:\s*(?:Infinity|Number\.POSITIVE_INFINITY)\b/g, /\bindefinite\b/g];
const MARKUP_PATTERNS = [/\binfinite\b/g, /\bindefinite\b/g];

/**
 * Count every never-ending animation in client/src, per file.
 *
 * @returns {Record<string, number>} file (relative to client/src) → occurrences, files with none left out
 */
const countInfinite = () => {
  const found = {};
  const files = walk(SRC_DIR, (name) => /\.(css|jsx?|html|svg)$/.test(name));
  for (const file of files) {
    const raw = fs.readFileSync(file, "utf8");
    let src;
    let patterns;
    if (file.endsWith(".css")) {
      src = stripCssComments(raw);
      patterns = CSS_PATTERNS;
    } else if (file.endsWith(".html") || file.endsWith(".svg")) {
      src = stripHtmlComments(raw);
      patterns = MARKUP_PATTERNS;
    } else {
      src = stripJsComments(raw);
      patterns = JS_PATTERNS;
    }
    const n = patterns.reduce((sum, re) => sum + (src.match(re) || []).length, 0);
    if (n > 0) found[rel(file)] = n;
  }
  return found;
};

test("the walk sees client/src's stylesheets and scripts (guard against a silent empty scan)", () => {
  const css = walk(SRC_DIR, (name) => name.endsWith(".css"));
  const js = walk(SRC_DIR, (name) => /\.jsx?$/.test(name));
  assert.ok(css.length > 20, `only ${css.length} stylesheets found under client/src — did the tree move?`);
  assert.ok(js.length > 50, `only ${js.length} scripts found under client/src — did the tree move?`);
  for (const file of Object.keys(ALLOWED)) {
    assert.ok(fs.existsSync(path.join(SRC_DIR, file)), `ALLOWED lists a file that no longer exists: ${file} — strike it`);
  }
});

test("no `infinite` animation anywhere in client/src but the listed request-bound spinners", () => {
  assert.deepEqual(
    countInfinite(),
    ALLOWED,
    "A never-ending animation keeps the kiosk's GPU from going idle (" +
      RULE_POINTER +
      "). Make it finite (e.g. `… 4 forwards`, then hold); only a wait indicator mounted for the length of a request may loop, " +
      "and adding one is a deliberate edit of ALLOWED in this test, to the exact count. If a listed one went away, strike it."
  );
});

test("the comment strippers keep what the guard must see and drop what it must not", () => {
  // CSS: a comment mentioning the word is ignored; a declaration is counted.
  const css = "/* not infinite */ .a { animation: x 1s linear infinite; }";
  assert.equal((stripCssComments(css).match(/\binfinite\b/g) || []).length, 1);
  // JS: line and block comments go; a `//` or a slash-star inside a string
  // stays code and hides nothing after it.
  const js = [
    "// avoids an infinite re-render loop",
    "/* infinite */",
    'const url = "https://example.test/x"; // infinite',
    'const s = { animation: "spin 1s linear infinite" };',
    "el.animate(frames, { iterations: Infinity });",
    '<animate repeatCount="indefinite" />',
    'const bg = "url(//cdn.example.test/a.png)"; const t = { animation: "x 1s infinite" };',
    'fetch(u, { headers: { Accept: "*/*" } });',
    'const v = `${a} // ${b}`; el.style.animation = "y 1s infinite";',
    'const w = "x"// infinite',
    "/** a doc comment */",
  ].join("\n");
  const code = stripJsComments(js);
  assert.match(code, /https:\/\/example\.test\/x/);
  const n = JS_PATTERNS.reduce((sum, re) => sum + (code.match(re) || []).length, 0);
  assert.equal(n, 5);
  // Markup: an HTML comment is ignored; SMIL `indefinite` is counted.
  const svg = stripHtmlComments('<!-- infinite --><animate repeatCount="indefinite" />');
  assert.equal(MARKUP_PATTERNS.reduce((sum, re) => sum + (svg.match(re) || []).length, 0), 1);
});
