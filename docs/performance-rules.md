# Kiosk performance rules

What the kiosk measurements of October–November 2026, and the incidents before and during them,
taught about keeping the app fast on the Pis. The eight binding rules are in CLAUDE.md › Kiosk
performance. This file gives their figures, scope and sources, then the rest of the rules by area,
a list for a new application on the same Pis, and what was left out on purpose. When a measurement
or an incident teaches something new, add it here and keep CLAUDE.md's list short.

## How these rules were made

- **The measurements.** In October and November 2026 the maintainer's measurement bench (kept
  outside this repository) measured the 7" overlay layout (PR 455) and its prototypes against
  master, on a Pi 4 with the official 7" panel (the gate) and on a Pi 3B (for information). The
  Pi 4's figures all predate its 1 December 2026 system upgrade; from 14 October, every trace the
  bench kept from it reads kernel 6.18.50 and Chromium 154. A designer read each result and
  issued decisions. Incidents before and during the measurements (a kiosk running hot, a confined
  toast, a map left off-centre, a lost place name) had left their lessons in the CHANGELOG, in
  tests and in the maintainer's notes.
- **The extraction.** In December 2026 a first pass drew 80 candidate rules from four sources: the
  bench's reports, the designer's transfer document, the incident notes and this repository. One
  verifier per rule checked it against its sources, then kept it, reworded it or dropped it (two
  dropped). A critic pass proposed 16 additions, never verified, and named 9 overreaches.
