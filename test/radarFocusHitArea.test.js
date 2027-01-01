// The radar-focus button's touch target (WeatherMap/styles.css): wider than the
// 40 px square it draws, because a tap that misses it lands on the live map and
// moves the station's location (three Tomorrow.io requests each time; seen on a
// 10.1" kiosk, 2027-01). Pinned here because losing it gives no signal: the
// button looks the same and still works when hit squarely.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const CSS = fs.readFileSync(path.join(__dirname, "..", "client", "src", "components", "WeatherMap", "styles.css"), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "");

const body = (selector) => {
  const at = CSS.indexOf(`\n${selector} {`);
  assert.notEqual(at, -1, `no rule for ${selector}`);
  return CSS.slice(CSS.indexOf("{", at) + 1, CSS.indexOf("}", at));
};
const decl = (block, prop) => {
  const m = new RegExp(`(?:^|[;\\s])${prop}:\\s*([^;]+);`).exec(block);
  return m ? m[1].trim() : null;
};

test("radar focus: the button's touch target reaches 16 px past its right and bottom borders, left to the map's edge, and upward only where the zoom pair leaves room", () => {
  const button = body(".radar-focus-btn.radar-focus-btn");
  assert.equal(decl(button, "position"), "absolute", "the target's containing block is the button");
  assert.equal(decl(button, "width"), "40px");
  assert.equal(decl(button, "height"), "40px");
  assert.match(decl(button, "border"), /^1px solid /, "the insets below count from inside a 1 px border");
  const target = body(".radar-focus-btn.radar-focus-btn::after");
  assert.equal(decl(target, "content"), '""');
  assert.equal(decl(target, "position"), "absolute");
  // 16 px past the border box on the right and at the bottom.
  assert.equal(decl(target, "right"), "-17px");
  assert.equal(decl(target, "bottom"), "-17px");
  // To the map's edge on the left: the button's own left offset, plus its border.
  assert.equal(decl(button, "left"), "var(--c-edge-gap, 16px)");
  assert.equal(decl(target, "left"), "calc(-1px - var(--c-edge-gap, 16px))");
  // Upward: the zoom pair (16 px from the top, 82 px tall with its border) ends at 98 px. Off LayoutPi the square
  // starts at 110 px: 10 px more, which leaves 2 px under the zoom pair. On LayoutPi it starts at 100 px: nothing.
  assert.equal(decl(button, "top"), "110px");
  assert.equal(decl(target, "top"), "-11px");
  assert.equal(decl(body(':global(.ambientRoot[data-layout="pi"]) .radar-focus-btn'), "top"), "100px");
  assert.equal(decl(body(':global(.ambientRoot[data-layout="pi"]) .radar-focus-btn::after'), "top"), "0");
  assert.equal(decl(target, "touch-action"), "manipulation");
  // It paints nothing and takes no layer.
  for (const prop of ["background", "background-color", "border", "box-shadow", "will-change", "backdrop-filter", "opacity", "z-index"]) {
    assert.equal(decl(target, prop), null, `${prop} on the touch target`);
  }
});

test("radar focus: hidden by the overlay shell, the button takes its touch target with it", () => {
  // `inert` makes the whole element, pseudo-elements included, ignore input; the shell's rule also hides it.
  assert.match(CSS, /:global\(\[data-pi-shell\]\) \.radar-focus-btn\.radar-focus-btn\[inert\]/);
  const js = fs.readFileSync(path.join(__dirname, "..", "client", "src", "components", "WeatherMap", "RadarFocusControl.js"), "utf8");
  assert.match(js, /inert=\{shellHidden \|\| undefined\}/);
});
