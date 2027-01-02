/**
 * Helpers for LayoutPi's two questions: what the rail holds — the v3.3
 * "priority views" model, the short-viewport kiosk variant where the rail
 * is a compact glance whose entry points each expand into a full-rail
 * priority view (`priorityViewsEnabled()`; see
 * `docs/v3.3-priority-views-design.md`), or the stacked rail — and which
 * shell lays it out (`piShellVariant()`: the overlay shell, on every
 * LayoutPi).
 *
 * No React — safe to import anywhere (WeatherMap, LayoutPi). Loading it
 * makes the gate's cached flags (one MediaQueryList, made now, and one
 * localStorage read deferred to its first use; ui/cachedFlags.js).
 */

import { SHIPPED_SHELL_VARIANT } from "./piShellGeometry";
import { createMediaQueryFlag, createStorageFlag } from "./cachedFlags";

// The `piLayoutState` values that render as a full-rail "maximized" view —
// on the grid shell the map shrinks to a thumbnail and the rail takes the
// screen. v3.2 had only "max" (forecast); v3.3 adds "alert", "conditions"
// and "ai" as siblings. Kept as a single list so WeatherMap's
// thumbnail/freeze logic covers every view, not just the forecast.
const MAX_VIEWS = ["max", "alert", "conditions", "ai"];

// The flags behind the gate below, each made when this module loads
// (ui/cachedFlags.js): the short-viewport media query, one list whose
// cached `matches` its own `change` listener keeps current (made before
// any component's list, so AmbientLayers re-rendering from its breakpoint
// lists already reads the new value), and the `forcePriorityViews`
// switch, read at its first read and again only after another document
// changes it (reload after changing it by hand). A render reads a
// variable, not a new MediaQueryList (these reads ran several times in
// each LayoutPi view switch's click).
const priorityViewport = createMediaQueryFlag("(max-height: 540px)");
const forcePriorityViews = createStorageFlag("forcePriorityViews");

/**
 * True when the layout state is one of the full-rail views (forecast /
 * alert / conditions / ai). Used by WeatherMap to freeze the radar
 * animation for ANY of them and, on the grid shell, to switch the map to
 * its thumbnail mode.
 *
 * @param {?string} state — the `piLayoutState` value
 * @returns {boolean} true when the state renders as a full-rail view
 */
export function isPiMaxView(state) {
  return MAX_VIEWS.includes(state);
}

