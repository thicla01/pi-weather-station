# Pi Weather Station — UI Layout Reference (v3 / Direction C)

This document describes the screen layout, component names, and section names for the **v3 Direction C** interface — the only interface since July 2026. Use this document when reporting issues or requesting changes.

> **v2 note** — the pre-v3 layout (split grid, InfoPanel on the right with ControlButtons at the bottom of the rail) was removed from the codebase in July 2026 and can no longer be selected. Its reference is kept at [`archive/ui-layout_v2_en.md`](archive/ui-layout_v2_en.md) so older screenshots and issue reports stay readable.

---

## Layout variants

The v3 interface selects a layout automatically based on screen size:

| Condition | Layout |
|-----------|--------|
| `width ≤ 799 px` (portrait phones 375-430 px) | **LayoutMobile** |
| `800 ≤ width ≤ 1279 px` (e.g. official Pi 7" at 800×480, 10.1" Pi auto-scaled to 1024×640 CSS px) | **LayoutPi** |
| `width ≥ 1280 px` (HD monitor, desktop, a 1280×800 10.1" Pi with display scaling off) | **LayoutDesktop** |

Transitions are watched live via `matchMedia('change')` — orientation flips and window resizes swap layouts without a reload.

---

## LayoutMobile — portrait phone (< 800 px wide)

Variant A "Compagnon nomade" from the design package. Single scrollable column tuned for 375-430 px portrait (iPhone / Android). The target user is **away from the Pi** and wants a quick read of conditions and alerts.

```
┌──────────────────────────────┐
│ TimeBlock                    │  ◀ clock (date · time)
│ AlertBanner                  │  ◀ gov alert, else RADAR alert (when active)
│ AlertDetailInline            │  ◀ expanded alert (tap to open)
│ AlertMiniCards               │  ◀ other active alerts + restore pill (when any)
│ HeroCompact                  │  ◀ location · big temp · condition ·
│                              │    feels-like · sun/moon meta-line
│ AirCard                      │  ◀ AQI + pollen rows (pills)
│ MetricsGrid                  │  ◀ wind / gust / UV / humidity tiles
│ IndoorBlock                  │  ◀ Homebridge temps (when configured)
│ Radar mini (~220 px) [⛶]    │  ◀ small inset map; maximize toggle
│ ChartTabs                    │  ◀ forecast (24 h / 5 days)
│ AiSummaryInline              │  ◀ Claude-generated summary
│ Footer hint                  │  ◀ "settings live on the Pi"
├──────────────────────────────┤
│ BottomDock                   │  ◀ recenter · places · marker · contrast ·
│                              │    refresh · settings · health dot (portrait)
└──────────────────────────────┘
```

### Maximizable radar card

- Maximize button in the top-right corner of the mini card (44×44 px, Apple HIG compliant) — four-corner-bracket SVG pair since Phase 3 (outward = expand, inward = restore, same icons as the desktop/7" focus toggle).
- In mini mode (220 px), the **radar legend strip and timeline are CSS-hidden** — no readable room. The corresponding dock buttons are greyed out and a toast invites the user to maximize the card.
- When maximized, the card goes **full-bleed**: it fills 100 % of the app area above the dock (`inset` to the scroll container's edges, no margins, no rounded corners) — the same "radar owns the screen" treatment as the big-screen layouts. The compact legend strip and the timeline bar reappear.
- The maximized `top:` keeps `env(safe-area-inset-top)` so the in-map controls clear iOS's **Control-Centre swipe zone** (top-right quadrant ~84 px × 30 % viewport width in notched portrait), which was intercepting taps on the minimize button (v2.16.5).
- When a government alert is active while the card is maximized, the **FloatingMiniBanner** chip appears right-aligned under the restore button (the maximized card covers the column's AlertBanner — same "never blind the user to an active warning" property as the Desktop/Pi focus modes). Tapping the chip restores the mini card, revealing the full banner.

### Pull-to-refresh

- Native gesture on the `.scroll` container when `scrollTop === 0`.
- Damping factor 0.5× on raw delta, cap at 120 px.
- Threshold at 80 px: spinner changes colour (armed); release above triggers `window.location.reload()`, release below springs back via a 180 ms CSS transition.
- Visual indicator at the top: spinner + "Refresh app" / "Refreshing…" label.
- Passive listeners (`touchstart` / `touchmove` / `touchend`), scoped to the mobile `.scroll` — does not affect LayoutPi or LayoutDesktop.

### iOS PWA standalone quirks

- **Full screen height** : installed on the home screen, the page runs under the status bar (`black-translucent`), and with `100dvh` roots it stopped short of the screen's bottom edge by the status bar's height, which left an empty band under the dock (about 32 pt on an iPad Pro 13"). In that mode only (iOS WebKit in standalone display mode; a Safari tab, a desktop browser and a kiosk are untouched), `<html>`, `<body>` and the layout roots take `100vh` (`--app-height` in `styles/main.css`), and the page reaches the bottom edge. Seen on an iPad Pro 13" in both orientations and on an iPhone 15 Pro Max (2027-01).
- **Status bar** : in the same mode, on LayoutPi and LayoutDesktop, what sits at the top of the screen starts below the status bar (`env(safe-area-inset-top)`): the zoom pair, the radar focus square, the hero band, the rail, the floating alert chip; LayoutPi's view sheet pads its content. LayoutMobile's column already cleared it. The dock takes no bottom inset: it sits at the screen's bottom edge.
- **Off-page area** : `body` and `<html>` are painted with the palette colour via a `useEffect` in `AmbientLayers`, so wherever the page still stops short of the screen (the case above, before 2027-01, or an iOS version on which `100vh` does not reach the edge) the uncovered zone doesn't show as a black bar under the dock.
- **nightRed palette** : uses `#270c0c` (effective composite surface) instead of `palette.bg` (`#100404`) so the off-page area doesn't read as plain black against the brighter red dock.
- **Safe-area top** : neither SettingsPanel (Phase 6) nor DebugPanel (Phase 7) has a header any more; in both, the rail (left) absorbs the top + left insets and the content side (right — SettingsPanel's content pane, DebugPanel's persistent toolbar) the top + right insets. SettingsPanel's exit is the terminal "Close" action at the end of the rail (no floating × button). On a phone (≤ 600 px wide) that rail becomes a top tab bar that absorbs the top, left and right insets on its own.

---

## LayoutPi — 7" / 10" Pi touchscreen

LayoutPi is the layout of every viewport 800 to 1279 px wide: the Pi kiosks (the official 7" at 800×480, a 10.1" at 1024×640 CSS px), and also a tablet held in landscape or a desktop window of that width.

### Vocabulary

The terms this chapter uses, each in one sense only. *Rail* and *dock* also name the matching parts of LayoutDesktop and LayoutMobile, described in their own chapters.

| Term | Meaning |
|------|---------|
| **Shell** | The screen's frame: where the map, the rail, the dock and the views sit and how they move, whatever the rail holds. |
| **Overlay shell** | LayoutPi's shell, the only one it has: the map fills the screen and is never resized; the rail, the dock and the view sheet float over it and slide in and out. On the 7" since PR 455 (release 3.4.0), on every LayoutPi since January 2027. |
| **Grid shell** | The shell LayoutPi had before: a map column and a rail column, the map resized at every switch and shrunk to a thumbnail beside a view. No longer rendered; named here only so that older notes, screenshots and code comments stay readable. |
| **Rail** | The column of cards on the right (alerts, clock, hero, radar line, air quality…), in a 300 px frame floating over the map. What it holds depends on the viewport's height: the stacked rail or the glance. |
| **Stacked rail** | The rail's fuller content, on a viewport taller than 540 px (e.g. the 10.1"): feels-like in the hero, the 2×2 metrics, the indoor block, and an alert detail that opens in place. |
| **Glance** | The rail's compact content, on a viewport 540 px tall or less (the 7"): fewer cards, two of which (the alert card, the hero's ⤢) open a view instead. It comes with the two *priority views*, Alert and Conditions. |
| **Dock** | The band of buttons along the bottom (the `BottomDock` component): opaque, 58 px tall, 44 px buttons, a "···" menu for the least used. |
| **View** | A screen opened over the rail for one topic: the forecast and the AI summary on every LayoutPi, plus Alert and Conditions with the glance. The code and older notes say *full-rail view*, from the grid shell, where a view took the whole rail. |
| **View sheet** | The opaque panel, 590 px wide on every screen, that slides in from the right and shows a view. A strip of map stays visible beside it. |
| **MID** | The default state: the rail and the dock shown over the map. |
| **MIN** | The full-screen radar: the rail and the dock slid away. Reached with the radar-focus square or with the dock's timeline button. |
| **MAX** | The forecast view, open in the view sheet. The other views are states of their own (`ai`, `alert`, `conditions`) and behave the same way. |
| **Clear area** | The part of the map the rail and the dock leave uncovered in MID (490 × 422 on 800 × 480). The position marker sits at its centre. |
| **Radar timeline** | The bar that plays and steps through the radar frames (the code calls it the scrubber). On LayoutPi it shows in MIN only. |

### States

One `piLayoutState` value drives the screen via `data-pi-state` on the root. v3.2 brought three states (`"min" | "mid" | "max"`); v3.3 added one per view (`"ai"`, `"alert"`, `"conditions"`; see *Views*):

- **MID** (default) — the radar map fills the screen; the rail, the radar's lean companion, floats over its right side and the dock lies along the bottom (see *The overlay shell*). The forecast chart and the AI prose are not in the rail — both are reached from the dock's **Views** group: the forecast button opens MAX, and the AI (sparkle) button opens the AI view, left via its back button. The AI view opens on every Pi panel, the taller 10.1" ones (CSS 1024×640, with the stacked rail) included; until 2026-10 it existed only with the glance, which left those panels with no way to read the AI summary.
- **MIN** — the full-screen radar (the old focus mode): the rail slides out to the right and the dock down, over the map, so the radar has the whole screen (see *The overlay shell*). Nothing else sits over the map — the only overlay is the **FloatingMiniBanner**, pinned top-right when an eligible government alert is active, so MIN never hides a severe alert. *(The compact place/temp `HeroOverlayMin` that v3.2 first pinned over the radar was removed and the component deleted; the at-a-glance readout is one tap away in the rail.)*
- **MAX** — the forecast view: the chart opens in the view sheet, beside a strip of map (210 px wide on the 7", 434 px on a 1024 px panel); the dock hides (as in MIN). Reached from the dock's **forecast button** (Views group); left via the chart's restore button. *(Rail-affordance redesign 2026-06-24: the NowcastLine no longer maximizes — it is a status-only radar line; the forecast moved to the dock so the "now" radar status and the "future" forecast are distinct affordances.)*

**Two rails, one shell.** MIN, MAX and the AI view are the same on every LayoutPi, but the rail holds one of two things, picked by the CSS viewport height: above 540 px, the stacked rail; at 540 px or less — the official 7" 800×480 — the glance, whose entry points open two more views, Alert and Conditions (the v3.3 *priority views*). Both sit in the same shell, the overlay shell. *(Until January 2027 the stacked rail had a shell of its own, the grid shell; the 7" had left it in PR 455.)*

### The overlay shell

The shell of every LayoutPi, whatever the rail holds (PR 455 brought it to the 7"; the taller panels took it in January 2027). The map fills the viewport (800 × 480 on the official 7", 1024 × 640 CSS px on a 10.1") in every state and is never resized. The rail, the dock and the views float over it and move by `transform` and `opacity` only. The geometry and the timing rules are in `client/src/ui/piShellGeometry.js` (pinned by `test/piShellGeometry.test.js`), and the switches' timing is in `LayoutPi/useShellTiming.js`. The rail (300 px), the dock (58 px) and the view sheet (590 px) keep their sizes on every panel and are anchored to the right and bottom edges, so what grows with the screen is the map: the figures below for the rail's position, the clear area and the strip beside the view sheet are for 800 × 480, with the 1024 × 640 ones where they differ. The diagram shows the 7" with the glance; a taller panel holds the stacked rail (*The stacked rail* below) in the same frame.

```
┌──────────────────────────────────────────┬───────────────────────┐
│ [+][−] zoom                              │ rail frame, 300 px,   │
│ [focus square] -> MIN                    │ 10 px from the top    │
│                                          │ and right edges       │
│ WeatherMap — fills the viewport in every │ AlertBanner card      │
│ state, never resized; the rail and the   │ (one button) -> alert │
│ dock float over it. Marker at (245, 211) │ AlertMiniCards        │
│ on 800 × 480: centre of the 490 × 422    │ AirAlertCard          │
│ area they leave clear.                   │ TimeBlock compact     │
│                                          │ HeroCompact [⤢]       │
│                                          │ -> conditions         │
│                                          │ NowcastLine           │
│ (i) legend chip                          │ AirCard               │
│                             attribution  └───────────────────────┤
├──────────────────────────────────────────────────────────────────┤
│ BottomDock — opaque 58 px band, 44 px buttons; Views:            │
│ AI, forecast; Map: timeline button -> MIN; "···" menu            │
└──────────────────────────────────────────────────────────────────┘
```

- **MID** — The rail is a 300 px frame 10 px from the top and right edges (on 800 × 480: x 490–790, y 10 to at most 412; on 1024 × 640: x 714–1014, y 10 to at most 572), only as tall as its cards, scrolling inside when they don't fit. Its cards are zoomed by the font-size preference inside it, 10 px apart, on the translucent card surface with no blur (85 %; 96 % in nightRed, on Firefox and in hybrid alert mode). The dock is an opaque full-width band, 58 px tall, along the bottom. The clear area is 490 × 422, and the position marker sits at its centre, (245, 211); on 1024 × 640 it is 714 × 582, the marker at (357, 291). The zoom buttons zoom around that point. The rail holds the glance, or the stacked rail on a taller panel. The hero's condition icon sits on its label's line, and the glance's ⤢ keeps a 44 px target at every font size. The rail frame and the live dock carry a `touch-action: manipulation` region, so a touch on them doesn't wait behind the map's own listeners.
- **MIN** — The rail slides out to the right (310 px) and the dock down (58 px), both fading, in 250 ms; the map pans the marker back to the screen centre, and the attribution moves with them. The legend chip fades out as the slide starts. The legend card, or the radar timeline with the raised chip, and the FloatingMiniBanner fade in at 150–300 ms. The rail stays laid out, hidden and inert. (The stacked rail differs: it slides out and back opaque, with no fade, and stays painted off screen on a layer of its own, so its eight cards are not repainted in the first frame of the way back; measured on a 10.1" kiosk, `docs/performance-rules.md`.) The dock leaves the render once its slide is over, behind an `@supports (transition-behavior: allow-discrete)` gate; where that test fails, it stays laid out, hidden and inert like the rail. Back to MID is the mirror, the rail and the dock moving from the tap's own frame.
- **Views** (Alert, Conditions, AI, forecast; AI and forecast only with the stacked rail) — An opaque sheet 590 px wide, covering x 210 to the right edge on 800 px (x 434 on 1024), slides in from the right, from the click's own frame. The rail stays painted under it, inert, and the dock slides down as in MIN, but stays laid out, hidden and inert. Zoom, focus square, legend and timeline stay mounted, hidden and inert. The map holds still during the slide. Once the sheet has landed, in one frame, the map's panes are translated by (−140, 0) so that the marker sits at the centre of the strip left of the sheet — 210 px wide on 800 px, marker at (105, 211); 434 px on 1024, marker at (217, 291) —; the radar animation stops and the attribution goes to two lines. That strip takes no gesture. Closing is one frame: the sheet goes, the panes come back, the radar restarts and the map's controls return, and the dock slides back in 250 ms. The views' hosts stay mounted in the sheet (four with the glance, two with the stacked rail), the AI one included: it requests the summary only while open, from the tap, shows the loading caption at each opening, and renders its reply once the sheet has landed. The hosts of the other states are skipped by `content-visibility: hidden`. At rest, once the page and its fonts have loaded, each hidden host that has content is laid out and painted once, out of sight, in an idle frame, so a view's first opening doesn't pay for it. While a government alert is shown, the alert view's switch also has its styles computed once ahead, in one task at rest in MID: once per page load with an alert shown, and again when an alert appears after none was shown; never in calm weather.
- **Shields** — While a view is open, a transparent shield under the sheet takes every tap on the map and the rail, until the dock is back after the close. During a MIN ↔ MID switch, a shield over the dock band takes the taps the moving dock doesn't, except over an arriving radar timeline, which takes its own. Over the spot where the switch's click landed on the dock, a guard the band's height stays for the length of the slide. Both cancel the touches they take, so no click leaks once they lift.
- **Double-tap guard** — Six commands of this layout arm `ui/tapGuard.js`: the glance's alert card and hero ⤢, and, on both rails, the dock's AI, forecast and timeline buttons and the FloatingMiniBanner (nothing arms it on LayoutDesktop or LayoutMobile; on the stacked rail, the alert's head row, which expands its detail in place, arms nothing either: ROADMAP.md). For 300 ms after the first tap's click, a second tap inside a 60 × 58 px box centred on it is swallowed whole. A second gesture begun in that window whose click lands on a view's back button is swallowed wherever the first tap was. The guard's listeners retire at the first touch dated after the window, or 3 s after arming if none comes; until then a touch anywhere starts as blocking. The sheet sets `touch-action: manipulation`, so once they are gone a touch on its back button or its body doesn't block. Its limits are in ROADMAP.md (Technical debt).
- **Press tint** — The rail's view triggers, the dock's view buttons and the views' back buttons take a background tint while pressed (no `:active` repaint, no scale).
- **Dock** — Buttons are 44 px (40 px on the other layouts). Four buttons leave the row for a "···" menu after the System group: marker, legend (RainViewer or LibreWXR source only), and the localhost + `DEBUG` pair, radar rings and debug panel. The menu's rows run the same actions. It opens above the dock (opaque, 44 px rows) and closes on a tap outside, which reaches nothing else, on a choice, on Escape or on any layout change. Dock toasts are centred over the clear area, 8 px above the legend chip, and dropped when the layout leaves MID. So the timeline button shows no toast, and Places' "Default location updated" is not shown if its reply comes after the dock has gone.
- **Reduced motion** — No transition: every switch, MIN ↔ MID and the views alike, takes one frame, and the shields stay up 300 ms after a switch.
- **What changed from the grid shell** — The map no longer resizes: there is no grid morph, `MapResizer` sees no change, and `RailOffsetTracker` re-pans for a per-state offset. The map is no longer a framed card. The views no longer shrink it to a frozen ~190 px thumbnail. The dock is a full-width band of 44 px targets with the "···" menu. On the glance, the alert card is one button whose "1 / N" is an indicator only. On the taller panels, which left the grid in January 2027, the radar timeline also moved from the MID map to the full-screen radar, and the legend is the "(i)" chip in MID.

### The stacked rail (viewport taller than 540 px)

On a LayoutPi viewport taller than 540 px (e.g. the 10.1" at 1024×640 CSS px, or a 1024×600 panel without display scaling) the rail holds the stacked rail. The diagram details it in MID, top to bottom. The rail's frame is only as tall as its cards and scrolls when they don't fit above the dock.

```
┌──────────────────────────┬──────────────────────────┐
│ [+][−] zoom              │ AlertBanner (gov alert,  │
│ [focus square] -> MIN    │  compact row: chip ·     │
│ (under the zoom stack)   │  source · title · 1/N)   │
│                          ├──────────────────────────┤
│                          │ AlertDetailInline (tap   │
│                          │  the banner to expand)   │
│                          ├──────────────────────────┤
│                          │ AlertMiniCards (restore  │
│                          │  pill only, on the Pi)   │
│                          ├──────────────────────────┤
│                          │ AirAlertCard (AIR, only  │
│                          │  when AQ ≥ high)         │
│                          ├──────────────────────────┤
│   WeatherMap             │ TimeBlock compact (clock │
│   (full screen, under    │  · date · next sunrise / │
│    the rail and the dock │  sunset)                 │
│    too; never resized)   ├──────────────────────────┤
│                          │ HeroCompact (place ·     │
│                          │  temp · condition ·      │
│                          │  feels-like; no astro    │
│                          │  line on the Pi)         │
│                          ├──────────────────────────┤
│                          │ NowcastLine (RADAR ·     │
│                          │  verdict · confidence)   │
│                          ├──────────────────────────┤
│                          │ AirCard (AQI · pollen;   │
│                          │  AQI row hidden when     │
│                          │  the AirAlertCard shows) │
│                          ├──────────────────────────┤
│                          │ MetricsGrid 2×2 (wind ·  │
│                          │  gust · UV · humidity)   │
│ (i) legend chip          ├──────────────────────────┤
│                          │ IndoorBlock (Homebridge, │
│             attribution  │  when configured)        │
├──────────────────────────┴──────────────────────────┤
│ BottomDock — opaque 58 px band of 44 px buttons:    │
│  Map · Views · Display · System groups, "···" menu; │
│  Views = forecast (MAX) + AI summary                │
└─────────────────────────────────────────────────────┘
```

*Rows in the alert stack, the AirAlertCard and the IndoorBlock only render when they have something to show; the rail scrolls when the stack is taller than the room above the dock (the 7" holds the glance instead, below). The radar timeline is not on this screen: the dock's timeline button opens it in MIN (see *Radar timeline → MIN*).*

- **Alert detail in place** — the alert card's head row expands `AlertDetailInline` inside the rail, which then scrolls. There is no ⤢, and no Alert or Conditions view.
- **UV detail** — the UV tile's detail popover opens over the screen (through its portal) instead of under the tile, where the rail's content-sized frame would hide it.
- **"Show zone"** — the alert detail's button frames the alert's polygon on the whole map, not on the clear area, so part of the framed zone can lie under the rail or the dock: drag the map, or go to MIN, to see the rest (ROADMAP.md, technical debt).
- **MIN** — the stacked rail slides out and back opaque, with no fade, and stays painted off screen (see MIN under *The overlay shell*).

### The glance and the priority views (v3.3 — viewport 540 px tall or less)

On a height-starved viewport the stacked rail above does not fit — on the 7" at font size L it pushed the 2×2 metrics below the fold — so the rail holds the **glance** instead: fewer cards, whose entry points each open a **view** in the view sheet, as the dock's forecast button does. This is the v3.3 *priority-views model*; Alert and Conditions are its two views. Shipped in PR 257 (squash `622965a`, 2026-06-20) behind an opt-in flag and auto-enabled on the short screen by PR 258 (`aeda96e`); PR 285 (`fbf11b8`) moved the gate to the CSS viewport height.

#### Gate

`priorityViewsEnabled()` in `client/src/ui/piLayout.js` picks what the rail holds (LayoutPi itself is still chosen by width, 800–1279 px):

- **Automatic** — `matchMedia("(max-height: 540px)")`, the CSS *viewport* height (not `window.screen.height`). On for the official 7" 800×480, and for any panel the kiosk display scale squeezes to the same height (e.g. a 7" 1024×600 panel auto-scaled to 1.25 → 819×480 CSS px). Roomier LayoutPi viewports — e.g. the 10.1" panels at 1024×640 CSS px — keep the stacked rail.
- **Stable across font sizes** — the S / M / L preference is a `zoom` scoped to the rail's scroller (`.railScroll` inside the unzoomed `.railFrame`; the view sheet's `.sheetInner` takes it too) and never changes the viewport, so the model cannot flip between font sizes on the same screen.
- **Manual override** — `localStorage.forcePriorityViews = "on"` forces the model on a taller viewport (dev / windowed testing). Either condition turns it on. The key is read once per page load, and again when another tab changes it: in the same tab, reload after setting it.
- Unlike the layout switch, the gate re-renders nothing when it changes. It is read from a cached `MediaQueryList` whose own `change` listener keeps the value current (`ui/cachedFlags.js`), but in the compiled bundle LayoutPi reads it once per mount (the React Compiler memoizes the argument-less `priorityViewsEnabled()` call), and the alert card once per LayoutPi mount too. A viewport that crosses 540 px therefore changes the rail only on LayoutPi's next mount (a layout switch or a reload). A kiosk viewport is fixed anyway (a display-scale change relaunches the kiosk).
- **The gate picks what the rail holds, not the shell** — every LayoutPi runs in the overlay shell (*The overlay shell* above), at every height, with no localStorage key and no switch of its own (`piShellVariant()` in `ui/piLayout.js` is a constant). Until January 2027 the same gate also selected the shell. The shell therefore covers every LayoutPi viewport, including a remote phone held in landscape whose CSS viewport reaches 800 px wide (tried only in Chromium's emulation, at 844 × 390, at the Mac smoke test; untested on a real phone and in WebKit), and a desktop window 800–1279 px wide.

#### The glance (MID)

The glance is drawn under *The overlay shell* above.

- **Alert card** — the compact gov card is one button on two lines: severity chip · source badge · a decorative ⤢, then the title on its own line beside a passive `1 / N` indicator. A tap anywhere on it opens **AlertView** on the alert shown (another one is picked in the view's *Also active* row); the stacked rail's in-place `AlertDetailInline` expansion is not used here. Its accessible name gives the level, the source, the title and "1 of N" (left out with a single alert). AlertView's back button lands under the finger, so the tap arms the double-tap guard. For 300 ms after its click, a second tap inside a 60 × 58 px box centred on it is ignored, and so is a second gesture that lands on the back button, wherever the first tap was (`ui/tapGuard.js`; see *The overlay shell* above). In French the title leads with the hazard: the product prefix of ECCC's names, which the chip already prints, is dropped (« Pluie verglaçante » beside « AVERT. », not « Avertissement de pluie verglaçante »). In English and Spanish, which both show the English title, the trailing product word is dropped instead ("Heavy Freezing Spray" beside "WARNING" or « ADVERT. », not "Heavy Freezing Spray Warning"), for warnings, watches and advisories; a statement keeps its word ("Special Weather Statement"), and so do the few hazards too generic to stand alone ("Weather warning", "Special Marine Warning", "Hydrologic Advisory"). AlertView's header, the alert card of the stacked rail and of LayoutDesktop / LayoutMobile, the mini-cards, the map's polygon popup and the FloatingMiniBanner over the full-screen radar do the same beside their chip.
- **HeroCompact** — place · temperature · condition. The feels-like line moves to ConditionsView (the sun/moon line is already hidden on the Pi rail); the corner ⤢ opens **ConditionsView** without adding card height.
- **MetricsGrid and IndoorBlock** leave the glance — both live in ConditionsView.
- **Unchanged from the stacked rail** — the restore pill (AlertMiniCards), the AirAlertCard, the slim TimeBlock, the status-only NowcastLine and the AirCard (its AQI row still yields to the AirAlertCard). As on the stacked rail, the forecast chart and the AI prose are not in the glance: both open as views from the dock.

### Views

A view opens in the view sheet and takes the place of the rail for one topic (the code and older notes say *full-rail view*). v3.3 extended the `piLayoutState` enum with `'alert'`, `'conditions'` and `'ai'`; together with `'max'` they make up `MAX_VIEWS` in `client/src/ui/piLayout.js` (checked with `isPiMaxView()`). Only the glance opens `'alert'` and `'conditions'`; `'ai'` and `'max'` open from the dock on every LayoutPi, stacked rail included. In every case (see Views under *The overlay shell*) the view sheet slides in over the rail, the dock hides, the radar animation pauses, and a strip of map stays beside it, with no control. Each view's minimize square (inward brackets, top right) returns to `'mid'` — with the dock hidden, it is the way back.

| State | View | Opened from | Rail |
|-------|------|-------------|------|
| `'alert'` | **AlertView** | the alert card (one button) | glance only |
| `'conditions'` | **ConditionsView** | the HeroCompact ⤢ | glance only |
| `'ai'` | **AiView** | the dock's AI (sparkle) button — Views group | both |
| `'max'` | **ChartTabs**, maximized (forecast) | the dock's forecast button — Views group | both |

- **AlertView** — a pinned header carries the severity treatment (an `extreme` alert gets a solid red band with white text; any other severity, the tinted severity chip), the source badge, the title and the minimize square, plus a validity line (e.g. "Until 7:30 PM · NWS Mobile AL") when the alert has an expiry. Below it, an **Also active** selector lists the other eligible alerts as severity-dotted chips — tapping one makes it the alert on display (the row scrolls sideways). Only the structured body scrolls: the parsed sections (*Affected areas* · *What's happening* · *What was observed* · *Data source* · *Possible impacts*…) through the same section renderer as `AlertDetailInline`; *What to do* appears only when the authority's bulletin carries an action block — the kiosk never writes safety advice of its own. The body ends with the QR code to the upstream bulletin (kiosk QR-only rule) and **Dismiss** (hide for 4 h, re-surfaces if it escalates), which returns to the glance. If the alert expires or leaves the eligible set while open, the view falls back to the glance by itself.
- **ConditionsView** — top to bottom: the feels-like line; **MetricsGrid** extended to six tiles in three columns, i.e. two themed rows — Wind · Gust · UV, then Humidity · Pressure · Visibility (pressure in the units preference, visibility in the distance unit; the UV tile keeps its detail popover); **IndoorBlock** (when configured); and a **Sun / Moon** almanac — sunrise · sunset · day length, moon phase + illumination · moonrise · moonset — whose dotted-underlined headers open the same sun/moon popovers as the desktop hero (LayoutPi hides the hero's astro line, so on the 7" this is the only way to reach them).
- **AiView** — Claude's summary as up to three sections titled by their real period: *Now*, then *This evening* / *Overnight* / *Tomorrow* (*Next period* otherwise), then *Radar analysis*, with "Generating summary…" and "AI summary unavailable." states. It requests the summary only while open — it stays mounted in the view sheet, inactive while closed, and shows the loading caption at each opening — so the paid Anthropic call fires when the view opens, never in the background. The sparkle button opens it from any LayoutPi dock, stacked rail included (see MID above); it is shown only when an Anthropic key is configured, and is not debug-gated. The client knows this from its startup `GET /settings` read, where a missing, empty or `"key"`-placeholder `anthropicApiKey` hides the button from boot — on a remote client too, whose masked settings report the placeholder as not configured. The "no key" 503 from `/api/weather-summary` is the fallback (e.g. a `settings.json` edited after boot); any other failure, the "no weather data" 502 included, keeps the button and the view retries at the next poll.
- **Forecast (`'max'`)** — ChartTabs maximized, in the view sheet. Its restore button returns to `'mid'`. Like AiView, it exists on the stacked rail too.

The views' hosts stay mounted in the view sheet, the AI one included, so the forecast's state survives a round trip (e.g. its period and metric tabs): four with the glance; the forecast's and the AI's with the stacked rail, which has no Conditions or Alert view.

### Radar timeline → MIN

On LayoutPi the radar timeline never shows in MID, with the glance or with the stacked rail — it is a tool of the full-screen radar. *(Until January 2027 the stacked rail showed it beside the rail, following the saved `radarTimelineVisible` preference; a kiosk that had it on now opens it with the dock's button.)*

- The dock's timeline button (Map group) sets the ephemeral `piScrubberOpen` flag (AppContext, in memory only) and switches to MIN; its "Radar timeline shown" toast is dropped with the dock as the layout leaves MID, so it doesn't show. It never touches the persisted `radarTimelineVisible` preference that LayoutDesktop and LayoutMobile use.
- The timeline is live only while the state is MIN **and** the flag is set (it stays mounted, hidden and inert otherwise, while the frame radar source, RainViewer or LibreWXR, has frames).
- LayoutPi clears the flag whenever the state leaves MIN by any path (focus square, FloatingMiniBanner), so the next MIN entry through the focus square is a clean radar; the timeline comes back only through the dock button. The dock is hidden in MIN, so closing the timeline means leaving MIN.
- On LayoutPi, at any height, the radar legend ignores the pref too: it is the "(i) Legend" chip in MID and above the open timeline, and the full card only in MIN without the timeline (see *Legend* under *Radar map controls*).

### Design references

- [`docs/v3.3-priority-views-design.md`](v3.3-priority-views-design.md) — the frozen design; its **As built** notes record where the code diverged (no `'forecast'` rename, the added AI view — on every Pi panel since 2026-10 — and the forecast entry moved to the dock).
- [`docs/rail-affordance-redesign-design.md`](rail-affordance-redesign-design.md) — the tap vocabulary the glance follows: ⤢ drills into the same topic, a dock button changes topic, a dotted underline opens a popover; why the NowcastLine lost its ⤢.

### Always-on adaptations (any height in `LayoutPi`)

- **ChartTabs (v3.1 Phase 5)** — a "Forecast" panel: period pills (`24 h` / `5 days`) next to the title, and four labelled metric tabs (Temp · Wind · Precip · Hours/Days) replacing the old carousel dots (audit F9). Temp = accent line + area fill + key-point labels; Wind = speed + dashed gusts + direction-arrow row; Precip = accumulation bars + dashed probability line; the last tab is the hour/day icon grid. Numeric summary pills under each chart (max/min/peak…, audit F13 fixed the axes: `14°`, unit once on the top tick) plus an optional "Precip" overlay chip on Temp/Wind. The maximize button keeps its 44 px hit area and the bracket-icon pair shared with the radar controls; per-period metric choice persists in localStorage.
- **Radar focus toggle (MIN)** — the `RadarFocusControl` square under the Leaflet zoom stack (top-left of the map, 40 × 40 px, bracket-icon pair shared with the mobile card's maximize toggle) slides the rail and the dock away so the radar has the whole screen, and brings them back on the next tap; the map never resizes: they slide over it, and the map pans the marker back to the screen centre. It replaced the v2 right-edge chevron (`›` / `‹`) in v3.1.
- **FloatingMiniBanner** — In MIN, when a government severe alert is active, a compact banner overlays the map's top-right so the alert is never silently hidden: source badge · the abbreviated severity chip of the Pi alert card (« AVERT. », « VEILLE », « AVIS ») · title · `1 / N` counter when several alerts are active · chevron. The chip prints the product type, so a French ECCC title leads with the hazard (« Pluie verglaçante ») and an English title drops its trailing product word ("Heavy Freezing Spray"), as on the alert card. A title too long for one line wraps to a second one, and the banner grows, instead of being cut. An NWS test alert (shown only through the localhost-only "Show test alerts" toggle) adds the neutral outlined `TEST` badge after the source badge and a « TEST · » title prefix, as on every gov-alert surface: the alert card, AlertView's header, the mini-cards and "Also active" chips (prefix only — they have no source badge) and the map's polygon popup. Tapping it re-opens the rail. On LayoutPi it stays mounted and fades in 150–300 ms after the slide to MIN starts; there its tap, which brings the rail back under the finger, arms the double-tap guard (not on the other layouts).

### Compact-overlay adaptations (`max-height ≤ 520 px` — official 7" display 800×480)

These trigger only on short viewports (the 7" Pi screen and similar). 10"-class 1024×600 displays at display scale 1 (what auto-scale picks for them) do NOT hit these — they get the same layout but in standard density. The gate is the CSS viewport, so a 1024×600 panel the kiosk display scale squeezes to ≤ 520 CSS px tall does hit them (e.g. a 7" one auto-scaled to 1.25 → 819×480, see *Gate* above).

- **SettingsPanel grid4** — Advanced section grids switch to 2 columns, giving sliders and toggles enough room (fixes overflow on radar-opacity sliders and AI toggle sub-text).
- **DebugPanel compact mode** — Smaller font zoom + tighter row gaps so the 800×480 viewport can show more KPI / service data without scrolling.
- **LayoutMobile landscape mapCard** — Mini radar card height drops 220 → 160 px in landscape so the hero + first metrics row stay above the fold.

### Radar focus (MIN)

```
┌───────────────────────────────────────┐
│ [restore]        [FloatingMiniBanner  │
│ (top-left, under  if an alert is      │
│  the zoom stack)  active — top-right] │
│                                       │
│   WeatherMap (full screen, unframed)  │
│                                       │
│   rail + dock slid away               │
└───────────────────────────────────────┘
```

---

## LayoutDesktop — HD monitor / desktop (≥ 1280 px wide)

The map fills the viewport above the BottomDock as a full-bleed background (`.mapArea` is inset `0 0 var(--c-dock-height) 0`). The HeroBand and the right rail are translucent slabs (`--c-surface`, 85 %, no backdrop blur) floating on top of the radar; the BottomDock sits below the map, never over it, and carries no blur either.

```
┌─────────────────────────────────────────────┬───────────┐
│ HeroBand (floating band, max 1600 px wide)  │           │
│ ┌─────────────────────────────┬───────────┐ │           │
│ │ Hero card (P2 pyramid)      │ Clock     │ │  Right    │
│ │  place (micro) · 72px temp  │ card      │ │  Rail     │
│ │  + condition + feels-like   │  date     │ │           │
│ │  sun/moon meta-line         │  time     │ │ - Alerts  │
│ └─────────────────────────────┴───────────┘ │ - Air     │
│ [+][-] [focus]  (under the zoom stack)      │ - Metrics │
│  WeatherMap                                 │ - Indoor  │
│  (full-bleed — radar visible through slabs) │ - Charts  │
│                                             │ - AI sum. │
│                                             │           │
├─────────────────────────────────────────────┴───────────┤
│  BottomDock (ControlButtons)                             │
└──────────────────────────────────────────────────────────┘
```

### HeroBand cards (v3.1 Phase 2)

| Card | Content | Font sizes |
|------|---------|------------|
| **Hero (P2 pyramid)** | Tier 1: place row as a mono micro-label (pin · popover trigger, dotted underline) · Tier 2: large temp numeral (Geist Mono 500 tabular) + unit badge + condition icon/text + always-on **FEELS-LIKE** line with a signed delta chip (±2° gate on the ornament only) · Tier 3: **sun/moon meta-line** (sunrise → sunset with SVG arrow, parametric moon glyph + inline phase name + illumination % — the single home of the sun/moon popovers, B1·a) | Temp 72 px → 88 px at ≥ 1600 px; micro 11 px; meta 12 px |
| **Clock (C1 grammar, desktop)** | Mirrors the hero's three tiers so tier 1 + the hairline align across the band — Tier 1: **weekday eyebrow** ("THURSDAY", micro mono uppercase) · Tier 2: focal time HH:MM · AM/PM (12h) · Tier 3: **hairline + date** ("June 11", meta mono). The astro chips migrated into the hero meta-line (B1). During the 14-day window before a solstice/equinox, the **C2 countdown** joins the date behind the hairline ("June 11 · Solstice in 9 days", dim ink, no accent). **Tapping the date** (year-round, dotted underline) opens the **"Seasons" popover**: the next 4 solstices/equinoxes (name, date, days). | Clock 44 px → 56 px at ≥ 1600 px; eyebrow 11 px; date-meta 12 px |

The band has a `max-width: 1600 px` cap — at ultra-wide viewports (2560 px+) it stays content-rich rather than sprawling across the full available area.

### Right rail

Width: `320 px` (default) · `360 px` at ≥ 1600 px. Zooms with the user's font-size preference (`--c-font-scale`).

Components (top to bottom):
1. **AlertBanner** — the government severe-weather alert (NWS / ECCC badge) or, when none is active, the radar-derived alert (RADAR badge); hidden when neither applies
2. **AlertDetailInline** — expanded alert text (hidden when collapsed)
3. **AlertMiniCards** — the other active gov alerts as severity-sorted mini-cards (tap → make it the primary alert) plus a "Restore N hidden alerts" pill (hidden when there is nothing to show)
4. **AirCard** — air-quality rows: AQI (value + label as one **dotted-underlined** term, tap the row → detail popover) + opt-in pollen (worst allergen + label, same dotted underline; hidden when the setting is off or out of coverage), each with its category pill. The dotted underline replaced the old chevron (rail-affordance redesign 2026-06-24) — the house popover signal, matching the city-name / moon underlines; the whole row stays the tap surface. In nightRed the pills collapse to red — the word carries the tier. The AQ row's label is the source's index (AQHI — CAS in French —, IQA or AQI); until the first reading arrives, or where no source covers the place, the row reads "— Air quality", a neutral label at the same height, so it never names an index the source may not use.
5. **MetricsGrid** — strict 2×2 grid: wind speed · wind gust · UV index (qualifier, tappable cell + chevron) · humidity — the same 2×2 on every layout since v3.2. Surface pressure (dropped from the 2×2 in v3.2) and visibility appear only in ConditionsView's extended six-tile grid (see *Priority views (v3.3)* above).
6. **IndoorBlock** — Homebridge indoor temperature / humidity / air quality (hidden if not configured)
7. **ChartTabs** — the "Forecast" panel (24 h / 5 days period pills; Temp · Wind · Precip · Hours/Days tabs), charts drawn with Chart.js via react-chartjs-2 — see *Always-on adaptations* under LayoutPi
8. **AiSummaryInline** — Claude AI weather summary; expandable to fill the rail (↑ button)

### Radar focus (LayoutDesktop)

The radar focus square under the zoom stack (top-left) enters focus mode: the HeroBand and the rail are hidden so the radar fills the width, the timeline bar stretches to the right edge, and the dock stays. The FloatingMiniBanner appears top-right if a red/orange alert is active; tapping it exits focus mode. It replaced the v2 right-edge chevron (`›` / `‹`) in v3.1.

---

## BottomDock

Sits at the bottom of all three layouts: full viewport width on Mobile and Desktop; on LayoutPi an opaque full-width band of 44 px buttons over the bottom of the map (see *The overlay shell*), hidden in MIN and in every full-rail view. Contains the **ControlButtons** groups plus, on the right edge, the **HealthIndicator** status chip ("Services · OK / Degraded / Critical / Offline" — the text label shows only at ≥ 1280 px, below that width the coloured dot stands alone; tap → the "Service health" popover listing the services in trouble). Height: 52 px (58 px on LayoutPi). Icons: 24 px.

### ControlButtons (left → right, typical configuration)

The buttons are split into four labelled groups separated by hairlines: **Map** (Location arrow → Radar rings), **Views** (AI, Forecast — the group only appears when it holds a button, i.e. on LayoutPi or with the debug AI toggle), **Display** (Contrast, Auto, Moon) and **System** (Refresh → Update). On LayoutPi Marker, Legend, Radar rings and Debug leave the row for a "···" menu after the System group; its rows run the same actions.

| Icon | Action | Visibility condition |
|------|--------|---------------------|
| ↖ Location arrow | Recenter on the home position (`browserGeo`) — the tooltip said "current position" until 2026-08, which is exactly what it does not do | Always |
| 🔖 Bookmark | Open "Places" — a `⌂` home row (the default position; not stored, not counted against the cap, hidden when a favorite already sits on those coordinates) above the favorite-locations list (max 6, or 7 when one of them is the default itself — the budget is 7 rows, and a pinned home takes the pseudo-row's slot; home always listed first): tapping a row moves the map there and leaves the zoom untouched; Edit mode exposes set-as-default (⌂), rename (a text field stating its Enter/Esc contract inline, where Esc cancels the rename without closing the panel — offered on every local client, since the browser cannot tell whether a keyboard is attached; without one it simply cannot be filled and blurring commits nothing), remove (two-tap confirm) and, on the home row, a ★ pin action that converts the default into a stored — hence renamable — favorite plus a ↺ reset that drops a manual override and returns to IP geolocation (shown only when an override is stored; once home is a stored favorite, the ↺ sits on that ⌂-badged row in place of its ⌂ action, which would be a no-op there) | Always |
| 📍 / 📍off | Toggle location marker | Always |
| 〜 Timeline | Mobile / Desktop: show / hide the radar timeline · LayoutPi: open it in MIN (see *Radar timeline → MIN*) | RainViewer or LibreWXR source only |
| ↗ Direction arrows | Show / hide precipitation direction arrows | Always (dimmed, with a hint toast, while radar analysis is off) |
| ☰ Legend | Show / hide radar colour legend | RainViewer or LibreWXR source only |
| ⚠ Nearby alerts | Show / hide the nearby gov-alert polygons on the map; while on and alerts are in range, a count badge in the worst tier's colour | Always |
| ◌ Radar rings | Toggle the radar analysis rings (`radarAnalysisEnabled`) | Localhost + `DEBUG=true` only |
| ✦ AI (sparkle) | LayoutPi: open the AI view (AiView) · Mobile / Desktop: show / hide the inline AI summary | LayoutPi: when an Anthropic key is configured (known from the startup `GET /settings` read; the "no key" HTTP 503 from `/api/weather-summary` as the fallback) · Mobile / Desktop: same, plus localhost + `DEBUG=true` |
| 📊 Forecast | Open the maximized forecast (MAX) | LayoutPi only |
| ◑ Contrast | Toggle dark / light mode | Always |
| ⏰ Auto | Auto dark/light at sunrise/sunset | Always |
| 🌙 Moon (red) | Toggle the nightRed palette | Always |
| 🔄 Refresh | Reload the app (`window.location.reload()`) | Always — useful in PWA standalone without an address bar |
| ⚙ Settings | Open Settings panel | Always |
| 🐛 Debug | Open Debug panel | Localhost + `DEBUG=true` only |
| ⬆ Update | Open update modal | When a new release is available — localhost opens the modal; a remote client gets a disabled button whose tap shows a notice toast |
| ··· More controls | Open a menu with Marker, Legend, Radar rings and Debug (same actions, same conditions) | LayoutPi only; those four buttons then leave the row |

On a portrait viewport ≤ 600 px wide (phones) the dock hides the buttons flagged secondary — Timeline, Direction arrows, Legend, Nearby alerts, Auto and Moon — so the essentials stay tappable; Timeline and Legend come back while the mobile radar card is maximized. While that card is in mini mode, Timeline, Legend and Nearby alerts are greyed out and a tap shows a hint toast instead.

Button appearance adapts to the Direction C palette via CSS custom properties: transparent backgrounds (dock surface shows through), `--c-border-hybrid` dividers, no press flash (`--ctrl-btn-active: transparent`); `--c-accent-soft` marks only a toggle that is ON (`.buttonDown`). On the 7" layout the dock's view buttons (AI, forecast) take a background tint while pressed (no `:active` repaint).

---

## Radar map controls (v3.1 Phase 3)

All floating controls over the Leaflet map follow the Claude Design Phase 3 v2.1 reference (audit findings F7 · F8 · F20).

- **Zoom +/−** — top-left, 40 × 40 px (36 px on mobile), palette-tinted surface, `:active` accent feedback only (no hover on kiosk surfaces). Localized tooltips.
- **Radar focus (fullscreen)** — standalone 40 × 40 px button below the zoom stack (top 110 px; 100 px on LayoutPi). Four-corner-bracket SVG pair (outward = focus, inward = restore — the same pair as the mobile card's maximize toggle). Hides HeroBand + the rail; each toggle confirms with a short toast. Active state = solid accent.
- **Timeline bar** — full-width bottom bar (rail-aware right inset). Header: play/pause · step ±1 · speed (1×/2×/4×) · timestamp + "now-tag" chip (never a bare relative offset; forecast frames flip to a dashed "Forecast · +N min" chip) · frame-count sub-line · conditional return-to-now pill · source chip ("RainViewer · 10 min", or "LibreWXR · 10 min" with that radar source; cadence derived from the live frame spacing; warn-tinted when the last frame-list refresh failed; while RainViewer stands in for a LibreWXR that is out, warn-tinted "RainViewer · LibreWXR unavailable" on LayoutDesktop, "RainViewer (fallback)" on the other layouts, whose bar has no room for both names). Track: past fill, a labelled "Now" marker at the past→nowcast boundary, a hatched **scrubbable** future zone, and runtime-derived tick labels (−2 h … +30 min). The future zone needs nowcast frames, and RainViewer has sent none since at least 2026-10-10: the track then ends at the newest frame, whose end tick reads "Now" (no separate marker). The LibreWXR radar source sends six, 10 to 60 minutes ahead, and the zone is back (`docs/librewxr-radar.md`). The scrub surface is still the native range input (invisible, full-width) — the field-hardened pointer-capture handling and keyboard accessibility carry over.
- **Legend** — bottom-left card with up to three sections: *Analysis radii* (only when radar analysis is on; unit-aware; outer ring only when extended radius is on), *Precipitation* (always; a six-segment bar of real tile colours from RainViewer's Universal Blue palette, one per analyzer intensity level — identical in all four palettes, nightRed included; with the LibreWXR radar source, LibreWXR's own six colours at the same dBZ; while LibreWXR's tiles are drawn in its snow scheme, the bar is named "Rain" and a second bar, "Snow", sits under it: the scheme's six violet steps from 10 to 35 dBZ, card and detail sheet only), *Nearby alerts* (only when the nearby-alerts overlay is on; tier key + honest in-radius count). The tier key names each colour by severity — Severe / Moderate / Minor — because the colour is the alert's CAP severity, not its type (the orange tier holds advisories and warnings as well as watches). On short screens (≤ 520 px height) it collapses to an "(i) Legend" chip while the timeline bar is on screen. On LayoutPi, at any height, it is the chip in MID (where, on the 7", the card — ~190 px tall with the alerts section, ~215 px at font size L — would cover half the height of the clear area, and part of the analysis rings) and the raised chip above the open timeline. MIN without the timeline keeps the card. The chip is keyed on the timeline actually displayed, never on the persisted `radarTimelineVisible` pref, which does not drive LayoutPi's timeline. The chip — and the mobile strip's (i) — open the full legend as an overlay (scrim + ✕ + Escape). On the mobile layout the card is replaced by a compact full-width strip above the bottom edge.
- **On-map radius chips** — "50 km" / "100 km" labels at the rings' south-east intersection (unit-aware; hidden on mobile and past zoom 13, same gate as the rings).
- **Attribution** — flush bottom-right, hugging the dock edge in every state (legal requirement — visible everywhere, including the mobile mini-card); slimmed to fit the 16 px corridor under the timeline bar / legend strip. On LayoutPi it sits at the bottom right of the clear area in MID, in the screen corner in MIN, and on two lines beside the view sheet.
- New radar-scoped CSS tokens (`--rc-*`, `--map-*`) live in `WeatherMap/styles.css`, switched per palette via `data-palette` (deliberately not added to `ui/tokens.js`). In nightRed the alert-tier tokens collapse to the red family while the precipitation scale keeps the true tile colours.
- **Map background** — wherever no basemap tile is drawn (tiles loading or failed, the edge a pan or a zoom-out uncovers), the map shows the palette's page background `--c-bg`, not Leaflet's grey `#ddd`, on every layout (`ui/reset.css`).

---

## Overlays

SettingsPanel and DebugPanel render as `position: fixed; inset: 0; z-index 5000` and mirror the active Direction C palette via inline CSS variables (they render outside `AmbientLayers`). UpdateModal is a 300 px panel that slides up at the bottom right (z-index 4999), themed with its own dark / light / nightRed classes.

| Overlay | Trigger | Remote access |
|---------|---------|---------------|
| **SettingsPanel** | ⚙ Settings button | Sections 2–3 — API and Advanced, i.e. the server writes — blocked from remote clients; read-only view shown. Section 1 (Local preferences, `localStorage`) stays editable remotely. |
| **DebugPanel** | 🐛 Debug button | Localhost + `DEBUG=true` only |
| **UpdateModal** | ⬆ Update button | Localhost only (`/api/update` is `localhostOnly`) |

---

## Palette modes

The Direction C palette is picked by `useTimeOfDay()` from two toggles, not from the clock: `day` when dark mode is off, `dusk` when dark mode is on, and `nightRed` when dark mode and the night-red preference (dock 🌙 button / `advanced.sleep.nightMode`) are both on. The `night` palette is defined in `ui/tokens.js` but nothing selects it yet — solar-driven day → dusk → night transitions are planned in [`ROADMAP.md`](../ROADMAP.md) (*Solar-driven palette transitions*). The only time-based switch today is the ⏰ Auto button, which flips dark mode at sunrise / sunset (day ↔ dusk).

| Mode | Selected when | Key colours |
|------|---------------|-------------|
| **day** | Dark mode off | Warm cream bg `#f4f0e8`, dark text, amber accent |
| **dusk** | Dark mode on (manual, or ⏰ Auto between sunset and sunrise) | Deep warm-grey bg `#1c1a17`, amber accent |
| **night** | Defined, not selected by any code path yet | Near-black bg `#0e0c0a`, copper accent |
| **nightRed** | Dark mode + night-red toggle on (night-vision / sleep mode) | Very dark red bg `#100404`, all text and accent in red tones |

`nightRed` uses `text: #d05050` (~5:1 contrast) and `textDim: #b84848` (~4:1 contrast) against the dark card surface — readable for both bold and non-bold text.

---

## PWA install (iOS / Android)

The app can be installed to a phone's home screen via the browser's "Add to Home Screen" function. Once installed it launches in standalone mode (no browser chrome) and inherits the `apple-touch-icon.png` (opaque 180×180 PNG) and `manifest.json` (192 + 512 icons).

### TLS certificate (on-device root CA)

On first boot the server creates its own root CA (`ca-cert.pem`, CN: `Pi Weather Station CA - <hostname>`) and a server certificate signed by it (`cert.pem`, CN: `Pi Weather Station - <hostname>`, SAN including `localhost`, `127.0.0.1`, every LAN IPv4, the hostname and its `.local` variant); the server certificate is regenerated automatically when it nears expiry or no longer covers the current hostname / IPs. For iOS to accept it in PWA mode, install the root CA:

1. Download the `.pem` from Settings → "Trust this Pi on this device" (endpoint `/api/cert.pem`, which serves the root CA `ca-cert.pem` as `application/x-x509-ca-cert`).
2. Install the iOS profile (Settings → Downloaded profile).
3. Enable full trust: Settings → General → About → Certificate Trust Settings.

Per-platform walkthrough: [`docs/pwa-trust-cert_en.md`](pwa-trust-cert_en.md). The same Settings block offers it to every viewer as a QR code ("Scan to read the guide", resolved to the viewer's UI language: FR / ES, otherwise EN). Remote clients also get a "Read the guide ↗" link to the same page next to "Download cert", because a phone can't scan its own screen and a remote browser has its own back button. The kiosk never gets the link, nor does any other local viewer (SSH tunnel included), per the kiosk QR-only rule for external URLs.

### Refreshing an installed PWA

In standalone mode the Safari address bar is hidden — no native reload button. Two mechanisms:

- **🔄 Refresh dock button** (universal — all layouts).
- **Pull-to-refresh** on LayoutMobile (touch gesture from the top of the scroll container — see LayoutMobile section).
