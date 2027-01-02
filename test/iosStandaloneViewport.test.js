// A web app installed on an iOS / iPadOS home screen (viewport-fit=cover,
// black-translucent status bar) is laid out under the status bar, and with
// `100dvh` roots it stopped short of the screen's bottom edge by the status
// bar's height: an empty band under the dock (an iPad Pro 13", 2027-01).
// `100vh` on <html>, <body> and the layout roots reaches the edge there, and
// what sits at the top of the screen starts below `env(safe-area-inset-top)`.
//
// Pinned here because nothing else gives a signal: no kiosk, desktop browser
// or Safari tab matches the gate, so a root put back on a bare `100dvh`, or a
// rule moved out of the gate (which would shift a kiosk's controls or change
// its viewport unit), builds, lints and looks the same everywhere we test.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const SRC = path.join(__dirname, "..", "client", "src");
const css = (...parts) => fs.readFileSync(path.join(SRC, ...parts), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

const MAIN = css("styles", "main.css");
const RESET = css("ui", "reset.css");
const AMBIENT = css("components", "AmbientLayers", "styles.css");
const DESKTOP = css("components", "ambient", "LayoutDesktop", "styles.css");
const PI = css("components", "ambient", "LayoutPi", "styles.css");
const MOBILE = css("components", "ambient", "LayoutMobile", "styles.css");
const MAP = css("components", "WeatherMap", "styles.css");
const CHIP = css("components", "ambient", "FloatingMiniBanner", "styles.css");
const DOCK = css("components", "ambient", "BottomDock", "styles.css");

const GATE = /@supports \(-webkit-touch-callout: none\) \{\s*@media \(display-mode: standalone\) \{/g;

/**
 * Splits a stylesheet into what the iOS-standalone gate wraps and the rest.
 *
 * @param {string} source stylesheet text, comments removed
 * @returns {{gated: string, rest: string}} the gated blocks' bodies, and the sheet without them
 */
const split = (source) => {
  let gated = "";
  let rest = "";
  let from = 0;
  for (const m of source.matchAll(GATE)) {
    let depth = 2;
    let i = m.index + m[0].length;
    const bodyStart = i;
    while (depth > 0) {
      assert.ok(i < source.length, "unbalanced gate block");
      if (source[i] === "{") depth += 1;
      if (source[i] === "}") depth -= 1;
      i += 1;
    }
    gated += source.slice(bodyStart, i);
    rest += source.slice(from, m.index);
    from = i;
  }
  return { gated, rest: rest + source.slice(from) };
};

const norm = (s) => s.replace(/\s+/g, " ").trim();

test("iOS home-screen app: <html>, <body> and --app-height take 100vh inside the gate only; everything else keeps 100dvh", () => {
  const { gated, rest } = split(MAIN);
  assert.match(norm(gated), /html, body \{ height: 100vh; \}/);
  assert.match(norm(gated), /:root \{ --app-height: 100vh; \}/);
  assert.match(norm(rest), /:root \{ --app-height: 100dvh; \}/);
  assert.doesNotMatch(rest, /100vh/, "outside the gate, main.css sets no 100vh");
  // One gate, and it needs both conditions: iOS WebKit, and the installed (standalone) app.
  assert.equal([...MAIN.matchAll(GATE)].length, 1);
  assert.doesNotMatch(MAIN, /display-mode:\s*fullscreen/, "a kiosk browser in full screen must not match");
});

test("iOS home-screen app: the layout roots read --app-height, never a bare 100dvh", () => {
  for (const [name, source, count] of [["AmbientLayers", AMBIENT, 1], ["LayoutDesktop", DESKTOP, 1], ["LayoutPi", PI, 2]]) {
    assert.equal((source.match(/height: var\(--app-height, 100dvh\);/g) || []).length, count, `${name}: roots on --app-height`);
    assert.doesNotMatch(source, /height:\s*100dvh/, `${name}: a bare 100dvh root stops short of the screen's bottom edge on iOS`);
  }
});

test("iOS home-screen app: what sits at the top of LayoutPi and LayoutDesktop starts below the status bar, inside the gate only", () => {
  const top = "env(safe-area-inset-top, 0px)";
  const expected = [
    [RESET, '.ambientRoot[data-layout="pi"] .leaflet-top.leaflet-left, .ambientRoot[data-layout="desktop"] .leaflet-top.leaflet-left', `top: calc(var(--c-edge-gap, 16px) + ${top});`],
    [MAP, ':global(.ambientRoot[data-layout="desktop"]) .radar-focus-btn.radar-focus-btn, :global(.ambientRoot[data-layout="desktop"]) .radar-focus-toast', `top: calc(110px + ${top});`],
    [MAP, ':global(.ambientRoot[data-layout="pi"]) .radar-focus-btn.radar-focus-btn, :global(.ambientRoot[data-layout="pi"]) .radar-focus-toast', `top: calc(100px + ${top});`],
    [DESKTOP, ".heroSlot, .rail", `top: calc(var(--c-edge-gap) + ${top});`],
    [PI, ":global(.ambientRoot) .layout[data-pi-shell] .railFrame", `top: calc(var(--pi-rail-top) + ${top});`],
    [PI, ":global(.ambientRoot) .layout[data-pi-shell] .railFrame", `max-height: calc(100% - var(--pi-rail-top) - ${top} - var(--c-dock-height) - var(--pi-rail-dock-gap));`],
    [PI, ":global(.ambientRoot) .layout[data-pi-shell] .sheet", `padding-top: ${top};`],
    [CHIP, ':global(.ambientRoot[data-layout="pi"]) .banner.banner, :global(.ambientRoot[data-layout="desktop"]) .banner.banner', `top: calc(16px + ${top});`],
  ];
  for (const [source, selector, declaration] of expected) {
    const { gated } = split(source);
    const flat = norm(gated);
    const at = flat.indexOf(`${selector} {`);
    assert.notEqual(at, -1, `no gated rule for ${selector}`);
    const body = flat.slice(at, flat.indexOf("}", at));
    assert.ok(body.includes(declaration), `${selector}: ${declaration}`);
  }
  // Outside the gate these sheets never read the top inset: a kiosk's controls stay where they are.
  for (const [name, source] of [["reset.css", RESET], ["WeatherMap", MAP], ["LayoutDesktop", DESKTOP], ["LayoutPi", PI], ["FloatingMiniBanner", CHIP]]) {
    assert.doesNotMatch(split(source).rest, /safe-area-inset-top/, `${name}: top inset outside the gate`);
  }
  // LayoutMobile's zoom pair is inside a card of the column: the gated zoom rule must not reach it.
  assert.doesNotMatch(split(RESET).gated, /data-layout="mobile"/);
  assert.doesNotMatch(split(MOBILE).gated, /./, "LayoutMobile clears its insets in its base rules");
});

test("iOS home-screen app: the dock takes no bottom inset, gated or not", () => {
  // v2.16.2 padded the dock by the bottom inset and v2.16.5 removed it. With the page at the screen's edge the docks
  // were checked as they are on an iPad and an iPhone (2027-01): a padding added back must be seen on a device first.
  assert.doesNotMatch(DOCK, /safe-area-inset-bottom/);
  assert.equal([...DOCK.matchAll(GATE)].length, 0);
});