/**
 * Gate for the v3.3 priority-views model. It targets a **height-starved
 * viewport** — the 7" 800×480 touchscreen AND any panel the kiosk display
 * scale squeezes to the same CSS height (e.g. a 1024×600 panel at scale 1.25
 * → 480 CSS px). Roomier surfaces (the 1024×640 10.1" panel, the 15"
 * non-touch monitors) keep the v3.2 stacked rail; LayoutDesktop and
 * LayoutMobile never render the priority views. Under LayoutPi the gate
 * is on for any viewport 540 CSS px tall or less — a phone held sideways
 * whose CSS viewport is 800 px wide or more included (untested). It picks
 * the rail's content only: the shell is the overlay shell at every height
 * (`piShellVariant()` below).
 *
 * Activates **automatically on a short CSS viewport** via
 * `matchMedia("(max-height: 540px)")` — the CSS *viewport* height, NOT
 * `window.screen.height`. This matters on three counts:
 *   1. Correctness — the v2/v3.2 stacked rail overflows as a function of the
 *      CSS height available to it (`native ÷ DISPLAY_SCALE`). `screen.height`
 *      is blind to the display scale, so it left a scaled 1024×600 panel
 *      (CSS 480, as height-starved as the 7") on the overflowing v3.2 rail.
 *   2. Browser-agnostic — `screen.height` reports native px on Chromium but
 *      (reportedly) CSS px on Firefox under a devicePixelRatio pref, so it
 *      could classify identical hardware differently per browser; the CSS
 *      viewport height reads the same on both.
 *   3. Font-size-stable — the v3 text-size preference is `zoom` scoped to the
 *      `.rail` subtree (under the overlay shell, `.railScroll` and the view
 *      sheet's `.sheetInner`), which never changes the viewport, so the
 *      media query is independent of the S/M/L setting (the model can't
 *      flip between font sizes on the same screen). This is the property
 *      the earlier `screen.height` gate was chosen for; `matchMedia` height
 *      keeps it while also being correct under the display scale.
 *
 * Read from a cached value (`priorityViewport` above), which its own
 * `change` listener keeps current: a kiosk viewport is fixed anyway (a
 * DISPLAY_SCALE change relaunches the kiosk), so the value is effectively
 * static per device — same as the old `screen.height` read. A caller reads
 * it as often as its render calls this, which the React Compiler decides:
 * the compiled LayoutPi memoizes this argument-less call once per mount
 * (and AlertBanner once per LayoutPi mount, with its "on the Pi rail"
 * flag), so a resized desktop window takes the other model only on
 * LayoutPi's next mount, as with the per-call `matchMedia` read before
 * (the compiled output, not the source, says when it runs).
 *
 * A `localStorage` override (`forcePriorityViews` = "on") forces the model on a
 * TALLER viewport — for dev / windowed testing, where the viewport is the host
 * window rather than a kiosk panel. Both are independent: either turns it on.
 * The override is read once per page load (and again if another tab changes
 * it): reload after setting it by hand.
 *
 * Purity (React Compiler; CLAUDE.md, "Client build"): a render that calls
 * this reads no DOM (the MediaQueryList is made when this module loads and
 * `matches()` returns the value its listener keeps; a list without
 * `addEventListener`, Safari < 14, is read live) and, on a short viewport,
 * no storage. On a taller one the override's localStorage read happens at
 * the first call, which is a render, and again at the first call after
 * another document changes the key: a switch meant to hold for the page
 * load, like a lazy `useState` initializer, so a caller keeping it is the
 * intent, not the stale value the rule guards against.
 *
 * @returns {boolean} true when the priority-views model should be used
 */
export function priorityViewsEnabled() {
  if (typeof window === "undefined") return false;
  // Automatic: a height-starved CSS viewport (the 7" 800×480 kiosk, or a
  // display-scaled panel squeezed to the same height). False in headless /
  // embedded WebViews without `matchMedia` (ui/cachedFlags.js).
  if (priorityViewport.matches()) return true;
  // Manual override: force on a taller viewport (dev / windowed testing).
  // Null when localStorage is blocked (private mode / sandboxed): the
  // stacked rail, never a throw during render.
  return forcePriorityViews.read() === "on";
}

/**
 * The LayoutPi shell: the overlay shell (map never resized; rail, dock
 * and view sheet floating over it; geometry and timing in
 * `ui/piShellGeometry.js`), on every LayoutPi, whatever the viewport's
 * height — the 7" 800×480 panel and the taller ones (e.g. the 10.1"
 * 1024×640) alike. No gate and no localStorage key selects or disables
 * it. (Until 2027-01 the priority-views gate selected it, and the taller
 * panels took the grid shell, which resized the map at every switch; that
 * shell's code is still in LayoutPi, its stylesheet and WeatherMap, behind
 * the null checks on this function's result, and can no longer run:
 * ROADMAP.md, technical debt.)
 *
 * So the shell and the rail's content are two questions. Ask this function
 * for what the shell does (map offsets, dock, view sheet, the scrubber
 * living in MIN, the double-tap guards); ask `priorityViewsEnabled()` for
 * what the rail holds (the glance with its conditions and alert views at
 * 540 px tall or less, the stacked rail above).
 *
 * The result alone does not mean LayoutPi is mounted (LayoutDesktop and
 * LayoutMobile get the same value): callers outside LayoutPi must also
 * require a non-null `piLayoutState`.
 *
 * A constant: a render that calls it reads no DOM and no storage.
 *
 * @returns {string} "d1", the overlay shell's shipped form
 */
export function piShellVariant() {
  return SHIPPED_SHELL_VARIANT;
}