- **The figures.** Every figure comes from a verifier's checked evidence or from a file in this
  repository. A bench figure carries its device and month ("bench measurement, Pi 4 with the 7"
  panel, October 2026"; "Pi 3B, indicative, …"); a figure measured only on the Mac says so ("Mac,
  headless Chrome"). A rule that rests on reasoning says "reasoned, not measured" or "inferred".
- **The form**, chosen by the maintainer: eight rules in CLAUDE.md, this file, and a guard over
  every stylesheet, script, HTML and SVG file of `client/src` for rule 1. The surfaces that still
  depart from the rules are in ROADMAP › Technical debt, "Kiosk-performance rules: what the code
  doesn't follow yet (2026-12)".

## Scope labels

Each rule carries one or more labels.

- **[Chromium]**: measured on Chromium only; Firefox and WebKit are not measured.
- **[7" shell]**: codified or measured on LayoutPi's overlay shell as the 7" panel shows it only
  (a CSS viewport 540 px tall or less, or the `forcePriorityViews` override: the glance rail).
  Since January 2027 the same shell runs on the taller LayoutPi panels too, with the stacked rail
  (e.g. the 10.1" at 1024 × 640 CSS); there only what rule 2 and the `will-change` rule say was
  measured, on one 10.1" kiosk, a Pi 5. For a [7" shell] rule, those taller panels, LayoutDesktop
  and LayoutMobile were not measured: take its recipe elsewhere only with a measurement.
- **[Pi kiosk]**: any app shown on these Pi kiosks.
- **[any app]**: any web app, kiosk or not; for the React rules, any React app.
- **[process]**: how to work, not what to code.

## The eight rules

Same numbering and substance as CLAUDE.md › Kiosk performance.

### 1. No `infinite` animation on a surface that can stay on screen

- **Rule.** An animation plays a finite number of times, then holds (`update-pulse 2s ease-in-out
  4 forwards`). Only a wait indicator may loop, and only while its request runs: the loop stops when
  the request ends.
- **Why.** A never-ending animation keeps the compositor producing a frame at every vsync, so the
  Pi's GPU never goes idle. The update badge's pulse, a 7 px dot, held a field kiosk at ~66–67 °C
  with ~20 % GPU-process load and its fan cycling; without it, ~54 °C (CHANGELOG 3.2.0 › Fixed,
  "Update-available badge no longer pins the Pi GPU", PR 264). Moving the pulse to `box-shadow` or
  a colour would only move the cost from the GPU to the CPU: reasoned, not measured.
- **Scope:** [Pi kiosk]. **Check:** `npm test`. On a kiosk that runs hot or whose fan cycles, look
  for a continuous activity first, decide by the thermal delta (remove the suspect, read again),
  and tell GPU from CPU load before digging (`top -c` shows Chromium's `--type=gpu-process`).
- **Status.** `test/infiniteAnimationGuard.test.js` covers every stylesheet, script, HTML and SVG
  file of `client/src`, with a closed list of the two request-bound spinners (LayoutMobile's
  pull-to-refresh, the Debug panel's refresh and update-check icons). `test/piShellGeometry.test.js`
  carries the same ban, but only over LayoutPi's stylesheet, the dock's "···" menu and the 7"
  shell's rules; `design-system/readme.md` (rule 2 of "RULES — Kiosk & touch") states it for every
  kiosk-visible surface, without the spinner exception.

### 2. Slide panels over a fixed-size map; don't resize the map's container

- **Rule.** To switch a layout, move panels with `transform` and `opacity` over a map whose size
  never changes, instead of animating the size of Leaflet's container (a grid transition, with
  `invalidateSize()` at each step). Animate `transform` and `opacity` only, once, on a user action,
  the whole choreography in 300 ms at most. A discrete, delayed `display` or `visibility` change is
  allowed.
- **Why.** The 7" overlay layout (PR 455) replaced a grid whose map column resized at every switch.
  Against master on a Pi 4 with the 7" panel, three interleaved sessions, 279 verdicts on view
  openings and closings: 166 better, 77 equal, 36 worse, closings never worse, yet the count did not
  pass under its own rule (CHANGELOG 3.4.0 › Changed, "On the 7" screen the radar now fills
  the screen…"). Measured as a package: the map resize's own share is not isolated. A colour
  transition repaints at every frame: 0.15 s of `background` on a dock button cost 8 + 7 dock
  rasterisations (bench trace, Pi 4 with the 7" panel, October 2026). The 300 ms, and the shell's
  250 ms slides and 100–150 ms fades, are the designer's choreography, not measured costs.
  In January 2027 the same layout replaced the grid on the taller LayoutPi panels (the stacked
  rail). One 10.1" kiosk (Pi 5, 1024 × 640 CSS at scale 1.25, font L, a 40 Hz panel, so 25 ms per
  refresh; 2027-01-01), arms alternated in one session, frames counted from the tap, median of 15
  taps per arm — grid, then overlay: opening the forecast, first image at 44 ms then 12 taps of 15
  with a missed refresh, against 57 ms then 6; closing it, 70 ms then 15 of 15, against 65 ms then
  none; into the full-screen radar, 81 ms then 6, against 91 ms then 2; back to the rail, 54 ms
  then 6, against 83 ms then none. That late first image on the two radar switches was the
  stacked rail repainted whole in the switch's first frame; with the rail kept painted (the
  `will-change` rule below), a second session of 10 taps per arm gave 62 ms against the grid's 69
  back to the rail, and 64 against 75 into the full-screen radar. Limits: one kiosk, a Pi 5, not
  the Pi 4 gate of rule 7; no other mid-size panel; a tally of taps, not the 7" bench's verdict
  count.
- **Scope:** [Pi kiosk], measured on the [7" shell], and on one 10.1" kiosk as said above. **Check:** `npm test`; in each changed
  stylesheet, read every `transition`: property, duration, trigger.
- **Status.** Pinned for LayoutPi's overlay shell by `test/piShellGeometry.test.js`; every
  LayoutPi takes that shell since January 2027, so the 10.1" stacked rail's
  `grid-template-columns` / `-rows` transition no longer runs (the grid shell's code is kept,
  unreachable: ROADMAP debt entry). Outside the rule (ROADMAP debt entry; not exhaustive):
  LayoutDesktop's hero-slot `right` and rail `width` transitions (200 ms; its map is full-bleed
  and doesn't resize); colour transitions on controls: the dock's buttons off the overlay shell
  (150 ms), ChartTabs' pills and tabs (120 ms), the health chip, the radar timeline's buttons.
  None is measured where it still runs: the dock's cost above was measured on a 7" shell
  prototype, where that transition is now `none`.

### 3. An opaque, precomposed border on a rounded box that sits on a known opaque surface

- **Rule.** A rounded box that paints a fill, on a known opaque surface, gets an opaque border
  precomposed as `#rrggbb` (border over fill over surface); the fill keeps its translucent token.
  `rgb(… / 0.999)` or an `#…fe` hex still count as translucent. No opaque fill under text inside
  a translucent moving layer. Dim a small icon or text for good by its colour (`color-mix()`), not
  by a fixed `opacity` below 1; fades stay allowed. Outside the rule: boxes over the map, rules
  with no fill, pressed states, nested cards, fills other than the surface token.
- **Why.** Blink paints a rounded box with a fill and a translucent border through an offscreen
  clip layer (a Skia `saveLayer`), one per box. With opaque borders, master opened the forecast and
  Conditions views in 88 ms against 104 ms (tap to next frame), and the GPU's load fell from 8.6 to
  6.2 % (bench measurement, Pi 4 with the 7" panel, October 2026). Clip layers (Mac, headless
  Chrome): glance 16 → 11, Conditions 12 → 2 (CHANGELOG 3.4.0 › Performance, "The cards
  on the Pi rail no longer each cost an offscreen layer", PR 408); the next step, PR 415, left the
  composited layers unchanged.
  An opaque fill under text puts that text in its own layer (Chromium's LCD-text rule on Linux at a
  scale of 1): 23 composited layers against 19 on the Conditions view (bench measurement, Pi 4 with
  the 7" panel, October 2026). The 3 icons dimmed by `opacity: 0.7` cost a clip layer each: Mac
  count, inferred on the Pi.
- **Scope:** [Chromium]. **Check:** `npm test`; count layers on a Linux Chromium at a scale of 1 or
  on the Pi (on the Mac, only with `--disable-prefer-compositing-to-lcd-text`).
- **Status.** `test/opaqueTokens.test.js` pins the values and the closed list of containers.
  Nothing guards against an opaque fill under text; the design system doesn't carry the rule yet.
  Left translucent on purpose: the two "i" buttons, where an opaque edge cost a composited layer
  (ROADMAP, "Offscreen layers left after the opaque card edges").

### 4. Blur only what sits over the moving map, never under an opaque fill

- **Rule.** `backdrop-filter` goes only on a surface that really floats over the moving map: never
  under an opaque fill (invisible there, yet recomputed at every frame), never on the dock. Every
  blurred surface stays legible unblurred, since Firefox drops the blur. Measure each new blurred
  surface on a Pi 4.
- **Why.** An 8 px blur on four rail cards over the map, compared with the same cards unblurred,
  raised the GPU's load from 6.6 to 11.2 % while the map was dragged back and forth, and from 4.5
  to 8.1 % while it was panned, loading new tiles, the frame rate staying at 60 FPS in both; over
  a series of 20 switches between MIN and MID, the blur raised the number of frames over 50 ms in
  the series, averaged across passes, from 3.5 to 14.5 (bench measurement, Pi 4 with the 7"
  panel, Chromium 152, October 2026). On a Pi 3B driving a 1080p screen (desktop layout), it
  halved the drag and pan frame rate (Pi 3B, indicative, October 2026). The maximized slabs
  blurred the radar under an opaque fill until 3.3.1 (CHANGELOG 3.3.1 › Performance, "The
  maximized AI-summary and forecast slabs no longer blur the radar they hide").
- **Scope:** [Chromium] [Pi kiosk]. **Check:** `grep -rn backdrop-filter client/src`: each rule
  targets a surface over the map. On the bench: missed frames and GPU load, with and without blur.
- **Status.** CLAUDE.md › CSS; `styles/main.css` (Firefox); `design-system/readme.md` ("Glass =
  map chrome only"); `test/opaqueBgToken.test.js`; `test/piShellGeometry.test.js` (none on the 7"
  shell's dock cell, none in the dock's "···" menu). An early brief proposed no blur on a Pi 0–3;
  the final design kept the default, and the code has no Pi 0–3 detection, so the legend and the
  timeline blur there too.

### 5. Idle budget

- **Rule.** A timer wakes no more often than what it changes on screen: a clock aligned on the
  displayed minute, the health chip every 2 min. Nothing runs for a hidden surface or an
  unconfigured feature. Ask an upstream only for what the displayed point needs, and measure each
  response's real size. At rest, without radar playback, the page produces no frames continuously
  (a visible clock repaints at its own pace) and no warm-up layer stays in place.
- **Why.** At 30 s the health chip made 120 requests an hour, ~59 % of a kiosk's background
  requests, even during sleep; a Pi 3-class kiosk made 226 an hour, against ~13 for the upstream
  project (CHANGELOG 3.2.0, "Service-health status chip now polls every 2 min instead of every
  30 s"). The indoor block made 1,440 no-op requests a day without Homebridge. The national ECCC
  feed was ~840 features, ~10 MB per refresh, where its module's header assumed 30–100 KB; with a
  `bbox=` filter in lon,lat order it is 847 bytes on a quiet area (CHANGELOG 3.2.0, "ECCC alerts
  are now fetched with a spatial `bbox=` filter…"). The whole lot (PR 294), not one change, cut
  server memory from ~158 to ~92 MB and background traffic by 64 % (readme, hardware note).
- **Scope:** [Pi kiosk]. **Check:** each timer's period is at least the resolution it displays;
  requests per hour at rest (the Debug panel's per-endpoint request counts, read over a known
  interval); node's RSS and `heapUsed` over 24 h, slope near zero (from the critic's additions, not
  verified). On a Pi 4, the GPU at rest stays
  at the control's level (one point above at most); on a Pi 3B, CPU and graphics memory at rest are
  information only.
- **Status.** In the code (`HealthIndicator` at 2 min; the radar timeline's 30 s clock, stopped
  while LayoutPi's shell hides it), with no test for the timers; on LayoutPi,
  `test/piShellGeometry.test.js` keeps `will-change` to the sheet, its warm-up pose, the shield
  and the stacked rail's frame (the taller panels).
  Before its Kiosk performance section, CLAUDE.md (React components) asked only that timers be
  cleaned up.

### 6. On a Pi, the kiosk platform counts as much as the code

- **Rule.** Check the kiosk browser's real command line (the `/usr/bin/chromium` wrapper and
  `/etc/chromium.d/`), and drop `--force-renderer-accessibility` with a file of your own, active
  for the kiosk only; never edit `00-rpi-vars`. On a Pi 0–3, where labwc renders in software, never
  rotate the screen in the compositor: mount it the right way up, or flip it in hardware.
- **Why.** Raspberry Pi OS adds that flag to every Chromium launch. It cost 14 to 20 ms on the Pi 4
  and 29 to 36 ms on the Pi 3B in every frame that opens a view (bench traces, October 2026);
  kiosks without it missed 12 to 26 % fewer frames during view switches, on a Pi 4 and a Pi 3B,
  runs interleaved (CHANGELOG 3.4.0 › Performance, "The Chromium kiosk no longer keeps an
  accessibility tree for every page", PR 405). The opening delay (tap to next frame) showed no
  readable gain on the Pi 4 (bench measurement, Pi 4 with the 7" panel, October 2026): the gain is
  in missed frames. A 180° software rotation drops a Pi 3B's radar loop from ~59 to ~5 frames per
  second ([`docs/pi3-screen-rotation.md`](pi3-screen-rotation.md), PR 390); only 180° is measured.
  The hardware flip relies on behaviour called a bug, and makes a mouse plugged into the Pi
  unusable (same guide).
- **Scope:** [Pi kiosk]. **Check:** `bash deploy/check-kiosk-browser-flags.sh` (exit 0) after each
  system upgrade; `wlr-randr` reads `Transform: normal` on a Pi 0–3.
- **Status.** `deploy/chromium.d/99-pi-weather-station-kiosk`, `deploy/check-kiosk-browser-flags.sh`,
  `deploy/start-server`, `test/kioskChromiumFlags.test.js`; the rotation guide. Nothing checks the
  rotation at install time.

### 7. The Pi decides, against an interleaved control; the Mac only sorts

- **Rule.** Judge a change on the Pi against a control played in alternation (control, variant,
  control, variant…) in the same session and tool chain; never compare across sessions. The Mac
  checks the mechanism and sorts candidates; a Mac reading, even throttled ×4 to ×12, is not a
  prediction. A Pi 4 with the 7" panel is the gate. The Pi 3B is indicative: judge it against its
  own control, never carry its figures to a Pi 4 or 5, and settle a Pi 3-only failure with an
  explicit restricted form in the product (the first to measure: forced reduced motion), never by
  holding back the fleet. Measure in proportion to the risk, not as a per-PR gate.
- **Why.** A style warm-up removed 59 to 98 % of a gap on the Mac (CPU ×4 and ×6, October 2026); on
  the Pi 4 it removed about a quarter of a comparable excess, not the same measure, and nothing of
  the opening delay (bench measurement, Pi 4 with the 7" panel, October 2026). The same control
  missed frames at 17 of 24 Conditions openings one evening and at 1 of 32 another day (bench
  measurement, Pi 4 with the 7" panel, November 2026). The full count, three sessions on the Pi 4,
  closed without passing under its own rule, on the maintainer's decision (ROADMAP, "The 7"
  overlay layout: three measured costs…"). An adoption "without a measured delta on target hardware
  is cargo cult" (ROADMAP, "React Compiler adoption"). The Pi 3B stays a supported floor: 3.2.0 or
  later, powered directly (readme, hardware note).
- **Scope:** [process]. **Check:** each verdict names its control, session and tool chain. Levels
  (a recommendation of the review, not a measured rule): a touch-up, `npm test` and a quick check;
  a new or reworked kiosk surface, an interleaved run on a Pi 4; a redesign, the full count, with
  what happens if it fails said beforehand.
- **Status.** New in CLAUDE.md. The Pi 3B rule is a maintainer decision of October 2026.

### 8. A performance regression that gives no signal becomes a guard in `test/`

- **Rule.** A performance regression that shows nothing in the build, the lint or the console
  becomes a text guard in `test/`, or a build failure.
- **Why.** The React Compiler skipped 25 functions in 21 files without a word, from PR 318 until
  the Babel 8 shim (CHANGELOG 3.4.0 › Performance, "The React Compiler now compiles the 25
  components and hooks it had been skipping without a word"); `panicThreshold: "all_errors"` now
  fails the build. `test/contextNarrowing.test.js` and `test/opaqueTokens.test.js` open on the same
  reason: no build, lint or console signal, the kiosk is just slower.
- **Scope:** [process]. **Check:** each performance PR adds or extends a guard; `npm test`.
- **Status.** In practice: `react19Guards`, `reactCompilerGuards`, `contextNarrowing`,
  `opaqueTokens`, `piShellGeometry` and `infiniteAnimationGuard` in `test/`.

## Rendering and compositing

Rules 3 and 4 above; the idle rules are in rule 5. The rest (every measurement below was made on
Chromium; Firefox and WebKit are not measured, so a [Pi kiosk] or [7" shell] label here covers
Chromium kiosks only):

- **Check the containing block before you put `filter`, `backdrop-filter`, `transform`,
  `will-change` or `contain` on an ancestor of a `position: fixed` element**, in all three layouts.
  The dock's blur confined the `ControlButtons` toast, with no lint, build or runtime warning
  (CHANGELOG 3.3.1 › Fixed, "Dock toasts sit right above the tapped button again on the 7" and
  10.1" kiosks"). Correctness more than speed. [any app] Status: CLAUDE.md › CSS
  (`backdrop-filter` only); `test/piShellGeometry.test.js` for the shell.
- **No permanent `will-change`**, except a measured exception pinned in a test: today the sliding
  view sheet (and its warm-up pose, for one frame), the views' shield while mounted, and the
  stacked rail's frame on the taller LayoutPi panels (below). Never on the 7" glance rail, never
  to keep content from repainting. Without it, the shield was squashed into the
  rail's layer, which grew from 300 × 256 to 800 × 480 px and rasterised two rail tiles in the
  tap's frame instead of one (bench measurement, Pi 4 with the 7" panel, October 2026). [Pi kiosk]
  [7" shell] Status: `test/piShellGeometry.test.js`; no guard outside LayoutPi.
- **The stacked rail keeps its painted layer through the full-screen radar** (the taller LayoutPi
  panels only, `data-pi-rail="stacked"`): its frame has `will-change: transform`, stays visible
  and opaque while off screen, and slides out and back with no fade. That rail is 300 × 398 px
  (457 at font L) with eight cards, against the 7" glance's 300 × 256 with four; hidden and faded
  as on the 7", it was repainted whole in the first frame of each return, whose GPU draw took
  about 30 ms on a 25 ms refresh. One 10.1" kiosk (Pi 5, 40 Hz panel, 2027-01-01), 10 taps per
  arm, arms alternated, first image after the tap and its GPU draw — back to the rail: grid shell
  69 ms / 12 ms; overlay shell with the 7" rules 77 / 30; with a layer of its own only 73 / 30;
  layer, left visible, still fading to opacity 0: 82 / 32; layer, visible and opaque (what
  ships) 62 / 20. Into the full-screen radar: 75 / 24, 78 / 30, 80 / 30, 81 / 29, 64 / 19. So
  the layer alone buys nothing; staying opaque does (opaque and visible without `will-change`
  was not measured). Cost: one more painted layer in the full-screen radar (about 0.22 Mpx of
  9.4), and no cost shown on radar playback there (16 windows of 30 s at 4×, alternated, on an
  active radar: 12 stalls of about 100 ms without it, 10 with it; the stalls are in both arms,
  and a kernel trace on that kiosk ties them to a clock request to the Pi 5's firmware that takes
  about 104 ms when 4× playback's 250 ms cadence lands on it — below the application; not
  measured on the grid shell or on a 7" panel). Limits: one kiosk, a
  Pi 5, no Pi 4; at 60 Hz a 20 ms draw still misses a refresh. The 7" glance rail keeps its own
  measured rules. [Pi kiosk], one 10.1" kiosk. Status: `ambient/LayoutPi/styles.css`,
  `test/piShellGeometry.test.js`.
- **A covered surface that will show again soon (the rail under an opaque sheet) stays painted
  underneath**, at opacity 1, with no fade, only `inert`. `visibility: hidden` and
  `content-visibility: hidden` drop its tiles, even with `will-change` (measured); so does
  `opacity: 0` (measured in January 2027 on a 10.1" kiosk, the rule above; it was presumed
  until then). [7" shell] Status: `ambient/LayoutPi/styles.css`.
- **A tap rasterises no tile outside what changes (the sheet)**: check it in a trace. Each tile cost
  8 to 22 ms (Pi 3B, indicative, October 2026). On the rail the causes were `inert` toggled on a
  container without a permanent `touch-action`, and an opacity fade on a container that stays
  visible; the fix kept the toggle and gave the rail frame a permanent `touch-action:
  manipulation`. [Pi kiosk] Status: `ambient/LayoutPi/styles.css`, `test/piShellGeometry.test.js`.
- **On a button that starts a slide: no repainting `:active`, no `scale()`, no background
  transition**; the motion's first frame is the feedback, plus at most a tint with no geometry when
  the finger lands. On the 7" shell's view triggers, the tint changed neither the first frame nor
  the opening delay, and a `:active` `scale(0.94)` repainted (bench measurement, Pi 4 with the 7"
  panel, October 2026). Elsewhere a press `scale()` stays until measured. [7" shell] Status:
  `test/piShellGeometry.test.js`, `ui/pressTint.js`, `test/pressTint.test.js`.
- **Open — the design system's press scale.** `design-system/readme.md` ("Interaction feedback":
  `:active { background: var(--c-accent-soft); transform: scale(.985) }`) and
  `design-system/guidelines/kiosk-rules.card.html` ("Feedback = :active (accent-soft, scale .985)")
  still prescribe it for every press, against the rule above for buttons that start a slide
  (measured on the 7" shell's view triggers only). For the maintainer and the designer to settle (ROADMAP debt entry); the code
  keeps about 14 press scales, three of them cancelled on the shell's view triggers; the other
  eleven still apply wherever their controls show, the 7" shell included.
- **A switch changes no custom property (`--x`) on the root**: set it on the elements that read it.
  On the root it restyles the whole tree, about 245 elements (Mac). A state attribute may stay on
  the root, but no rule reading it ends in `*` or a structural pseudo-class (`[inert] *`,
  `> :last-child`). Whether the first switch's cold cost comes from this is open.
  [Chromium] Status: `test/piShellGeometry.test.js` (shell only).
- **Every touch surface over the map declares its `touch-action` (`manipulation`).** A shield or a
  guard with `touch-action: none` or non-passive listeners is active only for its moment; while it
  is, any surface above it that declares no `touch-action` is sent blocking: by deduction, the
  views' shield made the back button's touch blocking 48 times in 48 (bench measurement, Pi 4 with
  the 7" panel, October 2026); the view sheet now declares `touch-action: manipulation`. What a
  blocking touchstart costs on a Pi 4 is not established. Read each new surface's touchstart mode,
  and measure any `touch-action` change on the Pi: on the rail frame it delayed the ⤢ tint (72
  against 56 ms, at the bound; kept; bench measurement, Pi 4 with the 7" panel, October 2026,
  information). [Pi kiosk] Status: `test/piShellGeometry.test.js` (shell only).
- **A non-passive listener on the document makes every touch of the page blocking while it stays**:
  add one only for a short window, with a hard bound. The double-tap guard retires its listeners at
  the first input dated after its 300 ms window, 3 s at most; a removal on a timer let a late second
  tap through (the timer was PR 412's; retiring on events, a correctness fix rather than a speed
  one, came with PR 455). Under the guard a scroll started 5.9–7.8 ms after its first `touchmove`
  delivered to the page, against 0.2–0.3 ms on master (Mac only; not measured on the Pi).
  [Chromium] for the principle; the guard, its 300 ms window and its 3 s bound are the 7" shell's
  [7" shell]. Status: `ui/tapGuard.js`, `test/tapGuard.test.js`; ROADMAP, "Double-tap guard: the
  case it doesn't cover, and its 3 s bound".
- **Take a hidden surface out of the render (`display: none`) only when a measurement shows its
  presence costs during the map's animation** (the dock cell in MIN, radar playing): once its slide
  is over, not at its start (a form tried and withdrawn), behind `@supports`, back through
  `@starting-style`, and measure its first return. It removed about half of the layout's excess
  delay over master during radar playback, in threshold measurements (bench measurement, Pi 4 with
  the 7" panel, at dusk, late October 2026, information; ROADMAP, "The 7" overlay layout: three
  measured costs…"); `visibility: hidden` showed no measurable effect (an effect up to about a
  quarter of the excess is not excluded), and taking the rail out of the render removed nothing.
  [7" shell] Status: `test/piShellGeometry.test.js`.
- **When a tile layer changes image (a radar refresh), keep the displayed image until the new one
  has loaded**: load it in a hidden layer, swap after its `load`, with a maximum wait (here 70 s).
  Don't change the visible layer's URL: `setUrl` removes all its tiles first. Say which cases still
  arrive cold (first step off "now", a jump, a refresh during playback). [any app] Status:
  `ui/radarFrameStack.js`, `test/radarFrameStack.test.js`; CHANGELOG 3.3.2 › Fixed, "The radar no
  longer goes blank when a new RainViewer frame arrives" (PR 402).
- **A preload counted in steps is not a time: an animation that flips onto preloaded images asks
  whether the next one is in before it steps**, with a maximum wait. Two steps ahead is 2 s at 1×
  and 500 ms at 4×; tiles from the network took 0.4 to 1.0 s a frame on a Pi 4, and 13 of the first
  18 steps of a playback started cold showed an incomplete frame (kiosk measurement, Pi 4,
  1920×1080, 2026-12-28, one run). Count as cold every start after a change of zoom, position or
  source, and every start on a source whose tiles are cached for less time than the kiosk rests.
  Read what the browser really stored (the cached copy's own `cache-control`), not what the
  upstream sends for an older image. [any app] Status: `ui/radarFrameStack.js`
  (`playbackStepAdvances`), `test/radarFrameStack.test.js`; measured on a Pi 4 kiosk against
  master in alternation (2026-12-29, one session, LibreWXR, 4×: no incomplete step in three cold
  runs against 18 and 10 of the first 18, the same 56 steps in 14 s with the tiles cached).

## Animation and motion

Rules 1 and 2 above. The rest (every measurement below was made on Chromium; Firefox and WebKit are
not measured, so a [Pi kiosk] or [7" shell] label here covers Chromium kiosks only):

- **During a view, the map keeps its size and its zoom.** If it must shift, the CSS `translate`
  property of its panes moves it (never `transform`, which is Leaflet's), with no Leaflet pan or
  recentre, which re-clip the polygons. Warm, master missed 6.9–7.4 frames per forecast opening,
  the overlay layout 0–0.25 (bench measurement, Pi 4 with the 7" panel, November 2026); that gap
  is the whole shell's, not `translate` against a pan. [7" shell] Status: `piShellGeometry` test.
- **No main-thread work during a slide**: one React update per switch, then CSS; recentring the
  map, a network result and heavy content wait for the end of the motion (one admitted exception:
  the rail's own data updates, clock and weather, about one opening in 240). A heavier React render
  at the switch (a click handler 2.5 to 6 ms longer in median, mostly in the React render according
  to the traces) went with 36 % of Conditions, AI and alert openings losing at least one frame,
  against 18 % (bench measurement, Pi 4 with the 7" panel, October 2026; indicative). [Pi kiosk]
  Status: `ambient/LayoutPi/useShellTiming.js`, `test/piShellGeometry.test.js`.
- **Never sync JavaScript with a CSS transition by a fixed timer**: use `ResizeObserver`,
  `transitionend` or `Animation.finished`, with a timer only as a fallback (the shell's 650 ms).
  On a slow Pi, `MapResizer`'s reads at 50 and 250 ms could both land before a 200 ms grid
  transition had run: Leaflet kept 798 px for a 468 px map (headless Chrome, CPU ×20, timeline
  playing; CHANGELOG 3.3.1 › Fixed, "Leaving the fullscreen radar no longer leaves the map
  off-centre on a slow Pi", PR 377). [any app] Status: `WeatherMap/MapResizer.js` (its mobile
  branch still uses timers); no guard.
- **Start the transition in the click's own commit, primed by one frame** (a negative delay of one
  display interval, the duration longer by as much), so the first frame already moves. Deferred to
  the next frame, even to start on the compositor, the measured prototype cost a frame (its style
  recalculation fell in the next frame; bench measurement, Pi 4 with the 7" panel, October 2026).
  Criterion: the sheet's first frame within 3 intervals of the start, warm, on a Pi 4 (the Pi 3B
  measured 4 to 5, failing that criterion of 3 while its relative opening verdicts passed;
  indicative, November 2026). [7" shell] Status: `test/piShellGeometry.test.js` (17 ms pre-roll).
- **Pre-mount a view's content, hidden by `content-visibility: hidden` or `visibility: hidden` (not
  `display: none`), and warm it once at rest**; mount nothing at the click, and pre-mount nothing
  that loads radar layers. Unwarmed, the sheet skipped a frame in 8 first openings out of 8 (header
  of `ui/sheetWarmup.js`). Even so the first opening since load stays costlier than master on a
  Pi 4 with the 7" panel (one to two missed frames, up to one more than master in median; ROADMAP,
  "The 7" overlay layout: three measured costs…", item 1, November 2026), and on the Pi 3B slower
  than the control (Conditions 368–376 against 256–296 ms in November 2026, then 360–504 against
  240–304 ms in December 2026; Pi 3B, indicative): measure it apart. [7" shell] Status:
  `ui/sheetWarmup.js`, `test/sheetWarmup.test.js`.
- **Under `prefers-reduced-motion`, every switch applies in one frame**: `transition: none`, delays
  included, except Leaflet's zoom animation at 0.01 ms so that `transitionend` fires; shortened
  durations still run. 40 switches out of 40 under 120 ms (median 53.0 ms; bench measurement, Pi 4
  with the 7" panel, October 2026); on a Pi 3B, one indicative session (November 2026) passed the
  reduced-motion line; its figure is not verified. [Chromium] Status: PR 411;
  `test/reducedMotionGuards.test.js`, `test/mapMotion.test.js`; ROADMAP, "Reduced motion: what the
  global rule doesn't reach".

## React and client code

For any React app. The React Compiler and narrow contexts are already enforced (CLAUDE.md › Client
build; `test/contextNarrowing.test.js`).

- **Split global state by how often it changes**: a state that toggles often gets its own narrow
  context; each component and its ancestors read the narrowest slice; heavy components sit under
  `React.memo`; icons are created once, at module level. LayoutPi's state out of the wide context
  was the largest lever, ~4.4–4.9 ms per click (Mac, headless Chrome, CPU ×4); with six other
  changes, the 7" shell prototype's Conditions click handler took 6 ms against 11 for the control,
  master's grid layout of the time (bench measurement, Pi 4 with the 7" panel, October 2026).
  [any app] Status: `test/contextNarrowing.test.js`; CHANGELOG 3.1.0, "The AppContext is split
  into seven frequency-grouped slices…", and 3.4.0 › Changed, "On the 7" screen the radar
  now fills the screen…" (LayoutPi's state in its own context).
- **In a repeated animation step and in the click path, no forced layout read** (`offsetWidth`,
  `getBoundingClientRect`) and no new layer: reuse the existing ones. Read `matchMedia` and
  `localStorage` once, and run no DOM query on a click. A Leaflet layer created per radar step
  forced a second layout per step: ~35 % more main-thread time (headless Chrome), ~20 points of
  CPU on a Pi 3B (one run each, different radar content; Pi 3B, indicative, October 2026;
  CHANGELOG 3.3.1, "The radar timeline no longer blanks between frames", PR 375). Each click-path
  touch-up weighed only 0.2–0.4 ms per click (Mac, headless Chrome, CPU ×4; up to 0.6 ms at ×6);
  the larger click lever is the narrow context above. [any app] Status: on the 7" shell's switch
  path only, `test/piShellGeometry.test.js` (no layout read in `useShellTiming`),
  `test/cachedFlags.test.js` (the gates' `matchMedia` and storage reads cached) and
  `test/shellElements.test.js` (no DOM query); for the radar step, `ui/radarFrameStack.js` and
  `test/radarFrameStack.test.js`. Nothing guards other surfaces.
- **Keep `client/src` compilable by the React Compiler (`all_errors`) and render pure**: no clock,
  storage or DOM read during render, not even through a helper or a library (date-fns `…ToNow`).
  The adoption cut animation CPU by 37 % on a Pi 3B playing a storm (bench measurement, Pi 3B,
  indicative, August 2026; ROADMAP, "React Compiler adoption"); on a Pi 4 with the 7" panel (one
  bench session, October 2026), compiling the last seven functions made a toggle's click handler
  ~1.5 ms faster and left missed frames unchanged (CHANGELOG 3.4.0 › Performance, "The React
  Compiler now also compiles the seven functions that were opted out of it"). [any app] Status:
  CLAUDE.md › Client build, `test/reactCompilerGuards.test.js`; the `react-hooks/purity` lint
  rule, an error in the build, flags a direct `Date.now()` in render (CHANGELOG 3.2.0, "Client lint
  moved to `eslint-plugin-react-hooks` 7.1.1…"), but nothing guards a clock read through a helper
  or a library.

## Graphics memory

- **For animated frames (the radar), mount a small fixed window of layers around the displayed
  frame** (here ±2, five at most), in reused slots flipped by opacity; create or destroy none per
  step, keep none outside the window, even hidden: every mounted layer fetches its tiles again on
  each pan, zoom or resize. ±2 is for RainViewer's rate limit and memory: 3 or 5 layers made no
  measurable difference in a headless-Chrome benchmark (CHANGELOG 3.3.1, "The radar timeline no
  longer blanks between frames"). On a Pi 3B the kernel logged a failed GPU memory allocation with
  five layers mounted (on the first version, which created a layer per step, shortly after a kiosk
  relaunch; Pi 3B, indicative, October 2026): add layers only after checking the kernel log for
  allocation failures. [any app] Status: `ui/radarFrameStack.js`, `test/radarFrameStack.test.js`.
- **After each interface change, compare the composited layers with the control's**: name each
  extra layer with its cause, leave none unexplained, record their memory as information, and
  write any expected rise beforehand with its bound. An early shell prototype had 24 layers and
  4.25 Mpx against the control's 19 and 2.77 Mpx (bench measurement, Pi 4 with the 7" panel,
  October 2026). [Pi kiosk] Status: not in the repository; a bench criterion.
- **Zoom and tile layers change only with the maintainer's explicit approval** (`maxZoom`,
  `maxNativeZoom`, `zoomOffset`, `keepBuffer`, the zoom anchor), even for a safeguard. Before any
  further raise of `maxZoom`, a sustained zoom-and-pan session from zoom 9 to 18 on the original
  iPad (CHANGELOG 3.1.0, "Map zoom cap raised 16 → 18"). `keepBuffer` stays at 2: at 4 it doubled
  the resident tiles and ballooned an iPad's tile memory (comment in `WeatherMap/index.js`); an
  iPad's freeze, not a Pi's. [process] Status: the general rule is in neither CLAUDE.md nor a test;
  two ROADMAP › Technical debt items wait for that approval ("Radar on RainViewer's Universal Blue
  — follow-ups", its `redraw()` item, and "Dead zoom live-preview path").
  `test/rainViewerTiles.test.js` pins only the radar layer's `zoomOffset`, `maxNativeZoom` and
  `maxZoom`, for correctness (past them RainViewer serves a grey placeholder image), not for speed;
  nothing pins the basemap's `maxZoom`, `keepBuffer` or the zoom anchor.

## Startup and loading

- **Never make a page load wait on a provider when you hold a copy of slowly changing data** (the
  default location): serve it, even stale, and refresh it in the background, one refresh at a time,
  pausing after a failure (longer after a 429), never retrying a 429. With the cache expired and
  ipapi.co answering 429, page loads took ~25.5 s instead of ~11 s (seen on one kiosk, November
  2026; CHANGELOG 3.4.0 › Fixed, "A kiosk no longer waits ~15 s at every page load…"). Not
  for data that misleads when stale (alerts, current weather). [any app] Status:
  `test/geolocationCtrl.test.js`.
- **Load a heavy server dependency at its first real use, not at start-up.** The Anthropic SDK made
  the server listen ~160 ms later with ~17 MB more RSS (Mac, Node 22, median of 5 starts; CHANGELOG
  3.4.0 › Performance, "The server loads the Anthropic SDK on its first Claude call…"). The
  Pi's gain is not measured. [any app] Status: `test/aiSummaryLazySdk.test.js`.
- **Keep every stylesheet behind the production build's comment strip; here, don't import a new
  one through an inline `!style-loader!css-loader!` request**: it bypasses the production comment
  strip, which cut `bundle.min.js` by 11.5 % (CHANGELOG 3.3.1, "Production builds no longer ship
  the CSS comments"; ROADMAP, "CSS comments still shipped…"). Give the bundle-size change in the PR
  as information; runtime measurements decide. [any app] Status: CLAUDE.md › CSS;
  `client/webpack.config.js`.
- **A warm-up runs only at rest** (never during a motion, a tap or radar playback), stops at the
  first input and leaves nothing in place. A style warm-up is one task, no frame, no layer, once per
  page load or when new content arrives; a paint warm-up shows the element at opacity 0.001, one
  frame per host. No periodic rerun without a measured failure. A tap that falls in one waits: the
  alert view's style warm-up lasts 55–108 ms on a Pi 4 with the 7" panel (76 runs, median 78 ms;
  CHANGELOG 3.4.0 › Changed, "On the 7" screen the radar now fills the screen…"), the bound
  of that unmeasured wait. The code doesn't check "not during playback". [7" shell] Status:
  `ui/sheetWarmup.js`, `ui/styleWarmup.js`, `test/sheetWarmup.test.js`, `test/styleWarmup.test.js`.
- **A web font that finishes loading clears Chromium's whole style cache**: work that fills that
  cache ahead waits until `document.fonts` reports `loaded`. Mechanism read in Chromium's source;
  effect measured on the Mac, mixed on the Pi 4; font preloading not measured. [Chromium] Status:
  `ui/styleWarmup.js`, `test/styleWarmup.test.js`.

## Network and server

Outbound timeouts and `server/networkDefaults.js` are in CLAUDE.md › Key Conventions › Server (a
busy event loop dropped connection attempts after Node's 250 ms: CHANGELOG 3.4.0 › Fixed, "An
upstream request no longer dies after 250 ms…", PR 448). Fetching only what the displayed point
needs is rule 5.

- **A provider limited per public IP is a budget shared by every kiosk, and every server, behind
  the same router**: hold a refused URL longer than its window (65 s for RainViewer's 60 s), retry a
  bounded number of times, and watch for errors served as HTTP 200. A wide page playing the loop at
  4× drew ~2,900 refusals in a minute; with the hold, 116 in 120 s of play, all in the first 15 s
  (headless Chrome at 3440 × 1440, cold cache, behind the kiosks' router, October 2026, not a
  kiosk; CHANGELOG 3.3.1 › Fixed, "A wide kiosk playing the radar loop no longer locks every
  kiosk…"). Spreading under the burst is only a recommendation. [any app] Status:
  `ui/radarTileCooldown.js`, `test/radarTileCooldown.test.js`.
- **Space calls to one provider per API key on the server, and stagger the client's pollers.** Up
  to four Tomorrow.io calls in one second drew 429s; a 350 ms server spacer and 0 / 2 / 4 s client
  offsets were added against them (CHANGELOG 2.19.0 › Fixed, "Synchronized Tomorrow.io request
  burst is now spaced out…"; an incident, fixed and covered by tests, with no count after the fix;
  CHANGELOG 3.1.0, "Sense HAT weather reads hit the shared Tomorrow.io cache again…", names a
  cache-key miss as likely contributing to the fleet's 429s as well). A per-key limit binds every
  kiosk on the key (LocationIQ: 2 requests a second), which a spacer inside one server can't see:
  across kiosks only jitter and waves help, and only the Tomorrow.io calls are spaced today.
  [any app] Status: `server/proxyCtrl.js`, `client/src/AppContext.js`, `test/proxyRetry.test.js`.
- **A new feature that asks for weather goes through the server's proxy and its cache** (key
  rounded to 4 decimals), with stable, frozen coordinates, never by a direct call: a Tomorrow.io
  key has about 25 requests an hour of headroom, shared by two Pis (CHANGELOG 3.2.0, favorite
  locations; a design reason, not a measurement). [any app] Status: written nowhere as a rule; the
  4-decimal key is `getCacheKey` in `server/proxyCtrl.js`, for every caller, and
  `test/favorites.test.js` covers the favorites only.
- **No heavy synchronous work on the server's event loop** (image decoding, per-pixel loops)
  without measuring, on a Pi 3B, what a trivial request waits meanwhile. A fresh radar analysis
  makes one wait up to 535 ms against a 7 ms median (Pi 3B, indicative, November 2026; not
  profiled, not measured on a Pi 4 or 5; ROADMAP, "A radar analysis blocks the server's event
  loop…"). A worker thread or yielding between tiles are options, not a validated cure. [any app]
  Status: written nowhere; ROADMAP debt.
- **A server cache that protects an expensive computation revalidates against the upstream data's
  version** (the newest radar frame), with a hard expiry if the upstream stalls (30 min), aligned
  lifetimes across chained steps, and an entry cap for immutable data (48 tiles). Before, nearly
  every consumer arrived just past expiry: a mechanism read in the code, measured only within
  PR 294's lot (CHANGELOG 3.2.0, "Radar analysis/risk caches revalidate against the RainViewer
  frame index…"). [any app] Status: implemented in `server/radarAnalyzerCtrl.js`, written nowhere
  as a rule; no test pins the revalidation.
- **A network failure doesn't erase still-valid data (same place, same day) and doesn't wait for
  the next cycle**: retry soon, at a bounded rate, within the key's quota, and never after a 4xx
  other than 429 (place name: random waits, 3–9 s for the first, on bases growing from 3 s to a
  steady 15 min, each drawn up to three times its base, with no cap on the number of tries, on
  purpose: about 48 requests a day when it fails all day; sun times, which don't yet tell a 4xx
  apart: 30 s, 2 min and 5 min, then the hourly poller). Without it the Pi 3B on the bench showed
  the day palette at midnight (PR 449), and two kiosks of the fleet showed coordinates instead of
  a place name (CHANGELOG 3.4.0 › Fixed). Current weather isn't covered yet (ROADMAP, "Still
  open" under "A failed sun-times refresh erases the good values…"). [any app] Status:
  `test/sunTimes.test.js`, `test/placeLookup.test.js`.

## Deployment and the fleet

Rule 6 above (browser flags, rotation). Also:

- **Relaunch a fleet in waves** (at most two kiosks per LocationIQ key per wave, its limit being
  2 requests a second; another shared quota sets its own size), then read the log's non-200
  `[service]` lines and the data on each screen: a green health chip doesn't prove each datum
  arrived. Ten kiosks relaunched within 5 s; two were answered 429 by LocationIQ and showed
  coordinates (CHANGELOG 3.4.0 › Fixed, "The place name comes back by itself after a failed
  lookup"). The page now retries; the rule still holds for every shared quota. [process]
  Status: not in the repository (the maintainer's deployment recipe).
- **Every systemd unit that restarts on failure says how its retries end**: a start limit
  (`StartLimitIntervalSec` / `StartLimitBurst`, under `[Unit]`: under `[Service]` systemd ignores
  `StartLimitIntervalSec=` as an unknown key), a bounded back-off, or `StartLimitIntervalSec=0`
  with the reason written in the unit (from the critic's additions; checked against the unit files
  and systemd's source, never observed on a Pi). Every start counts against a limit, the ones the
  server orders too. The Sense HAT units retry 15 s after each failure, without end
  (`StartLimitIntervalSec=0`; maintainer decision, 2026-12-01): a cap would leave the matrix dark
  until someone intervenes, even after a failure that could clear by itself, and a restart of the
  server, a display-mode switch or a clock-brightness change would use it up too. Until then they
  set `StartLimitIntervalSec=120` under `[Service]`, where systemd ignored it.
  `pi-weather-server.service` sets nothing and retries 5 s after each failure, without end, also
  by decision: systemd's default limit (5 starts in 10 s) is never reached at that pace, a capped
  server would leave the kiosk on an error page until someone intervenes, and the updater hashes
  that unit, so writing the `0` into it would turn the next update into a manual one on every
  kiosk. A unit's limit, read on a Pi:
  `systemctl --user show <unit> -p StartLimitIntervalUSec -p StartLimitBurst`. [Pi kiosk] Status:
  `test/systemdUnits.test.js` (the keys under `[Unit]`, the two decisions).

## Reliability (not speed)

Not performance rules; each has an incident behind it.

- **A process that the server launches and that must outlive it (the kiosk relaunch) goes into its
  own systemd scope** (`systemd-run --user --scope`). In the service's cgroup, the relaunched kiosk
  was killed at the next server restart, leaving a black screen (PR 274). [Pi kiosk] Status:
  `deploy/relaunch-kiosk.sh` (its `systemd-run --user --scope` line is matched by
  `test/kioskChromiumFlags.test.js`); respawning the browser is a ROADMAP item ("Kiosk reliability —
  dedicated `pi-weather-kiosk.service` with `Restart=always`").
- **A state to restore after sleep doesn't live in a ref**: persist the user's last value, and never
  adopt as a setting a value read back from hardware below the floor (`minPercent`); a brightness
  of 0 is never a setting (CHANGELOG 3.3.2 › Fixed, "A page reloaded during sleep no longer leaves
  the screen black or dim", PR 397). Chromium writes `localStorage` late (about 5 s for the first
  write, then up to about a minute), so a relaunch right after can read back the old value.
  [Pi kiosk] Status: `test/brightnessRestore.test.js`.
- **A power cut can tear the kiosk's `localStorage`** and drop every later write: found on 3 of the
  11 Pis in one check (October 2026), after a first case in August (ROADMAP, "Kiosk preferences in
  Chromium's localStorage don't survive a power cut"). After a cut, run
  `tools/check-kiosk-localstorage.py` (read-only). A server-side copy of a setting that must survive
  is an option: inferred, not compared. [Pi kiosk] Status: the tool, and
  `test/kioskLocalStorageCheck.test.js` (its `--selftest`).

## Measuring

Rule 7 above: the Pi decides, against a control interleaved in the same session, and the effort
scales with the risk; it is not a per-PR gate. The principles behind it, all [process]:

- **Play a null pair before reading a small gap** (the control against itself, in the same session
  and tool chain) and read the gap's size against it: a count of pairs is not a gap. One null pair
  came out ahead in 4 pairs out of 4, by +2 to +124 ms of summed animation-callback lateness during
  radar playback (bench measurement, Pi 4 with the 7" panel, October 2026).
- **Size the passes from the failure rate at parity.** Before a session, compute how often each
  verdict fails when nothing differs. One verdict of the count would fail about one session in
  three at parity, and still one in four at 3 passes a side (a calculation from the bench's
  November 2026 count): a comparison of two medians of 3 or 4 passes where any excess counts as a
  failure can't judge a small cost.
- **Measure the cold case**: the first opening of each view since load, after 150 s at rest, apart
  from the reopening, views alternated rather than one repeated warm; a verdict rests on three
  sessions. The first of the 7" layout's three measured costs lies there (ROADMAP, "The 7" overlay
  layout…", item 1).
- **Judge a new kiosk surface by a fixed grid**, in passes interleaved with the control on the Pi 4:
  missed frames no more than the control's (the main criterion), cadence at least 0.98 × the
  control's, the Event Timing delay at most one display interval above the control's, GPU (V3D)
  load at most 25 % (bench criteria, October 2026). On the Pi 3B, failed graphics allocations and
  the buffer-object peak (watched at +8 MiB over the control) are information only. One verdict on
  too few passes decides nothing: at parity the grid fails by noise alone (above).
- **Prove which bundle runs** before judging a fix on a device: the served bundle's fingerprint
  equals the committed `dist`, or a poll runs at its known cadence. A bundle webpack never emitted
  ([`docs/investigation-drag-scroll-2026-04.md`](investigation-drag-scroll-2026-04.md)) and a
  cached old bundle after an update (CHANGELOG 2.19.0) both made changes look useless.
- **Never judge a timing in a hidden browser pane**: `requestAnimationFrame`, transitions and
  `ResizeObserver` are frozen there, so it shows false positives (maintainer's notes). Reproduce a
  "slow Pi" timing bug in a disposable headless Chrome driven by CDP, not an installed browser,
  with a strong CPU throttle and a realistic load, on master first. The off-centre map was
  reproduced with the CPU throttled ×20 and the timeline playing (CHANGELOG 3.3.1 › Fixed, "Leaving
  the fullscreen radar no longer leaves the map off-centre on a slow Pi"), where ×6 had not been
  enough (maintainer's notes): ×20 is that bug's marker, not a fixed setting, and a reproduction is
  not a prediction (rule 7). [process]
- **Rank performance work by measured runtime cost** (heap, requests per hour, CPU at rest, missed
  frames), not by code or bundle size. PR 294's lot came from such a ranking.
- **Attribute before choosing a lever, and record the negative attributions.** Separate the network
  and tile share from the rendering share; spend on a rendering lever (`useTransition`) only if a
  profile shows rendering dominates (ROADMAP, "Radar scrubber smoothness on wide viewports": the
  tile cause, PR 375). Write negative attributions in the ROADMAP with what was measured.
- **A change to what a decisive measurement measured is measured again**: it enters a measured PR
  only after a new measurement on the Pi; the PR names each gap between measured and shipped code
  and what isn't measured, and accepted costs go to the ROADMAP. PR 455 did so: in a confirmation
  session of the shipped code, 9 of the 12 lines played in full passed (one only under the
  first-opening rule) and three failed within tolerance, accepted by the maintainer (ROADMAP, "The
  7" overlay layout: three measured costs…").

The bench's own protocol (pass sizing, a frozen reader with its exclusion rules set before the
data, real touch events, pinned display preferences, a wired link, a quiet driver machine, the CPU
governor recorded, probes after a relaunch instead of fixed waits; missed frames counted in display
intervals, stamped by `performance.now()` in the animation callback, and delays read by Event
Timing rather than the callback's timestamp, medians compared unrounded; measured taps at the same
page time for each build; after any system upgrade, a Pi rebooted by the maintainer before
measuring; causes attributed in a trace but verdicts read outside it, since a trace inflates
durations and runs another pipeline; values read pass by pass before a cost is named, since
overlapping ranges establish nothing) lives with the bench, outside this repository.

## A new application on the same Pis

Recommendations, not verified one by one. Items taken from the critic's additions and not checked
against this repository are marked *(unverified)*.

- **An idle budget and an interleaved control from day one**: requests per hour, node RSS, CPU and
  GPU at rest (rules 5 and 7; rule 5 gives this app's background traffic before PR 294 against
  the project it came from).
- **Reuse this repository's kiosk platform**: `deploy/start-server`, `deploy/chromium.d/`, the
  systemd units and `deploy/check-kiosk-browser-flags.sh`.
- **Copy the test guards from day one**: `infiniteAnimationGuard`, the `will-change` and
  `backdrop-filter` checks of `piShellGeometry` (widened to the whole app), and for a React app
  `reactCompilerGuards` and `contextNarrowing`.
- **Every systemd unit that restarts on failure says how its retries end**: a start limit, a
  bounded back-off, or no limit with the reason written in the unit
  ([Deployment and the fleet](#deployment-and-the-fleet)).
- **Everything the first frame needs is served by the Pi, with a `Cache-Control` per file type**:
  `immutable` for hashed names, `no-cache` for fixed ones. A kiosk once kept an old bundle after an
  update through Chromium's heuristic cache (CHANGELOG 2.19.0, "Post-update reload now reliably
  picks up the new bundle"); a CDN font fell back to a system font whenever the Pi booted without
  internet (CHANGELOG 3.1.0, "Dropped the Google Fonts CDN…"), and a CDN copy of Leaflet was
  blocked once the CDN re-encoded the file under its pinned SRI hash (CHANGELOG 2.17.0, "Console
  hygiene — three startup errors silenced"). The speed gain isn't measured: this is about
  determinism.
- **Timeouts and per-IP / per-key quotas are a fleet budget**
  ([Network and server](#network-and-server)).
- **On a Pi 0–3, never rotate the screen in the compositor**: mount it the right way up, or flip it
  180° in hardware, the only flip measured (rule 6).
- *(unverified)* **Don't start an update (`git pull`, `npm ci`) on a Pi short of memory**; read
  `MemAvailable` first. A leaking third-party daemon once left a kiosk so short that the update
  starved it and the hardware watchdog reset it.
- *(unverified)* **Judge a Pi's memory by `MemAvailable`, `oom_kill`, swap-in against swap-out and
  failed GPU allocations in the kernel log**, not by zram's "used" figure nor by `CmaFree`.
- *(unverified)* **Count every resident process in the budget** (third-party daemons, Sense HAT
  daemons, monitoring agents); after each deployment, compare each kiosk's temperature, load and
  memory at rest with their earlier level.
- *(unverified)* **When a Pi freezes, reboots or lags, look at the platform first**: undervoltage
  (`vcgencmd get_throttled`), the previous boot's kernel log, the compositor's renderer, the
  rotation. Never disable the hardware watchdog (issue 284).
- *(unverified)* **Check a cost that grows with pixels on the fleet's largest screen**, never carry
  a measurement from one screen to another, and check which layout a screen runs (`innerWidth` ×
  `innerHeight` after scale and rotation) before applying a bench result to it.
- *(unverified)* **A guard added for speed never swallows a tap on a visible control** and never
  shrinks a touch target under 44 px; any exception is named and decided.
- *(unverified)* **Logs go to the SD card with rotation, never to `/tmp`** (a tmpfs on Trixie,
  [`docs/logs.md`](logs.md)); keep a persistent system journal on any Pi used for diagnosis.

## Left out on purpose

- **Two generic React rules with no measured cost behind them**: stable props compared by reference
  (`useMemo` or a frozen module constant), and values that change at gesture rate kept out of React
  state. Both came from a code audit; CLAUDE.md already covers default props (`NO_ALERTS`,
  `test/react19Guards.test.js`), and the React Compiler memoises most literals.
- **No rule on the Pi 3B's display-controller (DLIST) allocation errors**: their cause was not
  established (ROADMAP, "Closed without an established cause: the display controller's allocation
  errors").
- **Two graphics-memory candidates.** A Pi 3 graphics-memory watch (failed vc4 allocations, none
  expected, and the buffer-object peak against the control) is bench surveillance, indicative since
  the Pi 3B never blocks; its failed-allocation check is kept in [Graphics memory](#graphics-memory)
  and in the new-application list. "Never set `gpu_mem` on a Pi in KMS mode, where graphics memory
  comes from CMA (`cma=` on the kernel command line)" is an operating note that rests on the
  maintainer's notes; nothing in this repository sets `gpu_mem`. Neither uses `CmaFree` as a
  criterion: on a Pi 4 or 5 the kernel can lend CMA to the page cache (maintainer's notes), and on
  the Pi 3B it sits near zero at rest without a failed allocation; judge graphics memory by failed
  allocations in the kernel log (the new-application list's memory bullet, *(unverified)*).
- **The bench protocol's details**: they live with the bench (end of [Measuring](#measuring)).

## Limits

- One verifier per rule, with no second reading.
- The critic's additions were never verified by a verifier. In the new-application list, those not
  checked against this repository are marked *(unverified)*; the idle budget, the kiosk platform,
  the guards, the bundle cache and the CDN incidents were checked against its files and CHANGELOG;
  the start-limit rule, now in [Deployment and the fleet](#deployment-and-the-fleet), against the
  unit files and systemd's source; rule 5's 24 h RSS check also comes from the critic, labelled
  where it stands; the `CmaFree` remark in [Left out on purpose](#left-out-on-purpose) rests on the
  maintainer's notes only; the three about running the bench are left to it.
- The bench's reports 1 to 26 were not read directly; most later reports were read through their
  summaries only, and the extraction only skimmed a few paragraphs of the designer's transfer
  document by keyword.
- Figures from the private bench are labelled as such and can't be re-checked from this repository.
- The bench measured the UI on a Pi 4 with the 7" panel and a Pi 3B only, in Chromium only:
  Firefox and WebKit are not measured, nor is LayoutMobile; the taller LayoutPi panels (the
  stacked rail) were measured on one 10.1" kiosk only, a Pi 5, in January 2027 (rule 2), and
  LayoutDesktop only by one indicative blur test on a Pi 3B driving a 1080p screen (rule 4).
