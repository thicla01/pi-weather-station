# Changelog

All notable changes to this project will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [Unreleased]

### Fixed
- **Installed on an iPad's or an iPhone's home screen, the app now fills the screen and no longer
  runs under the status bar.** As a home-screen web app (not in a Safari tab), the page stopped
  short of the screen's bottom edge by the height of the status bar, which left an empty band
  under the dock (about 32 pt on an iPad Pro 13", in both orientations), while at the top the
  zoom buttons, the hero band and the first card of the rail ran under the clock and battery
  icons. In that mode only, the page now takes `100vh` (`--app-height`, `styles/main.css`) and
  reaches the bottom edge, and on the Pi and desktop layouts the zoom pair, the radar focus
  square, the hero band, the rail and the floating alert chip start below the status bar; the Pi
  layout's view sheet pads its content. Nothing changes in a Safari tab, a desktop browser or a
  kiosk: the rules sit behind iOS WebKit in standalone display mode, and
  `test/iosStandaloneViewport.test.js` pins that. Seen by the maintainer on an iPad Pro 13" (both
  orientations) and an iPhone 15 Pro Max. No zoom or tile setting is touched; in that mode the
  map is taller by the band it gains. The dock takes no bottom inset: it now sits at the screen's
  bottom edge.

### Changed (documentation)
- **The README's screenshot gallery was re-shot on 3.5.0.** The fifteen v3 captures of
  `docs/screenshots` were taken again in one session at one location (Blythe, California, on the
  evening of 1 January 2027, under an NWS Flash Flood Warning with thunderstorms inside the
  analysis ring), with `tools/capture-screenshots.js` and the same preferences as before
  (English, °F, mph, in, mi, hPa, 12 h clock). The Pi frames (7" day and night-red, 10", the
  forecast view, Places, Settings) now show the layout every Pi screen has since 3.5.0; the
  previous ones showed the grid layout the 7" left in 3.4.0 and the taller screens in 3.5.0. The
  README's captions follow. No code change.

## [3.5.0] - 2027-01-01

### Changed
- **On the taller Pi screens (the 10.1" and every other LayoutPi screen more than 540 px tall),
  the radar now fills the whole screen, as on the 7" since 3.4.0.** These screens (800 to 1279 px
  wide, e.g. a 10.1" panel at 1024×640 CSS px, a 1024×600 panel without display scaling) split
  the screen into a map column and a rail column, and the map was resized at every switch. They
  now take the 7" screen's overlay layout, with their own fuller rail:
  - **The map is full screen and never resized.** The rail (same content as before: alerts,
    clock, hero with feels-like, radar line, air quality, the 2×2 of wind, gust, UV and humidity,
    the indoor block) floats over its right side, and the dock is an opaque band along the
    bottom. Your position sits at the centre of the part of the map they leave clear, and the
    + / − buttons zoom around it. The zoom level is unchanged.
  - **Full-screen radar**: the rail slides out to the right and the dock down, and the map slides
    your position back to the centre of the screen. Nothing is resized.
  - **The forecast and the AI summary open in a sheet that slides in from the right**, 590 px
    wide, beside a strip of live map (434 px on a 1024 px screen) centred on your position. The
    map no longer shrinks to a frozen thumbnail.
  - **The radar timeline now lives on the full-screen radar only**: the dock's timeline button
    opens it there, and leaving the full-screen radar closes it. Before, on these screens, the
    button showed it beside the rail and the choice was remembered; that saved choice no longer
    applies here (it still does on the desktop and phone layouts).
  - **The dock has 44 px buttons and a "···" menu** that holds the marker, the legend and, with
    the debug tools, the radar rings and the debug panel. In the normal view the radar legend is
    the "(i) Legend" chip; the full card shows on the full-screen radar.
  - **An alert's detail still opens in place, inside the rail**, which scrolls. Its "Show zone"
    button frames the alert's area on the whole map, so part of that area can lie under the rail
    or the dock: drag the map, or use the full-screen radar, to see the rest (ROADMAP › Technical
    debt).
  - A second tap landing within 300 ms on the spot of the dock's AI, forecast or timeline button,
    or of the alert banner over the full-screen radar, is ignored, as on the 7".

  This reaches every browser window 800 to 1279 px wide and more than 540 px tall, not only a
  Pi panel: a tablet held in landscape, a desktop window of that size, a remote phone or
  computer looking at the station. Checked in Chromium at 1024×640, 1024×600 and 890×626; not
  checked in Firefox or WebKit, nor on a window taller than 640 px.

  **The 7" screen (800×480) is unchanged.** On another screen 540 px tall or less but wider than
  800 px (e.g. a 1024×600 panel display-scaled to 819×480), one thing changes: a view's sheet is
  590 px wide instead of starting 210 px from the left edge, so the strip of map beside it is a
  little wider (229 px at 819). The desktop and phone layouts are unchanged.

  **Measured on one 10.1" kiosk** (Pi 5, 1024×640 CSS at scale 1.25, font size L, a 40 Hz panel,
  Chromium 156; 2027-01-01), the two layouts alternated in one session, frames counted from the
  tap. Against the old layout, median of 15 taps each (on the prototype, before the stacked
  rail kept its painted layer): opening the forecast, the first image comes at 57 ms instead of
  44, then 6 taps of 15 miss a refresh instead of 12; closing it, 65 ms instead of 70, then none
  instead of 15 of 15. A second session of 10 taps each, on the code as shipped bar the
  development switch it still had: back from the full-screen radar, the first image at 62 ms
  against 69, no tap missing a refresh afterwards in either; into the full-screen radar, 64 ms
  against 75, and 2 taps of 10 missing a refresh against 4. Radar playback on the full-screen
  radar showed no cost from the one extra painted layer this layout keeps there. **Limits:** one
  kiosk, a Pi 5; no Pi 4 (the project's usual gate), no other mid-size screen, no Firefox; a
  tally of taps, not the 7" layout's verdict count; the bundle of this release itself has run
  on no kiosk. Figures and method in `docs/performance-rules.md` (rule 2 and the `will-change`
  rule).

  In the code: `piShellVariant()` (`client/src/ui/piLayout.js`) is now a constant — every
  LayoutPi takes the overlay shell, with no gate, no localStorage key and no development switch
  — and the 540 px gate (`priorityViewsEnabled()`) picks the rail's content only: the compact
  glance with its alert and conditions views, or the stacked rail (`data-pi-rail="stacked"` on
  the root). The view sheet has one width on every panel (`SHEET_WIDTH`, `sheetLeftFor` in
  `ui/piShellGeometry.js`). On the stacked rail the rail frame keeps a painted layer through the
  full-screen radar (`will-change: transform`, visible and opaque off screen, no fade): without
  it, the first frame of each return repainted the whole rail and came a refresh late
  (`ambient/LayoutPi/styles.css`, with the measurements). The UV tile's detail popover goes
  through its portal there (`MetricsGrid portalDetails`). No zoom, tile, anchoring or framing
  code changes: the map gestures are the 7" layout's, applied to these screens with the
  maintainer's agreement of 2027-01-01. The old grid layout's code is no longer reachable and is
  left in place for a later removal (ROADMAP › Technical debt). `test/piShellGeometry.test.js`,
  `test/cachedFlags.test.js` and `test/tapGuard.test.js` pin the rule, the absence of any switch,
  the sheet's geometry at 800 and 1024 px, and the stacked rail's layer as the third measured
  holder of a permanent `will-change`.

### Fixed
- **A tap just beside the radar-focus square no longer moves the station's location.** The square
  under the zoom buttons (LayoutPi and LayoutDesktop) is a 40 px target floating over the live
  map, where any tap moves the location. On a 10.1" touch kiosk, five taps in a row meant for it
  landed on its bottom or right edge, or 3 to 4 px outside (positions worked back from the
  location jumps in `server.log`): each moved the location instead of toggling the focus, and
  each cost three Tomorrow.io requests, enough to use up the key's hourly quota. The button now
  has a transparent touch target wider than the square it draws: 16 px past its right and bottom
  borders, and left to the map's edge (`WeatherMap/styles.css`, `.radar-focus-btn::after`). A tap
  there toggles the focus. Upward it takes the gap under the zoom pair on LayoutDesktop (10 of
  its 12 px) and nothing on LayoutPi, where the zoom pair ends 2 px above the square; the zoom
  buttons' own targets are unchanged (a tap just beside them still moves the location). The square looks the same; `test/radarFocusHitArea.test.js` pins the target.

### Changed (dependency maintenance, 2026-12)
- **`minimatch` 11.0.11 → 11.0.25 in the client lockfile, 2026-12-30 (Dependabot alert 101).**
  GHSA-p9q2-3w37-w9wr (medium, published 2026-12-30): a crafted glob pattern makes `minimatch`
  11.0.0 to 11.0.24 spend seconds of CPU compiling it. No Dependabot PR had come four hours after
  the alert. The package is a development dependency of the client, under `eslint-plugin-jsdoc` →
  `@typescript-eslint/utils` → `@typescript-eslint/typescript-estree`, which asks for `^11.0.1`,
  so the lockfile alone takes the fix. **Three entries move**, to the smallest versions that fix
  it, because 11.0.25 asks for newer versions of its own two dependencies: `minimatch` 11.0.11 →
  11.0.25, `brace-expansion` 5.1.0 → 5.1.6 (the copy nested under `typescript-estree`) and
  `@isaacs/nonrecursive-glob-match` 1.1.0 → 1.1.13. `npm update` would have taken 11.0.31,
  published the day before; the entries were edited by hand and npm rewrites the lockfile
  identically. The other copy, `minimatch` 3.1.5 under ESLint, is outside the affected range.
  **No client bundle rebuild:** rebuilt under Node 24 from an emptied `dist`, before and after,
  the thirteen files are byte-identical to the committed ones. The lint was compared as well:
  `eslint src` gives 129 files, 0 errors, 0 warnings and the same 286 suppressions, and five
  files of deliberate violations give the same 155 messages. Our lint never loads this copy of
  `minimatch`: with a stub that throws in its place, the same lint runs unchanged and the stub is
  never required (`typescript-estree` only requires it in its project service). Nothing changes
  on a Pi: the client's packages are never installed there, and the root lockfile has no
  `minimatch`.

## [3.4.0] - 2026-12-30

### Added
- **LibreWXR: snow in colours of its own, with a snow bar in the legend, as soon as the instance
  offers them.** The LibreWXR layer draws snow in the rain colours, because scheme 2's snow colours
  (very pale blues) all but vanish on the default light basemap. A scheme whose snow reads there,
  "Universal Blue: Enhanced Snow" (same rain colours, snow in a violet ramp), was proposed to
  LibreWXR from this project and merged there on 2026-12-27. The map now reads the list of schemes
  in the instance's frame index: when that name is listed, the tiles are asked in it with snow in
  its own colours (`<number>/1_1`, the number taken from the index, never written in the code) and
  the legend's precipitation section shows two named bars, Rain and Snow; when it is not, nothing
  changes (`2/1_0`). **On 2026-12-28 the public instance does not offer the scheme yet** (v1.2.0,
  15 schemes): the day it does, every map set to LibreWXR switches at its next read of the index,
  with no update of this application in between, and its layers reload once. The scheme's real
  colours have therefore not been seen in the app; the switch was checked against the real index
  with one entry added. `snowSchemeFromIndex` in `client/src/ui/radarSources.js`,
  `docs/librewxr-radar.md` › "The violet ramp".
- **A map set to LibreWXR draws RainViewer while LibreWXR is out, and goes back by itself.**
  LibreWXR's public instance is a volunteer's server; on 2026-12-27 it answered 530 for hours, and
  a kiosk set to it kept its last frames under a warning chip, or drew no radar at all when its
  page had loaded during the outage. The map now switches to RainViewer when LibreWXR's frame
  index can't be read twice in a row (the second read is a retry one minute later; once is enough
  for a page that never read it), or when its newest frame is more than 30 minutes older than
  RainViewer's. The timeline's source chip then turns to its warn tone and reads "RainViewer ·
  LibreWXR unavailable" on the wide layout, "RainViewer (fallback)" on the 7" and 10.1" kiosks
  (their bar has no room for both names), and Settings → Radar source says the same under the
  option, which stays selected: the setting is not changed. The page asks LibreWXR again every 10
  minutes and returns to it on the first fresh answer. Not covered: an instance whose index
  answers while its tiles fail. How far behind RainViewer the instance runs, which
  the 30-minute limit depends on, was measured once it was back (2026-12-28): the same newest
  frame, one frame (10 minutes) behind for about a minute after a publication. Both index reads now have a 10 s
  timeout. Rule in
  `client/src/ui/radarFallback.js`, tests in `test/radarFallback.test.js`; details in
  `docs/librewxr-radar.md`.
- **LibreWXR as a radar source for the map (opt-in, per device).** Settings → Configuration & API
  keys → Location & hardware → Radar source gains a third choice next to RainViewer (still the
  default) and ECCC: [LibreWXR](https://librewxr.net/), an open-source radar server that speaks
  RainViewer's v2 API, through its author's free public instance. The map then draws LibreWXR's
  frames with the same timeline, legend, frame window, refresh hold and failed-tile cooldown, and
  the timeline's forecast zone, empty since RainViewer's free tier stopped sending nowcast frames,
  runs to +60 min again (12 past frames, 6 forecast frames). The source chip reads "LibreWXR", the
  map credits "LibreWXR (librewxr.net)" as plain text, and the Settings panel credits the agencies
  behind its composite under the control. What does not change: the radar analysis (rings, trends,
  the `RADAR` alert, the nowcast line, the AI summary) reads RainViewer whatever the map shows,
  the nowcast line's "radar unavailable" fallback still follows RainViewer's newest frame, and the
  layer keeps RainViewer's zoom geometry (LibreWXR's deeper tiles are not used). LibreWXR's
  "Universal Blue" is RainViewer's original table (steps of 5 dBZ), not the one RainViewer serves
  today (about one step apart between 15 and 40 dBZ), so the legend's scale shows LibreWXR's
  colours while it is selected. Its public
  instance is a volunteer's best-effort service, "not for safety-critical use", which is why it is
  opt-in: [`docs/librewxr-radar.md`](docs/librewxr-radar.md) has its terms, the measurements and
  the follow-ups (none started). Two things measured and handled: the snow colours, the
  same pale blues on both sources, all but vanish on the default light basemap (Mapbox Streets: once
  composited they are that map's own water colour; they read on the neutral `light-v10` and
  `light-v11`, and on the dark styles), and LibreWXR calls far more
  of a winter band snow than RainViewer does (99.8 % of a tile against 46 %: its map looked nearly
  empty), so its layer asks for snow in the rain colours (`1_0`); and LibreWXR gives a forecast frame and its
  later observation the same tile URLs, cached 300 s, so a tile loaded as a forecast shortly before
  can still be served as the observation: 320 s after a new frame arrives, its layer asks the
  network again for the tiles it shows and swaps the answers in place, with no blank (one more
  request per visible tile and per cycle, no cache-busting parameter; new
  `client/src/ui/radarTileRevalidation.js`, `test/radarTileRevalidation.test.js`). New `client/src/ui/radarSources.js` and
  `test/radarSources.test.js`; a frame whose path could move a tile URL off its host is now
  dropped, for both frame sources. In the Settings panel the radar source control takes two of the
  four columns on wide screens (its third button stood outside the track between 840 and about
  1040 px of width); Brightness moves to the next row there.
- **Kiosk-performance rules, written down (developer documentation; nothing changes on a kiosk).**
  The measurements of October–November 2026 on a Pi 4 and a Pi 3B with the 7" panel, and the
  incidents before them, had left their lessons scattered: in CHANGELOG and ROADMAP entries, in
  tests that mostly cover the 7" overlay shell, and outside the repository. CLAUDE.md gains a
  "Kiosk performance" section with eight rules, and
  [`docs/performance-rules.md`](docs/performance-rules.md) gives every rule's figures, scope and
  sources by area, with a list for a new application on the same Pis. The ban on `infinite`
  animations, pinned until now for the overlay shell's stylesheets only, now covers all of
  `client/src`: new `test/infiniteAnimationGuard.test.js` (stylesheets, inline styles, `iterations:
  Infinity`, SVG `indefinite`; the two spinners shown while a request runs are listed by name and
  count). Surfaces that still depart from the rules are listed in ROADMAP › Technical debt (not
  exhaustively; none is measured where it still runs).
- **Maintainer tool: `tools/check-kiosk-localstorage.py` checks a kiosk's localStorage after a
  power cut.** A power cut can tear the leveldb journal that holds the kiosk's per-device
  preferences; Chromium then drops every later write at each start (ROADMAP, "Kiosk preferences in
  Chromium's localStorage don't survive a power cut"). The tool reads the base without writing
  anything on the Pi: `ssh pi@<ip> python3 - < tools/check-kiosk-localstorage.py`. It verifies
  every record of the journal, every block of the tables (snappy decompressed in pure Python) and
  the manifest, reads leveldb's own `LOG`, names the tear, lists the writes found before and after
  it, and exits 1 on damage (`--all` lists every write). Chromium-family browsers only. Nothing
  runs on a Pi by itself. Its `--selftest` (hand-made clean and torn files) runs in `npm test`
  when `python3` is available (`test/kioskLocalStorageCheck.test.js`). First use: a Pi 5 kiosk
  after a power cut on 2026-11-12, found clean.
- **The map's starting zoom is a setting again: Settings → Local preferences → "Starting map
  zoom".** Asked in [discussion 409](https://github.com/thicla01/pi-weather-station/discussions/409)
  by a user who opens the station in a remote browser: a browser reloads the page on every visit
  and lands back on zoom 7, while a kiosk rarely reloads. The starting zoom was still read from
  `localStorage` (`defaultMapZoom`), but nothing had written it since the v2 Settings slider went
  away with the v3 interface. The new block shows the stored level and has two buttons: **Use
  current zoom** saves the level the map shows, **Back to default** forgets it (7 again). It is
  per device, like the rest of Local preferences, so it works from a remote browser; a remote
  browser sets its own starting zoom, not the kiosk's. The saved level applies from the next page
  load: the block never moves the map. The v2 slider previewed its value with `map.setZoom`, which
  keeps the map's true centre and so slides the position marker on the layouts where the rail
  covers the map. Saved levels stay within 4 to 12, the slider's range: above 12 the radar is not
  drawn, so a map zoomed to 15 saves 12 (the button shows the level it will save). A level typed
  by hand in the console outside that range still opens as typed. Key, range and storage helpers
  are in `client/src/ui/startMapZoom.js`; `test/startMapZoom.test.js` covers them and checks that
  the block calls no zoom command.

### Performance
- **The server loads the Anthropic SDK on its first Claude call, not at start-up.** The SDK loads
  its whole API surface: 296 modules in 1.6.0 (PR #439), with `@opentelemetry/api`, against 191 in
  0.131.0. Required at the top of `aiSummaryCtrl`, 1.6.0 made the server listen ~160 ms later and
  with ~17 MB more RSS (Mac, Node 22, median of 5 starts: 396 → 239 ms and 80.4 → 63.0 MB once
  lazy); 0.131.0 already cost most of that (required alone, ~105 ms and ~22 MB against ~160 ms and
  ~29 MB for 1.6.0). `loadAnthropicSdk()` now requires it inside the billed path, after the no-key
  gate, the summary cache and the calm-day fast path. The server process loads it on its first
  billed call, whichever client asks. A kiosk laid out by LayoutPi (CSS width 800 to 1279 px, the
  7" and 10.1" panels) asks for a summary only when its AI view opens (AiView is mounted lazily on
  the 10.1" panels; on the 7" it stays mounted and requests only while open);
  LayoutDesktop and LayoutMobile mount `AiSummaryInline`, which asks at mount and every 15 min; the
  calm-day fast path (on by default) answers without Claude. So a Pi whose only client is its
  LayoutPi kiosk now loads the SDK once the AI view opens on a day that is not calm, and a remote
  viewer in a desktop or phone layout brings it in with its first summary that is not calm. A
  server with no Anthropic key never loads it. The first billed call pays the load once, synchronously; Node caches the module for the next
  ones. A broken SDK install now fails that call (a 500, shown in the service status) instead of
  the server's start. New `test/aiSummaryLazySdk.test.js`: requiring the controller, a no-key
  request, a calm-day summary and a summary-cache hit all leave the SDK unloaded; a billed call
  (local fake Messages API, no network) loads it; and no server file requires it anywhere else.
- **The Chromium kiosk no longer keeps an accessibility tree for every page.** Raspberry Pi OS's
  `rpi-chromium-mods` package adds `--force-renderer-accessibility` to every Chromium launch
  (`/etc/chromium.d/00-rpi-vars`), so the renderer kept the accessibility tree of the whole page up
  to date. On the kiosks that cost 14 to 36 ms in every frame that opens a view. On 2026-10-14, on
  a Pi 4 and a Pi 3B, kiosks without the flag missed 12 to 26 % fewer frames during view switches
  (runs interleaved: with, without, with). Screen readers need the flag, so it is removed for the
  kiosk only. `deploy/start-server` now exports `PI_WEATHER_STATION_KIOSK=1` before it launches a
  Chromium-family kiosk, and the new `deploy/chromium.d/99-pi-weather-station-kiosk`, which
  `install.sh` installs in `/etc/chromium.d` (root:root 0644, via `sudo`), drops the flag from
  `CHROMIUM_FLAGS` when that variable is set. Other flags stay, in order. A Chromium window opened
  from the desktop keeps the flag. The file is installed only when the kiosk browser's launcher is
  a script that sources `/etc/chromium.d` (Raspberry Pi OS and Debian `chromium`); a refused `sudo`
  prints a warning and the install goes on. `uninstall.sh` removes it. New
  `deploy/check-kiosk-browser-flags.sh` (read-only) prints the running kiosk browser's command line
  and exits 0 without the flag, 1 with it, 2 when no kiosk browser runs. Tested in
  `test/kioskChromiumFlags.test.js` (the file sourced under `sh` and `dash`, the check script on a
  fake `/proc`). To opt out, delete the file and relaunch the kiosk.
  **Rollout:** `start-server` changed, so the in-app updater asks for the manual recipe. Run
  `git pull && bash deploy/install.sh` once per kiosk (`sudo` needed for `/etc/chromium.d`), then
  reboot or relaunch the kiosk.
- **The cards on the Pi rail no longer each cost an offscreen layer.** Blink paints a rounded box
  that has a fill and a translucent border through an offscreen clip layer (a Skia `saveLayer`,
  one per card); an opaque, solid border avoids it. On LayoutPi the stacked rail and the dock sit on
  the layout's opaque `--c-bg` (on the 7" overlay layout of PR 455, the dock and the view sheet; the
  7" rail floats over the radar and keeps the translucent edge), where a card's translucent edge
  always shows one fixed colour, so those
  cards now draw that colour as an opaque `#rrggbb`. New `client/src/ui/opaqueTokens.js` composites
  border over fill over `bg` for each palette, calm and hybrid; AmbientLayers mirrors the result
  onto `--c-opaque-edge` / `--c-opaque-edge-hybrid` with the same hybrid switch as `--c-surface`;
  LayoutPi's rail and dock cell map them to `--c-card-edge` / `--c-card-edge-hybrid`, which 17
  card rules read with a `var(--c-border)` fallback. The fills stay translucent: an opaque fill
  under text adds compositing layers on a Linux kiosk at DPR 1. The forecast view's inactive
  metric-tab icons lose their `opacity: 0.7` (one layer each) for a translucent stroke colour
  (`color-mix()`, behind `@supports`; Chrome 109 keeps the opacity). Those strokes are an accepted
  exception to the one-level colour rule below (designer and maintainer, 2026-10-16), which stays
  the rule for every edge. On the screen of the 7" kiosk used for the check (a Raspberry Pi 4),
  they move by up to 9 levels on one channel in day and night-red (8 at dusk), on 1 to 25 pixels
  of each icon's stroke; up to 2 levels in headless Chrome on the Mac. (The design report that
  asked for the exception quoted 8 and 4 levels on 1 to 15 pixels, measured in luminance; the
  per-channel figures are the rule's own metric.) Measured in headless Chrome on
  the Mac (800 × 480, layer snapshots, the same counts in the day, dusk and night-red palettes):
  glance 16 → 11 layers (18 → 11 with a moderate or severe alert), Conditions 12 → 2,
  forecast 7 → 2, AI 6 → 2, alert view 5 → 3; on a 1024 × 640 panel, glance 22 → 13. Edges keep
  their colour to one level per channel. Only the rounded corners' anti-aliasing changes, because
  Blink now shrinks the fill under the border instead of clipping a layer: up to 11 levels on a
  few pixels per corner, and up to 48 on the one-pixel arc where an alert's severity strip meets a
  card's left corners (the strip no longer bleeds into the border's anti-aliasing). Firefox, whose
  calm fill is the 96 % one, gets the matching edge through the existing rule in `styles/main.css`.
  Unchanged on purpose: LayoutDesktop (its rail floats over the map) and LayoutMobile (no
  container yet), anything over the map, the map frame (since done, see below), NowcastLine
  (two-colour border), the severity and air pills, a pressed metric tile or air-alert card, and
  the Pi's red-washed extreme-alert card with its ⤢ square (follow-ups in `ROADMAP.md`).
  `test/opaqueTokens.test.js` pins the values (opaque `#rrggbb`, within one level of the exact
  blend, four palettes, calm and hybrid), the closed list of containers, the fallback on every
  reader, each reader's fill (an edge only on the fill it is composited over), the closed list of
  overrides that keep the translucent edge and the Firefox remap. The in-app updater applies it.
- **The opaque card edges are computed only when the palette changes or alert mode turns on or off.**
  Follow-up to the entry above, from its design review. AmbientLayers called `opaqueEdgeVars` on
  every render of the root, and the React Compiler did not cache it: it assumes a call may change
  its arguments, so `palette` stays open from `getPalette(tod)` down to the call, across the hooks
  in between, and a cached block cannot contain a hook. The call is now in a `useMemo` on
  `[palette, isHybrid]`: the hybrid flag (calm vs a moderate or severe alert), not its level, so a
  moderate alert turning severe keeps the same edges. Checked on the compiled output: the
  Compiler keeps it as its own cached block, and now also caches `getPalette(tod)`. No visible
  change: in headless Chrome on the Mac the root's tokens and every element's computed colours
  (glance, forecast, Conditions, AI and alert views) are the same as before in the day, dusk and
  night-red palettes, calm and with a moderate or severe alert, and the screenshots differ only
  where two boots of the old bundle differ too (clock, moon glyph, a few anti-aliased pixels).
  `ui/opaqueTokens.js`'s header now says which colour forms its parser refuses (percentage
  channels, `hsl()` and the other colour functions, `color-mix()`, `var()`, named colours, 4- and
  8-digit hex) and what one of the five tokens it reads (`bg`, `surface`, `surfaceHybrid`,
  `border`, `borderHybrid`) does in such a form: no edges, a console warning that quotes the
  value, and every card back on its translucent `--c-border`, so the kiosk keeps rendering and only
  the clip layers come back. `test/opaqueTokens.test.js` pins that fallback for a percentage
  channel in each edge token of each palette, pins that the other tokens are not read, and pins
  the `useMemo`. The in-app updater applies it.
- **The map frame, the popovers and the health chip no longer each cost an offscreen layer.**
  Second step of the opaque edges above. These rounded boxes paint their own opaque fill under a
  translucent border, so their edge always shows one fixed colour, the border composited over that
  fill, whatever lies beneath the box (the map, a rail, the page). They now draw that colour as an
  opaque `#rrggbb`, so Blink no longer paints each of them through an offscreen clip layer.
  `ui/opaqueTokens.js` computes the colours for each palette and alert state (new `ownFillEdgeVars`,
  with `opaqueEdgeOver` and `mixOklab`, which reproduces CSS `color-mix(in oklab, …)` for the health
  chip's fill; the chip's mix ratios live in CSS, so the module mirrors them as
  `HEALTH_CHIP_ACCENT_MIX` and the tests compare the two), and AmbientLayers mirrors them onto two
  new root variables, which the boxes read directly with their old translucent edge as fallback:
  `--c-edge-on-bg` (the LayoutPi map frame, the health popover, `DetailsPopover`) and
  `--c-edge-on-health-chip` (the dock's health chip, behind `@supports (color: color-mix(…))`:
  without `color-mix()` the chip has another fill). `DetailsPopover`'s `.popover`, filled with the
  opaque `--c-bg`, also becomes an opaque container for the calm card edge (`--c-card-edge`), which
  the Places popover's edit buttons and the location popover's pin button take; its portal whitelist
  now copies `--c-edge-on-bg` and `--c-opaque-edge`. It maps no `--c-card-edge-hybrid` and its
  portal copies no `--c-opaque-edge-hybrid`: that edge is composited over `--c-surface-hybrid`,
  which the portal does not copy. The pin button is now filled with plain `--c-surface`: its
  `--c-surface-hybrid` first choice never resolved in the portal, so nothing changes on screen.
  Measured in headless Chrome on the Mac (layer snapshots; the same counts in the day, dusk and
  night-red palettes, calm or with an alert): on the 7" layout (800 × 480), glance 11 → 9 layers,
  Conditions 2 → 1, a popover open 11–13 → 9, Places in edit mode 15 → 10 (39 → 16 with six
  favourites, every edit button had its own layer), a popover over Conditions 3 → 1; on a 1024 × 640
  panel, glance 11 → 9; on the desktop layout, glance 19 → 18 and a popover open 19–21 → 18; on a
  phone, a popover open 15 → 14. Compositing layers are unchanged in every measured state. At a
  display scale of 1 the edges keep their colour to one level per channel (one isolated pixel of the
  map frame's bottom edge moves 3 levels in some hybrid states, cause unknown), and only the
  anti-aliasing of the rounded corners changes, as in the step above: up to 14 levels on the Pi and
  22 on desktop (one or two pixels of a popover's outer arc over light map tiles); the chip is a
  pill, so its whole outline changes (up to 12). At a fractional display scale (1.25, as on the
  fleet's 10.1" panels) the popovers' and buttons' edges fall between device pixels, so the
  anti-aliased fringe of their straight edges changes the same way, up to about 39 levels on one
  pixel where a popover's edge crosses text (mostly 4 to 12); the border colour itself does not
  move. Untouched on purpose: the health chip while open or hovered (accent tint under its own
  opaque accent border, so no clip layer either way) and in browsers without `color-mix()`; the
  radar legend's "i" disc and the mobile strip's "i" button, which paint their own opaque fill too,
  but whose opaque edge cost a composited layer on a DPR-1 Linux browser (Chromium's LCD-text rule:
  43 × 12 over the legend chip's label on the 7" glance at font size S, 24 × 24 on the phone's
  maximized radar), paid on every frame instead of one saveLayer at raster. Firefox needs no change:
  it remaps neither fill. Not covered yet: the radar timeline's return-to-now pill, the severity and
  air pills and NowcastLine (`ROADMAP.md`). `test/opaqueTokens.test.js` pins the values (opaque,
  within one level of the exact blend, four palettes, calm and hybrid; the chip against the fills
  Chrome paints), the mirror, the closed list of readers with their fills and fallbacks, the two "i"
  boxes left translucent, every rule of a reader's stylesheet that swaps its fill (any state,
  at-rule or context selector, card edges included: it must take the edge back and win over the
  reader's rule), the order of the chip's `@supports` rule, the portal whitelist and the new
  container. The in-app updater applies it.
- **The React Compiler now compiles the 25 components and hooks it had been skipping without a
  word.** Under Babel 8 (the client's toolchain since PR 287) `babel-plugin-react-compiler` 1.0.0
  could not lower a default value in a destructuring pattern: Babel 8 took `AssignmentPattern` and
  `RestElement` out of the `LVal` alias (babel/babel#17387), and the compiler asks `path.isLVal()`
  before it lowers a destructuring target. Every function with such a default (the signature
  defaults that replace `defaultProps` since React 19) failed with "(BuildHIR::lowerAssignment)
  Expected object property value to be an LVal, got: AssignmentPattern", and the default
  `panicThreshold` left it as written, with no cache: 25 functions in 21 files, never compiled since
  the compiler was enabled (PR 318). Among them: TimeBlock, HeroCompact, MetricsGrid, AirCard, the
  sun, moon and location popovers with `DetailsPopover`, `PlacesPopover`, the daily and hourly
  forecast columns, three WeatherMap alert overlays and `useFavoriteLocations`. Found during the D1
  bench attribution (2026-10-18): the sun and moon popovers redid their `Intl.DateTimeFormat` and
  astronomy work on every LayoutPi toggle (~3.5 ms per toggle under a 4× CPU throttle on the Mac).
  New `client/react-compiler-babel8.js` wraps the compiler and gives `NodePath#isLVal()` its Babel 7
  meaning during the compiler's own pass only (set when its `Program.enter` starts, restored in
  `finally`; a pass-through under Babel 7). Checked over the 107 files of `client/src`: with the
  shim, the compiler's output under Babel 8 is the one it gives under Babel 7 (the `@babel/core`
  7.29.7 copy that eslint-plugin-react-hooks carries), except for how the generator escapes
  non-ASCII strings; 126 functions compiled, against 101 before. There is no upstream fix yet: the
  latest stable compiler is still 1.0.0, and its experimental builds up to 2026-05-07 make the same
  `isLVal()` calls.
  Compiled code assumes that render is pure, and two of the 25 read the clock during render through
  `isDaylight()` (`ui/weatherCodes.js`), which called `Date.now()`. Compiled, TimeBlock's next-sun
  line and HeroCompact's day/night icon would have kept their answer past sunset, until a weather
  refresh changed another of their inputs. `isDaylight(sunrise, sunset, now)` now takes the time as
  an argument: TimeBlock passes its minute clock, HeroBand and NowcastLine pass the clocks they
  already had, and HeroCompact gets its own (one re-check a minute). Checked in the browser with the
  page's clock moved to 18:10: the next-sun line switched to sunrise at once, and the icon to the
  moon within the minute. A third, AirCard, read it through `formatAge()` (`ui/formatAge.js`, date-fns
  `formatDistanceToNow`): with its air-quality popover left open, the reading's age stayed as it was
  until the next reading (about 30 min) instead of moving on at each weather poll (about 10 min).
  `formatAge(observedAt, language, now)` now takes the time too (date-fns `formatDistance`), and the
  age is rendered by new `ambient/ReadingAge`, which the popover mounts only while open: its clock
  starts at the exact time on every opening and advances once a minute. A scan of the compiled
  bundle that follows calls across modules, date-fns included, finds no other clock read inside a
  cached block; the first scan of this change missed `formatAge`, and the review caught it. Two
  older cases, compiled since PR 318, are fixed below under Fixed: AlertMetaChips' "issued … ago"
  chip and AirAlertCard's reading age.
  One of the 25 would have thrown during render instead. LocationDetailsPopover reads
  `mapGeo.latitude` only inside its pin handler, but the compiler keyed the cached handler on
  `mapGeo.latitude` and `mapGeo.longitude`, read while rendering, so the popover threw whenever it
  rendered with no map position, and with no error boundary outside the Debug panel that blanks
  the kiosk. No normal path reaches it today (found in the review of this change). The handler now
  returns early without `mapGeo`, and `.babelrc` sets
  `environment.enableTreatFunctionDepsAsConditional`: the compiler no longer assumes a closure runs,
  so during render it only dereferences an object that render itself proves non-null (an unguarded
  `mapGeo.latitude` in a handler is keyed on `mapGeo`); with the guard in place, that option
  changes no compiled file today.
  **A function the compiler skips now fails the build.** `.babelrc` sets `panicThreshold:
  "all_errors"`, so `npm run prod` and CI's client job stop on the first function the compiler
  can't compile, and print why. The seven functions that were never compiled for other reasons stay
  that way through an explicit `"use no memo"` under a `// Not compiled:` comment: ScreenSaver,
  ChartTabs, DebugPanel and its RadarSnapshotsBlock (a conditional inside try/catch, not supported
  yet), ZoomAnchorOffset (its deliberate monkey-patch of the Leaflet map), HealthIndicator (a
  suppressed react-hooks rule) and `useUpdateChecker` (`attempts++` on a captured variable). New
  `test/reactCompilerGuards.test.js` pins the shim and its whole option object in `.babelrc`, and
  fails on anything else that could configure Babel for `client/src` (an `env` or `overrides`
  block, another Babel config file under `client/`, babel-loader options, a "babel" key in
  `client/package.json`): each of those could switch the compiler off for some components
  (`compilationMode: "annotation"`) or lower the threshold, with no error. It also pins the
  opted-out functions by name, each with its reason, so a new opt-out is a deliberate change, and
  fails on a directive it can't parse (followed by a comment, or on the function's opening line),
  which the compiler would honour unseen. Bundle +24 KB (+1.4 %, +9.8 KB gzipped). Build 0 errors,
  `npm test` 1168/1168. In the browser, the 7"
  layout (glance, Conditions, the sun, moon and location popovers, Places in edit mode) and the
  desktop layout (hero, rail, 24 h and 5-day columns, the Settings sliders) render and respond,
  follow a switch to English and °F, and log no console error. The in-app updater applies it.
- **The React Compiler now also compiles the seven functions that were opted out of it.** The
  change above left ScreenSaver, ChartTabs, DebugPanel, RadarSnapshotsBlock, ZoomAnchorOffset,
  HealthIndicator and `useUpdateChecker` uncompiled behind `"use no memo"`. Each is rewritten to
  compile, with the same behaviour except where said. In the first four, the try/catch holding a conditional or an
  optional chain (the compiler can't lower one inside a `try` yet) moves into a plain module
  function, which the compiler doesn't see: `formatSleepDate`, `writeStoredValue`,
  `readActiveBuckets` / `writeActiveBuckets` and `copySnapshotToClipboard`. HealthIndicator
  suppressed `exhaustive-deps` on its poll, on the grounds that `t` was stable, which react-i18next
  17 doesn't promise; the poll no longer needs `t`, because the "server unreachable" line is stored
  as an i18n key and translated at render, so it now follows a language change instead of keeping
  the language of the page's first render. `useUpdateChecker`'s post-update poll hands the attempt
  number to the next attempt instead of `attempts++` on a captured variable (still 30 attempts).
  ZoomAnchorOffset's patch of Leaflet's `zoomIn` / `zoomOut` moves into `installZoomAnchor(map,
  offsetRef)`, which its effect calls and whose return value restores them; its two
  `react-hooks/immutability` suppressions go with it. One new render-time read turned up:
  DebugPanel read `matchMedia("(max-height: 520px)")` while rendering, which the compiled panel
  would have kept until the palette or the font size changed. The query is now state with a change
  listener, like the panel's two other media queries, so dropping the zoom boost also follows a
  live resize. ChartTabs re-renders on every LayoutPi toggle (it reads `piLayoutState`; D1 bench
  attribution, 2026-10-18). On a 7" Pi 4 (2026-10-19: one session, day palette, 704 toggles in
  alternated master / PR passes, bundle swapped over CDP, nothing deployed), a toggle's click
  handler takes about 1.5 ms less (MIN↔MID 13.5 → 12.0 ms, p = 0.01; view open and close 14.6 →
  13.0 ms, p = 0.02) and a view's closing reaches the screen about 5.6 ms sooner (p = 0.005). Missed
  frames during a toggle don't change: they come from the transition and the map's resize, not from
  React. How the gain splits among the newly compiled functions isn't measured. HealthIndicator
  only re-renders on its 2-min poll, on opening its popover and on a language change. `OPTED_OUT` in
  `test/reactCompilerGuards.test.js` is now empty: the compiler compiles all 134 functions it sees
  in `client/src` (127 before), and `enableTreatFunctionDepsAsConditional` still changes no
  compiled file. Bundle +9.4 KB (+0.5 %, +3.6 KB gzipped). Build 0 errors, `npm test` 1168/1168. In
  the browser (worktree server on the Mac): ChartTabs' hourly and daily metric and its
  precipitation overlay are stored and come back after a reload; the screensaver shows the French date, its clock advances,
  and it wakes on a tap; the Debug panel keeps its pinned buckets, drops its zoom boost at 800×480,
  and the snapshot copy shows "Copied!" (and nothing, with no error, when the clipboard refuses);
  with `/api/health` failing, the health chip turns red and its popover line follows a switch to
  English and back; on the desktop layout the + and − buttons zoom 6 → 7 → 6 with the location
  marker held within 1 px.
  **The compiler guard closes three gaps found in review.** `test/reactCompilerGuards.test.js` now
  also fails on a `.babelignore` or a `package.json` below `client/` (both take files without JSX,
  the hooks, out of the compiler without a build error), and on a `"use no memo"` that follows a
  block comment on its line, including the tail of a comment opened on the line before.
  `client/react-compiler-babel8.js` refuses an option the compiler would ignore: the compiler drops
  an unknown key without a word, so a misspelt `panicThreshold` would turn the build's guard off. The
  shim passes the options through the compiler's own `parsePluginOptions` and fails the build when
  a top-level or `environment` key doesn't come out with its value; a misspelt key in `.babelrc`
  now stops `npm run prod`. The shim runs in every build, CI's included, whose test job doesn't
  install `client/node_modules`. The description of `enableTreatFunctionDepsAsConditional` above
  and in the test is corrected: the compiler still reads a property during render when render
  itself proves its object non-null; what the option guarantees is that it never makes render
  throw on a null where the uncompiled render would not.

### Changed
- **On the 7" screen the radar now fills the screen, and the rail, the dock and the views float over
  it.** LayoutPi under the priority views (a CSS viewport 540 px tall or less, such as the official
  7" at 800 × 480 or a panel the kiosk display scale squeezes to that height, or
  `localStorage.forcePriorityViews = "on"`) gets a new shell. The map
  fills the viewport in every state and is never resized. On the 800 × 480 screen the rail is a
  300 px frame floating 10 px from the top and right edges, its cards over the radar with no blur
  (85 % opaque; 96 % in nightRed, on Firefox and in hybrid alert mode), and the dock is an opaque
  58 px band along the bottom, with 44 px buttons. MIN slides the rail and the dock away and pans
  the map back to the screen centre. A view (alert, conditions, AI, forecast) opens in an opaque
  sheet that slides in over the right of the map and leaves a 210 px strip of map beside it, the
  marker moved there by translating the map's panes. Everything moves by `transform` and `opacity`,
  the slides in 250 ms; under the OS reduced-motion preference, every switch takes one frame.
  Before, the screen was a grid whose map column resized at every switch, and the views shrank the
  map to a frozen thumbnail. The stacked rail of taller panels (the 10.1" at 1024 × 640 CSS px),
  LayoutDesktop and LayoutMobile look as before. The shared code they run changes with no visible
  effect: `LocationName` reads `LocationContext`, LayoutPi's state moved from `SystemContext` to its
  own context, the priority-views gate and its override are cached flags, and the dock and the
  charts are memoised.
  - **The dock.** Marker, legend (RainViewer source only), radar rings and debug panel (localhost +
    `DEBUG`) move into a "···" menu at the end of the row, whose rows run the same actions. Dock
    toasts appear over the middle of the map area the rail and the dock leave clear, above the
    legend chip, and are dropped when the layout leaves MID. So the timeline button's toast no
    longer shows, and Places' "Default location updated" is not shown when its reply comes after the
    dock has gone. The dock's view buttons take a background tint while pressed. In MIN the dock
    leaves the render once its slide is over, behind an
    `@supports (transition-behavior: allow-discrete)` gate; where that test fails, it stays laid
    out, hidden and inert like the rail.
  - **The alert card is one button.** A tap anywhere opens the Alert view on the alert shown, and
    its "1 / N" is an indicator only: another alert is picked in the view's *Also active* row. Its
    accessible name gives the level, the source, the title and "1 of N" (new keys
    `alert.compactCardAria` and `alert.compactCardAriaSingle`, and `controls.moreControls` for the
    menu, in EN, FR and ES).
  - **The double-tap guard.** Six commands of this layout arm it: the alert card, the hero's ⤢, the
    dock's AI, forecast and timeline buttons, and the FloatingMiniBanner; nothing arms it on the
    other layouts, bar the dock's view buttons on the stacked rail after a viewport crossing 540 px
    under a mounted LayoutPi (ROADMAP.md). A second gesture begun within its 300 ms that lands on a
    view's back button is swallowed wherever the first tap was. Its listeners now retire on input
    events, 3 s after arming at the latest (a timer before), so a second tap pressed inside the
    window but handled late no longer passes. While they stay, a touch anywhere starts as blocking,
    the first touch after the window included. The view sheet takes `touch-action: manipulation`, so
    once they are gone its back button and body don't block. Like master since PR 412, the guard
    doesn't cover a second tap dispatched before the first tap's click (see ROADMAP.md).
  - **Before a view's first opening.** At rest, once the page and its fonts have loaded, each hidden
    view that has content is laid out and painted once, out of sight. While a government alert is
    shown, the alert view's switch then has its styles computed ahead, in one task at rest in MID:
    once per page load with an alert shown, again when an alert appears after none was shown, and
    never in calm weather; a tap that falls in that task (55–108 ms between its marks over 76 runs
    on a Pi 4, median 78 ms) waits for it.
  - **Measured** on a Raspberry Pi 4 with the official 7" screen, in three sessions against master
    `13b212b3`, interleaved, by day, at dusk and in nightRed. Of 279 verdicts on view openings and
    closings, 166 were better than master, 77 equal and 36 worse; closings were never worse. The
    count did not pass under its own rule (missed frames during radar playback at dusk failed twice,
    by 0.5 frame per pass) and was closed on that state by the maintainer. Three costs are listed in
    ROADMAP.md (Technical debt). The shipped code is rebased on a later master and adds a few
    changes the count did not measure, listed in PR 455. A confirmation session of the shipped code
    was played on the same kiosk on 28 November 2026, against master `06f16d9b`: of the 12 lines
    played in full, 9 pass (one of them, the AI view's first opening, only under the first-opening
    rule), and three fail within tolerance, accepted by the maintainer. A real sleep and wake cycle
    on that kiosk showed no defect. Results in PR 455; they are not compared with the count's.
    **Measured on a Pi 3, for information:** two indicative sessions on a Pi 3B with the official 7"
    screen, on 30 November and 19 December 2026, compared this layout with master before PR 455
    (`06f16d9b`); what they found is in ROADMAP.md (Technical debt).
  - No server or deploy file changes.
- **"Reduce motion" now removes transitions instead of shortening them, and stops the map's own
  motion.** With the OS reduced-motion preference on (macOS / iOS "Reduce motion", Android "Remove
  animations", Windows "Show animations" off), the global rule in `styles/main.css` used to shorten
  every CSS transition to 0.01 ms (their delays kept), so each one still ran and fired its events.
  It now sets `transition: none`: a new value applies at once, delays included, and no transition
  runs. One exception keeps the map's zoom exactly as before: Leaflet ends a zoom on the
  `transitionend` of its zoom transition, so `.leaflet-zoom-anim .leaflet-zoom-animated` keeps a
  0.01 ms transform transition (without it, each zoom would wait for Leaflet's 250 ms fallback
  timer). The motion Leaflet runs in JavaScript, which CSS can't reach, now follows the preference
  too, live, without a reload. The map no longer glides on after a drag is released (inertia off;
  back on when the preference is turned off). A recentre at the same zoom moves the map in one step
  instead of a 0.25 s pan: the dock's recentre button, a tap on the map, a place picked in Places,
  the rail offset on the desktop layout, and an alert framing that keeps the zoom. A recentre that
  changes the zoom (most alert framings) keeps Leaflet's animated path, which the 0.01 ms exception
  ends at once: without animation, Leaflet's `_resetView` can empty the tile layers for a frame. CSS
  animations are unchanged (shortened to 0.01 ms), and so is Leaflet's `zoomAnimation` /
  `fadeAnimation` / `markerZoomAnimation`. Without the preference nothing changes: on the Mac smoke,
  every element's computed transitions and the screenshots are identical to before. New
  `client/src/ui/mapMotion.js` (the decisions) and `WeatherMap/MapInertia.js`, tested in the new
  `test/mapMotion.test.js` (with guards on every recentre call site and against `flyTo`);
  `test/reducedMotionGuards.test.js` now also pins the transition rule, its Leaflet exception, and
  that no stylesheet overrides it with an `!important` transition. Not covered: CSS animations,
  Chart.js's own animations, Leaflet's own pans (keyboard arrows; the survey popup's auto-pan; the
  box zoom, Shift + drag on the desktop only, when the box lands at the same zoom; a double click or
  double tap at the deepest zoom, which can only pan), and the radar playback (`ROADMAP.md`). The
  in-app updater applies it.
- **The radar map's empty areas now show the palette's background, not Leaflet's grey.**
  `leaflet.css` paints the map container `#ddd`, which showed wherever no basemap tile was drawn:
  while tiles load or after one fails, on the edge a pan or a zoom-out uncovers, and in the
  anti-aliased rounded corners of the map frame (LayoutPi) and of the mobile map card. In the dusk
  and night-red palettes it was a light grey block, the brightest area on a dark screen. The
  container now paints `--c-bg`, the page background of the active palette (day `#f4f0e8`, dusk
  `#1c1a17`, night red `#100404`), on every layout. `--c-bg` is opaque and does not change with the
  hybrid alert level, nor under the Firefox rule in `styles/main.css`. One rule in
  `client/src/ui/reset.css`: `.ambientRoot .leaflet-container` (specificity (0,2,0), above
  `leaflet.css`'s (0,1,0) in any stylesheet order). Measured in headless Chrome on the Mac (master's
  bundle against this one; 800 × 480, 1280 × 800 and 390 × 844; day, dusk and night red; calm,
  moderate and severe alert on the Pi layout): with the basemap tiles failed, the map's `#ddd`
  pixels go from 62–91 % of the map to none, and the same pixels show the palette colour; after a
  zoom-out with the new tiles held, the uncovered area shows the palette colour too; with the tiles
  loaded, the only changed pixels are the frame's rounded corners (at most 68 on LayoutPi, 44 on
  the mobile card, none on the full-bleed desktop map). New `test/mapBackground.test.js` pins the rule, its
  token, every other stylesheet's `.leaflet-container` background and the one place a map is
  mounted. The in-app updater applies it.
- **`docs/eccc-radar.md` re-read against the live API (documentation only, nothing changes on a
  Pi).** The reference counted 5 radar layers and said that ECCC had no radar nowcast. GeoMet
  serves 12, three of them an extrapolation of the composite to +72 min in 6-minute steps, listed
  on MSC's radar page since at least October 2023; the app does not request them. Also corrected:
  the coverage paragraph (the composite is North American and has been since at least 2020; it
  reaches Florida, Hawaii and Puerto Rico), and the links to MSC's documentation site in that file
  and in `readme.md`, which had moved. `ROADMAP.md` now gives the extrapolation's frame count and
  horizon.

### Changed (Dependabot auto-merge, 2026-12)
- **The Dependabot security auto-merge now takes its arming back when the head changes.** GitHub
  keeps auto-merge armed when Dependabot pushes a new head. On PR #477 (2026-12-19) the workflow
  armed the first head, Dependabot rebased the PR once a merge on master had put it in conflict,
  the run on the rebased head skipped its arming step because the security footer was gone from
  the body, and the PR merged 69 s after the push, on the first arming. The outcome was right;
  nothing had checked it. Every run of `dependabot-auto-merge` now ends by arming, leaving or
  disarming auto-merge for the head the PR has at that moment. The gate is read from the live PR
  instead of the event payload; a run whose metadata step failed, or whose head is no longer the
  PR's, does not pass; `edited` is now a trigger, and an edit can disarm but never arms; a push
  by someone else onto an armed Dependabot branch is disarmed instead of skipped; the arming is
  pinned to the head it was decided for (`--match-head-commit`); an arming made by a person is
  left alone. **What it costs:** Dependabot's rebase removes the footer every time (25 rebased
  PRs out of 25), so a security PR it has to rebase now waits for a manual merge: 1 of the 14 PRs
  the workflow has merged so far. The workflow's header also said `ghsa-id` was filled for direct
  dependencies; it is always empty without `alert-lookup`, and the footer is the only signal
  (PR #428, a direct dependency, was armed through it). Checked by a dry run of the decision step
  against a fake `gh` (28 cases) and by reading real PRs through the real one. Not seen live yet:
  the disarm with the token of a Dependabot-triggered run. The open points are in ROADMAP,
  "Dependency batch of 2026-12-19". CI only: nothing changes on a Pi. (PR #480)

### Changed (dependency maintenance, 2026-12)
- **`zod` 4.4.3 → 4.6.7 in the client lockfile, and the two unused `livereload` packages
  dropped, 2026-12-29 (Dependabot alerts 75 and 89).** Two high advisories that GitHub had
  dismissed automatically as development dependencies; no Dependabot PR had come for either.
  - **`zod` (alert 75, GHSA-mrhx-c7xc-m3w5, fixed in 4.6.6).** The fix is inside the range its
    parent asks for (`eslint-plugin-react-hooks` 7.1.1: `^3.25.0 || ^4.0.0`), so the lockfile
    alone takes it: one entry changes, to 4.6.7, the latest release (2026-10-12, one
    version-bump commit after 4.6.6). In this client only the lint plugin loads the package
    (`require('zod/v4')`); the React Compiler carries its own copy. **No client bundle
    rebuild:** rebuilt under Node 24 from an emptied `dist`, with 4.4.3 and then with 4.6.7,
    the thirteen files are byte-identical to the committed ones. The lint was compared as well,
    since a plugin that no longer works also reports nothing: five files of deliberate
    violations give the same 155 messages before and after (nine `react-hooks` rules among
    them), the resolved configuration is identical (201 rules, 153 active) and `client/src`
    stays at 0 errors and 0 warnings. `npm audit signatures` on the client: 715 registry
    signatures and 220 attestations verified.
  - **`ws` (alert 89, GHSA-37g9-w4hg-h9qr, fixed in 8.23.0).** It came with `livereload`, one
    of the root's two development dependencies; the other was `connect-livereload`. Both were
    named only in a commented-out "dev only" block of `server/index.js`. The two packages and
    that block are removed. The root lockfile loses seven entries, all development ones
    (`chokidar`, `connect-livereload`, `livereload`, `livereload-js`, `opts`, `readdirp`,
    `ws`); the 106 others are unchanged, and nothing in `server/`, `tools/`, `test/` or
    `deploy/` requires any of the seven. The root has no development dependency left.

  Nothing changes in what a Pi runs: the in-app updater installs with `--omit=dev`.
  `deploy/install.sh` installs with a plain `npm ci`, so a Pi set up or re-installed with it
  had the seven packages on disk, unloaded, until its next in-app update (read in the two
  scripts, not checked on a Pi); an install made from now on no longer gets them. 1 699 tests.
- **Dependency maintenance, 2026-12-28.** The weekly Dependabot run opened three PRs. Two are
  taken, with the **client bundle rebuilt** (one file, +752 bytes); **the third is left out,
  because it would change the minifier of the whole kiosk bundle**. Each PR was verified in a
  throwaway tree on master `4fc9da49`, one PR per stage, starting from the committed bundle
  rebuilt byte-identical (13 files of 13).
  - **Server (PR #502):** `@anthropic-ai/sdk` 1.20.0 → 1.23.0. The notes of 1.21.0 to 1.23.0
    are about the administration and analytics resources, the agent toolset, credential files
    and beta headers the app does not send; `messages.create` without streaming is not in
    them. Against a local fake Anthropic server, under Node 22 and Node 24, 33 of 36 scenarios
    give the same results as with 1.20.0 (the request is byte-identical apart from the SDK's
    version headers). The three that differ are one announced change: **a key that a header
    refuses no longer shows in the error text.** With 1.20.0 a stored key that held a line
    break failed with the runtime's message, which quotes the header value, and that text is
    what the server records for the service: it went to `server.log` and, from the second
    failure in a row, to the `issues` of `GET /api/health`, for a remote client too. With
    1.23.0 the text names the header and nothing else. Measured with a fake key; nothing says
    a real one ever took that path. Six real Claude calls through the handler answered 200:
    one made directly, five by the page loads of the browser pass below. Loading the SDK costs
    the same (about 185 ms on the Mac, same memory). See the SDK 1.23.0 item in
    [`docs/ai-summary.md`](docs/ai-summary.md).
  - **Client, runtime (PR #504):** `@babel/core` 8.1.7 → 8.1.9, `i18next` 27.2.12 → 27.2.16,
    `i18next-browser-languagedetector` 8.3.1 → 8.3.2, `react-chartjs-2` 6.0.0 → 6.0.2,
    `react-i18next` 18.0.3 → 18.0.4. With the Babel change alone the bundle is byte-identical,
    so the output of Babel and of the React Compiler does not move. The 752 bytes are i18next
    (+691), react-chartjs-2 (+57) and the language detector (+4); react-i18next adds nothing
    (its one change is in `IcuTrans`, which the app does not import). With the minifier's
    renamed identifiers set aside, the bundle differs in 17 places, all in those three
    libraries. **i18next 27.2.16 closes the two advisories the batch of 2026-12-22 left open**
    (GHSA-8wxj-2q28-5gvw and GHSA-5xg9-f724-hv46). Every leaf of the three locale files (439
    each) and 39 language scenarios (browser and stored codes, with region, case and hostile
    values) resolve the same as with 27.2.12. **react-chartjs-2 6.0.1 rewrote the effects that
    create and destroy the chart and hand its instance to the `ref`**, the `ref` `MetricChart`
    sizes the chart through on the 7" layout. The old and the new bundle were compared in a
    browser, swapped under the same server and the same forecast data: the six charts (24 h
    and 5 days, each for temperature, wind and precipitation) at 1280×800, entered from the
    chart and from the hours grid, then in the 7" forecast view at text sizes M and L. Canvas
    pixels, scales, ticks and elements, the hover map and the tooltips: 2 609 values, none
    differs. The language follows a stored `es`, `en` and `fr-CA`, and the browser's when
    none is stored; no console error.
  - **Client, build tools (PR #503): not taken.** `eslint-plugin-jsdoc` 65.8.2 → 65.9.0 and
    `webpack` 5.113.0 → 5.114.1. Since 5.114.0 webpack minifies production JavaScript with a
    minifier of its own instead of Terser, and this project's configuration names no minifier.
    Built with this PR, `bundle.min.js` goes from 1 911 656 to 1 942 831 bytes (+31 175, and
    +9 582 gzipped), fewer than half of its statements are unchanged, and the secondary chunk
    changes too. 5.114.1 is the newest release that Dependabot's seven-day cooldown lets
    through; 5.114.2, 5.114.3 and 5.114.4 (21 to 25 December) each list fixes for wrong
    minifier output. That bundle was built, not run. The jsdoc half is neutral: lint 0 / 0,
    the same resolved configuration, and the five faulty fixtures draw the same 155 messages.
    The PR stays open; the choice to make is in ROADMAP, "Dependency batch of 2026-12-28".

  1 685 tests pass under Node 22 and Node 24 on master, with PR #502, with PRs #502 and #504,
  and on the final tree; lint stays at 0 errors / 0 warnings; both lockfiles are consistent;
  `npm audit` reads the same before and after on both of them.
  **Server dep must be reinstalled on each Pi** (the in-app updater runs `npm ci --omit=dev`;
  a bare `git pull` does not); kiosks pick up the new bundle on their next reload.
- **`css-what` 6.2.2 → 8.1.0 by an `overrides` entry, 2026-12-24 (Dependabot alert 91).** A
  development dependency of the client build, never installed on a Pi: `html-webpack-plugin` →
  `pretty-error` → `renderkid` → `css-select` 4.3.0, which asks for `css-what` ^6.0.1. The
  advisory (GHSA-4x64-245j-54h4, medium; its two siblings GHSA-9j36-46c5-8qff and
  GHSA-2xp8-p559-r942 had been dismissed automatically by GitHub) is fixed in 8.1.0 only, and
  `renderkid` has had no release since 2022, so no Dependabot PR could come.
  `client/package.json` now carries `"overrides": { "css-what": "^8.1.0" }`, and the lockfile
  changes by that one package. **No client bundle rebuild:** rebuilt under Node 24 from an
  emptied `dist`, before and after the override, the thirteen files are byte-identical to the
  committed ones. `css-what` only parses the selectors `renderkid` writes to lay out a build
  error, which a passing build never does, so the chain was called directly: `css-what`,
  `css-select`, `renderkid`, `pretty-error` and html-webpack-plugin's own error formatter give
  the same output with 6.2.2 and with 8.1.0, under Node 22.14 and Node 24.21. `css-what` 8 is
  ESM-only and `css-select` 4 is CommonJS, so it is loaded through `require(esm)`, which needs
  Node 22.12 or later; the client build already needs 22.18 for Babel 8. Lint clean, 1 637
  tests. The entry is to go once upstream asks for `css-what` 8 itself (ROADMAP, "Dependency
  batch of 2026-12-19"). Build tooling only: nothing changes on a Pi.
- **Dependency maintenance, 2026-12-22.** Four Dependabot PRs from the weekly run of 2026-12-21,
  merged on master `4bb6c984`; **client bundle rebuilt** (one file) and one line of server code
  changed for a deprecation the batch brought in. Each PR was verified after the merge in a
  throwaway tree, one merge commit per stage, starting from the committed bundle rebuilt
  byte-identical.
  - **Server (PR #484):** `@anthropic-ai/sdk` 1.17.0 → 1.20.0, `express-rate-limit` 8.7.5 →
    8.7.6. **The SDK timeout now covers the read of the reply body** (announced in the 1.20.0
    notes): against a local fake Anthropic server, under Node 22 and Node 24, a body that stalls
    after the headers fails the call after about 60 s (two attempts of 30 s) instead of about
    600 s, which closes the follow-up left open by the batch of 2026-12-19. The other 32 scenarios
    of that harness and the ten played through the real handler give the same results as with
    1.17.0 (the request is byte-identical apart from the SDK's version headers; a reply cut on
    the way is still sent again once). Two real Claude calls answered 200.
    **express-rate-limit 8.7.6 deprecates its default export**, the function a bare
    `require("express-rate-limit")` returns: the server logged a `DeprecationWarning`
    (`WRN_ERL_DEPRECATED_DEFAULT_EXPORT`) at every start, and the warning says the next major
    removes that export. `server/index.js` now takes the named export `rateLimit`, the function
    the default one wraps, which 8.7.5 has too: no warning at start. The limiter itself answers
    the same (status, `RateLimit-*` headers and the 429 body over five requests against a limit
    of three, old and new side by side). Its key generator (`ipKeyGenerator`, which
    `socketPeerKeyGenerator` calls) gives the same key for 16 of the 18 address forms tried; the
    two that change are spellings of the obsolete IPv4-translated notation (`::ffff:0:a.b.c.d`),
    now keyed by their IPv4 address.
  - **Client, build tools (PR #485):** `eslint-plugin-jsdoc` 65.7.3 → 65.8.2, `postcss` 8.5.34 →
    8.5.35, `webpack-cli` 7.3.1 → 7.3.3. With this PR alone the bundle is byte-identical. Lint
    stays at 0 errors / 0 warnings, the resolved ESLint configuration is identical, and five
    deliberately faulty fixtures draw the same 155 messages before and after (32 of the 34 jsdoc
    rules that are on).
  - **Client, runtime (PR #486):** `@babel/core` 8.1.5 → 8.1.7 (the presets stay at 8.1.5),
    `i18next` 27.2.11 → 27.2.12. With the Babel change alone the bundle is byte-identical, so
    the output of Babel and of the React Compiler does not move. The 912 bytes the bundle gains
    here all come from i18next: its code differs in ten places, the rest of the diff is the
    minifier renaming identifiers. Every leaf of the three locale files (434 each) and 39 language
    scenarios (browser and stored codes, with region, case and hostile values) resolve the same
    as with 27.2.11, and the live switch FR → EN → ES → FR works. 27.2.12 is still inside two
    medium advisories of the i18next repository (fixed in 27.2.13 and 27.2.16) that the app does
    not reach: see ROADMAP, "Dependency batch of 2026-12-19".
  - **Client, charts (PR #487):** `react-chartjs-2` 5.3.1 → 6.0.0, a major. What it removes is
    the CommonJS build; the bundle already took the ES module build, whose code is the same
    apart from its formatting and one call (`createElement` instead of `jsx` for the canvas
    element): +1 byte in the bundle, in that one function. The bundle from before the batch and
    the new one side by side in a browser (1280×800, same data): the six chart states (24 hours
    and 5 days × temperature, wind, precipitation) are identical to the pixel, with the same
    scales, ticks, hover map and tooltips (619 values compared, none differs). With the new
    bundle the six also draw in the 7" forecast view (800×480).
  - **Rebuilt `client/dist`:** `bundle.min.js` 1 896 806 → 1 897 719 bytes; the 12 other files,
    the lazy chunk and the licence file included, are unchanged. Built twice, byte-identical.
    The 1564 tests pass under Node 22 and Node 24 before the batch, after the server PR and at
    the end.
  - **Rollout:** server dependencies changed, so each Pi needs the in-app updater (or
    `npm ci --omit=dev` after the pull), then a kiosk reload to show the new bundle.
- **Dependency maintenance, 2026-12-19.** Three Dependabot PRs from the weekly run of 2026-12-14,
  then a security patch that Dependabot opened while they were being merged; no application code
  touched, **client bundle rebuilt** (two files). Each of the three was verified on master
  `7677508c` in a throwaway tree, one PR per stage, then the three together in both merge orders
  (same tree, no conflict).
  - **Server (PR #474):** `@anthropic-ai/sdk` 1.12.0 → 1.17.0, `axios` 1.21.1 → 1.22.0 (the
    lockfile drops `proxy-from-env`, which the Node build of axios 1.21.1 already carried inline).
    Against a local fake Anthropic server, under Node 22 and Node 24, the summary request is
    byte-identical apart from the SDK's version headers (`User-Agent`,
    `X-Stainless-Package-Version`), errors 400, 401, 429, 500 and 529 surface the same way, and a
    server that never answers still fails after two attempts of 30 s. **One behaviour changes,
    announced in the 1.17.0 notes:** when the connection drops while a response body is being
    read, the SDK now sends the request again instead of failing at once. It stays within
    `maxRetries`, so a summary still costs at most two POSTs, but a reply cut on the way can now
    be two calls where the quota counter records at most one (none when the second attempt fails
    too), and the billed-call ceiling, which counts remote requests only, at most one. A body
    that stalls after the headers holds the call for about 600 s instead of 300 s:
    `CLAUDE_TIMEOUT_MS` bounds the wait for the headers, not the read of the body (already the
    case on master), and the stalled read is now tried twice. SDK 1.20.0 applies the timeout to
    the body. Service-status comments for a connection that fails before any reply now name the
    host and the cause (the host and the 30 s for a timeout); a reply cut on the way is recorded
    as `Connection error.`. axios 1.22.0 behaves like 1.21.1 on everything the server uses (75
    scenarios against local servers, both Node versions); `maxRedirects: 0` in `nwsZones.js`
    still refuses a 301, 302, 303, 307 or 308 without contacting the target. Two real Claude
    calls answered 200.
  - **Client, build tools (PR #475):** `autoprefixer` 10.7.0 → 10.7.1, `eslint-plugin-jsdoc`
    65.5.2 → 65.7.3, `globals` 17.14.0 → 17.15.0, `postcss` 8.5.33 → 8.5.34; the lockfile also
    moves `caniuse-lite`. With this PR alone the bundle is byte-identical. Lint stays at 0 errors /
    0 warnings (126 files) with the same rules on (153). Some jsdoc rules now behave differently
    on constructs the code does not use; two of them would fail the build: an arrow function in a
    class field of an exported class, and a JSDoc block separated from its function by another
    comment.
  - **Client, runtime (PR #476):** `@babel/core` 8.1.3 → 8.1.5, `@babel/preset-env` 8.0.7 → 8.1.5,
    `@babel/preset-react` 8.0.1 → 8.1.5, `chart.js` 4.6.1 → 4.6.3 (which brings `@kurkle/color`
    0.3.4 → 0.6.6), `axios` 1.21.1 → 1.22.0, `i18next` 27.2.4 → 27.2.11, `@iconify/react`
    6.0.4 → 6.0.5. Babel alone leaves the bundle byte-identical, and the React Compiler compiles
    the same 146 functions. The +11 945 bytes are the libraries: chart.js about 9 000,
    `@kurkle/color` 1 636, axios 993, i18next 198, the icon component 76. chart.js 4.6.3 rewrites
    much of its core for a patch release, so the charts were compared in a browser between the old
    and the new bundle on the same data: canvas pixels, scales, ticks, element geometry, hover
    targets and tooltips are identical in 30 chart states: the six charts (hourly and daily;
    temperature, wind and precipitation) in five configurations (desktop by day at font sizes M
    and S, desktop in night-red, 7-inch by day at font sizes M and L). **One interaction
    changes:** a chart tooltip now closes when the pointer or finger moves from the plot onto the
    axis labels; it used to stay open. On a test bench, 4.6.2 also fixes tick labels such as
    `5.6000000000000005°` on a flat temperature series. Every `t()` result is unchanged in EN, FR
    and ES (434 leaves each), and so is language resolution (39 stored or browser language
    cases). i18next 27.2.11 is still below 27.2.13, which fixes GHSA-8wxj-2q28-5gvw (medium,
    published 2026-12-15); the app makes none of the affected calls (`t()` with its own
    `interpolation` options, `Trans`).
  - **Security patch (PR #477):** `semver` 6.3.1 → 6.3.2, and 7.7.4 → 7.8.6 under `css-loader` and
    `postcss-loader` (GHSA-rfgr-cjwv-66j6, a ReDoS in range parsing; lockfile only, development
    dependencies only). Dependabot opened it between two of the merges, rebased it itself once the
    third had landed, and the security auto-merge merged it with its checks green. The same three
    lockfile entries were also applied by hand to the tree of the first three merges
    (`afc56bde`): the lockfile obtained is byte-identical to the merged one, the bundle is
    byte-identical with them and lint stays at 0 / 0.
  - **Rebuilt `client/dist`:** `bundle.min.js` 1 884 861 → 1 896 806 bytes (+11 945); the LICENSE
    file changes three lines (two version numbers and a copyright year) at the same size;
    `810.bundle.min.js`, `index.html`, fonts and icons are byte-identical, and the file set is the
    same. Built with Node 24 on master after the four merges (`ebdf2f65`), from an emptied
    `client/dist`; the tree of the first three (`afc56bde`, the exact tree verified) gives the
    same thirteen files. The result is byte-identical to the combined build that was smoke-tested
    in a browser at 1280×800 and 800×480 (no console error, the deferred stylesheet chunk loaded,
    a real AI summary, live FR → ES → EN switch, a stored language kept across a reload, a profile
    with no stored language following the browser). Not exercised: Firefox and the Safari PWA.
    Server tests 1536/1536.
  - **Rollout:** server dependencies changed, so each Pi needs the in-app updater (it runs
    `npm ci --omit=dev`). The bundle changed, so a kiosk shows the new page only after a relaunch.

### Changed (dependency maintenance, 2026-11)
- **Dependency maintenance, 2026-11-29, second batch.** Three Dependabot PRs from the weekly run,
  merged the same evening as the batch below; no application code touched, **client bundle rebuilt**
  (two files this time). Each PR was verified on master `c45e2d65` in a throwaway tree, one PR per
  stage, then the three together.
  - **Server (PR #458):** `@anthropic-ai/sdk` 1.8.0 → 1.12.0, `express-rate-limit` 8.7.4 → 8.7.5.
    Against a local fake Anthropic server, the summary request and the way errors 400, 401, 429,
    500 and 529 surface are identical to 1.8.0, under Node 24 and under Node 22 (the kiosks run
    22.23 or 24.22; the SDK loads on the first Claude call, so neither CI nor `npm test` loads it).
    Requiring the SDK costs the same (about 180 ms and 32 MB on the Mac, Node 22).
    express-rate-limit 8.7.5 reads its options from a prototype-less object, a guard against
    prototype pollution; rate-limit keys are identical, and so are the status, body and headers of
    the 429 that the 121st request of a minute gets. Four real Claude calls answered 200.
  - **Client, build tools (PR #459):** `webpack` 5.112.2 → 5.113.0, `autoprefixer` 10.6.2 → 10.7.0,
    `postcss-preset-env` 11.6.2 → 11.6.3, `postcss-loader` 8.2.1 → 8.2.2, `eslint-plugin-jsdoc`
    65.4.8 → 65.5.2; the lockfile also moves `browserslist` and `caniuse-lite`. Lint stays at
    0 errors / 0 warnings with an identical resolved configuration (153 rules on), and a file with
    23 known violations reports the same messages. The emitted CSS is identical, and the newer
    browser targets (35 → 39 entries) leave Babel's output unchanged. **The bundle still changes,
    through webpack's own runtime:** seven statements in `bundle.min.js` (+7 bytes) and the chunk
    wrapper of `810.bundle.min.js` (+57 bytes: the chunk array is now guarded by `Array.isArray`).
    All are equivalent rewrites. One moves the initialisation call of the `react-dom` entry later,
    with no effect: `react-dom/client` already evaluates that module first, so only the order of
    the scheduler and `react-dom` swaps. A popover rendered through a portal was checked in a
    browser. No new syntax class enters the bundle.
  - **Client, runtime (PR #460):** `i18next` 27.1.2 → 27.2.4, `react-i18next` 18.0.1 → 18.0.3,
    `i18next-browser-languagedetector` 8.3.0 → 8.3.1, `@babel/core` 8.1.2 → 8.1.3. Babel alone
    leaves the bundle byte-identical, so the React Compiler's output is unchanged; the +1 726 bytes
    are the three i18n packages. Every `t()` result and plural form is unchanged in EN, FR and ES
    (434 leaves each). Language resolution is unchanged too: with the app's own init options, 15
    stored or browser languages with a region or odd casing (`fr-CA`, `en-US`, `es-419`, `FR`, an
    unsupported or malformed stored value) resolve, translate and write the `i18nextLng` key back
    identically on both versions. **Security:** 27.2.4 includes 27.1.3, the fix for
    GHSA-q76c-gcvw-89x9 noted in earlier entries.
  - **Rebuilt `client/dist`:** `bundle.min.js` 1 882 250 → 1 883 983 bytes (+1 733) and
    `810.bundle.min.js` 4 918 → 4 975 bytes; the LICENSE file, `index.html`, fonts and icons are
    byte-identical, and the file set is the same. Built with Node 24 on master after the three
    merges (`8adc8e53`, the exact tree verified), from an emptied `client/dist`: byte-identical to
    the combined build that was smoke-tested in a browser at the desktop layout (no console error,
    every request 200 or 204, the deferred stylesheet chunk loaded, a real AI summary, live
    FR → ES switch, a stored language kept across a reload, a profile with no stored language
    following the browser, the 5-day tab). The Pi layouts were not loaded in that test. Server
    tests 1478/1478.
  - **Rollout:** server dependencies changed, so each Pi needs the in-app updater (it runs
    `npm ci --omit=dev`). Both bundle files changed, so a kiosk shows the new page only after a
    relaunch.
- **Dependency maintenance, 2026-11-29.** Five Dependabot PRs, no application code touched, **client
  bundle rebuilt**. #451-#454 were verified on master `33f4da65` in a throwaway tree, one PR per
  stage, then built together; after the first three merges, the rebased #454 and the new #456 were
  verified again on master `86d05f2a`, which itself rebuilt the expected intermediate bundle byte
  for byte.
  - **Server (PR #452):** `@anthropic-ai/sdk` 1.6.0 → 1.8.0, `axios` 1.21.0 → 1.21.1,
    `express-rate-limit` 8.7.3 → 8.7.4. Against a local fake Anthropic server
    (`ANTHROPIC_BASE_URL`), the summary request is byte-identical apart from the SDK's version
    headers (same `Authorization: Bearer`, API version `2026-10-21`, same body), and errors 400,
    401, 429, 500 and 529 surface the same way (status, error class, logged message, one retry on
    429/500/529). Rate-limit keys are identical for IPv4, IPv4-mapped, IPv6 (/56) and NAT64;
    `nwsZones`' `maxRedirects: 0` still refuses a 302 without contacting the target. Three real
    Claude calls answered 200.
  - **Client, dev tree (PR #451):** `eslint-plugin-jsdoc` 65.4.5 → 65.4.8, `postcss` 8.5.32 →
    8.5.33. Bundle byte-identical, lint 0 errors / 0 warnings.
  - **Client, build and runtime (PR #453):** `@babel/core` 8.1.0 → 8.1.2, `axios` 1.21.0 → 1.21.1,
    `i18next` 27.0.1 → 27.1.2. Babel alone leaves the bundle byte-identical, so the React
    Compiler's output is unchanged; the bundle change is axios and i18next. Every `t()` result is
    unchanged in EN, FR and ES (434 leaves each); the only plural difference is at a count of
    1 000 000, where FR and ES now get their own text instead of the English fallback.
    **Security note:** 27.1.2 is still below 27.1.3, the fix for GHSA-q76c-gcvw-89x9, which the
    app cannot reach (see the 2026-11-16 entry); 27.1.3 was still inside Dependabot's 7-day
    cooldown when the PR opened and should follow with the next weekly run.
  - **Client, runtime (PR #454, major):** `debounce` 3.0.0 → 4.0.0. Its one call site is the map
    click handler in `WeatherMap` (`debounce(handleMapClick, 200)`), which never calls `clear`,
    `flush` or `trigger`; one tap still runs the handler once. The bundle change is the debounce
    function alone, and it brings the bundle's first `??=` (ES2021: Chromium 85, Firefox 79,
    Safari 14), where `?.` was already used about 500 times. #454 conflicted with #453 (adjacent
    lines in `client/package.json`); Dependabot rebased it after #453 merged, and the rebased
    commit is line for line the one verified. debounce 4 declares `engines.node` `>=22.2`, which
    only concerns installing the client's dependencies (CI, development machines), never a Pi.
  - **Security (PR #456, client dev tree, lockfile only):** `minimatch` 10.2.6 → 11.0.9 under
    `@typescript-eslint/typescript-estree`, with the `@typescript-eslint` packages 8.72.2 →
    8.74.0, `brace-expansion` 5.0.13 → 5.1.0 and the new `@isaacs/nonrecursive-glob-match` 1.1.0.
    Closes Dependabot alert #83 (GHSA-g3hv-75wg-m249, medium, minimatch below 11.0.1), reached only
    through `eslint-plugin-jsdoc` at lint time. The fixed minimatch became reachable with
    typescript-eslint 8.73.0 (2026-11-16); Dependabot opened the PR a minute after #451 merged. The
    auto-merge workflow left it for review, as designed, because minimatch moves a major. Bundle
    byte-identical; lint 0 / 0 on the same 125 files, and a file with 23 known violations (jsdoc,
    react, react-hooks including the compiler rules, eslint-comments, core rules) reports the same
    messages before and after, so the rules still fire.
  - **Rebuilt `client/dist`:** `bundle.min.js` 1 881 361 → 1 882 250 bytes (+889); its LICENSE
    file, the deferred stylesheet chunk, `index.html`, fonts and icons are byte-identical. Built
    with Node 24 on master after the five merges (`be552f57`, the exact tree verified), from an
    emptied `client/dist`: byte-identical to the combined build that was smoke-tested in a browser
    (no console error, the deferred stylesheet chunk served 200, a real AI summary, the 5-day tab,
    one map tap = one handler run, live FR → EN → FR switch, desktop layout). One sun-times request
    returned 500 during that test because sunrise-sunset.org did not answer within the 10 s
    timeout; replayed three times through axios 1.21.1, it answered 200 in about 0.1 s, and the
    page recovered through its own retry. Server tests 1478/1478.
  - **Rollout:** server dependencies changed, so each Pi needs the in-app updater (it runs
    `npm ci --omit=dev`); kiosks pick up the new bundle on their next reload.
- **Anthropic SDK 1.x, 2026-11-16 (PR #439, major).** `@anthropic-ai/sdk` 0.131.0 → 1.6.0, merged
  after the five PRs below; no application code touched, client bundle untouched. What changes on
  the wire: the SDK sends API version `2026-10-21` instead of `2023-06-01`, and the key as
  `Authorization: Bearer <key>` instead of `x-api-key`. The API version's breaking changes miss our
  only call (`messages.create` with model, `max_tokens`, adaptive thinking, `output_config.effort`
  and one user message): `temperature` / `top_p` / `top_k` are now a 400 on every model even at
  their defaults (we send none), a `document` block in an assistant turn and `citations` on user
  text are a 400 (we send neither), and the SDK drops Text Completions and `betas` on the non-beta
  Models methods (unused). The client takes one credential: passing two is a `TypeError`, and the
  one passed is the only one used. The environment is not read for another. The SDK now depends on
  `@opentelemetry/api` (1.10.0) and its licence moved from MIT to Apache-2.0. One real call was made
  from the Mac before the merge, on current master with the PR's dependencies installed under
  Node 22: Haiku 5.5 answered HTTP 200 in 4.9 s (974 input tokens, 986 output tokens including 716
  thinking). The PR's lockfile predated #438. The merged lockfile is the one npm regenerates, with
  `express-rate-limit` still at 8.7.3. Server tests 1200/1200. **Boot cost:** requiring the SDK
  takes ~160 ms and ~29 MB of RSS on the Mac (Node 22), against ~105 ms and ~22 MB for 0.131.0.
  **Behaviour difference:** 0.131.0's `x-api-key` header lost the whitespace around a key pasted
  with it; inside `Bearer <key>` a leading space or tab stays (`Bearer  sk-…`), and a
  whitespace-only key, which 0.131.0 failed before sending, goes out as a bare `Bearer`. Both are
  handled since (see « Fixed », the Anthropic key). **Rollout:** a
  server dependency changed, so each Pi needs the in-app updater (`npm ci --omit=dev`).
- **Dependency maintenance, 2026-11-16.** Five Dependabot PRs, no application code touched, **client
  bundle rebuilt**. Each PR was verified on master `5d126ec5` in a throwaway tree with only its own
  manifests; the three majors were then challenged by a second independent pass, and the four client
  PRs were built together.
  - **Server (PR #438):** `express-rate-limit` 8.7.2 → 8.7.3. The only code change upstream is that
    the middleware now awaits the 429 handler, so a rejected handler reaches Express's error
    middleware instead of becoming an unhandled rejection; our limiters use the default handler, and
    their 429 status, body and headers are unchanged. Rate-limit keys are identical on both versions
    for IPv4, IPv4-mapped, IPv6 (/56) and NAT64.
  - **Client, dev tree (PR #440):** `eslint-plugin-jsdoc` 65.4.2 → 65.4.5 (bug fixes). Lint stays at
    0 errors / 0 warnings with the same resolved rules (34 jsdoc rules active).
  - **Client, build (PR #441):** `@babel/core` 8.0.10 → 8.1.0. The React Compiler shim
    (`client/react-compiler-babel8.js`) is still needed and still works: 134 functions compiled
    before and after, the same list; without the shim 26 of them are still skipped silently.
  - **Client, runtime (PRs #442 and #443, majors, merged in that order):** `i18next` 26.7.1 →
    27.0.1 and `react-i18next` 17.1.11 → 18.0.1 (react-i18next 18 needs i18next ≥ 27.0.1, so #443
    was rebased after #442; it drops `use-sync-external-store`). The app uses only `init` with
    `supportedLngs` / `load: "languageOnly"`, `initReactI18next` and a bare `useTranslation()`, which
    no breaking change of either major touches. Every `t()` result is unchanged in EN, FR and ES (431
    leaves each, with interpolation and plural counts). Two documented behaviour changes cannot be
    reached from the app: `t()` on an object node now returns the key, and an upper-case language
    code ("FR") now resolves to its language. The emitted bundle still parses at the same ES level.
    **Security note:** GHSA-q76c-gcvw-89x9 (published 2026-11-16) covers i18next below 27.1.3, the
    previous 26.7.1 included. It needs a backend loading an inherited-property language code; the
    client has no backend and sets `supportedLngs`, and such codes in `localStorage` fall back
    normally (tested on 26.7.1 and 27.0.1). The 27.1.3 bump will follow through Dependabot.
  - **Rebuilt `client/dist`:** `bundle.min.js` 1 794 961 → 1 792 374 bytes (−2 587) and its LICENSE
    file (the `use-sync-external-store` banner is gone); the deferred stylesheet chunk, `index.html`,
    fonts and icons are byte-identical. Built with Node 24 on master after the five merges, from an
    emptied `client/dist`: byte-identical to the combined build that was smoke-tested in a browser
    (every request 200, no console error, live EN → ES → FR switch with `<html lang>` following, the
    desktop and the 800 × 480 Pi layouts). Server tests 1200/1200.
  - **Rollout:** a server dependency changed, so each Pi needs the in-app updater (it runs
    `npm ci --omit=dev`); kiosks pick up the new bundle on their next reload.
- **Dependency maintenance, 2026-11-15.** Four Dependabot PRs, no application code touched, **client
  bundle rebuilt**. Each PR was verified on master `fbfc33d3` in a throwaway tree, then challenged by
  a second independent pass (the two client PRs); the two client PRs were also built together.
  - **Server (PR #434):** `axios` 1.20.0 → 1.21.0, `express` 5.2.1 → 5.3.0, `express-rate-limit`
    8.7.0 → 8.7.2; the lockfile also moves express's own `content-type` 1.0.5 → 2.1.0 and
    `content-disposition` 1.1.0 → 2.0.1. Our routes answer the same: a side-by-side harness gives
    identical status codes and headers on both versions (JSON, the static bundle, the tile proxy,
    the certificate download, 404s). `nwsZones`' `maxRedirects: 0` still refuses 301/302/303/307/308
    without contacting the target. Rate-limit keys are identical for IPv4, IPv4-mapped, IPv6 (/56)
    and NAT64; express-rate-limit 8.7.2's security fix (GHSA-j3cq-92fq-qg5f) concerns
    `skipFailedRequests` / `skipSuccessfulRequests`, which neither limiter uses. **One logging
    change:** Express 5.3's default error handler prints the whole error object instead of its
    stack, so a malformed JSON body would reach `server.log` (up to 10 000 characters); the server
    now logs such errors itself (see « Fixed », the terminal error handler).
  - **Client, dev tree (PR #435):** `webpack` 5.111.1 → 5.112.2, `webpack-cli` 7.3.1,
    `eslint-plugin-jsdoc` 65.1.0 → 65.4.2, `postcss` 8.5.32, `postcss-preset-env` 11.6.2,
    `autoprefixer` 10.6.2, `globals` 17.14.0. webpack 5.112 writes the 14 wrapped CommonJS module
    factories of React, ReactDOM and the scheduler as arrow functions (−112 bytes); none of them
    reads `this` or `arguments`. Lint stays at 0 errors / 0 warnings, with the same 153 active rules.
  - **Client, runtime (PR #436):** `@babel/core` 8.0.6 → 8.0.10 and `@babel/preset-env` 8.0.7
    (build time), `react-dom` 19.3.1 (brings `react` 19.3.1; the client renderer differs by its
    version string only), `chart.js` 4.5.1 → 4.6.1, `i18next` 26.4.2 → 26.7.1, `react-i18next`
    17.1.11, `i18next-browser-languagedetector` 8.3.0, `axios` 1.21.0, `@iconify/react` 6.0.4. The
    React Compiler shim (`client/react-compiler-babel8.js`) still holds under Babel 8.0.10: 134
    functions compiled before and after, Babel's output identical for all 109 files of
    `client/src`, 133 memo-cache allocations in the bundle. Translations: 23 top-level keys and
    431 leaves per language, every `t()` result unchanged. Visible behaviour: Chart.js sizes the
    chart canvas in whole pixels; axios now reads the XSRF cookie through the Cookie Store API
    before each same-origin request (the server sets none, so no header is sent).
  - **CI (PR #432):** `actions/setup-node` 7.0.0 → 7.1.0.
  - **Rebuilt `client/dist`:** `bundle.min.js` 1 780 299 → 1 794 961 bytes (+14 662; the growth is
    axios, i18next, chart.js and react-i18next) and its LICENSE file; the CSS, the deferred
    stylesheet chunk, `index.html`, fonts and icons are byte-identical. Built with Node 24 on
    master after the four merges: byte-identical to the combined build that was smoke-tested in a
    browser (every `/api` call 200, no console error, chart tabs, live EN → ES → FR switch, the
    desktop and the 800 × 480 Pi layouts). Server tests 1168/1168.
  - Also merged automatically since the last batch (security patches, PRs #422, #423, #426-#430):
    `follow-redirects` 1.16.2 (root and client), `body-parser` 2.4.0, `fast-uri` 3.1.9 (client),
    `ip-address` 10.7.5.
  - **Rollout:** server dependencies changed, so each Pi needs the in-app updater (it runs
    `npm ci --omit=dev`); a bare `git pull` is not enough.

### Fixed
- **Radar playback no longer steps onto a frame whose tiles have not arrived.** Since 3.3.2 the
  timeline keeps the displayed frame and two frames on each side mounted, so a step lands on a
  frame requested two steps earlier. Two steps is 2 s at 1× and 500 ms at 4×: enough while the
  tiles come from the browser's cache, not when they come from the network. That is the case after
  a change of zoom, of position or of radar source (no frame is cached there yet), and, with
  LibreWXR, on a kiosk at rest: its forecast frames are cached for 5 minutes only, and the kiosk
  holds its past frames with that same 5-minute validity, each having been loaded while it was the
  newest frame, so each tile is asked for again (read in a kiosk's cache, 2026-12-29). Once played,
  the past frames are stored anew with the 2 hours LibreWXR gives an older frame, and a later start
  asks again only for the forecast frames and the frames published since. Measured on a Pi 4 kiosk (1920×1080, 15 tiles a frame, LibreWXR, 4×,
  2026-12-28), on a kiosk switched to LibreWXR 22 minutes earlier: 13 of the first 18 steps showed
  a frame with tiles missing, some with none; no step after the first pass. Playback now takes a
  step only once the next frame's tiles are in: when the step comes due it asks that frame's
  layer, then again every 50 ms, for 2.5 s at most, after which it steps anyway. The first pass
  runs at the network's pace: a step that waited sets the pace to what its frame showed, and the
  pace comes back to the chosen speed by half at each step taken on time, instead of one step on
  the beat and one that waits. The next passes run at the chosen speed, as before. Nothing more is mounted or requested. A failed tile, or one the 65 s
  cooldown holds back, does not hold a step. On a Mac (1920×1080, 4×, tiles cold after a zoom):
  no step onto an incomplete frame with either source, first step 0.4 to 1.3 s after the press,
  first pass easing from about 500 ms a step down to 250 ms with LibreWXR (tiles in 0.2 to 0.8 s),
  at 250 ms from the second step with RainViewer (tiles in 0.13 to 0.27 s); with the tiles
  cached, 56 steps in 14 s, as before. Then on the Pi 4 kiosk, against master in alternation in
  one session (2026-12-29, LibreWXR, 4×; "cold" = the browser's cache turned off for the run):
  cold, master showed an incomplete frame on 18 then 10 of the first 18 steps at 20 and 17 images
  per second, the fix on none in three runs (35 to 40 steps each) at 29 to 35 images per second,
  its first step 1.4 to 1.7 s after the press, then a step every 335 to 367 ms (median; 794 ms at
  most) and no step at the 2.5 s limit; with the tiles cached, 56 steps in 14 s on both (three
  runs of master, two of the fix; two more runs of the fix, 49 and 55 steps, waited for forecast
  tiles that expired during the run, and a first one, 54 steps, followed a forced reload after
  which the page did not reuse its in-memory copies, so it is not comparable), the fix's first
  step about 50 ms later than master's (0.33 against 0.28 s); started 5 minutes 30 after the last
  playback, master showed its six forecast steps incomplete (0, 0, 3, 6, 1 and 10 tiles of 15),
  the fix waited 0.5 to 1.0 s for each and was back at 250 ms four steps later (in both arms the
  past frames came from the cache: the runs before had stored them anew for 2 hours). One kiosk,
  one session. Not measured in a page: the start of a kiosk at rest for hours, where every past
  tile is asked again (the cold runs, with every tile from the network, bound it from above);
  RainViewer and the 1× speed on a Pi. Rule in
  `client/src/ui/radarFrameStack.js` (`frameLoadState`, `playbackStepAdvances`, `paceNextStep`),
  read from the layers by `WeatherMap/RadarTileLayer.js`; tests in `test/radarFrameStack.test.js`.
- **In-app update: the lock against two updates at once is no longer freed by a disconnect.**
  `POST /api/update` runs `git pull` then `npm ci` behind a single-flight guard
  (`server/singleFlight.js`), which released its lock when the response finished or when the client
  disconnected. A disconnect does not stop the two commands: with the tab closed, the page reloaded,
  the kiosk relaunched or a tunnel dropped during a slow pull (the page's request has no timeout),
  the lock was free while they still ran, and a retry could start a second pull and install on the
  same checkout, which is what the guard is there to prevent. Reproduced by a test on a real
  socket: the client hangs up, and the guard reports itself free with the operation still running.
  The lock is now released when the handler ends its response, and only then. This reverses the
  choice of June 2026 (release on `close` too, "so a failed update can be retried immediately"); its
  reason still holds, since a failed run answers and so frees the lock at once. `finish` could not
  replace `close`: Node does not emit it once the client's socket is gone (checked by the same
  test), so the guard hooks `res.end`. A guarded handler must therefore always end its response;
  `/api/update` does, each of its commands having a timeout (5, 5, 5, 90 and 180 s) and every
  branch answering. Not changed (ROADMAP › Technical debt): the lock follows the handler's answer,
  so a pull or an install stopped by its timeout frees it while the command may still be finishing;
  the lock is free during the 500 ms between the success answer and the restart; and the per-peer
  guard of `/api/nearby-alerts` still frees a slot on a disconnect. Not exercised on a live update:
  the disconnect case needs a real pull on `master`.
  The change comes from [Aryeh95/Sweep](https://github.com/Aryeh95/Sweep) (`de49f7d`).
- **Sleep mode: switched back on, it starts a fresh idle period instead of sleeping within seconds.**
  While sleep is off the idle watcher (`useIdleDetection`) has no listeners, and it kept the time of
  the last activity seen before sleep went off. Switch sleep back on hours later and the first tick
  found the kiosk idle past both thresholds: the screensaver came up within a second or two,
  straight at stage 2, under the finger that had just touched the toggle (that tap is not counted,
  no listener being on when it lands). The hook now forgets the last-activity time when sleep goes
  off, so the thresholds count from the moment sleep is switched on. A settings change made while
  sleep stays on still keeps the real last-activity time, as before: stamping a new one there would
  wake a sleeping kiosk whenever sleep settings are saved remotely. With a stubbed backlight, sleep
  off, the page's clock moved 6 h ahead, sleep on: the previous build wrote 0 % within 4 s; this one
  wrote nothing for 8 s, then 30 % once the clock passed the stage-1 delay counted from the switch,
  0 % at stage 2, and 80 % at the wake. Not checked on a real backlight nor on a Pi. The sleep
  toggle has two writers, the settings read at page load and the toggle in Settings; nothing reads
  the settings again while the page runs, so only a tap on that toggle starts a fresh period.
- **Sleep mode: a kiosk that goes straight to deep sleep no longer wakes on a black screen.** The
  page held the brightness to give back on wake only as it entered stage 1 (the dimmed screensaver).
  The idle clock can pass both thresholds between two of its ticks, so the page goes from awake
  straight to stage 2: sleep switched back on after a long idle spell (the idle listeners are off
  while sleep is off, and the last-activity time is kept), delays shortened on an idle kiosk, timers
  suspended for a while. Stage 2 then put the backlight at 0 % with nothing held, and the wake
  restored nothing: an awake page on a black panel, the brightness slider out of sight. Reproduced
  on the previous build with a stubbed backlight (the page's clock moved 6 h ahead: one write to
  0 %, then no write at the wake). Each sleep stage now holds the user's brightness when none is
  held yet, through the same rule (`brightnessToHoldForSleep` in `services/brightnessRestore.js`:
  never a value under the floor, and the held value is persisted so a page reloaded during the sleep
  restores it at boot). On the same stub the wake writes the pre-sleep value back in three runs:
  the clock moved ahead, the ordinary stage 1 then stage 2, and sleep switched off then on in
  Settings with the clock moved in between. Not checked on a real backlight nor on a Pi; the two
  other triggers are read in the code. Left as it was by this change: a kiosk whose sleep is switched
  back on after a long idle spell went to sleep within seconds (seen in that third run); the entry
  above deals with it.
  The idea of holding at stage 2 too comes from [Aryeh95/Sweep](https://github.com/Aryeh95/Sweep)
  (`081dcd9`).
- **NWS alerts: messages that announce the end of an event are no longer shown, and the end time is
  the event's.** Two faults of the NWS source, both read on the national feed of 2026-12-24
  02:51 UTC (897 features). US locations only; ECCC alerts are not touched.
  - `/alerts/active` keeps serving, for a while, messages that only say an event is over: "The Flood
    Watch has been cancelled.", "Winds have decreased below advisory criteria.", "The Winter Storm
    Watch has been replaced. Please see the latest information…". The feed had 36 of them (4
    cancelled, 3 expired, 29 replaced), 30 of them of Moderate or Severe severity, so within the
    tiers shown by default. `/api/weather-alerts` and `/api/nearby-alerts` returned each one as an
    alert in effect (compared with master on live data, same points); the banner, the map overlay
    and the Sense HAT read those lists (no screen was checked). Their P-VTEC action (`CAN`, `EXP`,
    `UPG`) is the only field that tells them from a live message; `normalize` now drops a message
    whose P-VTEC actions are all of that kind
    (`isTerminalVtecMessage` in `server/govAlertSources/nws.js`). A message without P-VTEC is always
    kept. The idea and the VTEC test come from [Aryeh95/Sweep](https://github.com/Aryeh95/Sweep)
    (`df15f21`).
  - `expiresAt` read NWS's `expires` before its `ends`. `expires` is the end of the message's
    validity, the time by which NWS means to update it, and it passes while the event goes on: 78 of
    the 861 live alerts of that feed carried an end time already past. For a point in Howard County,
    Iowa, the server returned a red Winter Storm Warning that had "expired" 31 minutes earlier, when
    it was in effect until the next noon. Read in the code, not seen on a screen: the "Expires"
    chip prints that hour as it is (`ui/alertMetaFormat.js`), and `useDismissedAlerts` drops a
    dismissal whose alert has expired, so a dismissed alert of that kind comes back at the next
    minute tick. `expiresAt` is now `ends`, else `expires`: none of the 861 has an end time in the
    past. NWS's own headline says "until" that same hour, and `/alerts/active` stops serving a
    message once its `ends` has passed: no feature of two snapshots (02:51 and 03:16 UTC) had
    `ends` in the past, and a notice with `ends` 03:00 and `expires` 03:45 was in the first and
    gone from the second. Among alerts of equal severity the order can change, since the tie-break
    is this end time. Sweep's other answer to this, dropping every alert whose `expiresAt` has
    passed, was not taken: with `expires` read first it would hide those 78 alerts.
  - Tests: `test/nwsEndedMessages.test.js`, on features of that feed.
- **Sense HAT displays: the restart policy is now one systemd reads.** Both units (`pi-sensehat`,
  `pi-sensehat-clock`) said they stop after 3 failures in 2 minutes, but set
  `StartLimitIntervalSec=120` under `[Service]`, where systemd ignores it (it reads that key under
  `[Unit]`; read in systemd's source, not observed on a Pi). They relaunched 15 s after each
  failure without end, and their `StartLimitBurst=3` left a limit of 3 starts in 10 s that only
  starts ordered by the server in quick succession could reach (a few clock-brightness changes
  within seconds, each restarting the clock). Retrying without end is now the decision, written
  under `[Unit]` (`StartLimitIntervalSec=0`): a cap would leave the matrix dark until someone
  intervenes, even after a failure that could clear by itself. `pi-weather-server.service` keeps
  no start limit, also by decision, and is not edited (the updater hashes it; an edit would make
  the next update a manual one on every kiosk). New `test/systemdUnits.test.js` keeps every
  start-limit key under `[Unit]` and pins both decisions; the rule is in
  [`docs/performance-rules.md`](docs/performance-rules.md). `git pull` and the in-app updater
  don't refresh these units: on a kiosk with a Sense HAT, run `bash deploy/install.sh` (Sense HAT:
  yes) to apply it.
- **The place name comes back by itself after a failed lookup.** The page asks LocationIQ for the
  name of a place once per place, and one failed request ended there: the hero showed raw
  coordinates until the next change of place or the next page load. Seen on the fleet on
  2026-11-29: ten kiosks relaunched within 5 s, several of them on the same LocationIQ key. The
  free plan allows 2 requests a second for a key, not per kiosk. Two kiosks were answered 429
  `Rate Limited Second` and showed raw coordinates instead of `MONTREAL, CANADA` until they
  were relaunched again. Now the page shows the coordinates while it waits, and asks again when
  asking again can help: after a failure with no HTTP answer (network error, timeout), a 429 or a
  5xx. It never asks again after another 4xx: a refused key or request would be refused again.
  Each wait is drawn at random between a base and three times that base, so kiosks that failed in
  the same second do not ask again in the same second; over the first window, 3 to 9 s, even ten
  kiosks on one key would come back at under 2 requests a second on average. The bases grow: 3 s,
  10 s, 30 s, 2 min, 5 min, then 15 min for as long as the lookup keeps failing. It does not give
  up after a fixed number of tries, on purpose: no poller stands behind this lookup, so an outage
  that outlasted the tries would leave the coordinates on screen until someone relaunched the
  kiosk. The cost is about 48 requests a day from a kiosk whose lookup fails all day
  (`PLACE_STEADY_RETRY_BASE_MS`). A change of place or of key cancels the pending retry and starts
  a new series. The request also has a 15 s timeout now, so one that never settles fails and is
  asked again.
  So that the page can tell these failures apart, `GET /api/reverse-geocode` no longer turns
  every LocationIQ failure into a 500. A 429 leaves as a 429, with a `Retry-After` when
  LocationIQ's message names the limit: 1 s for the per-second limit, 60 s for the per-minute
  one, 1 h for the daily quota (LocationIQ does not publish its reset time). Any other 4xx leaves
  as it is, and the rest as a 500. The page never waits less than that `Retry-After`. The proxy
  does not retry by itself: the page has to anyway, and a second retry layer would double the
  calls at the moment the key is saturated. It keeps no cache either: the server restart that
  precedes a fleet relaunch would have emptied it (ROADMAP, "Place-name lookup"). One visible
  side effect: LocationIQ counts as a critical service for the health chip, and each retry is a
  recorded call, so two failed tries in a row with no success in the last 35 minutes turn the
  chip red until a try succeeds. Before, the single failure was never repeated and stayed out of
  sight. The rules are in `client/src/ui/placeLookup.js` (I/O injected); `test/placeLookup.test.js`
  and `test/reverseGeocodeProxy.test.js` run every path without React or a network.
- **A failed sun-times refresh no longer blanks the sun times, and is tried again within minutes.**
  The page asks for sunrise and sunset with its hourly poller. Any failure erased the values it
  had, and the next try came an hour later. Without sun times the automatic dark mode does nothing
  (the palette keeps whatever it last held: the stored one after a start, so a kiosk relaunched at
  night could sit in the day palette), the hero loses its day / night glyph and the sun rows go
  blank. Seen on the Pi 3B bench on 2026-11-19: day palette at midnight after a kiosk relaunch
  whose first requests failed (the server-side cause is the entry below). Now a failed refresh
  keeps the values on screen when they answer the same place and the same local day, since they
  are still right; values for another place or another day are dropped as before. A failed
  request is tried again after 30 s, 2 min and 5 min, then the hourly poller takes over; a newer
  request cancels a pending retry, and a late answer to an older request no longer overwrites a
  newer one. The logic moved out of `AppContext` into `client/src/ui/sunTimes.js` (I/O injected)
  with the thin `hooks/useSunTimes.js`; `test/sunTimes.test.js` runs every path without React.
  Current weather still waits for its next 10-minute tick after a failure (ROADMAP).
- **An upstream request no longer dies after 250 ms when the server is busy or a packet is lost.**
  Since Node 20 a connection to a name with several addresses tries them in turn and gives each
  one but the last 250 ms. The server asks for IPv4 first, and the stations have no IPv6 route, so
  250 ms was the whole budget of a request: the IPv4 attempt was dropped, the IPv6 one failed at
  once, and the 10 s request timeout never applied. The log line is
  `connect ETIMEDOUT <ipv4>:443; connect ENETUNREACH <ipv6>:443`. Node raises that timeout from a
  timer, and timers run before socket events, so a server whose event loop is busy for more than
  250 ms drops an attempt the kernel had already completed. On a Pi 3B one fresh radar analysis
  keeps the loop busy about half a second (measured 2026-11-19: a trivial endpoint answered in up
  to 535 ms, 7 ms otherwise, while a bare connection took 21 to 65 ms), and the kiosk browser
  starting does worse: after a kiosk relaunch the page came up without current weather or sun
  times, and the line is in its log on most days, up to once an hour. On the wired Pi 4 and Pi 5
  stations it appears a few times a week (0 to 5 in 8 days of logs on nine stations), once on two
  stations in two cities one second apart, which suggests a lost SYN or a slow upstream. The new
  `server/networkDefaults.js` gives each attempt 5 s
  (`net.setDefaultAutoSelectFamilyAttemptTimeout`): enough for a busy loop and for the SYN
  retransmissions at 1 s and 3 s, with half of the 10 s request timeout left for the next address
  where IPv4 really is dead. It also carries the IPv4-first setting, moved from `server/index.js`
  (whose comment wrongly said Node before 23 has no address fallback). Both apply to axios and to
  `fetch`. `test/networkDefaults.test.js` reproduces the failure without a network (a 400 ms stall
  right after the connection starts fails under Node's 250 ms, through axios and through `fetch`,
  and succeeds under the server's defaults) and checks that `index.js` applies them first.
- **An Anthropic key saved with a space or tab in front is sent without it under SDK 1.x.** SDK 1.x
  (PR #439, above) sends the key as `Authorization: Bearer <key>`. The HTTP layer strips whitespace
  only at the two ends of a header value, so a space or tab saved before the key stayed inside the
  header (`Bearer  sk-…`, `Bearer \tsk-…`), where 0.131.0's `x-api-key` header lost it and the key
  worked. Whether the API accepts the padded forms is not documented (RFC 6750 allows several
  spaces after `Bearer`, not a tab); none was sent to it. The Settings panel stores the key as
  pasted, and `settings.json` can be edited by hand; only `install.sh`'s prompt (a bash `read`)
  drops the whitespace. `aiSummaryCtrl` now trims a string key before it builds the client
  (`anthropicKeyForRequest`). A key of whitespace only passes the no-key gate, which does not
  change (it reads the stored value, the same rule as the remote mask and the client's boot read).
  0.131.0 failed such a key locally, before sending anything; 1.6.0 sent it as a bare
  `Authorization: Bearer` (a request with no credential) at every poll. It now fails locally
  again, a 500 in the service status, with no request sent. New
  `test/aiSummaryAnthropicKey.test.js` calls the `GET /api/weather-summary` handler
  (`getWeatherSummary`, not the Express route and its rate limiter) with the real SDK pointed at
  a local fake Messages API (`ANTHROPIC_BASE_URL`; no network, and only a throwaway
  `settings.json` in the OS temp dir): padded keys arrive as `Bearer <key>`, a blank key sends
  nothing. Without the fix, the keys with leading whitespace arrive padded (`Bearer  sk-…`,
  `Bearer \tsk-…`, `Bearer   sk-…`), and the blank key reaches the API.
- **A kiosk no longer waits ~15 s at every page load when its location cache has expired.** A kiosk
  with no manual location asks the server for one (`GET /geolocation`), and the page waits for the
  answer at boot. The server kept ipapi.co's answer in a 30-day disk cache; once it expired, every
  request waited for a fresh fetch with retries (5 attempts, 1/2/4/8 s apart) before falling back to
  that same cache. When ipapi.co refused (429, rate limited), each page load took ~15 s longer — seen
  on a kiosk on 2026-11-16, page boots of ~25.5 s instead of ~11 s until a retry got through, and the
  reloads themselves kept ipapi.co busy. Now an expired cache is served at once, at any age, and
  refreshed in the background: one refresh at a time; after a failed one, none for 15 min (1 h after a
  429). The background refresh no longer retries a 429 (the expired cache is served meanwhile, and
  each try costs a call against a rate-limited IP); network errors, timeouts and 5xx are still
  retried. Only a kiosk with no cache at all waits: concurrent requests then share one fetch, which
  retries a 429 too, since there is nothing else to serve. Other 4xx are never retried. One case
  changes for the worse: a kiosk that moved (new public IP) gets its old location once, on the first
  request after the move — e.g. the Places reset to automatic after months on a manual location — and
  the refreshed one from the next page load on. The `[geolocation] Loaded cached coords` log line no
  longer prints the coordinates, and the cache file is now read on the first `GET /geolocation`
  instead of at server start (never, on a kiosk with a manual location). New
  `test/geolocationCtrl.test.js` (expired cache served then refreshed, one refresh for concurrent
  requests, the 429 and network-error cooldowns, the shared first fetch and its 429 retries, a failure
  that does not stick, the clock stepped back, the real fetcher's shape check and timeout). The in-app
  updater applies it.

- **Request errors no longer write request bodies or API keys into `server.log`.** The server had
  no error middleware of its own, so every error that reached Express was answered and logged by
  Express's default handler. Express 5.3 (this month's batch) makes that handler log the whole
  error object: a malformed JSON body sent to any endpoint wrote up to 10 000 characters of that
  body into the log (about 11 KB per request instead of 1.3 KB; the JSON parser runs before the
  rate limiters and the localhost gates, so any client that reaches the port could do it), and an
  AxiosError escaping a controller would have written the upstream URL, API key included (none
  does today, by review). New `server/errorHandler.js`, the last middleware of `server/index.js`:
  it answers with the status and headers Express would send under `NODE_ENV=production` (the
  error's integer 4xx/5xx status and its headers), the status text as a plain-text body, and logs
  one line — status, method, path without its query string (cut at 200 characters), the error's
  kind; the first line of its message (200 characters at most, credential parameters such as
  `apikey`, `key`, `token`, `access_token` redacted in any case) except for errors whose message
  quotes their input (body-parser errors, `SyntaxError`, Node's `ERR_INVALID_*`); for a 5xx, its
  stack frames, redacted the same way. It never hands the error back to Express, even when an
  error carries an invalid status or header. Covered by `test/errorHandler.test.js` (a real
  Express app with console output spied and a sentinel after the handler: malformed JSON, a very
  long path, real `AxiosError`s with upstream 401 and 503, a thrown error, a `SyntaxError`, error
  statuses and headers, headers already sent; and that `server/index.js` registers it last, with
  no registration indented below). See `docs/logs.md`. The in-app updater applies it.

- **The alert banner's "Issued … ago" chip advances again.** Since the React Compiler arrived
  (PR 318), the compiled AlertMetaChips cached its label on the alert's issue time and the
  language, while the label's helper read the clock itself: "Issued 5 min ago" stayed on the banner
  for as long as the alert did, until the language or the alert changed. Before PR 318 the label
  moved on whenever the banner re-rendered, e.g. at each alert poll. The helpers now live in new
  `client/src/ui/alertMetaFormat.js` (CommonJS, so `test/alertMetaFormat.test.js` runs the real
  code) and take the current time as an argument; AlertMetaChips holds a clock in state that
  advances once a minute, the label's finest unit. The expiry label uses the same clock, so
  "Expires tomorrow 08:00" turns into "Expires 08:00" after midnight. Because that clock can be up
  to a minute behind, an issue time up to a minute ahead of it reads as "Just issued" instead of
  dropping the chip (further ahead, the issuer's clock is ahead of ours and the chip is still
  dropped, as before). Checked on the compiled output (the label is now cached on the clock too)
  and in the browser on a live NWS Flood Warning, with the page clock set 5 min after the issue
  time: the chip read "6 min", then "7 min" a minute later, without the banner remounting. The
  in-app updater applies it.
- **The air-quality alert card's reading age advances while its popover is open.** Compiled since
  PR 318, AirAlertCard (the AIR card on the Pi rail) cached the age shown in its popover on the
  reading's time and the language, while `formatAge()` read the clock itself: the age stayed
  where it was when the popover first rendered, until the next reading. It now uses
  `ambient/ReadingAge`, like AirCard (see the React Compiler entry under Performance): a fresh clock
  on every opening, then one tick a minute. The in-app updater applies it.
- **The dock's health chip looks the same in the day palette as in the dark ones.** Its mono
  label (Geist Mono 10 px, 0.06 em tracking), dimmed text colour, no-wrap and the 0.15 s fill and
  border transition sat in the dark-palette rule since the chip was introduced, so in the day
  palette the "Services · OK" text showed the reset's inherited Geist 16 px at full strength and
  the hover / open fill changed without a transition. They now live in the chip's base rule; the
  dark-palette rule keeps only its stronger fill mix and inset highlight. The text shows on
  LayoutDesktop only (narrower docks show the chip as a dot); the transition applies everywhere.
  The cursor and tap highlight were already right (reset.css). The in-app updater applies it.
- **A double tap on the alert card's ⤢ no longer closes the alert view it has just opened.** On
  the short Pi rail (the 7" 800 × 480 kiosk, and any panel squeezed to 540 CSS px or less) the ⤢
  opens AlertView, whose back button lands where the ⤢ was (same column, 4 px lower at 800 × 480
  with the medium text size). The second tap of a double tap reached that button, so the view
  opened and closed at once. The ⤢ now arms a double-tap guard: for 300 ms after its click, a tap
  pressed inside a 60 × 58 px box centred on that click is swallowed whole (pointer, touch, the
  compatibility mouse events, click and dblclick are stopped in the capture phase on the document
  and default-prevented). Taps outside the box, or later, pass, and the tap that opened the view
  is never touched; a keyboard activation does not arm the guard. The verdict is taken once per
  tap, at its pointerdown, from the event's own timestamp, so a tap pressed inside the window is
  swallowed even when its release comes after it. The guard listens only while it is armed and
  removes its listeners itself (timer, unmount). New `client/src/ui/tapGuard.js` (CommonJS and
  generic, so other commands that change what sits under the finger can pose it) and
  `client/src/hooks/useTapGuard.js`; `test/tapGuard.test.js` runs both the logic and the DOM side
  (+120, +170, +200 and +240 ms swallowed; +320 ms, exactly +300 ms and outside the box pass; box
  edges included; no listener left behind). Mac smoke check (headless Chrome, 800 × 480, CDP
  touch taps, three simulated alerts): the view stayed open after 12 of 12 double taps at +120 to
  +240 ms, with the medium text size and again with the large one (master: closed after 12 of 12),
  a second tap at +320 ms closed it on both, and the `1 / N` counter, the Hero ⤢ and a tap on
  another control inside the window behaved as on master.
  Only the priority card has this ⤢: the stacked rail of the 10.1" panels and LayoutDesktop /
  LayoutMobile toggle the inline detail in place and are unchanged. The in-app updater applies it.
  (Since PR 455, the whole card is one button whose ⤢ is only a cue, and the guard's listeners
  retire on input events, 3 s at most: see the entry on the 7" overlay layout under Changed.)
- **`install.sh` no longer rewrites a running `start-server` in place.** It copied
  `~/.local/bin/start-server` (and `detect-display-scale.sh`) with a plain `cp`, which keeps the
  file's inode, while the previous `start-server` was still waiting on the kiosk browser. Bash reads
  a script as it goes, so when the browser exited, that process went on at its old byte offset in
  the new file and ran a fragment of it: `start-server: line 215: ue: command not found` in
  `kiosk.log` on every kiosk checked after the 2026-10-14 rollout. Harmless that time, but it could
  have been any piece of the new script. Both scripts are now copied to a temp file next to the
  destination and renamed over it (`install_script`); the running process keeps reading its own
  copy. Installed contents, paths and modes are unchanged, so the updater's deploy-file hashes are
  too. The readme's manual recipes (`start-server`, `detect-display-scale.sh`, `start-weather`)
  now use `install -m 755` for the same reason. `test/atomicScriptInstall.test.js` runs the helper
  against a script blocked mid-run (a plain `cp` as the control) and fails on any `cp` or
  redirection onto `~/.local/bin`. Nothing to do on the kiosks: the fix applies from the next
  `bash deploy/install.sh`, including the one that pulls it.
- **Chromium no longer offers to translate the page.** On 2026-10-15, right after a kiosk relaunch,
  Chromium showed its Google Translate bubble ("anglais | français", with ⋮ and ×) in the top-right
  corner, over the clock. A kiosk has no browser chrome, so the bubble stayed until someone tapped
  its ×. `client/src/index.html` declared `<html lang="en">` whatever language the UI rendered in,
  so a French or Spanish UI looked like an English page to Chromium. The page now opts out of
  machine translation: `<meta name="google" content="notranslate">` in `<head>`, the only signal
  Chromium checks before it offers a translation (Blink's `HasNoTranslate`), plus `translate="no"`
  on `<html>`, the HTML-standard opt-out other browsers' translators honour. `<html lang>` now
  follows the language the UI is rendered in (`en`, `fr` or `es`), set at startup and on every
  language change, so screen readers read the page with the right language rules. New
  `client/src/i18n/documentLang.js`, tested in `test/documentLang.test.js`; new
  `test/kioskNoTranslate.test.js` fails if the template or the committed `client/dist/index.html`
  loses the opt-out. The kiosk launcher is unchanged (no `--disable-features=Translate`), so the
  in-app updater applies the fix; it takes effect on the next page load.

### Security
- **Localhost-only routes now refuse a page of another site, even from the Pi itself.** The
  locality gates (`localhostOnly`, `debugLocalhostOnly`, `req.isLocal`) looked at the socket peer
  only. The kiosk's own page and any other page open in a browser on the same machine, or on a
  desktop tunnelled to `localhost`, both connect from `127.0.0.1`. Such a page cannot read the
  server's answers (no CORS header is ever sent) and its JSON writes die at the browser's preflight,
  but a request it can send without one, a GET or a POST with no body, passed every gate: it could
  start an update (`POST /api/update`), relaunch the kiosk (`POST /api/relaunch-kiosk`) or force an
  update check, without seeing the result. Reproduced in Chromium 156 on the previous code: a
  scratch page on another origin sent a POST to a gated route, and the server logged no refusal
  (one line per page once fixed).
  - The server's one locality test (`isLocalRequest`, new `server/localGate.js`) is now a loopback
    socket peer **and** no evidence from the browser that the request comes from another origin: a
    `Sec-Fetch-Site` header other than `same-origin` or `none` (when present it decides alone;
    `same-site`, another port of this machine, is refused), or, without that header, an `Origin`
    that does not name the `Host`. A request with neither header passes (curl, the Sense HAT
    daemons, the deploy scripts): nothing is refused for a header it lacks.
  - A request refused this way is treated like a remote one everywhere: gates answer 403, `GET
    /settings` is masked, `GET /api/is-local` says `false`, test alerts stay hidden, and the two
    remote limiters count it, so a page that floods a gated route gets 60 refusals (and log lines)
    a minute, then 429, while the kiosk's own page on the same socket peer is never counted. It is
    not listed among the remote clients: its peer is this machine.
  - Checked on the fixed code. The app's own page, loaded directly and through a relay on another
    port (Chromium 156, `http://localhost`): `isLocal` true, a gated read 200, a gated POST accepted
    by the gate, `/settings` unmasked; its requests carry `Sec-Fetch-Site: same-origin`, its POSTs
    an `Origin` equal to the `Host`, a page load `none`. A scratch page on `127.0.0.1` (cross-site)
    and one on `localhost` at another port (same-site): their POST to a gated route is refused and
    logged. By curl, against the server without the fix, each header variant on a gated read.
  - **Not verified:** Firefox, Safari, the kiosk on `https://localhost:8443` with its self-signed
    certificate, and a Pi. A wrong refusal would stop a kiosk from saving its settings and from
    updating in place. The header values the scratch pages sent were not recorded: "cross-site"
    and "same-site" are what the Fetch Metadata specification says for those two origins.
  - **Checked since, before the merge (2026-12-28):** two Raspberry Pi kiosks ran the branch for
    nine minutes, on Chromium 156 and `https://localhost:8443` with the self-signed certificate.
    After a page reload on each, the server had counted the page's `POST /api/kiosk-location` and
    logged no `[security] BLOCKED` line, and the localhost-only Debug button was shown. On one of
    them, map moves, two settings changes and brightness changes made on the screen were all
    accepted, with no refusal logged. Still not verified: Firefox and Safari.
  - **Not covered: DNS rebinding.** A page whose host name is re-pointed at `127.0.0.1` is
    same-origin for the browser, and its `Origin` equals its `Host`. Over HTTPS the certificate
    does not match such a name; the cleartext fallback on `127.0.0.1:8080` and a browser told to
    ignore certificate errors are exposed. See ROADMAP › Technical debt.
  - The cross-origin test comes from [Aryeh95/Sweep](https://github.com/Aryeh95/Sweep) (`82c9a0b`);
    the rule differs (Sweep refuses `Origin: null` even when `Sec-Fetch-Site` says same-origin, and
    adds the list of accepted `Host` names left out here).
- **Remote clients are now rate-limited on the routes that had no limiter; the kiosk is not.**
  Two groups of routes were outside `apiLimiter` and `tileLimiter`. `GET /settings` and
  `GET /api/cert.pem` answered a remote client as often as it asked, reading a file each time.
  And the sixteen localhost-only routes (the settings writes, the device controls, the updater,
  the Debug endpoints) refuse a remote request before their handler runs, but `localhostOnly`
  writes one `server.log` line per refusal, and nothing bounded how many one client could cause.
  Two limiters now count remote peers only (`server/remoteLimiter.js`). One is on the two reads:
  120 requests a minute per peer, the figure of the other reads. The other is placed before the
  gate of every localhost-only route: a remote peer gets its 403 for 60 requests a minute, then
  a 429 and no log line. With the shorter line of the next entry, the most one remote peer can
  make the Pi log through these routes is 60 lines of some 300 characters a minute. They are two
  counters because a remote page posts its map position to the localhost-only
  `/api/kiosk-location` after every map move and ignores the 403: with a single counter, a
  minute of panning would have used up what the page's next load needs. Requests from the Pi
  itself are never counted, on any of these routes: its page cannot start without
  `GET /settings`, and every local process shares one peer, `127.0.0.1`. Checked on the server
  itself, started locally: 200 local requests in a row to `GET /settings`, to
  `GET /api/cert.pem` and to a Debug endpoint were all answered and none was counted, while the
  121st to `/api/health` got its usual 429. The remote side is covered by
  `test/remoteLimiter.test.js`, with a real Express app, real HTTP requests and a stand-in for
  the locality test (every request of a test arrives from loopback); the same file fails when a
  gated route of `server/index.js` lacks the limiter or has it behind the gate. For a remote
  user: a page asks for `GET /settings` several times while it starts (five or six, counted in
  the code, not measured), so the limit is some twenty page loads a minute from one address.
  GitHub code scanning had flagged ten of these eighteen routes (alerts 21 to 29 and 34).
- **A refused request leaves its path in the log, not its whole URL.** The `[security] BLOCKED`
  lines of `server.log`, and the security events the Debug panel lists, carried the URL of the
  refused request as the remote client sent it, query string included. Node accepts a URL of
  about 16 000 characters (measured on the server: 16 300 characters are routed, 17 000 get a
  431), so each refusal could write that much to a log that is rotated daily. They now carry the
  path alone, without its query string and cut at 200 characters: the rule the error log already
  followed (`pathForLog`, now exported by `server/errorHandler.js`). A refusal's line stays
  within some 300 characters whatever the client sends. In the Debug panel, a blocked
  `DELETE /setting?key=…` now reads `DELETE /setting`. New `test/securityEventLog.test.js`.
- **A client can no longer add rows to the server's response-time table.** The table behind the
  Debug panel's server response times was keyed on the request's path, with only the tile
  coordinates collapsed. The tile route takes any text for its style (`/api/tiles/<anything>/1/2/3`;
  an unknown one is answered 400), so every distinct value became a row that stayed until the
  server restarted, and so did every spelling Express accepts for one route (`/API/Health`,
  `/api/health/`). The tile limiter did not slow that down: its 429 was recorded like any other
  answer. Measured before the change, on a local port, with the server's own middleware, limiter
  settings and tile handler: 3 000 requests left 3 000 rows (600 answered 400, 2 400 answered
  429). It takes a client that can connect: an install with `ALLOW_REMOTE=true`, or a process on
  the Pi itself. A row is now the pattern of the route that handled the request, so the table
  holds at most one row per route, plus one per map style the tile route serves
  (`/api/tiles/dark-v11/:z/:x/:y`, as before); every other style shares
  `/api/tiles/:style/:z/:x/:y`, and the rows of the other endpoints keep their names. Measured after
  the change, on the server itself started locally: 700 requests with 700 distinct styles (596
  answered 400, 104 answered 429) left one row. GitHub code scanning pointed at these lines for
  another reason (alerts 11 and 12, prototype pollution); that one does not hold, since the key
  always started with `/` and Node refuses a request target without it. New
  `test/responseTimer.test.js`; `docs/kpi-definitions.md` describes the rows as they are now.
- **The tile proxy no longer takes `constructor`, `__proto__` or `toString` for a map style.** The
  style check of `GET /api/tiles/:style/:z/:x/:y` looked the name up in a plain object, and such a
  lookup also finds what every object inherits. Those names passed, and the proxy asked Mapbox,
  with the owner's token, for `/styles/v1/function Object() { [native code] }/tiles/…`. Whatever
  Mapbox made of it, the client got a 500, the Mapbox quota counter of the Debug panel counted a
  tile and the service status recorded the call. The host was `api.mapbox.com` in every case: the
  request could not be sent anywhere else, so this is not the request forgery the scanner's label
  suggests. The served styles are now a `Map`; the URL is built from the Map's value, never from
  the request's text, and such a name gets the 400 of any unknown style, with no request to
  Mapbox. Checked on the handler itself with `axios.get` replaced by a stub (nothing was sent to
  Mapbox, before or after): the URLs of the seven served styles are the same as before, to the
  character. New `test/mapTileStyles.test.js`. Reported by GitHub code scanning (alert 10).
- **A failed read or write of `settings.json` no longer answers with the error object.** The four
  settings write endpoints (`POST` and `PUT /settings`, `PATCH` and `DELETE /setting`) sent the
  error itself as the body of their 500. For a file-system error that is `{ errno, code, syscall,
  path }`: the absolute path of `settings.json` on the Pi. These routes only answer a client on
  the Pi itself (or through an SSH tunnel), which gets the whole file from `GET /settings` anyway,
  so nothing was exposed that the caller could not already read. They now answer `"Could not
  write settings"` or `"Could not read settings"`, and the server log gets one line with the
  error's code (`EACCES`, `ENOSPC`…) or its class, never its message: a `SyntaxError` from
  `JSON.parse` quotes the text it failed on, and that text is the settings file. The page only
  reads the status of these answers. In the same file the table of per-key value sanitizers
  became a `Map`, for the reason given for the map styles above; the key whitelist runs before
  every call, so no request reached it with an inherited name and nothing changes for a caller.
  `docs/api.md` now lists these 500s. Reported by GitHub code scanning (alerts 9 and 13 to 16).
- **The CI workflow runs with a read-only token (nothing changes on a Pi).** `ci.yml` declared no
  `permissions`, so its two jobs took the repository default, which here is read and write (and
  may approve pull requests) on a push to `master` and on a pull request from one of the
  repository's own branches. `actions/checkout` keeps that token on the runner for the rest of
  the job (a credentials file under `$RUNNER_TEMP`), where every later step can read it, and the
  later steps run third-party code: the tests and the build execute the installed packages, 113
  for the server job and 715 for the client one (none of them declares an install script today).
  Both jobs only read the repository, and the workflow now says so (`permissions: contents:
  read`). The Dependabot auto-merge workflow already declared the permissions it needs and is
  unchanged. Reported by GitHub code scanning (alerts 1 and 2).
- **The OpenAQ key no longer follows a redirect.** OpenAQ v3 takes its key in an `X-API-Key`
  header, and the air-quality source's two calls (`/v3/locations`, then
  `/v3/locations/{id}/latest`) followed redirects, which is axios's default. When a redirect
  leaves the host, axios drops `Authorization` but forwards a custom header such as `X-API-Key`,
  so a 3xx answer would have sent the key to whatever host its `Location` named. Checked with two
  local HTTP servers and axios 1.22.0: the second server received the key. No such redirect was
  seen from OpenAQ (asked without a key on 2026-12-19, both paths answer 401 directly); the
  change closes the path, as `maxRedirects: 0` already does for the NWS zone fetches. Both calls
  now refuse redirects. If OpenAQ ever answers with a 3xx, the call fails: the source returns
  nothing, the other air-quality sources answer as before, and where OpenAQ is the only source
  (outside Canada and the US) the reading is absent until OpenAQ answers directly again. The
  Debug panel then shows OpenAQ as failed, status `502` with the comment `… (redirect 302
  refused)`: recorded as it is, a 3xx would have counted as a success in the service status (any
  status from 200 to 399 does). Only an install with an OpenAQ key makes these calls. New
  `test/openaqRedirect.test.js` runs the real axios against two local servers, one test per call.

## [3.3.2] - 2026-10-12

### Fixed
- **The radar no longer goes blank when a new RainViewer frame arrives.** About every 10 minutes,
  when the refreshed frame list brought a new frame, the radar disappeared and then refilled tile by
  tile. The visible layer was switched to the new frame in place, and Leaflet removes every tile
  before it requests the new ones, which all came from the network. It happened on every layout
  whenever the timeline was neither playing nor parked off "now": closed, open but paused on "now",
  or the Pi's MAX view. Now the previous image stays on screen while the new frame loads in a hidden
  layer of its own. The two swap at once when every tile has loaded, 250 ms later so that Leaflet
  doesn't fade the last tiles in; after 70 s they swap anyway, which leaves time for a tile
  RainViewer refused to get its first retry, 65 s later. The hold ends early when the timeline
  starts playing or is scrubbed, when the source switches to ECCC, or when the zoom goes past the
  radar's range (above 12). Playback, scrubbing and the ECCC layer behave as before; the timeline's
  time label already shows the new frame while it loads. Normally the tile requests are the same as
  before. During the hold two RainViewer layers are mounted instead of one, for a few seconds. New
  `withHeldFrame`, `shouldHoldRadarFrame` and `keepsRadarHold` in `client/src/ui/radarFrameStack.js`,
  tested in `test/radarFrameStack.test.js`, and an `eventHandlers` prop on `RadarTileLayer`. Not
  covered: a refresh that lands while playback sits on "now" still shows the new frame before it
  has loaded.
- **The dock toast shows under "reduce motion".** With the OS reduced-motion preference on (macOS /
  iOS "Reduce motion", Android "Remove animations", Windows "Show animations" off), the short
  confirmation shown above the dock after a tap ("Marker shown", "Radar timeline hidden", …) never
  appeared: the global reduced-motion rule shortens every CSS animation to ~0.01 ms, and the toast's
  fade held its last keyframe, which is fully transparent. Under reduced motion the toast now has
  no animation: it appears at once, stays for its usual 2.5 s and disappears without a fade. Normal
  motion is unchanged (fade and slight lift in, fade out). New `test/reducedMotionGuards.test.js`
  fails on any CSS animation that ends hidden (`opacity: 0` / `visibility: hidden`), holds that end
  state (`forwards` / `both`) and has no reduced-motion `animation: none` override after it in the
  same stylesheet.
- **A page reloaded during sleep no longer leaves the screen black or dim.** On 2026-10-11, after
  night-time kiosk relaunches during sleep stage 2, two kiosks were found awake on a black screen
  and four more had their backlight at 0 %, with no on-screen way back: the brightness slider sits
  in Settings. The pre-sleep brightness lived only in
  the old page's memory, so the new page read the dark panel's 0 % as the user's setting, and every
  later wake "restored" 0; a reload during stage 1 did the same with the dim level. The pre-sleep
  value is now also kept per device in `localStorage` (`brightnessBeforeSleep`, cleared at wake),
  and a page that boots and finds it restores that level, checked and retried like the wake
  restore. Otherwise a reading below the 10 % floor means "panel left dark", never a choice: the
  page restores the last brightness picked with the slider (`lastUserBrightness`), or 70 %, and
  sleep never captures a sub-floor value. Side effect: an SSH-tunnel page opened while the kiosk is
  in stage 2 also relights the kiosk's panel, behind its black screen, until its next stage change
  (the page can't tell itself from the kiosk). New `planBootBrightness`, `resolveUserBrightness`
  and `restoreBrightnessVerified` in `client/src/services/brightnessRestore.js`, tested in
  `test/brightnessRestore.test.js` with guards on where the client calls them.
- **The radar analysis reads RainViewer's colours again.** RainViewer now serves a single radar
  colour scheme, "Universal Blue" (scheme 2): a tile asked for in scheme 6, the NEXRAD colours the
  app requested, comes back identical (seen 2026-10-10; RainViewer gives no date). The analyzer kept
  matching pixels to NEXRAD colours, so on 18 real tiles it read 52 % of light rain (20-34 dBZ, the
  darker blues) and every extreme core (55 dBZ and up, pink and white) as clear sky, and a quarter
  of very heavy rain one level low. Risk rings, radar verdicts, `RADAR` alerts, the AI summary's
  radar paragraph and the Sense HAT grid all under-reported, on every kiosk. The analyzer now
  decodes each pixel to dBZ with RainViewer's published Universal Blue table (new
  `server/rainViewerPalette.js`; every painted pixel of 20 real tiles matches it exactly), then to
  the six levels at 10 / 20 / 35 / 40 / 45 / 55 dBZ: orange rings start where the tiles turn orange
  (40 dBZ), red rings where they turn red (45). The map and the analyzer both request scheme 2. The
  analyzer asks for snow and mixed precipitation in the rain colours (`1_0`): with their own colours
  (`1_1`, what the map shows), mixed precipitation comes in a pink ramp RainViewer doesn't publish,
  which the analyzer could not read. The legend's precipitation bar shows Universal Blue colours,
  one per level (`--rc-tile-*`, client and design system). Ring and dot colours stay the yellow /
  orange / red risk colours, and the Sense HAT keeps its field-tuned LED colours. Levels, rationale
  and the comparison with the NEXRAD-era scale are in `docs/radar-classification.md`. New
  `test/radarPalette.test.js` checks real pixels: a storm crop holding every rain colour from -10 to
  60 dBZ, a snow crop, and one mixed-precipitation area with snow colours on and off.
- **The radar analyzer no longer reads a non-radar tile as clear sky.** A tile that comes back but
  isn't readable radar, meaning 64 or more of its pixels are in colours outside the table, now makes
  its frame unavailable, with a `[radar] tile … refused` log line naming the most frequent stray
  colours and the reason in the AI summary's radar-unavailable note. That covers RainViewer's "Zoom
  Level Not Supported" image, which it sends with HTTP 200 above zoom 7 (the log names it from its
  header), and a future palette change; a real radar tile served as a palette PNG still decodes. New
  `test/rainViewerTiles.test.js` pins the zoom, tile size, colour scheme and options of the map's
  radar layer and of the analyzer, so a change that makes either of them ask RainViewer for zoom 8
  or above (the map's Leaflet zoom 8 is already z7 in the URL) can't silently load that image.
  Classified tiles are cached at one byte per pixel (256 KB a tile, was 1 MB). RainViewer has also
  stopped sending nowcast frames (none since at least 2026-10-10): the timeline ends at "now", and
  the docs that promised 3 forecast frames and 3 h of history now say 13 frames over 2 h; the
  forecast-zone code stays for their return.
- **The calm-day AI summary no longer says the radar shows nothing when it has no radar data.** On a
  calm day the server answers with a template instead of calling Claude, and that template ended
  with "Radar analysis: nothing to report within 50 km" whenever radar analysis was on, even when
  the analyzer had returned nothing (RainViewer unreachable, or every tile refused). The radar
  paragraph now comes only from a radar snapshot; without one the template keeps its current
  conditions and forecast and says nothing about the radar. New `calmDayFastPathSummary` in
  `server/aiSummaryCtrl.js`, tested in EN, FR and ES in `test/aiSummaryCalmPath.test.js`.
- **The radar map now credits OpenStreetMap.** Every Mapbox style the app offers (streets-v12,
  light, dark) draws OpenStreetMap data, and Mapbox's attribution terms ask for
  "© OpenStreetMap" next to "© Mapbox". The strip now reads "Leaflet | © Mapbox,
  © OpenStreetMap, RainViewer". The new credit is plain text, not a link, so a tap can't strand
  the chrome-less kiosk on an external page (the QR-only rule). New `test/mapAttribution.test.js`
  locks in each map source's credits and fails if a stylesheet hides the strip.
- **A distance no longer leaves its unit alone on the next line.** In the 7" rail the French
  radar verdict wrapped as "Aucune pluie sur 100" / "km". The value and the unit are now joined
  by a no-break space (U+00A0) in the radar verdict and the legend's nearby-alert count (EN, FR,
  ES), the legend's ring radii and the air-quality station distance. New
  `test/localeUnitSpacing.test.js` keeps the locale strings from slipping back to a plain space.
- **The Pi glance's date no longer capitalises the month.** The compact date used CSS
  `text-transform: capitalize`, which upper-cases every word: "Ven. 9 Octobre", "Vie, 9 De
  Octubre". Only the first letter is capitalised now ("Ven. 9 octobre", "Vie, 9 de octubre"),
  by a locale-aware `capitalizeFirst` in `services/formatting.js` (CommonJS, tested by the new
  `test/formatting.test.js`). It replaces the unused `capitalizeFirstLetter`. English is
  unchanged.
- **The Spanish 12-hour clock stays on one line on the Pi glance.** Chrome writes the Spanish
  marker "p. m." with an ordinary space, so it split, "m." dropping under the time, and the
  compact clock card grew from 54 to 80 px. The marker no longer breaks. The wider time then
  pushed long Spanish dates past the card's right edge ("Dom, 20 de septiembre", by 20 px at font
  size L), so in Spanish with the 12-hour clock the date now abbreviates the month ("Dom, 20
  sept"), whatever the date and the font size. That is the only tight case: Spanish 12 h leaves
  91 px at size L for long dates up to 126 px, and 130 px at size M, too close to rely on, while
  English, French and every 24-hour clock fit the long month with room to spare and keep it. An
  ellipsis keeps any date that still can't fit inside the card.
- **Four radar verdicts are no longer cut off on the Pi glance.** At font size L the radar line
  shows two lines of about 152 px, and four verdicts needed a third, so they ended in "…":
  "Précipitations fortes/sévères en mouvement autour de vous" now reads "… en mouvement près de
  vous", and "Heavy/Severe precipitation appears to be moving away" now reads "… seems to be
  moving away". The English "appears to be approaching" pair becomes "seems to be approaching"
  too, so the two hedged verdicts keep the same verb; it fitted with under 2 px to spare. Every
  `alert.*` verdict now fits two lines in English, French and Spanish, the tightest with 4 px to
  spare. The desktop and mobile radar banners use the same strings.
- **The air-quality station distance follows the distance unit.** The station line of the
  air-quality popover (inline air card and AIR alert card) always read in km, "(12 km)", even
  with miles selected. It now follows the distance setting, in whole miles like the whole km it
  starts from ("(7 mi)"). A shared `formatDistanceKm` in `WeatherMap/geometry.js` reuses
  `KM_PER_UNIT` and keeps the no-break space before the unit; `test/radarGeometry.test.js`
  covers it.
- **The AQHI is shown as a whole number, and is called CAS in French.** Where Environment
  Canada's index is the air-quality source (the fallback outside Quebec and the US), the air
  card read "1.22 AQHI": ECCC's observation feed carries two decimals, but ECCC publishes the
  index as a whole number on a 1 to 10+ scale (weather.gc.ca shows a feed value of 2.52 as "3").
  The server now rounds it to the nearest integer, with a floor of 1, and computes the risk
  category from the rounded number, the one Health Canada's bands apply to (a raw 3.6 is shown
  "4", moderate risk, no longer "low"). Above 10 the card prints "10+", as ECCC does. In French
  the index takes its ECCC name, « cote air santé » (CAS): the air card and its detail popover
  read "1 CAS", and the AIR alert card's index badge reads "CAS". English and Spanish keep
  "AQHI" (Canada publishes no Spanish name). IQA and AQI are unchanged. The labels come from new
  `metrics.aqScale.*` locale keys through `client/src/ui/airQualityDisplay.js`, shared by both
  cards; `test/airQuality.test.js` and the new `test/airQualityDisplay.test.js` cover the
  rounding, the "10+" print and the labels.
- **The air-quality row no longer names the wrong index while it loads.** Before the first
  reading, the row showed the language's generic acronym, itself an index name, then switched
  to the source's: "— IQA" in French in Florida before "57 AQI", "— AQI" in English in Montreal
  before "16 IQA". It now reads "— Air quality" ("Qualité de l'air", "Calidad del aire") until
  the reading lands, and stays that way where no source covers the place, at the same row
  height. The detail popovers of the air card and the AIR alert card take the same neutral
  title, which named an index too (« IQA » above a French AQHI reading). The `metrics.aqi`
  locale key becomes `metrics.airQuality`.
- **The radar legend names the alert tiers by severity.** The nearby-alerts key labelled the
  three polygon colours with alert types, "Warning / Watch / Advisory" (« Avertissement / Veille /
  Avis »), but the colour is the alert's severity: red for severe or extreme, orange for
  moderate, yellow for minor. The orange tier holds advisories and warnings as well as watches:
  on 10 October ECCC rated every frost advisory (57) and snowfall warning (39) in its feed
  "Moderate", so they all sat under « Veille ». The key now reads "Severe / Moderate / Minor"
  (« Sévère / Modérée / Mineure », "Severa / Moderada / Menor"), from new `radar.nearbyTier*`
  locale keys. The tap popup on a nearby-alert polygon had the same slip on its severity chip,
  whose word fell back to one derived from severity (a moderate frost advisory read « Veille »);
  it now gets the alert's event name, like every other chip, and prints the real type
  (« Avis »). The new `test/radarLegendTiers.test.js` keeps both in place.
- **French alert titles lead with the hazard beside the severity chip.** ECCC's French names put
  the product type first (« Avertissement de pluie verglaçante », « Veille d'orages violents »,
  « Avis de gel ») while the chip next to the title already prints it (« AVERT. » on the Pi
  card). With two alerts the one-line Pi card cut the hazard off: « Avertissement de pluie
  ver… » read as a rainfall warning, and the winter- and tropical-storm warnings were both
  « Avertissement de tempête… ». Beside a chip that prints the same word, the title now drops
  the prefix: « Pluie verglaçante », « Orages violents », « Gel ». That covers the alert card
  (Pi and desktop/mobile), the Pi alert view's header, the mini-cards, the map's polygon popup
  and the floating mini-banner over the full-screen radar, whose icon-only chip now prints the
  Pi card's abbreviated word (« AVERT. », « VEILLE », « AVIS »). The full name stays where the
  type shows nowhere else: the extreme alert view's red band (no chip) and the alert view's
  "Also active" chips. Titles without the « <type> de … » form (« Bulletin météorologique
  spécial ») and NWS titles are unchanged in French (English and Spanish: see the next entry),
  and so are the server payload and the Sense HAT. The rule lives in `shortAlertTitle`
  (`client/src/ui/alertTitle.js`, tested by the new `test/alertTitle.test.js`); the chip's product type, severity fallback included,
  moves to `chipProductType` in `ui/alertLogic.js` so a title only drops the word its chip shows.
  In English and Spanish the mini-banner's chip prints WARNING / ADVERT., which leaves its title
  less room; a long title now wraps to a second line instead of being cut.
- **English and Spanish alert titles drop the trailing product word beside the severity chip.**
  The English names put the product type last, NWS's in Title Case ("Heavy Freezing Spray
  Warning", "Flood Watch") and ECCC's in sentence case ("Snowfall warning", "Frost advisory"),
  while the chip next to the title already prints it (WARNING, or « ADVERT. » in the Spanish UI,
  which shows the English title). With two alerts the one-line Pi card cut the first to "Heavy
  Freezing Spray Warn…". Beside a chip that prints the same word, the title now drops it: "Heavy
  Freezing Spray", "Flood", "Snowfall", "Frost", on the same surfaces as the French titles above,
  and the hazard keeps its capitalisation. Only "Warning", "Watch" or "Advisory" as the title's
  last word is dropped. A statement keeps its word ("Special Weather Statement" would read
  "Special Weather"), as do the few hazards too generic to stand alone (ECCC "Weather warning",
  NWS "Special Marine Warning", "Hydrologic Advisory"), a title that names another product type
  than the chip, or
  whose product word is followed by anything else; nothing is dropped when nothing would remain.
  The extreme alert view's red band and the "Also active" chips keep the full title, as in
  French, and a test alert reads "TEST · Heavy Freezing Spray". French UIs are unchanged, NWS
  titles included. The rule joins the French one in `shortAlertTitle`
  (`client/src/ui/alertTitle.js`); `test/alertTitle.test.js` covers it, and checks the dropped
  words against the English chip's labels.
- **An NWS test alert is marked TEST on every alert surface, not only the alert card.** A test
  or exercise alert (CAP status other than "Actual"), which only the localhost-only "Show test
  alerts" toggle reveals, carried the neutral outlined TEST badge and the "TEST ·" title prefix
  on the alert card alone. The floating mini-banner over the full-screen radar, the Pi alert
  view's header, the nearby-alert polygon popup on the map, the mini-cards and the alert view's
  "Also active" chips showed it like a real alert, and so did the forecast panel's reason chip
  when "Auto-select forecast tab" let such an alert pick the tab (a lone NWS badge). They now mark
  it too: the TEST badge beside the source badge where there is one, and the prefix on every
  title, put in front after the French title is shortened (« TEST · Pluie verglaçante ») so a cut
  title never loses it. On the extreme alert view's red band the badge turns white so it stays
  legible, and it is never coloured. The title now comes from one helper, `alertDisplayTitle` in
  `client/src/ui/alertTitle.js` (covered by `test/alertTitle.test.js`); the new
  `test/alertTestQualifier.test.js` fails if a component shows a gov-alert title without it,
  prints a source badge without the TEST one, or prints the TEST badge outside an `isTest` guard.
  Remote clients and the Sense HAT never receive test alerts, so nothing changes for them.

### Changed (dependency maintenance, 2026-10, third batch)
- **Dependency maintenance, 2026-10-12.** Three Dependabot PRs, no application code touched and **no client rebuild**: **server** — `@anthropic-ai/sdk` 0.128.0 → 0.131.0 (PR #399); **client dev-tree** — `globals` 17.12.0 → 17.13.0 and `postcss-preset-env` 11.5.4 → 11.6.0, with 55 transitive moves (csstools plugin patches, `browserslist` 4.28.9 → 4.29.3 and its data packages; PR #400); **client dev-tree** — `eslint-plugin-jsdoc` 64.5.4 → **65.1.0, a major** (PR #401). Each was verified on current master in a throwaway worktree, with a second independent pass trying to refute the first. The SDK minors are Organization / admin-analytics / spend-limit / Managed Agents surface plus tool-runner and streaming fixes; the single call site in `aiSummaryCtrl` was exercised offline against 0.131.0 — the constructor still retains `maxRetries` / `timeout`, the request body is identical to `buildClaudeRequest`'s output for both prompt variants, the 529 retry count and the error parsing are unchanged, and the `X-Stainless-Timeout` header 0.129 now always sends was already sent per request (no wire change); the Sonnet 4.5 deprecation warning added in 0.131 does not concern `claude-haiku-5-5`. 0.131 loads more modules at start-up (about +20-30 ms and +3-4 MB RSS, +3.7 MB on disk). 1025/1025 server tests on Node 22 and 24. jsdoc 65's breaking changes sit in rules we keep off (`check-indentation`, `check-line-alignment`, …): the active-rule inventory (153 rules, 34 of them jsdoc) and every rule option are identical, and a probe file draws the same messages under 64 and 65. **Every file in `dist/` stays byte-identical** (13/13) at each stage and after the merges on master; lint baseline unchanged at 0 errors / 0 warnings. One thing to remember for later: the browserslist data update drops Firefox ESR 140 from the `defaults` query the client builds for, so a future feature that needs Firefox 141+ would no longer be down-levelled for a Firefox ESR 140 kiosk (today's output is unchanged). **Server dep must be reinstalled on each Pi** (the in-app updater runs `npm ci --omit=dev`); this batch alone needs no kiosk reload, since it leaves the bundle unchanged.

### Documentation
- **Raspberry Pi 3 (and older): don't rotate the screen in software.** On boards whose GPU has no MMU, Raspberry Pi OS runs the labwc compositor with a software renderer. A 180° screen rotation then forces it to recompose every frame on the CPU, instead of handing the browser's frame straight to the display. Measured on a Pi 3B with the official 7" touchscreen: the radar loop drops from about 59 to 5 frames per second, and labwc uses 96 % of a core instead of 1 %. New guide [`docs/pi3-screen-rotation.md`](docs/pi3-screen-rotation.md) (check, fix, power-cable tip), linked from the readme's hardware note. Pi 4 / Pi 5 are not affected.
- **Raspberry Pi 3: flip an upside-down screen in hardware instead of in software.** When the screen can't be turned over in its stand, the kernel option `video=DSI-1:800x480@60,panel_orientation=upside_down` (with the compositor's `transform` back to `normal` and the touch input flipped by a libinput calibration matrix in labwc's `rc.xml`) makes the display controller do the 180° flip. labwc then sees an unrotated output and keeps scanning the browser's frame out directly. Measured on the Pi 3B bench: radar loop at 59 frames per second with labwc at about 1 % of a core, the same as an unrotated screen. The option is undocumented and relies on behaviour a Raspberry Pi engineer calls a bug (wlroots merge request 4508), so a desktop update could undo it. It suits a touch kiosk administered remotely: touch and Raspberry Pi Connect screen sharing work normally, but a mouse plugged into the Pi becomes unusable (its cursor shows at the mirrored spot). [`docs/pi3-screen-rotation.md`](docs/pi3-screen-rotation.md) gives the steps, the checks to repeat after each upgrade, and the undo. The readme's hardware note mentions it.

## [3.3.1] - 2026-10-09

### Performance
- **Firefox no longer blurs the radar under the overlays.** The surfaces that float over the
  moving map carry `backdrop-filter: blur()`: the radar legend (card, "(i)" chip, mobile strip,
  sheet), the timeline bar, the dock's toast and, on the desktop layout where the rail overlays
  the map, the maximized AI-summary and forecast slabs. The browser recomputes that blur on every
  frame of a pan, a zoom or a radar-loop step. Chromium does it on the GPU; Firefox's WebRender
  pays far more for it, and runs it on the CPU under software compositing. `client/src/index.js`
  now stamps `<html data-browser="firefox">` at boot whenever the user agent is Firefox (kiosk or
  remote viewer), and `styles/main.css` turns `backdrop-filter` off under it, on every element.
  Without the blur, the radar's colours showed through the 85 %-opaque calm fill
  (`--c-surface`) of the legend, the timeline and the toast, so Firefox now uses, in every
  palette, the 96 % fill the slabs already take in hybrid mode (any moderate-or-worse government
  alert).
  Checked with a high-contrast stripe pattern under the overlays in the day, dusk and night-red
  palettes, and in Firefox 157 (the stamp, no backdrop filter, the 96 % fill). The dock was also
  the containing block of its `position: fixed` toast because of the blur; on Firefox the toast
  now resolves against the viewport, as its coordinates assume. Chromium is unchanged. Idea
  ported from [@Aryeh95](https://github.com/Aryeh95)'s [Sweep](https://github.com/Aryeh95/Sweep)
  fork, commit [`c0e2ed4`](https://github.com/Aryeh95/Sweep/commit/c0e2ed443c900d55d1f6789be96774d80ce3a446).
- **The radar timeline no longer blanks between frames.** Each play or scrub step used to swap the
  single RainViewer `TileLayer`'s `url`, so Leaflet dropped and re-created every visible tile for
  the new frame. The map flashed empty between frames and storms popped in and out instead of
  moving, worst on wide viewports (the stutter logged in the ROADMAP on a 13.3" panel).
  `WeatherMap` now keeps several frames mounted as separate layers, so a step flips `opacity` onto
  a layer that has already loaded. `client/src/ui/radarFrameStack.js` picks the frames. While the
  timeline is closed, open but paused on "now", or on the Pi's MAX view, only the displayed frame
  is mounted, as before. While it plays or is parked off "now", the displayed frame and two frames
  on each side are mounted, in a fixed set of five layer slots. In playback and frame-by-frame
  scrubbing, each step lands on a frame loaded two steps earlier and hands the slot of the frame
  leaving the window to the one entering it: a hidden layer changes url, and no layer is created
  or destroyed (only opening or closing the window does). The network and tile work per step thus
  stay those of the old url swap (one frame, from the browser cache after the first pass). A first
  version created and destroyed one layer per step; on the Pi 3B it used about 20 points more CPU
  than the url swap during 4× playback. A headless-Chrome benchmark (800×480, 4×, 60 s, two runs
  per build) traced that to a second, forced layout per step (a new Leaflet layer reads
  `offsetWidth` when it creates its zoom level) and ~35 % more main-thread time. The number of
  mounted layers had no measurable effect (3 or 5). With the slots, the same benchmark measures
  the url swap's one layout per step, ~11 % more main-thread time, and ~9 % less renderer + GPU
  time overall. The first step off "now" and a jump (a tap on the track) still land on a frame
  that isn't loaded, as before, and mount up to five frames at once, the displayed one first. The
  fork this comes from mounts every frame. A fixed window was chosen because every mounted layer,
  hidden or not, fetches tiles on each pan, zoom or resize, and RainViewer rate-limits per public
  IP (500 requests/min, 300 in a burst, shared by the kiosks behind one router and their servers'
  radar analysis). The Pi 3B also has 1 GB. Leaflet never retries a failed tile while its layer
  stays mounted, so failed radar tiles are now held and retried (see the RainViewer rate-limit
  entry under Fixed). A pinch also skips the intermediate zoom levels (`updateWhenZooming:
  false`).

  Measured at 1024×640 (4 tiles per frame, 13 frames) at 4× speed:
  - always exactly 5 layers and one visible, and no layer created during steady playback;
  - the displayed frame fully loaded at every sample (240 with the first version, 393 with the
    slots);
  - a displayed frame whose 4 tiles were forced to 404 was whole again on its delayed retry,
    without moving (8.5 s with the first version's 5 s retry; a refused tile is now held for 65 s,
    see the rate-limit entry under Fixed);
  - a zoom with the window active creates 20 tiles (5 layers × 4), against 4 before.

  Also checked on the 7" priority-view scrubber (MIN); the ECCC radar source is untouched. New
  `test/radarFrameStack.test.js` (15 tests). Technique adapted from
  [@Aryeh95](https://github.com/Aryeh95)'s [Sweep](https://github.com/Aryeh95/Sweep) fork,
  commits [`7e27e15`](https://github.com/Aryeh95/Sweep/commit/7e27e1535814fc5b45e3838a860523b61de0434c)
  (frames mounted, playback flips opacity) and
  [`2b0d0d1`](https://github.com/Aryeh95/Sweep/commit/2b0d0d1decd78ad7deb3c0d345cc5a21f21d32a1)
  (frames loaded on play, not on opening the timeline).
- **The maximized AI-summary and forecast slabs no longer blur the radar they hide.** Both carried
  `backdrop-filter: blur(6px)` under a fully opaque `--c-bg` fill, so the blur never reached the
  screen; yet on the desktop layout, where the rail overlays the map, Chromium recomputed it on
  every frame of a pan, a zoom or a radar-loop step (Firefox already skipped it, see above). The
  AI slab kept its blur as a "safety net" in case `--c-bg` ever turned translucent, but through a
  translucent fill a blur only frosts the radar, it doesn't hide it. `test/opaqueBgToken.test.js`
  takes over that role: it pins every palette's `bg` to an opaque hex colour, and `--c-bg` to
  `palette.bg` with no hybrid-mode or stylesheet override. Checked in Chrome over a high-contrast
  stripe pattern in the map pane, with each palette's `bg`, on the desktop layout (1440 and
  1280 px) and the mobile one: moving the pattern under a maximized slab changes no pixel inside
  it, and turning the blur off changes only the anti-aliased rim of the slab's rounded corners
  and, by 1 to 9 levels out of 255, a few edge pixels of small rounded controls inside it, whereas
  the same test on the 85 % rest fill changes almost every pixel. Neither slab has a `position: fixed`
  descendant, so losing the containing block the filter created moves nothing.
- **Production builds no longer ship the CSS comments.** The stylesheets under `client/src`
  document themselves at length: about 225 KB of comments in 405 KB of CSS. style-loader embeds
  each one in `bundle.min.js` as a JS string, which Terser leaves alone, so every comment reached
  every kiosk (Pi 3B included) and every phone or PWA viewer, which downloaded it (the server
  sends the bundle uncompressed), parsed it and injected it. In production builds only, a small
  PostCSS step in `client/webpack.config.js` (`stripCssComments`) now removes the comment nodes,
  after `postcss-preset-env` has run, including autoprefixer's own pass, so a
  `/* autoprefixer: ignore next */` control comment would still be honoured.
  `bundle.min.js` drops from 1 950 399 to 1 725 237 bytes (−225 162, −11.5 %), and the CSS
  injected at boot from 522 322 to 306 540 characters. Nothing else changes. The source files and
  dev builds keep their comments, and a `/*! … */` block would be kept (there are none). No rule
  is reordered, merged or rewritten (no cssnano), so the doubled `.foo.foo` selectors and the
  cross-file order notes still hold. Checked against a build of `a41ec00`:
  - unminified, the JS outside the stylesheet strings is byte-identical (CSS-modules class names
    included), and each of the 49 stripped stylesheets equals its old text minus its comment
    nodes;
  - minified, the two bundles differ only by the stylesheet strings and some mangled variable
    names (Terser ranks short names by character frequency, strings included);
  - in the browser, the old and new bundles build the same CSSOM (56 sheets, 1 396 rules, same
    SHA-256), and the mobile (375×812), Pi (800×480) and desktop layouts render as before.

  Still shipped, about 12 KB in all: the comments of `styles/main.css`, `ui/reset.css` and
  `ui/fonts.css`, global stylesheets imported with an inline `!style-loader!css-loader!` request
  that bypasses the configured loaders (about 10.8 KB), and those of Leaflet's stylesheet (about
  1.2 KB). See ROADMAP.

### Fixed
- **On a phone, the maximized AI summary now hides the radar card.** On the mobile layout
  (< 800 px wide) the maximized AI-summary slab pins over the whole scroll column (z-index 5),
  but the radar card further down still showed through it: the map tiles, the zoom buttons, the
  card's maximize button and the attribution strip covered the summary text (seen in Chrome at
  375×812 and 390×844). The card was positioned without a z-index, so it formed no stacking
  context, and Leaflet's panes and controls (z-index 200 to 1000) competed directly with the
  slab. The card now sets `z-index: 0` so Leaflet's layers stay inside it, the same fix
  LayoutDesktop's `.mapArea` already carries. The maximized radar card keeps its z-index 10 and
  still covers the slabs. The maximized forecast slab ends above the card on today's layouts, so
  it was not affected, but it gets the same protection. Checked in the day, dusk and night-red
  palettes: the maximized radar (timeline, legend strip and sheet), the dock toast over the mini
  and maximized card, and the UV popover that opens over the card.
- **A wide kiosk playing the radar loop no longer locks every kiosk on the network out of
  RainViewer.** RainViewer limits tile requests per public IP (500 a minute, bursts of 300), and
  every kiosk behind the same router shares that budget with its server's radar analysis. At 4×
  each step loads a whole frame, 32 tiles on a 34" panel, so a first pass with a cold cache
  overruns the burst. A refused tile (429) is never cached, so every later loop pass and every
  retry requested it again and kept the IP over the limit for as long as the loop played. Measured
  behind such a router with Chrome at 3440×1440, cold cache, 4×: ~2 900 refused requests in a
  minute, RainViewer's own counter at 2 400-4 200 against 500, on the release and on the new frame
  slots alike. Radar frames now go through `WeatherMap/RadarTileLayer.js`, a Leaflet `TileLayer`
  whose tiles honour a shared cooldown (`client/src/ui/radarTileCooldown.js`): a URL that failed
  is not requested again for 65 s (longer than RainViewer's 60 s window) and the tile is retried
  when the hold ends, at most twice, instead of after 5 s and 30 s. Same test, 120 s of play: 116
  refusals, all in the first 15 s (the cold burst), the counter peaking at 469, the held tiles all
  loading on their retry a minute later, and no network request after that. A zoom to a cold
  level still bursts once (203 refusals) and then waits instead of hammering. An image error
  carries no status code, so a Wi-Fi blip now leaves its hole for a minute too.
  `@react-leaflet/core` (already installed with `react-leaflet`) is now a declared dependency.
  New `test/radarTileCooldown.test.js` (6 tests).
- **Leaving the fullscreen radar no longer leaves the map off-centre on a slow Pi.** Leaflet
  caches the map's size and uses it for every pan and for the recenter button. `MapResizer`
  re-read it 50 ms and 250 ms after a layout flag changed, but a CSS transition only gets its
  start time at the next rendered frame. On a Pi 3B, leaving the fullscreen radar scrubber (MIN)
  for the split view (MID) could land both reads before the 200 ms grid transition had run:
  Leaflet kept the fullscreen width while the map had shrunk to its column,
  so the map's centre sat to the right of the visible centre and the recenter button kept it
  there. Reproduced in Chrome with the CPU throttled ×20 and the timeline playing, on the current
  release (Leaflet 798 px
  wide for a 468 px map, the marker 166 px right of centre after recentering). A
  `ResizeObserver` on the map container now calls `invalidateSize` on every real size change,
  the last frame of a transition included; the same run keeps Leaflet at 468 px and the marker
  centred. Also checked: the Pi MAX thumbnail, the desktop radar focus toggle and the mobile
  card maximize. Reported on the Pi 3B bench.
- **Dock toasts sit right above the tapped button again on the 7" and 10.1" kiosks.** The dock
  carried `backdrop-filter: blur(8px)`, which made it the containing block of the toast that
  `ControlButtons` shows on every tap. The toast is `position: fixed` and its `left` / `bottom`
  are computed in viewport coordinates, so on LayoutPi, where the dock is inset 10 px from the
  screen edges, the toast landed 11 px right of and 11 px above the button (1 px on the
  desktop layout). The blur itself did nothing: the dock never sits over the map, whatever the
  layout (Pi in all six rail states, desktop with or without radar focus, mobile), so it only
  blurred the flat page background, and it still cost a backdrop pass. The only exception is
  mobile pull-to-refresh, which slides the radar card under the dock for the length of the
  gesture. It is gone, in every browser. The toast is now centred on the button, 8 px above it,
  at device scale factors 1, 1.15 and 2, and it stays above the map, the dock keeping its
  `z-index: 1100` on the Pi and mobile layouts. The dock is no longer the toast's backdrop
  root either, so on Chromium the toast's own frosted fill now blurs the radar behind it.
  Firefox already had no blur, since the opt-out above.
- **The brightness slider no longer goes dead on a kiosk that kept the EDATEC DDC tool after
  its ED monitor was removed.** `brightnessCtrl` tries the `ed-ddc-server` backend first and
  took it whenever `ed-ddc-server brightness read` exited 0 — but with no DDC/CI monitor
  attached, `ed-ddcci-mib-tool` 1.20250604.1 prints `Backlight: []` and still exits 0. The DDC
  backend was picked with nothing behind it, every read failed, and `/api/brightness` answered
  `{"available": false}` while the panel's real sysfs backlight went unused. Seen on the Pi 3B
  bench after its ED HDMI monitor was swapped back for the official 7" DSI touchscreen.
  Detection now requires a parseable `Backlight: [N]` value; kiosks with a working ED monitor
  (three of the fleet's kiosks all answer `[N]`) keep the DDC backend.
- **The 7" radar legend no longer shows its full card over the open radar scrubber.** Since the
  v3.3 priority views, the 7" opens the scrubber only on the fullscreen radar (MIN), through
  the dock's timeline button and an in-memory flag; that button no longer touches the persisted
  `radarTimelineVisible` preference. `WeatherMap` still picked the legend card or its "(i)
  Légende" chip from that preference. A kiosk that had saved it off showed the full card
  stacked above the open scrubber, the overlap the chip exists to prevent, and the full card on
  the glance; kiosks on the default saw the chip, even on a fullscreen radar with no scrubber.
  On short screens (≤ 520 px tall) the chip now shows whenever the timeline bar is on screen
  (the condition that already re-anchors the legend above the bar) and on the glance's narrow
  map, where the full card (~190 px tall with the nearby-alerts section, ~215 px at font size
  L, on a ~470 × 390 px map) covered half the radar's height and part of the analysis rings.
  The fullscreen radar without the scrubber shows the full card. Desktop, mobile and the taller
  Pi panels are unchanged. Found by reading the code; reproduced at 800×480 with the preference
  on and off.
- **`install.sh` now offers Brave as a kiosk browser.** The installer's list of browsers to
  detect and offer (`KNOWN_BROWSERS`) never included `brave-browser`, although its own family
  classifier and `start-server` have handled Brave since the browser-choice release (2026-04)
  and the readme and CLAUDE.md said it was offered. Brave never appeared in the menu, and on a
  Brave-only machine the installer printed "No supported browser found" and turned kiosk mode
  off. Brave is now offered (after Chrome, before Edge), named in that message, and gets the
  "(system default)" marker: its `.desktop` file launches `brave-browser-stable`, now reported
  as the `brave-browser` name `start-server` knows. New `test/kioskBrowserLists.test.js` checks
  the offered, classified and lock-cleanup lists against each other.
- **A `PATCH /setting` that creates `settings.json` now validates its value like every other
  write.** When the file did not exist yet, `setSetting` wrote `{ [key]: val }` as received and
  skipped `sanitizeValue`. So the PATCH that created the file on a fresh install could store an
  unvalidated `favorites` list (extra properties, unrounded coordinates, more than seven
  entries, even a non-array), contrary to `docs/api.md`. Creating the file is now patching an
  empty object: both branches build what they store through one helper, and the new file is
  still `0600` from birth. Every other key is stored exactly as before. New tests drive
  `setSetting` and `replaceSettings` against a temp `settings.json` through a test-only path
  seam (`__test.setSettingsPathForTest`). Found by reading the code.
- **The Sense HAT daemons now log which government alert they are pulsing for, instead of
  `event=None`.** `GET /api/sensehat` built `alert.event` from `top.event`, but the normalised
  NWS and ECCC alerts have no `event` property (they carry `eventType` plus `title_en` /
  `title_fr`), so the field was always undefined and dropped from the JSON, contrary to
  `docs/api.md`. It now carries the alert's short English title (`title_en`): the CAP `event`
  for NWS ("Tornado Warning"), the capitalised `alert_name_en` for ECCC ("Rainfall warning")
  rather than its terse `alert_code` (`RFW`), falling back to `eventType`. LED rendering is
  unchanged (both daemons key their transitions on `tier`). Pinned for both sources by
  `test/sensehatAlert.test.js`, which runs each source's real normaliser.
- **The Debug panel's "Recent service calls" list now shows every upstream service, failing ones
  first.** The list rendered only the first 10 entries of the `/api/debug` `services` map, while
  the server pre-registers 19 services at startup (`registerKnownServices`) so each one has a row
  even before its first call. In registration order, Homebridge, ECCC AQHI, both MELCC sources,
  AirNow, OpenAQ, the NWS and ECCC alert feeds and Open-Meteo pollen were always cut off, even
  while failing. The list is now uncapped, with 5xx then 4xx rows on top and the rest in the
  server's order (`orderServicesForDisplay`). `test/debugServicesList.test.js` runs the shipped
  helper against the real server registry, and `docs/kpi-definitions.md` now documents the list.
- **Pressing Esc while renaming a saved place now cancels only the rename — the Places panel
  stays open in Edit mode.** The keystroke that cancelled the rename also bubbled to the popover
  shell's document-level Esc listener, which closed the whole panel and dropped Edit mode. The
  rename field now marks Esc as handled (`preventDefault()`), and `DetailsPopover` skips an Esc
  that a descendant has handled. A second Esc closes the panel as before; other popovers are unaffected.
- **"↺ back to automatic" is now offered when your starting location is one of your saved
  places.** ↺ only appeared on the ⌂ pseudo-row, which is hidden as soon as a saved place carries the
  house badge (promoted with ⌂, or pinned with ★). A manual home like that could only be undone
  from Settings or by deleting the place. In Edit mode the badged row now reads `↺ ✎ ✕` while a manual
  default is stored: ↺ takes the slot of a ⌂ that would do nothing there, so the row keeps three
  44 px actions, and no new strings were needed. Places guides (EN/FR/ES) and
  `docs/favorite-locations-design.md` updated.
- **A Pi with no Anthropic key now hides the IA dock button and shows the subdued "AI off"
  radar rings from boot.** The client only learned that no key was configured from a 503 on
  `/api/weather-summary`. On `LayoutPi` the only caller is the AI view, which mounts when the
  user opens it. Until then a keyless Pi kept the IA button (tap → "Generating summary…" →
  "AI summary unavailable") and full-contrast rings. AppContext now reads availability from
  the `GET /settings` it already makes at startup (`isAnthropicKeyConfigured`: a missing,
  empty or `"key"`-placeholder key, the server's 503 rule). No extra request, no Anthropic
  call. The 503 stays the fallback for a remote client, whose masked settings can't reveal
  the placeholder. Desktop / mobile look the same but no longer send a 503 request at boot.
  Saving a key in Settings now brings the AI surfaces back without a reload.
  `test/aiAvailability.test.js` checks that the client rule matches the server's 503 test and
  that AppContext applies it.
- **The Settings panel's "Trust this Pi on this device" block no longer opens GitHub inside the
  kiosk.** Its "Read the guide ↗" was a raw `<a target="_blank">` to the per-platform
  certificate guide on GitHub, which is exactly what the kiosk rule forbids: kiosk Chromium has
  no address bar or Back button, so a tap left the kiosk stuck on GitHub. The guide
  (`docs/pwa-trust-cert_{en,fr,es}.md`, in the viewer's UI language) is now a QR code beside the
  block's text, captioned "Scan to read the guide" and drawn by the shared `ambient/QrCode`
  wrapper. Phones and computers that open Settings over the network also get the **Read the
  guide ↗** link back, next to **Download cert**, since a phone can't scan its own screen and a
  remote browser has its own Back button. The link renders only when `isLocal === false`:
  `isLocal` starts `true` and is set only by the socket-peer check in `GET /api/is-local`, so the
  kiosk (which always loads `localhost`, even if that call fails) and SSH-tunnel viewers keep the
  QR only. This exception to the QR-only rule is codified in `CLAUDE.md`; the same-origin
  "Download cert" link is unchanged, and the three trust-cert guides and
  `docs/ui-layout_{en,fr}.md` describe the QR and the remote-only link.
- **On a Brave or Edge kiosk, Settings now offers "Relaunch kiosk to apply" only when a
  relaunch would change the display scale.** `GET /api/display-scale` found the running kiosk
  by looking for "chrom" on a `--kiosk` command line. Brave (`/opt/brave.com/brave/brave`) and
  Edge (`/opt/microsoft/msedge/msedge`) never matched, so `applied` stayed `null` and the
  button showed even when the selected scale was already in effect. The kiosk is now identified
  by its executable for every Chromium-family browser `start-server` launches. Crashpad and
  renderer helpers, non-kiosk windows and shell lines that merely mention `--kiosk` are ignored.
  A repeated `--force-device-scale-factor` is read the way Chromium reads it (the last one wins).
  A Firefox kiosk still reports `null` on purpose: its scale is a profile pref that the process
  list can't show. New `test/displayScaleApplied.test.js`.
- **The Debug panel's CSV export now carries the client KPIs and the real cache coordinates, and
  no longer writes 1970 dates.** A service not yet called exported its LAST CALL as the Unix
  epoch (`new Date(null)`); that cell, like every other unset date, is now empty. The CACHE
  section split `type:fieldsHash:lat:lon` keys as `type:lat:lon`, so LAT held the field hash;
  each key shape is now split into TYPE / VARIANT / LAT / LON. Page Load and FPS always read
  "N/A" because the panel passed no client metrics: Export CSV now samples FPS for 1 s, then
  records page load, JS heap, screen size and API calls, whether or not the Client section is
  open. New `test/exportDebugCsv.test.js`.
- **A brief weather-data gap no longer hides the AI summary on a Pi that has an Anthropic key.**
  `/api/weather-summary` answered 503 both for "no Anthropic key" and for "nothing to
  summarise" (Tomorrow.io failing with cold caches and no radar block), and both clients read
  any 503 as "no key". The IA button and the inline slab disappeared and the radar rings dimmed
  until a reload or a Settings save. The no-data case now answers 502 with
  `reason: "no-weather-data"`: the summary on screen stays and the next poll retries. Only the
  503, now `reason: "no-key"`, hides the feature. Remote clients also learn at boot that a key
  is missing: the masked `GET /settings` reports an `anthropicApiKey` still at the `"key"`
  placeholder as `false` (the same rule as that 503) instead of `true`.
- **The Open-Meteo comparison endpoint now answers in the units of the Tomorrow.io data it is
  compared against.** `GET /api/weather/openmeteo` never set `wind_speed_unit`, so `windSpeed`
  came back in Open-Meteo's default km/h, 3.6× too high against Tomorrow.io's m/s. The current
  `precipitationIntensity` was the amount that fell in the last 15 minutes rather than mm/h,
  about 4× too low. The adapter now requests m/s and scales the amount to mm/h, so
  `tools/compare-weather.js` compares like units. The "Open-Meteo is windier" findings in
  `docs/open-meteo-plan-b.md` came from the unit mismatch and are withdrawn. The kiosk UI never
  used this endpoint.
- **QR codes now have an accessible name, so a screen reader announces them instead of an
  unnamed image.** `ambient/QrCode` put its `title` on the wrapper `<div>` (a tooltip, not a
  reliable accessible name) and never passed it to `QRCodeSVG`, so its `<svg role="img">` had
  no name. The title now renders as the SVG's `<title>`, which is both the accessible name and
  the same hover tooltip. This applies to the gov-alert QR (detail slab, Pi alert view) and the
  Settings trust-cert guide QR. Nothing changes on screen.
- **`uninstall.sh` now offers to remove the private root CA key and `settings.json.bak`, and the
  kiosk relaunch clears the lock of the browser actually configured.** Neither prompt covered
  `server/ca-key.pem` (with `ca-cert.pem`, `ca-cert.srl` and the `*.bak` pair the custom-cert guide
  sets aside) or the key backup; both now do, still kept by default, and `detect-display-scale.sh`
  and `kiosk.log` are removed too. `relaunch-kiosk.sh` cleared only `~/.config/chromium`, live lock
  or not; it now reads `browser.conf`, skips Firefox and leaves a live process's lock alone. The
  install, toggle and hardening scripts no longer misstate certificate, `DEBUG` and firewall facts;
  snap-packaged Brave is documented as unsupported.

### Documentation
- **A `☑` in the localization glossary now stays on the exact wording it validated.**
  `tools/gen-localization-glossary.js` carried a validation mark forward on the locale key, or
  on an inline `lbl()` row's EN string alone, and never compared FR or ES. Once rows were
  validated, a mark would have leaked to every row sharing the EN text whatever its FR/ES (a
  tick on `controls.groupDisplay`, ES "Visualización", also ticked the two SettingsPanel
  "Display" rows whose ES is "Pantalla"), outlived a reworded FR or ES, and been lost on a key
  rename: in a sandbox, 5 seeded ticks came out as 13. A mark is now kept only while its row
  shows the same EN, FR and ES, matched on the key for a locale row and on the panel for an
  inline row (identical rows of one panel share a mark). Rewording any of the three puts the
  row back to `☐`; a mark whose row is gone (a renamed key, a string moved to the other panel
  or migrated to a locale key) follows its unchanged wording to the new row, never to a row
  already listed. Each regeneration prints the marks it moved or dropped, and any box it can't
  read as a tick (the `☑️` an emoji picker inserts counts as `☑`) instead of losing it silently.
  The round trip is now a test, `test/localizationGlossary.test.js`, along with the three
  failures and the comment blanking of the `lbl()` scan. Also fixed: a key missing from `fr.json` or `es.json` crashed
  the generator with a `TypeError` instead of producing the coverage-gap table. No row had been
  validated yet, so no mark needed migrating. Documentation tooling only; nothing a Pi runs
  changes.
- **`npm test` now fails when `docs/localization-glossary.md` is stale.** Nothing ran
  `node tools/gen-localization-glossary.js --check`, so the file sat stale for seven weeks before
  `75da230` regenerated it. A drift test in `test/localizationGlossary.test.js` makes the same
  comparison, locally and in CI, without a new workflow step, and a stale file now names its first
  differing line. Both ignore the `:<line>` refs of the inline `lbl()` tables, which shift with
  almost every `SettingsPanel` / `DebugPanel` edit: a change that only moves code no longer needs a
  regeneration, and the refs catch up at the next one.
- **Glossary cells double backslashes before escaping pipes.** With pipes escaped alone, a string
  containing `\|` was written `\\|`, which GitHub displays as `|`, and a backslash before other
  punctuation (`\%`) vanished too (checked against GitHub's GFM renderer). Every backslash now
  shows as typed. No current string contains one, so the generated glossary is unchanged.

## [3.3.0] - 2026-10-08

### Fixed (post-stamp, folded in before tagging)
- **An ECCC alert whose area arrives as a GeoJSON `GeometryCollection` now matches the point it covers.** `eccc.js` hands each alert's raw geometry to `_shared.pointInPolygon`, which understood only `Polygon` / `MultiPolygon` and silently answered "outside" for anything else — and for ECCC that test *is* the detection, so such an alert would have produced no banner, no map overlay and nothing on the Sense HAT, with no error anywhere. The nearby-alerts radius test (`circleIntersectsPolygon`) had the same blind spot. Latent, never observed: ECCC serves plain polygons today, but its targeted thunderstorm / tornado warning polygons (launched 2026-08-12) "can be split and merged", and NWS already hit the identical hole in June (the Houston Flood Watch, zone `TXZ213` served as a `GeometryCollection`). Found by the 2026-10-07 read-only audit. The flattening now lives once, in `_shared.js` (`polygonsOf`): `Polygon` / `MultiPolygon` contribute their polygons, a `GeometryCollection` is flattened recursively, and points and lines contribute nothing — a line through the location still covers no area. `pointInPolygon`, the radius test's ring extraction and `mergeAsMultiPolygon` (moved from `nwsZones.js`, which re-exports it) all build on it, so ECCC and NWS share one implementation. ECCC also normalises the geometry it serves: a `GeometryCollection` reaches the client as a `MultiPolygon` of its polygonal members, the treatment NWS zones already get, because the client's map-tap test only knows polygonal shapes. NWS behaviour and plain `Polygon` / `MultiPolygon` alerts are unchanged — the existing zone tests pass untouched, and the merge and the point / radius tests give identical results before and after on 40,000 fuzzed inputs. A polygon with no coordinates now reads as "covers nothing" instead of throwing a `TypeError` out of the alert scan. 13 new regression tests in `test/geometryCollection.test.js` (10 fail on the old code); suite 637/637. Server-side fix: the one client edit is a comment, and a rebuild leaves `dist/` byte-identical.
- **The AI summary is reachable again on the 10.1" Pi panels.** Since the June 2026 Pi layout
  overhaul (`622965a`), neither Pi rail carries the Claude summary inline; the only way to read
  it is the full-rail AI view, and the dock's IA (sparkle) button opened that view only in the
  v3.3 priority model, which is gated on a CSS viewport ≤ 540 px tall. Every taller Pi-layout
  screen — the 10.1" kiosks (1280×800 at display scale 1.25 = CSS 1024×640, or an unscaled
  1024×600) — sat outside that gate and had no AI section at all: the IA button was hidden, or,
  on a `DEBUG=true` kiosk, replaced by the debug-only "hide the inline section" toggle, which hid
  nothing. The IA button now opens the AI view on every Pi panel
  (`ControlButtons` on `inPiDock`; `LayoutPi` mounts the AI host whenever `piLayoutState` is
  `"ai"`); the v3.2 stacked rail itself is unchanged, and the summary is still fetched only when
  the view opens. Found on a remote kiosk while canarying the Haiku 5.5 switch, where the kiosk had
  made no AI request since 2026-10-03; the threshold question (extend the v3.3 priority views to
  1024×640 panels?) stays open.
- **The AI view's radar section now opens with a capital letter.** Claude writes the radar
  paragraph as `Analyse radar : les précipitations…` — lower case after the colon, correct inline
  — and the AI view strips that label because the section already carries an "Analyse radar"
  heading, which left the body opening in lower case. `AiView` now upper-cases the first letter
  of the stripped body (`capitalizeFirst`); the calm-day template's radar line gets the same fix.

### Added
- **`design-system/` — the Ambient Layers design system as a Claude Design bundle.** Source of
  the three DesignSync pushes (2026-09-10) that seeded the maintainer's "Design System" project on
  claude.ai/design: the four palettes transposed from `ui/tokens.js` as `[data-theme]` themes plus
  the `data-hybrid` alert escalation, the Geist face contract, radar/map and layout tokens, nine
  foundation cards, seven component specimens copied from the production stylesheets, React ports
  of the five true primitives and five screen anatomies at real pixel size (Pi 800×480 MIN / MID /
  MAX, desktop 1280, mobile portrait). `readme.md` carries the kiosk/touch and alert rule-sets so a
  mockup can no longer invent an option the code does not have — the codebase wins on conflict.
  Maintainer tooling only, nothing runs on a Pi.

### Changed
- **The AI summary now runs on Claude Haiku 5.5** (`claude-haiku-5-5`, was
  `claude-haiku-4-5-20251001`) — and it was not a one-string swap. **Request**
  (`buildClaudeRequest`): `temperature: 0` is gone (any value but 1 is a 400 on 5.5, as are a
  non-default `top_p`, any `top_k`, prefill and a `fallbacks` model list); adaptive thinking is
  sent explicitly so a default change can't move the bill, at `effort: "low"` (the 5.5 default is
  `medium`); the caps rise to **3072 with radar / 1024 without** (were 400/150) because the 5.5
  tokenizer counts the same text as ~30 % more tokens *and* thinking shares the cap — 400 would
  hold ~308 tokens of 4.5-equivalent text, back near the 280 cap behind the May 2026 French
  truncation; the radar cap went from 2048 to 3072 after an end-to-end extended-radius call over
  real precipitation used 1260 output tokens, 1012 of them thinking (62 % of 2048). **Reply**
  (`classifyClaudeReply`): text is read by block type, since a reply can
  open with thinking blocks (the old `content[0].text` would throw). A refusal
  (`stop_reason: "refusal"`, still HTTP 200, no server-side fallback on 5.5) or a text-less reply
  returns **502, never cached** — the next poll retries and the last summary stays on screen —
  with service status 422 / 502, never 503 (clients read 503 as "no key" and hide the feature).
  A reply cut at `max_tokens` is still served but cached 5 min (`TRUNCATED_SUMMARY_TTL`), not 15.
  **Observability:** every answered call's service comment carries `in=… out=… think=…`, radar
  snapshots gain `stopReason` / `usage` (sources `claude-refusal` / `claude-empty` for unusable
  replies), API errors keep the API's real reason, and the quota counter ticks right after the
  billed call, so refusal/empty calls now count.
  **Cost:** $0.10 / $0.50 per MTok in/out for prompts up to 100K tokens (was $1 / $5); a live
  smoke test (6 calls, en/fr/es) measured ≈ $0.0006–0.0008 per call with radar and ≈ $0.00013
  without, roughly 0.25–0.3× the 4.5 per-call cost (an estimate, not a side-by-side run) —
  re-baseline the Console cost dashboard. **Latency:** radar calls now take ~4–5 s (~650–750
  thinking tokens on the ETA reasoning, ~1000 on a busy extended-radius ring); no-radar
  calls skip thinking and stay ~1 s. Prompt text unchanged pending a 5.5-only A/B.
  **Canary** (two kiosks, ~16 h): every call `end_turn`, no refusal / empty /
  truncated reply; largest output 1694 tokens (1401 thinking), 55 % of the 3072 cap. **Rollback =
  revert the whole commit** (Haiku 4.5 rejects `effort` with a 400). Docs corrected:
  the model-upgrade runbook in `docs/ai-summary.md`, the stale 280-token cap in
  `architecture.md`, and the ROADMAP prompt-caching minimum (4096 tokens on Haiku 4.5 and 512 on
  Haiku 5.5, not the 1024 it quoted); `docs/api.md` now spells out the endpoint's error contract,
  new 502 included. 21 new tests in `test/aiSummaryClaudeReply.test.js` lock the request shape,
  the reply classification and the radar label AiView parses (suite 603 → 624).
- **Pinning the kiosk's own default location no longer costs a favorite slot** — the list
  holds **7 places when one of them is the default, 6 otherwise**. The cap was always really
  a *row* budget: the Places popover fits 7 rows, and the `⌂` home pseudo-row occupies one
  exactly when no favorite sits on the home coordinates. So `rows = favorites.length + (home
  pinned ? 0 : 1) ≤ 7`, and pinning home is **row-neutral** — the stored row replaces the
  pseudo-row it suppresses. The flat cap of 6 charged a slot for a place the popover had been
  showing for free, which is what a user hit after pinning their IP-derived home. Measured on
  a 480 px panel: 7 favorites with home pinned is **424 px** of content against the 440 px
  budget — 9 px *shorter* than the ⌂ + 6 case already shipping. Quota agrees, and this is why
  a flat 6→7 stays rejected: the conditional seventh can only ever be the home location, where
  the kiosk boots and where Recenter returns, so its weather is effectively always cached.
  One honest cost: holding 7 favorites and then moving the default to a place that is none of
  them brings the pseudo-row back above 7 rows, and the popover scrolls ~39 px — gracefully,
  nothing clips. The server bound rises to 7 as a pure resource ceiling; it cannot evaluate
  "is home pinned" (that depends on `browserGeo`, which blends `settings.json` with the
  IP-geolocation cache) and does not try.
- **Renaming a favorite is no longer gated on a non-touch device** — it is offered on every
  local client, and the input now states its Enter/Esc contract on a visible line instead of
  a `title` tooltip. The old gate (`navigator.maxTouchPoints === 0`) answered *"is a toucher
  present"*, not *"can the user type"*, and **the web platform cannot answer the second
  question** (`navigator.keyboard` reports layout, not presence) — so every candidate
  replacement was another proxy that would eventually be wrong on hardware nobody has bought
  yet. Two were considered and dropped: `(any-hover: hover) and (any-pointer: fine)`, which
  fixes a touch laptop with a trackpad but *not* a touchscreen with a keyboard and no mouse
  (a keyboard adds no pointer); and a `keyboardSeen` flag set by the first real `keydown`,
  sound but revealing the affordance only after an invisible precondition.
  **What the field showed:** the gate's real failure was a kiosk whose HDMI monitor is also
  a touch panel (`ILITEK ILITEK-TP` on USB) with a wired keyboard attached — rename hidden,
  keyboard right there. Meanwhile the report that started the review was never about the
  gate: the home row had no rename affordance on *any* device until the pin action shipped.
  **Why it is safe:** on a keyboard-less kiosk the field cannot be filled, and blurring it
  commits nothing — the draft still equals the current label, so the write no-ops (verified,
  not assumed). Reaching it takes a deliberate tap into Edit mode, which retires the original
  objection: it guarded against a stray-tap risk Edit mode had already eliminated. Tooltips
  never fire on a touchscreen, so moving the Enter/Esc hint inline finally shows the keyboard
  contract to the client that most needs it. The hook's `canRename` and its `isLocal` option
  are gone, along with a leftover `zoom` branch in `pin()` that the schema no longer carries.

### Added
- **The Places home row carries a `↺` "reset to automatic" action** (Edit mode, localhost
  only, shown *only* when a manual override is actually stored — otherwise the default is
  already IP-derived and there is nothing to undo). One tap clears `startingLat` /
  `startingLon` and re-derives the position from IP geolocation immediately: no Settings
  trip, no reload, no reboot. It writes the same empty pair the Settings panel's "Auto"
  buttons write, so there is one storage contract rather than two.
  **Why it was needed:** deleting a favorite deliberately does *not* clear the default
  (silently discarding a chosen setting is worse than leaving it), so with every favorite
  removed the kiosk kept booting at a place nothing on screen explained, and recovering
  meant knowing to go to Settings → Latitude/Longitude → Auto → save → reload.
  **Why an affordance and not a prompt after deletion:** a prompt pushes *one* outcome when
  two are equally legitimate — reset to automatic, or promote a different favorite (the `⌂`
  action already on every row). Putting the reset where "home" is displayed leaves the user
  choosing between affordances rather than answering a leading question.

### Fixed
- **Resetting the default location to "Auto" now applies without a reload.** Clearing the
  Latitude/Longitude override wrote the empty values to `settings.json` but left the running
  client pointing at the coordinates just removed — Recenter and the Places home row kept
  going to the old place until the page reloaded, which is why returning to automatic
  geolocation appeared to require restarting the Pi (it never did; a browser reload always
  sufficed, and now not even that). Cause was a missed branch: the block that keeps
  `browserGeo` in step with a newly saved default is guarded by
  `Number.isFinite(parseFloat(lat))`, and an empty field parses to `NaN`, so the "cleared the
  override" case — equally a change of default — skipped it entirely. Both branches are now
  symmetric, sharing one helper with the new home-row reset above.

### Changed
- **Selecting a favorite no longer changes the map zoom** — and the per-favorite `zoom`
  field is removed from the schema. Reversal of the LLD's Q1 after one evening of real use,
  for two independent reasons. **Usability:** the zoom at pin time is an artefact of the
  *pinning* gesture — you zoom **in** to place the pin precisely — not a statement about how
  you want to view the place later; restoring it fought the user, who picks a working scale
  and jumps between places at that scale. **Correctness:** applying a zoom right after a pan
  visibly drifted the marker on the layouts where the rail overlays the map.
  `panWithRailOffset` deliberately puts the map's true centre north-east of the marker by a
  fixed *pixel* amount, so the marker lands at the visual centre of the uncovered area — but
  `map.setZoom` holds that true centre while pixels-per-degree changes underneath it, so the
  marker slid by an amount depending on the zoom you started from, and "recenter" was the
  only way back. (`ZoomAnchorOffset` patches `zoomIn`/`zoomOut` to `setZoomAround` the
  non-rail centre; it does not patch `setZoom`, so this path bypassed the correction.)
  Favorites stored with a zoom during the 3.2.x window shed the field on the next write —
  the sanitizer rebuilds entries rather than filtering them, so no migration is needed.

### Fixed (Places popover height, follow-up)
- **The Places popover no longer collapses to a sliver when opened from the dock.** The
  `fitViewport` height shipped in the same release derived its budget from the popover's
  own `top` — but the dock sits at the bottom edge, so `innerHeight - top` is negative
  there: the height collapsed to its 120 px floor, the vertical clamp lifted the popover by
  exactly that (small) height, and the recomputed budget landed on the same floor again —
  a stable fixed point at the minimum size, with the list clipped. (The pre-`fitViewport`
  formula escaped this only by accident: it produced a *negative* `max-height`, invalid CSS
  and therefore ignored, so the content still measured at its natural height.) The budget is
  now independent of `top` — the whole viewport minus both margins minus the content-box
  chrome — which is correct precisely because the clamp is free to float the popover away
  from its trigger. Verified in-browser at both sizes: at 1280×800 the full list renders
  8 px above the bottom edge; at 800×480 the 7-row worst case (home row + 6 favorites) fits
  in 457 px under `maxHeight: 440`, no scrolling, footer fully visible.

### Fixed (favorites field feedback, 2026-08)
- **Rural auto-labels fall back to the county.** A point with no mapped settlement (no
  city/town/village in the reverse geocode) used to auto-label with the bare region — the
  "Texas" default pin reported in issue 319. `placeLabelFromAddress` now substitutes the
  county (`county`/`state_district`) for a missing locality, yielding "Henderson County,
  Texas"-style labels; it never joins a county to an existing locality. Applies to the pin
  auto-label, the Places home row (self-heals on the next reload — the home label is
  re-captured every boot) and any future consumer of the shared helper. Stored favorites
  keep the label they were pinned with, by design — rename to update them.
- **A favorite's zoom is now actually captured at pin time — and applied without side
  effects.** The optional per-favorite `zoom` field (LLD §12 Q1) was plumbed end-to-end in
  3.2.0 but never set: the pin action didn't pass it, so no favorite could ever acquire one.
  Pinning now freezes the current map zoom into the entry, and selecting a favorite applies
  a stored zoom **transiently** (`setZoomToLevel`) instead of via `saveDefaultMapZoom`,
  which would also have silently rewritten the kiosk's persisted starting-zoom preference
  on every jump — a latent clobber that activating the capture would have armed.
- **The Places popover drops its transient state on close.** It was mounted permanently, so
  edit mode, an armed two-tap Remove, a half-open rename draft and the save-error text all
  survived close/reopen — reopening could show an armed "Remove?" the user never asked for,
  or an Edit mode where every row reads as inert on the kiosk (the in-code comment claiming
  unmount-on-close described a render site that didn't exist). The popover (and the
  location-details popover, whose pin-failure text had the same leak) is now mounted only
  while open, so every close path resets it by construction. Also removed a dead
  `--c-surface-hybrid` fallback that could never resolve inside the portal's CSS-variable
  whitelist.

### Added (favorites field feedback, 2026-08)
- **Debug panel: "Input environment" section** (Client bucket) — one snapshot per open of
  `maxTouchPoints` and the `pointer` / `hover` / `any-pointer` / `any-hover` media queries,
  with multi-device values listed ("fine+coarse"). Measures the kiosk's real input stack —
  including whether an RPi Connect session or an attached mouse exposes a fine pointer —
  before any UI gate (first candidate: the favorites rename gate) is keyed on these values.
- **The Places home row is pinnable — which makes the default location renamable.** In Edit
  mode the `⌂` home row now carries a ★ action (localhost-only, disabled with the
  "list full" hint at the cap): one tap converts the default position into a stored
  favorite — the pseudo-row suppresses itself, the `⌂` badge migrates, and the stored row
  gains the existing rename/remove affordances. This answers the first field report
  (issue 319: an unrenamable "Texas" default). The stored home favorite is always
  **displayed first** (storage order unchanged), and the Edit toggle now renders when the
  home row is the only content — previously, with zero favorites, Edit was unreachable and
  so was any path to renaming the default. The rename input also gained its designed
  Enter/Esc tooltip (`favorites.renameHint`, now wired), and the dead `favorites.isDefault`
  key was removed from all three locales.

### Fixed (Places popover height, 2026-08)
- **7 rows no longer clip: the Places popover fits itself to the viewport.** The popover
  portals outside the rail (so font-size zoom never applied to it) and inherited the
  `DetailsPopover` shell's fixed 420 px portal cap — under which the worst case shipped in
  3.2.0 (home row + 6 favorites, ~433 px) clipped the Edit/Done footer by 13 px on every
  screen; reproduced and confirmed on the 7" kiosk, 2026-08-16. New scoped `fitViewport`
  opt-out on the shell (this popover only — content bounded by the 6-favorite cap):
  viewport-derived ceiling, 440 px of content on a 480 px-tall panel, explicit content-box
  chrome budget. Every state up to 7 rows now renders without scrolling; the cap stays at
  6 favorites because an 8th row geometrically cannot fit 44 px touch targets on the
  fleet's 480 px screens (measured; LLD §4 amendment).

### Documentation

- **README screenshot gallery rebuilt on v3.** Fifteen captures replacing the single v2-era
  desktop PNG: the three layouts (desktop, Pi 7" 800x480, Pi 10" 1024x600, phone), the dusk
  and `nightRed` palettes, and close-ups of the gov-alert detail, the alert QR, the
  nearby-alert polygon overlay, the radar timeline, the maximized forecast, the Places
  popover and its edit mode, Settings, and the debug panel's services bucket. Every frame is
  the **same location at the same hour** -- Mont Belvieu, TX, under an NWS Tropical Storm
  Warning with intensity-5 echoes inside the 30 mi ring -- so the layouts compare against
  each other rather than against different weather. Captured through the app itself at exact
  viewports (headless Chrome over CDP, a real map tap for the position), EN / imperial / 12 h.
  WebP: the whole set is 2.3 MB against 2.1 MB for the one PNG it replaces. The debug frame
  deliberately shows the *services* bucket only -- the server bucket prints the host name and
  the machine's LAN addresses and must never be published.

### Changed (dependency maintenance, 2026-09)
- **Dependency maintenance (non-security), 2026-09.** Routine Dependabot bumps with no behaviour change, taken as three grouped PRs: **server** — `@anthropic-ai/sdk` 0.120.0 → 0.122.0, `axios` 1.19.0 → 1.20.0, `express-rate-limit` 8.6.2 → 8.7.0 (PR #348); **client prod** — `axios` 1.19.0 → 1.20.0 (PR #350); **client dev-tree** — `webpack` 5.109.2 → 5.110.2, `webpack-cli` 7.2.2 → 7.2.3, `css-loader` 7.1.4 → 7.1.5, `postcss-preset-env` 11.4.0 → 11.5.0, `eslint-plugin-jsdoc` 64.2.1 → 64.3.2 (PR #349). Each package was checked against its own silent-failure mode rather than trusted on a green CI: the two SDK minors are Organization-API / beta-namespace / webhook surface, and the single call site (`new Anthropic({apiKey, maxRetries, timeout})` + `messages.create` in `aiSummaryCtrl`) was exercised against the installed 0.122.0 — the constructor still accepts *and retains* `maxRetries` / `timeout`; `express-rate-limit` 8.7.0 only adds an optional `retryAfter` option (`ipKeyGenerator`, which `rateLimitKey.js` feeds the socket peer, is untouched — IPv6 still collapses to /56, the two limiters build with the production options); axios 1.20.0's documented compatibility changes (custom Fetch adapters, HTTP/2 proxying, data-URI media types, `Object.create(null)` config templates) touch nothing this codebase uses — `nwsZones`' `maxRedirects: 0` runs on the Node http adapter, whose redirect refusal is unchanged. **webpack 5.110 is the large one** (new CSS/HTML minifiers, a built-in scope analyser replacing `eslint-scope`, CommonJS tree-shaking): `dist/index.html` and the secondary chunk are byte-identical, the 17 css-loader stylesheets embedded in the bundle are byte-identical (so `postcss-preset-env` 11.5.0 and `css-loader` 7.1.5 cannot have moved a pixel), and `bundle.min.js` grows 1 906 748 → 1 908 442 bytes (+1.7 KB) from the axios update plus webpack's JS emission — verified in a browser against the rebuilt bundle (hero, radar + timeline, 24 h / 5-day chart tabs, settings panel; zero console errors). `eslint-plugin-jsdoc` 64.3 adds `no-unnecessary-type-assertion`, which is **off** in `flat/recommended`; the client lint baseline stays at **0 errors / 0 warnings**. The third webpack build warning ("performance recommendations") is a new 5.110 size hint, not a lint finding. Server suite 600/600. Client `dist` rebuilt so the bundled axios reaches the fleet. **Server deps must be reinstalled on each Pi** (the in-app updater runs `npm ci --omit=dev`; a bare `git pull` does not); kiosks pick up the new bundle on their next reload.

### Security (dependency maintenance, 2026-09)
- **Ten open Dependabot alerts cleared — all transitive, none reachable at runtime on the Pis.** Client dev-tree: `fast-uri` 3.1.5 → 3.1.7 (4 high — host confusion via percent-encoded scheme normalisation and via skipped IDN canonicalisation, SSRF via malformed IPv6 normalisation and via repeated hostname percent-decoding: GHSA-jqff-g426-hqxp, GHSA-5jgf-p345-68v8, GHSA-f65p-4m7j-42xc, GHSA-fph4-wmhf-6fwf; PR #344), `browserslist` 4.28.6 → 4.28.9 (2 high — prototype write via untrusted custom stats, unbounded cache growth: GHSA-73wf-gq98-2v4g, GHSA-c83g-rgw3-j3cx; PR #351), `@humanfs/node` 0.16.7 → 0.16.8 (medium — recursive copy following symlinks: GHSA-p498-v437-472g; PR #347), `postcss-selector-parser` 7.1.1 → 7.1.6 (low — AST-recursion DoS: GHSA-w9m9-85wc-3x92; PR #346). All four live in the ajv / babel / eslint / postcss build subtrees: a clean `npm ci` + `npm run prod` with just these four applied leaves every file in `dist/` **byte-identical**, so nothing reaches the kiosks. Server: `qs` 6.15.2 → 6.16.0 (2 medium — DoS via attacker-controlled `isBuffer`, array-limit bypass through bracket-key comma parsing: GHSA-4mjr-xmp4-gh2g, GHSA-x5fp-wj9c-mxmx; PR #345), reached only through `express` / `body-parser`, and neither path runs `qs` here: Express 5's default query parser is the built-in "simple" one and the app mounts `bodyParser.json()` only, never `urlencoded`. Taken for hygiene and to keep the board at zero.
- **`js-yaml` 4.3.1 → 4.3.2 (client dev-tree, high — `maxTotalMergeKeys` does not bound CPU for empty merge sources, GHSA-2883-xcg3-v3hh; PR #352).** Surfaced by the alert board's re-scan minutes after the batch above landed; reached only through `@eslint/eslintrc` / `cosmiconfig`, absent from the bundle, and a clean `npm ci` + `npm run prod` on the PR branch leaves every file in `dist/` byte-identical — nothing to rebuild, nothing for the fleet.
- **The auto-merge safety net missed all six security PRs of the month — the transitive blind spot, again.** Every one (#344, #345, #346, #347, #351, and #352 the same evening) arrived with `dependency-type: indirect` and an empty `ghsa-id` **and** an empty `alert-state` from `dependabot/fetch-metadata`, so the `dependabot-auto-merge` gate did not arm (the "Enable auto-merge" step reports `skipped`) and the PRs waited one to five days for a human — exactly what PR #298 did in July. As written, the workflow only backstops **direct** dependencies; for a project whose exposure is almost entirely transitive, that is the wrong half. One usable signal does survive on these PRs: Dependabot's security-fix footer ("You can disable automated security fix PRs for this repo…"), absent from plain version-update PRs. Tracked as technical debt in `ROADMAP.md` with that lead.

### Fixed (typography, 2026-09)
- **Every `font-weight` now names a face the client actually ships.** `ui/fonts.css` self-hosts Geist 400 / 500 / 700 and Geist Mono 500 — nothing else — yet 40 rules asked for `600` and three Debug-panel latency tags for `700` in Geist Mono, weights with no loaded face. That fails with zero build or lint signal: the browser substitutes. On Geist Sans every engine snaps 600 to the next heavier face, so those 18 rules (popover values and titles, Places rows and buttons, hourly/daily temperatures, the active metric tab, the EXTREME source badge, the update-modal title and badges, the Debug install button) now say `700` and render **pixel-identical** to before (measured in Chromium 152 with the shipped faces: identical glyph advances and identical ink coverage at 600, 700 and 800). On Geist Mono there is no heavier face at all, so Chromium and WebKit each synthesized their own faux-bold (Chromium: ≈ +10 % ink over Medium at unchanged advances; WebKit strokes by a different amount) — the same badge rendered at different weights on the Pi kiosk and in the iOS PWA. Those 25 rules (severity and AIR chips, the expanded daily-strip high, Settings section titles / subheads / pills / relaunch-trust-save buttons, Debug section titles / tags / status pills / MAJ badge, the survey-popup head, and the Debug panel's tinted values — CPU-temp critical, FPS tiers, quota over-cap and total, latency tiers) now use the real Medium face, the weight `SourceBadge` and the hero temperature always had; the tinted Debug values keep their colour as the signal. New `test/fontWeightGuards.test.js` reads the loaded faces from `fonts.css` and fails the suite on any stylesheet or inline weight without one, so adding a real SemiBold later widens the contract without touching the test. **Deliberately untouched:** the screensaver clock's `200` — that rule targets the OS font stack by design (SF Pro Thin on Apple devices, the nearest face elsewhere) and is whitelisted with the reason in the test. Bundle size unchanged: zero new font files.

### Changed (dependency maintenance, 2026-09, second batch)
- **Dependency maintenance (non-security), late 2026-09.** Three grouped Dependabot PRs, no application code touched: **server** — `@anthropic-ai/sdk` 0.122.0 → 0.124.0 (PR #354); **client prod** — `react` / `react-dom` 19.2.8 → **19.3.0**, `@babel/core` 8.0.1 → 8.0.5, `@babel/preset-env` 8.0.2 → 8.0.5, `i18next` 26.4.0 → 26.4.2, `react-i18next` 17.0.12 → 17.0.14 (PR #357); **client dev-tree** — `webpack` 5.110.2 → 5.110.3, `autoprefixer` 10.5.4 → 10.6.0, `postcss` 8.5.26 → 8.5.28, `postcss-preset-env` 11.5.0 → 11.5.3, `eslint-plugin-jsdoc` 64.3.2 → 64.3.10, `@eslint-community/eslint-plugin-eslint-comments` 4.7.2 → 4.8.1, `globals` 17.11.0 → 17.12.0 (PR #358). Verified in a throwaway worktree, one stage per PR so every effect is attributable: the SDK minors are Organization / usage-report / user-profile surface plus a "repair custom-code merge in messages resources" fix — the one call site (`new Anthropic({apiKey, maxRetries, timeout})` + `messages.create` in `aiSummaryCtrl`) was exercised against the installed 0.124.0 and still accepts and retains both options; 603/603 server tests. The **dev-tree group alone leaves every file in `dist/` byte-identical** (autoprefixer's new `initial-letter` support, the postcss comment/`list` fixes and the css-calc bump in preset-env 11.5.3 change nothing we emit; the jsdoc / eslint-comments patches add options, not rules — lint baseline still **0 errors / 0 warnings**). The **prod group is the real change: React 19.3** rides in on react-dom's peer range (the manifest only widened `react-dom` to `^19.3.0`, the lockfile moves both). 19.3's behaviour changes were mapped against the client tree before merging — no `<input type="number">` `defaultValue`, no transitions / `useDeferredValue`, no `dangerouslySetInnerHTML`, no `Suspense` / `lazy`, so "transitions render independently", the number-input `defaultValue` change and the `innerHTML` short-circuit have nothing to bite; `createPortal` (`DetailsPopover`) and the synthetic `toggle` event (5 sites) are unaffected. `bundle.min.js` grows 1 909 780 → 1 939 226 bytes (+29 KB, React 19.3 + Babel 8.0.5 output); `index.html`, the secondary chunk and the 17 embedded stylesheets are byte-identical. i18next 26.4.2 (nested `$t()` values containing `$&` / `` $` `` / `$'` / `$$` stay literal — previously `t()` could never return) smoke-tested against the real locale files: EN/FR/ES carry 23 top-level keys and 425 leaves each, zero drift, `t()` resolves on 400 sampled keys in all three languages. Browser pass on the rebuilt bundle under React 19.3 (desktop and Pi layouts): hero, radar + timeline scrub, 24 h / 5-day chart tabs, settings panel, **live FR → EN → FR language switch** (react-i18next 17.0.14's `resolvedLanguage` refresh fix), zero console errors. Client `dist` rebuilt so React 19.3 reaches the fleet. **Server deps must be reinstalled on each Pi** (the in-app updater runs `npm ci --omit=dev`; a bare `git pull` does not); kiosks pick up the new bundle on their next reload.

### Changed (Dependabot auto-merge, 2026-09)
- **The Dependabot auto-merge safety net now covers transitive security PRs.** The `dependabot-auto-merge` workflow armed `gh pr merge --auto` only when `dependabot/fetch-metadata` returned a non-empty `ghsa-id`, which it does for direct dependencies alone; on an indirect dependency both `ghsa-id` and `alert-state` come back empty, so PR #298 in July and all six September security PRs (#344–#347, #351, #352) waited one to five days for a human — the exact failure the workflow exists to prevent, on the half of the dependency tree where this project's exposure actually lives (ajv / babel / eslint / postcss subtrees, `qs` via express). The gate now accepts either signal: the advisory id, or Dependabot's own security-fix footer in the PR body ("You can disable automated security fix PRs for this repo…"), which was checked against the 40 most recent Dependabot PRs before being trusted — present on all 11 security PRs, direct and transitive, absent from all 29 version-update PRs, including the ones whose upstream release notes mention security (which is why release-notes text is deliberately not a signal). The body is tested with `contains()` inside the workflow expression and never interpolated into a shell, so quoted release notes cannot inject anything; the patch/minor-only guard is unchanged (a transitive major still gets human eyes) and plain version-update PRs still stay manual. First live confirmation will be the next transitive security PR: its job log should read "Dependabot security-fix footer in the PR body (transitive dependency)" and the PR should land on its own once CI is green. (PR #359)

### Changed (dependency maintenance, 2026-10, second batch)
- **Dependency maintenance, 2026-10-06.** Three Dependabot PRs, no application code touched and **no client rebuild**: **server** — `@anthropic-ai/sdk` 0.127.0 → 0.128.0 (PR #365; adds `claude-opus-5-5`, inline tool definitions and MCP tool-list pinning in beta, plus tool-runner fixes — the single call site in `aiSummaryCtrl` still constructs with `maxRetries` / `timeout` retained, 603/603 server tests); **client dev-tree** — `postcss-preset-env` 11.5.3 → 11.5.4 (PR #366; fourteen plugin patches — cascade layers, `:is()`, nested `calc()`, logical properties, nesting, `light-dark()` and more); **client prod** — `react-i18next` 17.0.14 → 17.0.15 (PR #367; a `<Trans>` fix for empty paired tags wrapping a single child). Each was built in a throwaway worktree, one stage per PR: **every file in `dist/` stays byte-identical** at each stage and after the merge on master, and the 17 stylesheets embedded in the bundle are unchanged, so the preset-env patches emit nothing new for our CSS. The react-i18next change is in `Trans`, which the client never uses (only `useTranslation` and `initReactI18next`), so webpack tree-shakes the changed code out of the bundle; the i18n smoke test still resolves 400 sampled keys in EN/FR/ES with zero drift (425 leaves each). Lint baseline unchanged at 0 errors / 0 warnings. **Server dep must be reinstalled on each Pi** (the in-app updater runs `npm ci --omit=dev`); no kiosk reload needed since the bundle did not change.

### Security (dependency maintenance, 2026-10, second batch)
- **`proxy-addr` 2.0.7 → 2.0.8 (server, transitive via Express; critical — an IPv4-mapped IPv6 trust subnet with a short prefix, such as `::ffff:10.0.0.0/8`, compiled to match every address, so every client was trusted as a proxy and `req.ip` followed `X-Forwarded-For`; GHSA-jqcg-44mw-7w3h).** Done by hand as a lockfile-only bump (Express already allows `^2.0.7`; no other package moved): ten minutes after the alert Dependabot had still not opened a security PR for it, the same failure mode as `brace-expansion` in July. **No exposure here, on two counts:** the server trusts proxies by hop count (`trust proxy` = 1 under `ALLOW_REMOTE`), and Express never calls the subnet-matching code that 2.0.8 changes for a hop count; and since the May 2026 XFF fix no security or resource decision reads `req.ip` — locality gates, rate-limit keys and client tracking all use the socket peer. `req.ip` behaviour is unchanged (checked with and without `X-Forwarded-For`); 603/603 server tests. Server dep: needs the in-app updater (`npm ci --omit=dev`) on each Pi.
- **`source-map-js` 1.2.1 → 1.2.2 (client dev-tree; high — event-loop denial of service through indexed source-map section offsets, GHSA-68fv-2mgg-jv7q; PR #368)** — auto-merged by the security net one minute after Dependabot opened it. Build-time only: a clean rebuild leaves `dist/` byte-identical.

### Changed (dependency maintenance, 2026-10)
- **Dependency maintenance, early 2026-10.** Three grouped Dependabot PRs, no application code touched: **server** — `@anthropic-ai/sdk` 0.124.0 → 0.127.0 (PR #360); **client dev-tree** — `webpack` 5.110.3 → 5.111.1, `autoprefixer` 10.6.0 → 10.6.1, `eslint-plugin-jsdoc` 64.3.10 → 64.5.4 (PR #361); **client prod** — `@babel/core` / `@babel/preset-env` 8.0.5 → 8.0.6 (PR #362). Verified in a throwaway worktree, one stage per PR. The SDK minors are Managed Agents / compaction / rate-limit-group surface plus retry fixes, one of which now *validates* `maxRetries` — the single call site (`new Anthropic({apiKey, maxRetries: 1, timeout})` in `aiSummaryCtrl`) still constructs and retains both options; 603/603 server tests. Unlike every earlier dev-tree batch, **this one moves the bundle on its own**: webpack 5.111 rewrites its chunk-loading runtime (`__webpack_require__.e` now calls the JSONP handler directly instead of reducing over every registered handler — "name chunk imports in the chunk loader"), an 18-byte delta (1 939 226 → 1 939 208 bytes) and the only one; `index.html`, the secondary chunk, the license file and the 17 embedded stylesheets are byte-identical, so neither autoprefixer 10.6.1 (grid-gap longhands) nor anything else touched the CSS. Because that runtime is exactly what loads the deferred `main.css` chunk, the rebuilt bundle was exercised in a browser with an eye on it: the secondary chunk loads (200) and styles the page, then hero, radar scrub, 24 h / 5-day chart tabs, settings panel and a live FR → EN → FR switch, zero console errors. Babel 8.0.6 (Unicode 18 identifiers, parser fixes) emits byte-identical output for our sources. Lint baseline unchanged at **0 errors / 0 warnings** (jsdoc 64.5's new `ts-ban-ts-comments` is not in `flat/recommended`). The master rebuild is byte-identical to the tested bundle. **Server deps must be reinstalled on each Pi** (the in-app updater runs `npm ci --omit=dev`; a bare `git pull` does not); kiosks pick up the new bundle on their next reload.

### Security (dependency maintenance, 2026-10)
- **`ip-address` 10.4.0 → 10.7.2 (server, transitive via `express-rate-limit`; medium — the NAT64 local-use range `64:ff9b:1::/48` was missing from every classifier, GHSA-2vr4-cq9g-pvrc; PR #363) — the first security PR merged by the repaired auto-merge net.** It arrived with an empty `ghsa-id` and `alert-state` (`dependency-type: indirect`), the exact shape that used to strand transitive fixes for days; the gate armed on Dependabot's security-fix footer and the PR landed 90 seconds after it opened. No runtime exposure here: express-rate-limit only uses the library to normalise the socket peer into a bucket key, and those keys were verified identical under 10.4.0 and 10.7.2 for IPv4, IPv4-mapped, IPv6 (/56 collapse) and NAT64 inputs. Deployed through the updater, fleet 10/10.
- **`brace-expansion` 1.1.18 → 1.1.21 (client dev-tree, transitive; 4 high + 2 medium — GHSA-6j4f-fj2g-mc7p, GHSA-qhr7-859c-m2p7, GHSA-q2hr-2g5m-vwhr; PR #364).** *Added 2026-10-09: this entry was missing from the original 3.3.0 notes.* A lockfile-only bump in the build subtree (`client/package-lock.json`), auto-merged by the security net on 2026-10-03 about 90 seconds after Dependabot opened it, closing six alerts; nothing a Pi runs or ships changes. The same day Dependabot auto-dismissed two more dev-tree alerts under its own rules: `braces` (high, GHSA-vfj7-8cjw-p6xm) and `fast-uri` (medium, GHSA-hrr3-gc8f-f4qj).

## [3.2.0] - 2026-08-14

### Performance (React Compiler, 2026-08)
- **The client is now built with the React Compiler (`babel-plugin-react-compiler` 1.0.0, stable), auto-memoising components and values at build time.** Adopted on measured evidence, not promise: two A/B bench sessions on the Pi 3B bench rig (1 GB — the fleet's weakest class), A = the shipped bundle, B = identical code with the Compiler, fresh kiosk relaunch per variant, 5 s sampling of Chromium CPU/RSS + SoC temperature, FPS probed via rAF. Session 1 (calm radar, single window each): consistent but modest gains (idle CPU 1.3→0.8 %, animation 27.0→25.2 %, FPS +6 %). **Session 2 (active storm cell on-map, interleaved A/B/A/B rounds, ~1,300 samples): animation CPU 37.9 % → 23.7 % (−37 %), p95 60.0 → 42.6 %, FPS 43.9 → 47.2 (+7.5 %), SoC −1.9 °C, idle flat-to-better, and no consistent RSS penalty** (the +18 MB seen in session 1 dissolved into measurement noise; B idle actually sampled lower). Inter-round agreement was tight (B animation rounds: 23.7 / 23.7 %). The win concentrates exactly where the fleet hurts: radar-animation rendering under real precipitation — the same surface as the thermal incidents and the ROADMAP's wide-viewport scrubber-stutter note (whose render share this shrinks; the tile-fetch share remains to be assessed on-device). Costs: bundle +114 KB (+6.4 %, one-time parse at kiosk launch), a build-time devDependency, and `.babelrc` gains the plugin (target pinned to React 19). Prerequisites were already in place by design: React 19 (PR 314) and the rule-compliant components from the react-hooks v7 cluster (PR 317) — the Compiler assumes exactly the invariants those two migrations established. Build 0 errors / 151 warnings (unchanged baseline), 594/594 tests, dev-build browser smoke clean.

### Changed (react-hooks v7 rules cluster, 2026-08)
- **Client lint moved to `eslint-plugin-react-hooks` 7.1.1, and the 25 sites its four new rules flag are fixed in the same change** — the two could not land apart: under `recommended-latest` the new rules (`set-state-in-effect` ×18, `immutability` ×3, `refs` ×2, `purity` ×2) are all *error* severity and ESLint runs inside the webpack build, so a lint-only bump leaves `npm run prod` red. The fixes are behaviour-preserving refactors into documented React patterns, across `AppContext.js` (6), `WeatherMap/index.js` (8), `DebugPanel` (2), `useIdleDetection` (2), and one each in `ChartTabs`, `SettingsPanel`, `useAutoTabSelector`, `useUiPreferences`, `ScreenSaver`, `LayoutMobile`, `NowcastLine`: **render-phase adjust-on-change** (prev-compare) for local state — gov-alert index clamp + collapse-on-cycle, nearby-alerts/pollen gate clears, radar playhead anchor + timeline-hide snap, ChartTabs' auto-tab command application, SettingsPanel's draft re-sync, DebugPanel's open-reset, idle-stage reset; **pure derivations replacing state+effect pairs** — `mapTimezone` (now a memo), `reverseGeoResult` (derived null when the fetch can't run), WeatherMap's displayed radar frame, `useRailOffset`'s focus-mode zero (frozen `ZERO_RAIL_OFFSET` constant, same referential-stability rationale as `NO_ALERTS`); **lazy `useState` initializers** — the unit-preferences boot snapshot (localStorage reads at first render, seeding *writes* deferred to a mount effect — state is now correct from the very first paint, no default→stored flash) and DebugPanel's client-metrics snapshot; **a one-tick deferred clear** for the radar risk reset (those setters are context actions, so neither a sync effect write nor a render-phase write is allowed); **ref-mirror effects** instead of render-time ref writes (`ZoomAnchorOffset`); a real `useRef` for the screensaver's anti-burn-in cell; a **`useLayoutEffect` re-sync** for the mobile pull-indicator transform; and a **60 s staleness clock** in NowcastLine replacing `Date.now()` in render — which also fixes a latent bug: the "Radar unavailable" flip now fires even when nothing else re-renders the line (previously it only re-evaluated when some other context change happened to re-render it). Two justified `eslint-disable react-hooks/immutability` remain on `ZoomAnchorOffset`'s deliberate monkey-patch of the imperative Leaflet map instance (external handle, originals restored on cleanup). An adversarial review pass over the diff caught (and this change fixes) three regressions the naive transition-only snap would have shipped — a hidden-timeline kiosk could drift onto a RainViewer *nowcast* frame displayed as current radar after a frame-list refresh, a hide-while-animating race could freeze on a forecast frame, and the first fix in turn would have frozen the v3.3 priority-MIN scrubber whenever the persisted pref was false — hence the shape that landed: the **displayed** frame derives to the newest past frame whenever the timeline is not *engaged* (`timelineEngaged`: the persisted pref outside the priority model, the ephemeral scrubber flag inside it), following every frame refresh with no state write, while the transition snap only normalises the concrete playhead. Verified: `npm run prod` 0 errors / **151 warnings** (byte-identical baseline — the four new rules add zero warnings), `npm test` **594/594**, and dev-build browser passes over the riskiest surfaces (radar scrubber: play, scrub, speed, hide-snap-to-now, re-show — on the desktop layout AND the v3.3 priority-MIN scrubber with the pref persisted false; settings + debug panels; zoom) with **zero React warnings** in the console. Unblocks the React Compiler adoption (see ROADMAP).

### Added (favorite locations, 2026-08)
- **Favorite locations — pin up to 6 places and jump back to them.** New `favorites` key in `settings.json` (`{id, label, lat, lon, zoom?}`), a **Places** button in the dock's Map group (Carbon `bookmark`, next to Recenter), and a **"Pin this place"** action in the existing location popover. Design + rationale: [`docs/favorite-locations-design.md`](docs/favorite-locations-design.md).
  - **Entry points follow the project's affordance vocabulary**: pinning lives in the city-name popover because it is about *this* place (same topic); *choosing* another place is a topic change and therefore a dock button. The city-name tap is deliberately **not** overloaded — it keeps opening the reverse-geocode detail popover it always did.
  - **Coordinates are frozen and rounded to 4 decimals at pin time.** That is the proxy weather cache's key precision (`type:fieldsHash:lat(4dp):lon(4dp)`), so returning to a favorite inside the TTL re-uses its cached weather instead of costing three fresh Tomorrow.io calls — the difference between a free feature and one that eats the per-key 25 req/h headroom two Pis share.
  - **Promote a favorite to the default location** (writes `startingLat`/`startingLon`), marked `⌂` in the list. Deleting is a two-tap arm-then-confirm reusing the `RelaunchButton` pattern, with no undo toast on purpose — a toast would have to render from inside a `backdrop-filter` popover, which is the documented stacking-context trap.
  - **Renaming is gated on a non-touch client** (`isLocal && navigator.maxTouchPoints === 0`, the same discriminator `useAutoTabSelector` uses). This project ships no on-screen keyboard, so the 7" kiosk keeps the auto-label and a desktop or SSH-tunnel client does the editing. Zero-typing preset label chips are on the ROADMAP.
  - Writes go through the existing `localhostOnly` `PATCH /setting`; a remote client can read and navigate the list but not change it, exactly like the coordinates it lives beside. `favorites` reaches remote clients unmasked, matching `startingLat`/`startingLon`.
- **Server-side shape validation for `favorites`** — new `VALUE_SANITIZERS` table in `settingsCtrl`, applied inside `sanitizeSettings` so one implementation covers PATCH, PUT, POST **and** the read path. Malformed entries are dropped individually rather than rejecting the payload, and the list is truncated to 6. This matters more than usual under React 19: `propTypes` no longer validate at runtime, so this is the only real validation of the shape anywhere in the system. 19 new tests (`test/favorites.test.js`, suite 567 → 586).

- **The Places popover opens with a `⌂` home row** naming the default location. It is **not** a stored favorite — never written to `favorites`, never counted against the 6-entry cap — and it disappears when a real favorite already sits on those coordinates. Without it the `⌂` badge only ever rendered if the user happened to pin their own default, and "go back to where the app starts" was reachable only from the dock. Auto-seeding the stored list instead was rejected: it would spend a slot on an already-reachable place, write to `settings.json` unasked, delete the empty state (and the only text explaining how to pin), and store raw coordinates as the label since the reverse geocode has not resolved at boot. The row's name costs nothing — on a cold boot `mapGeo` *is* the default, so the first reverse-geocode result already describes it and `AppContext` captures it once. `browserGeo` is now the single definition of "home" for both the row and the badge, so a favorite on an IP-derived default no longer renders unbadged directly under the row it duplicates.
- **Place naming is now one shared helper** (`client/src/ui/placeLabel.js`) instead of a fallback chain copied into each surface that needed it — the location popover's detail rows, a new favorite's auto-label, and the home row now answer "what is this place called" identically. 7 new tests.

### Fixed
- **The dock's Recenter tooltip said "current position" but pans to the *default* position** — which is exactly what it is not, the current position being wherever the user panned to. Corrected to "home position" in all three locales (`docs/ui-layout_*.md` had it right all along). The Places popover's former "Current position" footer button inherited the same wrong wording and is replaced by the home row above.
- **`Recenter` no longer pans to a stale default after the default location changes.** `browserGeo` — what `resetMapPosition` targets — was written only at boot, so editing `startingLat`/`startingLon` in Settings left the dock's Recenter button pointing at the *previous* location until the next page reload. Latent since the field existed and easy to miss (changing coordinates by hand is rare and usually followed by a reload); the new one-tap "set as default" made it trivially reproducible. Both paths now keep `browserGeo` in step.

### Changed (React 19 migration, 2026-08)
- **The client now runs React 19 (`react` / `react-dom` 18.3.1 → 19.2.8) together with `react-leaflet` 4.2.1 → 5.0.0 (`@react-leaflet/core` 2.1.0 → 3.0.0).** The three move together because they cannot move apart: react-leaflet 4's peer range (`react ^18.0.0`) was the gate blocking React 19, and any single-package bump fails `npm ci` outright with `ERESOLVE` — which is why Dependabot's react-dom-only PR #312 (and PR #107 before it) were closed rather than merged; this supersedes both. Leaflet itself stays at 1.9.4 (v5 peers `^1.9.0`), `react-transition-group` stays 4.4.5 (latest), and all 13 react-leaflet symbols the radar map imports still export from v5 — verified against the installed package. `@react-leaflet/core` v3 still diffs layer props by reference, so `WeatherMap`'s referential-stability memos stay exactly as written. The bump alone builds byte-identically green (0 errors, 151 lint warnings — the unchanged baseline), which is precisely the trap: the two real work items below have **no build-time signal at all**. Full verification record: [`docs/react19-migration-handoff.md`](docs/react19-migration-handoff.md).
- **`UpdateModal`'s `CSSTransition` now passes `nodeRef`** — the one hard runtime breaker. React 19 removed `ReactDOM.findDOMNode`, which `react-transition-group` falls back to when `nodeRef` is absent (no fixed upstream major exists). Without this fix, opening the update modal would throw in the commit phase and unmount the entire React root — blank kiosk until reload — and since `UpdateModal` is the only `triggerUpdate()` caller, the fleet's own in-app updater would have been the casualty: recovery would have meant SSH on every Pi.
- **All 16 `X.defaultProps = {…}` sites converted to destructuring defaults** (13 real conversions across 11 files; 3 provably-dead blocks deleted). React 19's automatic JSX runtime — the only element path this client compiles (`.babelrc` pins `runtime: "automatic"`) — silently ignores `defaultProps` on function components: props arrive `undefined` with no warning in any build. The one kiosk-visible casualty would have been the QR codes: both call sites rely on the wrapper's `size: 96` default, and qrcode.react's own fallback is 128 px. The three `[]` defaults on the `WeatherMap` alert overlays keep **referential identity** through a module-scope frozen `NO_ALERTS` constant instead of per-render `= []` literals, which would have busted `AlertGeometryOverlay`'s memo chain at radar-animation cadence.
- **PropTypes stay, deliberately.** React 19 no longer runs `propTypes` validation at runtime (verified: a wrong-typed required prop renders silently). The 37 declarations are retained as API documentation and as a lint-enforced contract (`react/prop-types` is a build **error**); CLAUDE.md documents the decision and the new `defaultProps` prohibition.
- **`test/react19Guards.test.js` locks both regressions in**: the suite now fails if a `defaultProps` assignment reappears in `client/src`, or if a `react-transition-group` consumer omits `nodeRef`. (The render-level behaviour itself is invisible to every local gate — the on-Pi checklist in the handoff doc is the real verification.)
- Client `dist` rebuilt with React 19 inside the bundle. **Fleet impact: dist-only** — no server dependency moved, so a plain `git pull` (or the in-app updater) delivers it; nothing to `npm install` on the Pis. Kiosks pick it up on the next browser reload/relaunch.

### Changed (current-temperature smoothing, 2026-07)
- **`GET /api/weather/current` now serves a short trailing average of the temperature instead of Tomorrow.io's raw instantaneous reading.** Tomorrow.io's `timesteps=current` product re-assimilates every 10–15 min and, at a fixed location, jumps ±2–3 °C between fetches — noise, not weather. Verified against a 5-day per-Pi capture **and** the CYUL airport METAR (ground-truth in-situ observations): on the noisiest evening the real air temperature held flat at 28 °C while Tomorrow.io swung 25.3–29.4 °C; over 5 days the raw feed reversed direction **53 times vs the station's 11**, and swung **1.86 °C on average *within* a single clock hour** where the real air moved ~0.6 °C. On the kiosk this read as the Hero's big number flickering 29→25→29 — and, because each Pi caches on its own 15-min phase, as neighbouring Pis disagreeing by 2–3 °C. `proxyCtrl` now keeps a per-location history of the last **3** raw fetches (deduped by `intervalStart`, `BoundedMap`-capped at 64 coordinates) and serves the mean of `temperature` + `temperatureApparent`; `weatherCode`/wind/humidity stay raw. Applied server-side **before caching**, so every consumer (all Pis + the Sense HAT) benefits at once. Replaying the real 5-day capture through the shipped code cuts displayed ≥2 °C jumps from **108 to 1** (max jump 4 → 2 °C), at the cost of ~15 min of lag — a genuine sustained change (the METAR record shows up to 3 °C/h at real fronts) still converges in ~45 min. 9 new unit tests (`test/currentSmoothing.test.js`); `docs/api.md` updated.
- **Displayed °C/°F now round instead of truncating.** `convertTemp` used `parseInt()`, which floors toward zero — 26.8 °C read as **26**, biasing every displayed temperature down by up to a full degree (Kelvin already rounded). Now `Math.round()`, so 26.8 → 27. More visible now that the served value is a smoothed average. Client `dist` rebuilt.

### Changed (performance lot — idle-waste reduction, 2026-07)
- **ECCC alerts are now fetched with a spatial `bbox=` filter around the query point instead of downloading every active alert in Canada.** The national feed had grown to **~840 features / ~10 MB of JSON** per refresh (the module's "a few dozen features, ~30-100 KB" assumption dated from its introduction), which pinned **~21 MB** in the node heap and paid a ~30 MB allocation spike + full-GC every cache window — the single largest attributable slice of the server's memory on a 1 GB Pi, hit every 10 min by the banner poll (and every 5 min with the nearby-alerts overlay on, **anywhere on the planet**: that path had no geographic gate at all, and the banner's own `pointInCABox` rectangle spans lat 40-84 so a Seattle/Chicago/Boston kiosk paid the full feed too). The module's old header claimed the instance's bbox filter was non-functional; re-validated live 2026-07-09 — **it works** (10/10 witness alerts across SK/MB/ON returned by a small box at their zone's centre; the historical symptom is exactly reproduced by passing the box in `lat,lon` order, so it was almost certainly an axis-order trap — OGC bbox is `lonMin,latMin,lonMax,latMax`). The bbox snaps to a 1° grid cell sized to cover the 100 km max nearby radius from anywhere in the cell, so the banner point-query and the nearby radius-query **share one cached upstream fetch per cell** (the one-fetch-per-window contract in `test/ecccAlertsCounter.test.js` is preserved; cache is a `BoundedMap` of 8 cells). Measured payloads: 10.7 MB → **847 bytes** on a quiet area, ~44 KB in an actively-alerted prairie zone. Same upstream cadence, same alerts found — the local point-in-polygon / radius culls still run on what comes back.

- **Service-health status chip now polls every 2 min instead of every 30 s.** At 30 s this was the fastest timer in the app — 120 XHR/h, ~59 % of the kiosk's background request volume, waking Chromium's network service + renderer around the clock (it even kept polling during screensaver sleep). The endpoint itself is an in-memory lookup; the cost was entirely client-side wakeups on hardware where the renderer never getting to idle matters (1 GB Pi 3 class measured at 226 req/h total, vs ~13 req/h for the upstream project). A status chip that reflects an external-service outage within 2 min is still comfortably "at a glance"; this is the **only user-visible behaviour change in the lot** (chip reaction latency 30 s → ≤ 2 min).

- **Indoor-temperature poll backs off to 10 min when the feature is disabled.** `IndoorBlock` polled `GET /api/indoor-temperature` every 60 s even when the server answered `{ enabled: false }` (no Homebridge configured) — 1,440 no-op XHR/day on a default install. The poll now switches to a 10 min re-check while disabled (so enabling it in settings is still picked up without a kiosk reload) and snaps back to 60 s as soon as a poll finds it enabled. **Installs with Homebridge configured are strictly unchanged.**
- **Radar analysis/risk caches revalidate against the RainViewer frame index instead of blindly expiring, and decoded tiles are kept 60 min.** The analysis TTL (5 min) equalled the kiosk's risk-poll period and sat under the AI summary's 15-min cycle, so nearly every consumer arrived just past expiry and paid a full recompute — RainViewer tile downloads plus *synchronous* pngjs decodes (~1 MB per 512×512 RGBA tile) that block the node event loop — even though RainViewer only publishes a new frame every ~10 min, i.e. the inputs hadn't changed for roughly half of those recomputes. Cache entries now carry the newest frame timestamp they were computed from: past the 5-min soft TTL the server fetches only the small frame index, and if the newest frame is unchanged it extends freshness and serves the cached result — a full recompute happens only when RainViewer actually published a new frame (a 30-min hard TTL bounds staleness if the upstream feed stalls). Tile-cache TTL 12 min → 60 min: tile content is immutable for a given frame path (the cache key embeds it), so the TTL is pure eviction policy — the 48-entry LRU cap is what bounds memory — and the longer TTL stops the AI summary's 15-min cycle from re-downloading + re-decoding the −15/−45 min frames' tiles every single time.

### Removed
- **The legacy v2 component tree is gone — v3 "Ambient Layers" is now the only interface, and the `experimentalUiC` escape hatch is removed with it.** v2.18 (2026-05-22) made v3 the default and deliberately kept the Settings → Advanced → Preview toggle as a per-device rollback while the rollout settled, with a written trigger for the purge: **4 weeks with no v3-only regression reported**. That window closed 2026-06-19; nine weeks later no v3-only issue had been filed, and in the meantime the entire v3.1 design programme (P1-P7, shipped as release 3.1.0), the v3.2 radar states and the display-scale work all landed in the ambient tree while v2 saw nothing but mirrored bug fixes. **Deleted:** `client/src/components/` `AiSummary/`, `AlertBanner/`, `Clock/`, `CurrentWeather/`, `Debug/`, `GovAlertDetail/`, `IndoorTemperature/`, `InfoPanel/`, `RangeSlider/`, `Settings/` (including `AdvancedSettings/`), `Spinner/`, `SunRiseSet/`, `UvAqiBadges/`, `WeatherInfo/` — 14 directories, 32 files, ~6,040 lines of JS + CSS — plus `hooks/useDragScroll.js` and `ambient/weatherCharts/{HourlyChart,DailyChart}/`, which the sweep proved were reachable only from the deleted tree (`ChartTabs` uses `MetricChart`; `weatherCharts/common.js` + `styles.css` stay). The flag goes with it: the `experimentalUiC` state in `AppContext`, the `experimental: { uiC }` branch of `buildAdvancedSubtree()`, `saveAdvancedExperimentalFlag()`, the v3 `SettingsPanel`'s own "Preview" section, and the `experimentalUiC ? … : …` conditionals in `App/index.js`. Second-order dead code removed in the same pass: `infoPanelCollapsed` (its only writer was the v2 chevron — `WeatherMap`/`MapResizer` now key purely on the radar focus-mode sentinels), `cycleGovAlert`, `infoPanelScrollRef`, the four updater setters that existed only to seed the v2 Debug page, the `--light-panel-bg-rgb` effect, `ControlButtons`' `grouped` prop (`BottomDock` was the only remaining caller, so the flat branch was unreachable), two orphaned `ui/severity.js` exports, and 180 orphaned i18n keys per locale file (EN/FR/ES, `settings.*` and most of `debug.*` — the v3 panels use the inline `lbl()` helper). One client dependency falls out (`@iconify/icons-ic`, imported only by the v2 Settings panel; `package-lock.json` regenerated). **Kept, deliberately:** `LocationName/`, which `HeroBand` and `HeroCompact` import directly; and `ControlButtons/` + `weatherCharts/` + `ui/exportDebugCsv.js`, relocated out of the v2 tree in 2026-06 precisely because the v3 dock, `ChartTabs` and `DebugPanel` consume them. Note for anyone reading old commits: `ambient/AlertBanner` is a **different, live** component from the deleted `components/AlertBanner`; likewise `ambient/AiSummaryInline`, `ambient/IndoorBlock`, `ambient/SettingsPanel` and `ambient/DebugPanel` are the v3 surfaces and are untouched. **Fleet impact: nil at runtime.** The Pis serve the committed `dist/` bundle, so this arrives on a plain `git pull` like any other client change — no `npm install` on the Pi (nothing moved in the server tree), no service-file change, no settings migration. An `advanced.experimental.uiC` line left over in an existing `settings.json` is simply ignored: the server treats `advanced` as an opaque whitelisted blob and never read the flag, and the key is dropped the first time any Advanced setting is saved. The one thing that genuinely goes away is the rollback — there is no path back to v2 short of `git checkout v3.1.0`, which is the point of closing the field-test window. **One capability is retired with the tree, deliberately noted rather than silently dropped:** the client-side fallback to Tomorrow.io's `epaIndex` for air quality (paid-tier only, used when every server-side AQ source came back empty) lived solely in `UvAqiBadges`, which mounted only under the v2 `WeatherInfo` — so it has been unreachable on every install since v2.18 flipped the default in May 2026. `ambient/AirCard` never implemented it. Nothing changes at runtime; the code is simply gone now rather than dead. Re-adding it to `AirCard` is a small, self-contained follow-up if a user on the paid tier ever needs it. `npm run prod` green (0 errors, 151 warnings vs 173 before); `npm test` 565/565 (server untouched).
- **Legacy radar prompt format + `compressionStats` measurement rig retired.** Since the May 2026 hierarchical-compression refactor, every radar analysis built **two** prompt blocks per frame — the hierarchical one plus the naive-baseline "legacy" block — purely so `compressionStats` could record the ratio (and fall back to the legacy block on the rare geometries where it came out shorter). The ratios have long been confirmed on the cost dashboard; nobody consults the panel anymore, and the double string construction ran on **every** frame of **every** analysis, forever. Removed: the legacy formatter, `server/compressionStats.js`, the `radarCompression` debug KPI (+ its row in both debug panels and its five locale keys), and `POST /api/debug/radar-compression-report` (docs/api.md updated). Bonus correctness fix: the legacy fallback silently defeated the AI summary's `isRadarClear` calm-day gate (its "Active" token only exists in the hierarchical format — a caveat documented in `test/aiSummaryCalmPath.test.js`, now resolved); the rare "legacy was shorter" geometries now cost a few extra prompt characters in exchange for a gate that always sees the format it expects.

### Added
- **`docs/localization-glossary.md` is now actually generated (`tools/gen-localization-glossary.js`), not hand-maintained.** The file has claimed "Last generated: …" since May 2026 while being edited by hand, and it went stale twice — once in the v3.1 rail work (the `radar.*` and `controls.collapsePanel`/`expandPanel` rows outlived the components) and again when the v2 tree removal pruned 177 keys. It was also quietly *incomplete*: 319 keys documented out of 406. The generator derives every row from the two places translated strings actually live — the `en/fr/es.json` tree, and the inline `lbl(lang, en, fr, es)` calls in `ambient/SettingsPanel` + `ambient/DebugPanel` (the codified locale-file exception) — and cross-checks the three locale files against each other, printing a coverage-gap table when they disagree. Result: **387 translated rows + 19 identical-across-locales + 188 inline**, versus 398 rows before of which ~189 were dead. **The `Validé` column survives regeneration:** it is native-speaker review state that no generator can reconstruct, so the existing file is parsed first and every `☑` is carried forward (matched on key for locale rows, on the EN string for inline rows) — that preservation is what makes re-running it safe, and it is covered by a round-trip check. `--check` exits 1 when the file is stale. Five `lbl()` calls build a label from a template literal and so have no fixed wording to tabulate; they are *counted in the output* rather than dropped silently, so the table never overstates its own coverage. Documentation-only — no client or server code is affected.
- **Set the kiosk display scale from Settings (Advanced → "Display scale") — no more SSH for a panel whose EDID lies about its size.** The auto-scaler (`detect-display-scale.sh`) derives the kiosk device-scale from the panel's physical PPI (EDID size ÷ resolution), which works for honest panels but is blind when the EDID misreports its size. Confirmed live on a 13.3" 1920×1080 monitor that reports its physical size as **350×190 mm** (a 15.6"-class value) → **141 PPI → raw 1.081 → snaps to 1.0 → no scaling**, when the intended factor is **1.25**. A new picker (`Auto / 100 % / 125 / 150 / 175 / 200`) exposes the existing `DISPLAY_SCALE` override: the server (`displayScaleCtrl`, `GET/POST /api/display-scale`) manages the `DISPLAY_SCALE=` line in `browser.conf`, which `start-server` already sources and `detect-display-scale.sh` already honours — **no launcher change**. The **Auto** choice shows what auto-detection currently resolves to (e.g. "Auto · 100 %") so the user picks knowingly; default is **Auto**, so the whole fleet's behaviour is unchanged until a value is set. It's a physical-screen setting in the brightness category: read-open, **write localhost-only** (a remote client sees it disabled), and it **takes effect on the next kiosk relaunch** (it's a browser launch flag). 14 new controller unit tests. See `docs/display-scale-override-design.md`.
- **Display scale — "Relaunch kiosk to apply" button (no SSH/reboot to apply a change).** The scale is a browser launch flag, so a change only takes effect on the next kiosk relaunch. A button under the picker now does that in place: `POST /api/relaunch-kiosk` (localhost-only) spawns `deploy/relaunch-kiosk.sh` **detached**, which stops the autostart launcher, kills the `--kiosk` browser (TERM→KILL, family-agnostic via the `--kiosk` flag), clears Chromium singleton locks, and re-launches via `~/.local/bin/start-server` under `setsid` — the field-tested manual recipe, wrapped. It is explicitly **not** a `pi-weather-server` restart (that bounces the Node server, not the browser). Two safety touches: a **two-tap confirm** (the screen blanks ~15 s on relaunch), and the button appears **only when a relaunch would actually change the applied scale** — `GET /api/display-scale` now reports `applied` (read from the running Chromium's live `--force-device-scale-factor`), so re-selecting the value already in effect shows nothing. Git-pull-deployable (the script lives in `deploy/`, not `~/.local/bin`). 3 new unit tests (528 total).
- **"Show test alerts" — a localhost-only toggle (Settings → Local preferences) to reveal NWS test/exercise alerts for R&D.** Companion to "Show advisory alerts": a per-device opt-in (off by default) that surfaces the otherwise-hidden test alerts (CAP status ≠ "Actual") so the maintainer can see how the app renders them. **Localhost-only by construction** — the toggle row only appears for a local client (`isLocal`), and the server honors the `showTest=1` query param it drives **only for local requests** (`req.isLocal`, the unspoofable socket peer; a remote client neither sees the toggle nor receives the data, even with a forged param). A revealed test alert is unmistakable: a neutral outlined **TEST** badge beside the source badge **and** a "TEST ·" title prefix — the real severity tier is kept so the authentic render is visible. `GET /api/weather-alerts` and `GET /api/nearby-alerts` gain an optional `showTest=1` param (`docs/api.md`); EN/FR/ES.

### Changed
- **Client build toolchain moved to Babel 8 (`@babel/core` / `preset-env` / `preset-react` 7 → 8).** Dependabot proposed the three `@babel/*` majors as three separate PRs (#280/#281/#282), each of which failed the client build with `ERESOLVE`: the packages are peer-interdependent (`preset-env@7` requires `core@^7`), so a single-package bump can never resolve — they must land together. Done here as one coordinated bump. Babel 8 changes two defaults that touch our minimal `.babelrc`: `preset-env`'s default target moved from `">= 0%"` (ES5-everywhere) to `"defaults"` (modern browsers), and `preset-react`'s default runtime moved from `classic` to `automatic`. Both are now **pinned explicitly** in `.babelrc` — `preset-env { targets: "defaults" }` (right for the kiosk fleet's recent Chromium/Firefox) and `preset-react { runtime: "automatic" }` (aligned with React 18's JSX transform) — so the build is deterministic and no application code changed. Net effect: `dist/bundle.min.js` shrinks **~107 KiB (−5.3 %)** from the modern targets doing less down-transpilation. Build passes with 0 errors; smoke-tested on localhost (full UI render, live data, 0 console errors, Settings interaction). **Build-tooling only — Babel runs at build time on the dev machine, never on the Pis (they `git pull` the committed `dist/`), so there is no fleet runtime impact.** Note for other build machines: Babel 8 requires Node `^22.18 || >=24.11`. Supersedes Dependabot PRs #280, #281, #282.

- **Dependency maintenance (non-security), 2026-07.** Routine Dependabot bumps with no behaviour change, taken as three grouped PRs: **server** — `@anthropic-ai/sdk` 0.105.0 → 0.111.0 and `axios` 1.18.0 → 1.18.1 (PR #288); **client prod** — `axios` 1.18.0 → 1.18.1, `i18next` 26.3.1 → 26.3.6, `react-i18next` 17.0.8 → 17.0.9 (PR #296); **client dev-tree** — `eslint` 9.39.4 → 9.39.5, `eslint-plugin-jsdoc` 63.0.7 → 63.0.13, `webpack` 5.107.2 → 5.108.4, `webpack-cli` 7.0.3 → 7.2.1, `postcss` 8.5.15 → 8.5.18, `postcss-preset-env` 11.3.1 → 11.3.2, `autoprefixer` 10.5.0 → 10.5.2, `globals` 17.6.0 → 17.7.0 (PR #297). The six SDK minors are all Managed-Agents / beta-header / new-model surface — none of it touches our call site (`new Anthropic({apiKey, maxRetries, timeout})` + `messages.create` in `aiSummaryCtrl`); axios 1.18.1 is Node-adapter bug fixes (`maxBodyLength` now passed through to follow-redirects, guarded `socket.setKeepAlive`, non-enumerable `AxiosError#cause`). Client `dist` rebuilt so the bundled client bumps actually reach the fleet — the kiosk runs the committed bundle, so a client-side bump is inert until a rebuild lands. Build green (0 errors), 565 server tests pass. `npm audit`: **server 0 vulnerabilities**; the client **dev-tree** carries 3 open high alerts (`fast-uri` ×2 via `eslint-webpack-plugin` → `schema-utils` → `ajv`, and `brace-expansion`) — build-time only, absent from `dist/bundle.min.js`, no runtime exposure on the Pis. **Server deps must be reinstalled on each Pi to take effect** (the in-app updater runs `npm ci --omit=dev`; a bare `git pull` does not).

### Security
- **Client dev-tree cleared of its 3 open high alerts (`fast-uri` ×2, `brace-expansion`) — build-time only, no fleet exposure.** `fast-uri` 3.1.2 → 3.1.4 landed as a Dependabot security PR (#298; host-confusion advisories GHSA-v2hh-gcrm-f6hx / GHSA-4c8g-83qw-93j6, reached via `eslint-webpack-plugin` → `schema-utils` → `ajv`). `brace-expansion` 1.1.14 → 1.1.16 (GHSA-3jxr-9vmj-r5cp / GHSA-mh99-v99m-4gvg, via `eslint-plugin-react` → `minimatch`) had to be done by hand: **Dependabot's own security-update job for it kept failing**, so it never opened a PR. Both are lockfile-only, dev-scope, and absent from `dist/bundle.min.js` — a clean `npm ci` + `npm run prod` leaves the bundle **byte-identical**, confirming zero runtime reach on the Pis. `npm audit` is deliberately **not** driven to zero afterwards: with `brace-expansion` patched, npm still derives a cascade (`minimatch` → `@eslint/config-array` / `@eslint/eslintrc` / `eslint` / `eslint-plugin-react`) whose only proposed remedy is `npm audit fix --force` **downgrading `eslint-plugin-react` 7.37.5 → 7.22.0** — a breaking change to "fix" packages that already resolve to the patched version. The GitHub alert board (the authoritative one) reads **0 open**.
- **Note on the auto-merge safety net:** PR #298 was a genuine security update, yet `dependabot/fetch-metadata` returned an **empty `ghsa-id`** for it (the PR carried only the `dependencies` label and a `dependency-type: indirect` trailer), so the `dependabot-auto-merge` workflow's gate did not arm and the PR sat waiting for a human. The net appears not to cover **transitive/indirect** security bumps — worth revisiting before relying on it as the backstop it was built to be (2026-05-24 rationale: the qs CVE PR #157 sitting open 24 h).

- **`form-data` → 4.0.6 (clears 2 high Dependabot alerts), plus axios 1.18.0 for cross-origin redirect-header hardening.** `form-data` (a transitive dependency via axios, present in both the server and client trees) carried a high-severity CRLF-injection advisory (GHSA-hmw2-7cc7-3qxx — unescaped multipart field names / filenames); it's bumped to 4.0.6 in both lockfiles, clearing **both** high alerts. Real-world exposure here was low (the app never builds multipart bodies from attacker-controlled field names), but it clears the security board. Taken in the same pass: **axios 1.17.0 → 1.18.0** (server + client) — 1.18.0 strips caller-specified sensitive headers on cross-origin redirects, so an outbound API key (Tomorrow.io / Mapbox / Anthropic / LocationIQ) can't leak to another origin if a request were ever redirected off-host; **`@anthropic-ai/sdk` 0.102.0 → 0.104.1** (server, minor); and **js-yaml → 4.2.0** (client dev-tree, clears a moderate quadratic-complexity DoS advisory surfaced by the same audit). Client `dist` rebuilt for the bundled axios bump; `npm audit` reports **0 vulnerabilities** on both trees. Server deps must be reinstalled on each Pi to take effect (the updater recipe's `npm ci --omit=dev`, not a bare `git pull`). Supersedes Dependabot PRs #259/#260 (form-data) and #261/#263 (axios); #262 (postcss-preset-env, dev) deferred as trivial.

### Fixed
- **Waking the kiosk from sleep no longer leaves the screen stuck black — the wake-restore brightness write is now verified and retried (bounded).** On wake (screensaver stage → 0) the app writes the pre-sleep brightness back, but that single write was best-effort with the error swallowed (`.catch(() => undefined)`) and no read-back. On the EDATEC **ED-MONITOR** series, brightness rides a DDC/CI i2c channel where `ed-ddc-server brightness write` can transiently time out (server returns 504, client swallows it) — leaving the backlight at the stage-2 value (`0` = black) with no on-screen way back (only the monitor's physical brightness buttons recovered it, which is how the failure mode was diagnosed). The wake branch (`components/App/index.js`) now **writes, reads `/api/brightness` back, and re-writes if the screen is still darker than the target**, capped at `RESTORE_MAX_ATTEMPTS` (4) so a panel that genuinely can't reach the target never loops forever. The retry decision is a pure helper (`services/brightnessRestore.js`, `nextRestoreAction`) with 16 regression tests locking the "still-dark → retry" and "always bounded" properties (553 total); an in-flight loop is cancelled if another sleep-stage transition fires. Reads the real hardware state, so it definitively covers the ED-MONITOR DDC case; on a sysfs backlight (the 7" DSI) the read-back reflects the written value, so it catches a failed write but not a panel blanked by `bl_power`/DPMS with a correct value on file — a separate follow-up if that surfaces. Client-only, no endpoint or server change; git-pull-deployable (dist committed).
- **Dock: the debug button no longer paints behind the "Services · OK" status chip on the 10.1" HMI kiosk (1024 px CSS).** The v3 `BottomDock` lays `ControlButtons` (`flex: 1; min-width: 0`) beside the `HealthIndicator` chip; its button groups are `flex: 0 0 auto` (never shrink) and pack left, so when the row is wider than the space the flex box grants it, the rightmost buttons **overflow to the right, under the chip**. On the 10.1" HMI kiosk — an 800×1280 panel rotated to landscape with `DISPLAY_SCALE=1.25`, so Chromium sees 1024 px CSS → LayoutPi — with the debug trio present (`isLocal` via RPi Connect + `DEBUG=true`), the row ran ~55 px past its box and the last System button (**debug**) rendered behind "Services · OK", making it untappable. Root cause is a stale breakpoint: the chip's icon-only collapse (and the group-label hide) fired only at `max-width: 980px`, tuned for the 7" official screen (~932 px) — the 1024 px HMI kiosk sat just above it, keeping both the full-text chip *and* the group labels. Fixed by collapsing the chip to its glanceable dot across the **whole** non-desktop band (`HealthIndicator/styles.css`, `max-width: 980px → 1279px` — the exact complement of the AmbientLayers `min-width: 1280px` desktop breakpoint), which realises the intent already documented in the component ("the text label CSS-hides on the 7" Pi kiosk … so the dot still reads as a glanceable health signal on narrow docks"). Frees the ~100 px the row needed. The three group labels (Carte / Vues / Affichage / Système) are **kept** on the Pi dock — the maintainer's call; they carry the toolbar's category rhythm — so the full-text chip is the nicety that yields. The full "Services · OK" text still shows on LayoutDesktop (≥ 1280). CSS-only, no server change; git-pull-deployable (dist committed).
- **Priority-views (v3.3) model now activates on the CSS *viewport* height, not the device screen height — a display-scaled small panel gets the compact model like the 7", regardless of browser.** `priorityViewsEnabled()` (`client/src/ui/piLayout.js`) keyed its auto-detect on `window.screen.height ≤ 540`, which has two blind spots the CSS viewport height doesn't. (1) **Blind to the display scale:** the v2/v3.2 stacked rail overflows as a function of the CSS height available to it (`native ÷ DISPLAY_SCALE`), but `screen.height` reports the *device* height — so a 1024×600 panel auto-scaled to 1.25 (CSS viewport **819×480**, exactly as height-starved as the 7" 800×480, the overflow that motivated v3.3) reported `screen.height` 600 > 540 and was left on the **overflowing** stacked rail. (2) **Browser-divergent:** `screen.height` reports native px on Chromium but CSS px on Firefox under a `layout.css.devicePixelRatio` pref, so the same hardware could gate differently per kiosk browser. Both fixed by switching the auto-detect to `matchMedia("(max-height: 540px)")` — the CSS viewport height, consistent across browsers and correct under the display scale. The property the device signal was chosen for is preserved: the v3 font-size preference is `zoom` scoped to the `.rail` subtree and **never changes the viewport**, so the media query is stable across the S/M/L text sizes (the model can't flip on the same screen). The `localStorage.forcePriorityViews="on"` dev override is unchanged. **No change for any currently-deployed panel** — the 7" 800×480 stays ON (CSS 480 ≤ 540), the 10.1" 1024×640 panels stay on the v3.2 rail (640 > 540); the behavioural delta is limited to a display-scaled ~480-CSS-height panel whose native `screen.height` was > 540 (a 1024×600-class 7"). Extending the model to the roomier 1024×640 panels is a separate threshold decision, not this signal fix. Display-only, no server change. See `docs/v3.3-priority-views-design.md` §Gating.
- **Kiosk relaunched via the "Relaunch kiosk" button no longer dies on the next server restart / fleet redeploy / in-app update.** The `POST /api/relaunch-kiosk` flow (`displayScaleCtrl`) spawns `deploy/relaunch-kiosk.sh` from inside the Node server, which lives in `pi-weather-server.service`'s cgroup. The old `setsid nohup start-server` kept the launcher there, and `setsid` changes the session but **not** the systemd cgroup — so `start-server` and ~8 of 9 Chromium processes (zygote/GPU/renderers; only the main process self-scopes into its own `app.slice` scope) stayed in the service cgroup. A later `systemctl --user restart pi-weather-server` (no `KillMode` set → default `control-group`; the same restart issued by a fleet `git pull` redeploy **and** by the in-app updater `POST /api/update`) then SIGTERMed that whole cgroup, killing the kiosk — with nothing to respawn it (`start-server` runs the browser in the foreground; the XDG autostart fires once per session). Reproduced deterministically: a button-relaunched kiosk went from running to gone across one server restart. **Fix:** `relaunch-kiosk.sh` now launches the kiosk via `systemd-run --user --scope` (legacy `setsid nohup` fallback only when `systemd-run` is absent), which re-parents `start-server` — and thus the whole Chromium tree — into a transient scope unit that is a **sibling** of `pi-weather-server.service` under `app.slice`, exactly where the XDG-autostart kiosk already lives (which is why those survive a restart). Launch output is now also appended to `~/.local/state/pi-weather-station/kiosk.log` so a failed relaunch is no longer silent. Affected only the Pis where the relaunch button had been used (the 2 with a `DISPLAY_SCALE` override); autostart-launched kiosks were never in the service cgroup. Git-pull-deployable (script lives in `deploy/`). The deeper "no respawn after a browser crash" gap is tracked separately on `ROADMAP.md` (dedicated `Restart=always` kiosk service). See `incident_kiosk_cgroup_killed_by_server_restart.md`.
- **NWS test/exercise alerts (CAP status ≠ "Actual") no longer render as real alerts.** NWS disseminates Test / Exercise / System / Draft messages on the *live* alerts feed at real CAP severity — e.g. the National Tsunami Warning Center's periodic *Test Tsunami Warning* that covers the entire US + Eastern-Canadian coast at severity **Extreme**. With no status filter these surfaced everywhere a real alert does: a full red "Tsunami Warning" banner (the literal "TEST" was even scrubbed from the headline by the intro cleaner), a coast-wide red **map polygon** via the nearby-alerts overlay, and the **Sense HAT** LED matrix. NWS alerts are now tagged `isTest` (`server/govAlertSources/_shared.js → isTestStatus`) and **default-hidden at the orchestrator** (`govAlertsCtrl.getActiveAlertsAt` + `getNearbyAlertsAt`), so the gate covers the banner, the map overlay **and** the Sense HAT in one place — not just one HTTP endpoint. Hidden by default everywhere; never sent to remote clients. While here, the NWS zone-geometry enrichment (`nws.js`) is now **lazy** (a hidden test alert triggers no zone fetch at all) and **bounded to ~10 concurrent fetches** (the tsunami test alone spans **437** zones — previously 437 simultaneous requests to api.weather.gov). New `test/nwsTestStatus.test.js` + `test/alertTestStrip.test.js` (537 total).
- **Current-conditions Gust tile (`MetricsGrid` 2×2) no longer shows a permanent "—".** The v3.2 decision-grade 2×2 (Wind / **Gust** / UV / Humidity) reads `windGust` from the *current* Tomorrow.io timestep, but `windGust` was never in `CURRENT_FIELDS` (`server/proxyCtrl.js`) — only `HOURLY_FIELDS` / `DAILY_FIELDS` request it (for the Vent chart's gust series). So the tile rendered a dash for every location while the forecast chart right beside it clearly showed gust forecasts (e.g. "19 mph gusts") — a confusing mismatch reported from the field. Fixed by adding `"windGust"` to `CURRENT_FIELDS`; the field travels in the same Tomorrow.io call (no extra request volume), and the addition bumps `CURRENT_FIELDS_HASH`, which orphans every cached `current` entry on the fleet so the next fetch picks up the new shape (one fresh fetch per Pi, no manual cache wipe). Server-side, no client change — the tile already handles the value and its null fallback.
- **Current-conditions Visibility tile (`MetricsGrid` 2×2 / Conditions view) no longer shows a permanent "—".** Same root cause as the Gust tile above: the tile reads `visibility` from the *current* Tomorrow.io timestep, but `visibility` was never in `CURRENT_FIELDS` (`server/proxyCtrl.js`) — it wasn't in `HOURLY_FIELDS` / `DAILY_FIELDS` either. So the tile rendered a dash for every location. Fixed by adding `"visibility"` to `CURRENT_FIELDS`; the field travels in the same Tomorrow.io call (no extra request volume), and the addition bumps `CURRENT_FIELDS_HASH`, which orphans every cached `current` entry on the fleet so the next fetch picks up the new shape (one fresh fetch per Pi, no manual cache wipe). Server-side, no client change — the tile already converts the value to the user's distance unit (mi/km) and handles its null fallback.
- **Update-available badge no longer pins the Pi GPU (kiosk ran ~12 °C hotter with the fan cycling).** The toolbar's "update available" dot (`ControlButtons`, shown whenever `updateAvailable`) pulsed via `animation: update-pulse … infinite`, animating `transform` + `opacity` — both *composited* properties. On the Raspberry Pi's V3D GPU an infinite composited animation keeps the Chromium GPU process recompositing every vsync for as long as it runs, and the badge is up most of the time across the fleet (any installed-vs-latest gap leaves it on between releases). A field Pi sat at ~66–67 °C / ~20 % GPU-process with the fan cycling on a thermal trip point; applying the pending update made the badge disappear and the temperature dropped to ~54 °C immediately, isolating the badge as the load. Fixed by making the pulse **finite**: `update-pulse 2s ease-in-out 4 forwards` — it pulses 4× (~8 s) when the badge mounts (enough to catch the eye when an update is detected) then `forwards`-holds a steady dot, so the compositor falls back to idle while the update is still pending. A static orange dot still flags "update available". CSS-only; covers both the local and remote badge instances. Surfaced via an on-Pi thermal investigation; see the GPU-idle note for why a `box-shadow`/colour pulse would not have helped (it just moves the per-frame cost from the GPU compositor to the CPU renderer).
- **Pi/mobile clock (`TimeBlock`) ticked at 1 Hz despite showing only HH:mm.** The v3 clock slab re-rendered and re-ran its `Intl.DateTimeFormat` work every second via a 1 s `setInterval`, even though it displays no seconds — 60× more renderer wakeups than the display can change, continuously, on an always-on kiosk. This is the exact waste already fixed in `HeroBand` (the desktop clock) but never ported to `TimeBlock`, which is the clock actually mounted on the 7" Pi and the mobile layout. Switched to a **minute-aligned chained `setTimeout`** (mirrors HeroBand): each tick recomputes the next minute boundary so the phase self-heals after background-tab timer throttling / sleep-wake / NTP step, with a `visibilitychange` resync for a backgrounded mobile tab returning to view. Renderer wakeups for the clock drop ~60×. Display-identical, no behaviour change.
- **Debug panel (v3) — CPU temperature and fan speed are live again, and colour-coded.** The v2 Debug panel polled `/api/debug/cpu-temp` + `/api/debug/fan-speed` every 5 s and coloured the temperature (green/amber/red); the v3 `DebugPanel` migration wired only the one-shot `/api/debug` snapshot, so the Server KPI rows showed a value **frozen at panel-open time** and with no colour. Restored both: the live 5 s poll now lives inside `BucketServer` (so it starts/stops with the Server-KPI section's own mount, zero polling when it isn't pinned, automatic cleanup on close), and the reading escalates **neutral → amber (≥ 60 °C) → red (≥ 75 °C)**. The thresholds are re-grounded on the actual **CM5 / Pi-5 active-cooler fan trip points** (50 / 60 / 67.5 / 75 °C, hardware-critical 110 °C) rather than the v2 comment's Pi-4 figure: amber spans the fan-ramp band (audible by trip 3 ≈ 67.5 °C), red marks trip 4 (fan maxed). No green "good" tier — the night-red palette is intentionally mono-red, so the code only escalates. Server endpoints unchanged (they already existed); display-only on the v3 client. Surfaced during the on-Pi thermal investigation that produced the two fixes above — the live readout would have been the right tool for it.
- **AI weather summary — French/Spanish summaries no longer drift to English under imperial units.** The Claude prompt opened with the language instruction ("Write … in French"), but a prompt dense with imperial/US unit tokens (°F, mph, miles) anchored Haiku to English by recency, so `lang=fr`/`es` with imperial units returned an *English* summary while metric returned the correct language — the same English-anchoring that already forced the hard-coded radar-paragraph label. Fixed in `server/aiSummaryCtrl.js`: the opening now says "entirely in {language}", the unit instruction notes the unit system doesn't change the writing language, and a closing reminder is appended at highest recency (right before generation, non-English only). Verified fr/es + imperial → correct language across fresh builds; metric unchanged. Server-side (no flag) — affects the whole fleet, and the legacy v2 AI summary too (same endpoint).
- **Settings → Advanced → "AI · radar analysis" toggles no longer wrap word-per-word on the 7" kiosk.** The `.grid2` toggle grid promoted to 2 columns at ≥ 760 px, which deliberately put the 800 px kiosk in 2 columns — leaving each toggle's multi-line sub-text only ~150 px, so it wrapped one word per line. The breakpoint moved to ≥ 1280 px: the whole kiosk family (< 1280) now renders single-column (full-width sub-text), and only the wide desktop settings panel keeps 2 columns. CSS-only.
- **Temperature chart — the peak value label no longer clips at the top of the plot area.** On the Temp tab, the max/min key points get a value label drawn *above* the point (`chartjs-plugin-datalabels`, `align: "top"`). When the data max coincided with the top gridline (e.g. an 82° peak landing exactly on the 82° tick), the peak sat flush against the plot-area top and its label overflowed past the canvas edge — only the bottom of the digits showed. The `layout.padding.top: 16` headroom wasn't enough (the label height + offset ≈ the padding, so its top row clipped). Fixed by adding a `grace: "10%"` band to the temp y-axis (`MetricChart`) so the scale always extends a fraction of the data range beyond the max/min — the peak sits below the top gridline with room for its label, pixel-independent across font-size zoom and any temperature range. Temp only (wind/precip carry no key-point labels). Display-only.
- **NWS tropical products (Hurricane Local Statement / Tropical Cyclone Statement) now parse cleanly — no leaked `**` markers, no raw dash rules, no mis-filed sections.** These longer-form products mix two header styles the alert parser didn't fully handle: a Markdown-bold headline (`**Potential Tropical Cyclone One Expected to Bring Heavy Rainfall…**`) and "setext" section headers (a title on one line, a rule of dashes on the next — `SITUATION OVERVIEW` / `POTENTIAL IMPACTS` / `PRECAUTIONARY/PREPAREDNESS ACTIONS` / `NEXT UPDATE`). `alertParser` only knew the `* WHAT:` asterisk-bullet / `KEYWORD...` / `Heading:` forms, so on a Houston/Galveston PTC One statement the `**` printed verbatim, and each dash-underlined header **leaked into the previous section's body as raw text — dragging its ASCII dash rule with it** — while its content got mis-filed under the preceding asterisk bullet (the *Situation Overview* prose rendered under the **Storm Information** icon, *Next Update* under **Additional Sources**). Fixed in `client/src/ui/alertParser.js`: a pre-pass strips `**` pairs (we render plain text, and `**` never appears in the bullet markup) and rewrites each setext header into a canonical `* HEADER:` bullet (dropping the dash rule) so the existing split + lead-extraction path picks it up and classifies it (`POTENTIAL IMPACTS` → impact, `PRECAUTIONARY/PREPAREDNESS ACTIONS` → action). The product's **two-level hierarchy is preserved**: these dash-underlined headers are NWS *Level-1* sections that group the `* ` bullets beneath them (`NEW INFORMATION` → *Changes / Current Watches / Storm Information*; `POTENTIAL IMPACTS` → *Flooding Rain* …), so the parser flags them (`group: true`) and `AlertDetailInline` renders them as a **full-width eyebrow divider** (no icon column) with the icon-led bullet sections beneath reading as subordinate — instead of laying everything out flat, which made a body-less container like `NEW INFORMATION` look like an orphan title with its items floating beside it. The Special Marine Warning "the lead IS the content" case (a single-line `* Until 845 PM CDT.` whose whole content is the lead) is preserved. Display-only, no server change. 3 new regression tests (`test/alertParser.test.js`, 503 total). Surfaced on the v3 alert detail panel during the 2026-06-16 Gulf system.
- **NWS `- ` sub-items in an alert now render as a real bulleted list instead of a run-on paragraph.** Storm coordinates under *Storm Information* (`- About 220 miles…` / `- 27.3N 97.6W` / `- Storm Intensity…`) and the per-hazard bullets under *Flooding Rain* / *Wind* / *Surge* / *Tornadoes* are line-leading `- ` items in the NWS text. The v3 body rendered each section's detail by splitting on blank lines only, so the single newlines between those items folded to spaces and the whole list collapsed into one wall of text. A new pure helper `splitBody()` (`alertParser`) walks the detail into ordered paragraph/list blocks — a line-leading `-`/`•` + whitespace starts a list item (soft-wrapped continuation lines fold in), while an inline ` - ` separator (`Galveston TX - 27.3N`) and numeric ranges (`1-3 feet`) are left intact — and a shared `RichText` renderer in `AlertDetailInline` emits a real `<ul>`. Matches how AccuWeather renders the same product; we additionally keep the cleaner structure (no `**`, no dash rules, group hierarchy). Display-only. 4 new `splitBody` unit tests (`test/alertParser.test.js`, 508 total; verbatim copy synced).
- **Bare URLs in an alert description no longer overflow and clip at the slab's right edge.** NWS description bodies embed plain-text URLs (e.g. `http://www.weather.gov/safety/flood…`) — a single token with no break opportunity. The v3 alert-detail body (`AlertDetailInline`) had no `overflow-wrap`, so a long URL ran past the content width and got cut off at the right edge (observed on a Houston Flood Watch). Added `overflow-wrap: anywhere` to the body text classes (`.text`, `.sectionDetail`, `.groupBody`) — the same defensive treatment `AlertBanner` already applies to its title — so the URL wraps within the slab. The URL stays plain text (kiosk-safe; per the QR-only rule it's never turned into a clickable `<a>`). Display-only, CSS-only.
- **Alert polygons get a dark casing in light mode so the boundary stays glanceable against the cream basemap.** The alert-zone polygons painted a tier-coloured stroke alone (`tierColour`, 2 px + 15 % fill), but the warm alert hues lose luminance contrast against the warm, light basemap — orange ≈ 2.3:1, yellow ≈ 1.3:1, both **below the 3:1 floor** for a graphical boundary (only red, ≈ 3.7:1, read acceptably). The dark-casing contrast trick already used for the radar rings (`buildRingLayers` draws a `RING_OUTLINE_COLOR` `#3a3938` outline under the bright stroke) was **never applied to the alert polygons**. A new shared `buildAlertPolygonLayers()` (`WeatherMap/geometry.js`) now renders the polygon as stacked layers — a solid dark casing (weight 2 + `RING_OUTLINE_EXTRA_WEIGHT`) beneath the coloured stroke + 15 % fill — **in light mode only**, lifting the boundary edge to ≈ 8.5:1 while keeping the tier colour for severity identity. Dark mode already contrasts the same hues against the near-black basemap, and nightRed deliberately collapses to a single red family (Phase 3 A1) that a grey casing would break — both keep the single coloured layer. Applies to both the single highlighted-alert overlay and the nearby-alerts survey polygons; the ascending-severity paint order is unchanged. Display-only, no server change. Surfaced while comparing alert-polygon contrast across the light / night / nightRed palettes.
- **Overlapping nearby-alerts polygons now show the most severe tier on top — a Flood Warning no longer reads as a yellow Advisory.** When a location sits under several alerts at once (a narrow Flood Warning nested in a broad Flood Watch + Advisory, or two zone-based alerts sharing one county polygon), the survey painted the polygons in the order the server hands them back — **worst-first** — and Leaflet paints later-inserted layers on top, so the *least* severe polygon (yellow Advisory, drawn last) ended up over the *most* severe (red Warning, drawn first). Where the geometries overlapped the red was buried under the yellow fill/border, and for two alerts sharing an identical zone the area read entirely yellow even though a Warning covered it. Fixed by rendering the survey polygons in **ascending** severity (`TIER_PAINT_ORDER`) so the worst tier is inserted last and paints on top; nested polygons now show the broad lower-tier ring with the severe inner polygon dominant, and a shared zone takes its worst tier's colour. Display-only, no server change. Reported by k5map (issue #252).
- **Nearby-alerts tap popup no longer "sticks" (re-appears) after tapping "Re-center here".** The re-center button moved the location correctly but the survey popup popped back up at the tapped point instead of closing. Root cause is an event-timing race, not the re-center logic: clicking the button removes the popup from the DOM **synchronously inside the click handler**, which strips Leaflet's popup-click guard (the `_leaflet_disable_click` flag lives on the popup container) **mid-propagation** — by the time the originating click reaches the map, Leaflet no longer sees it as a popup click, fires a map `click`, and the debounced `handleMapClick` re-opens a survey popup at that point. (Leaflet's own built-in popup close button sidesteps this by calling `DomEvent.stop`; our custom button didn't.) A synthetic `.click()` never reproduced it because React doesn't flush the unmount mid-dispatch — only a real, trusted pointer click does. Fixed by **deferring `setSurveyPopup(null)` to the next tick** so the popup stays mounted until the click finishes propagating, letting Leaflet's guard swallow the click exactly as it does for any other in-popup click (verified live: a real click inside a popup that is *not* removed never leaks a map click). Touch + mouse; no server change. See `incident_survey_popup_recenter_click_leak.md`.
- **Alert severity chip now prints the real product type — a Heat Advisory reads "Avis", not "Veille".** The `SeverityChip` derived its word purely from CAP severity (`minor→Advisory`, `moderate→Watch`, `severe/extreme→Warning`), but those words are NWS/ECCC **product types**, not severity levels — so a Heat **Advisory** (CAP severity *Moderate*) printed "Veille" (watch), falsely claiming it was a watch. Surfaced live on a Houston/Nichols Heat Advisory. Fixed by **decoupling the two axes the chip conflated**: the **colour** still comes from severity (yellow/orange/red — the intentional 3-tier collapse), but the **word** now comes from the actual product type parsed from the English event name (new pure helper `eventProductType()` in `ui/alertLogic.js`: Warning > Watch > Advisory > Statement, with a severity-derived fallback). Works for both sources (NWS `event`, ECCC `alert_name_en` are both English). New locale key `alert.severityStatement` (Statement / Bulletin / Boletín) for *Special Weather Statement*. While here, the chip's internal colour-tier slugs + tokens were renamed from product-type names (`advisory/watch/warning`, `--sev-adv/watch/warn-*`) to severity names (`low/med/high`, `--sev-low/med/high-*`) so the colour layer no longer borrows product-type vocabulary — purely internal, colour output unchanged. 4 new regression tests (`test/severityProductType.test.js`).
- **NWS zone-based alert polygons no longer have a hole over `GeometryCollection` zones.** A Houston Flood Watch drew its footprint over every surrounding county *except Houston itself* — a gap exactly at the user's location. NWS serves most of these alerts by **forecast zone** (`feature.geometry: null`, resolved from `properties.affectedZones`), and a few zones — e.g. `TXZ213` "Inland Harris" over Houston — are returned as a GeoJSON **`GeometryCollection`** (mixed Polygon + MultiPolygon) rather than a single polygon. `nwsZones.js` accepted only `Polygon`/`MultiPolygon`, so it **silently dropped** the GeometryCollection zone, leaving its polygon out of the merged alert footprint while every plain-polygon neighbour drew normally. The alert **banner** stayed correct throughout (it comes from NWS's authoritative server-side point query, independent of the app's client-side zone→geometry resolution) — only the rendered polygon had the hole. Fixed by normalizing a `GeometryCollection` to a `MultiPolygon` in `getZoneGeometry` and handling it recursively in `mergeAsMultiPolygon`, so every downstream consumer (Leaflet render + the `pointInPolygon` / `circleIntersectsPolygon` server tests) sees a clean MultiPolygon. Affects any NWS zone-based alert nationwide that covers a GeometryCollection zone — Houston merely surfaced it. 7 new regression tests in `test/nwsZones.test.js`.
- **Nearby-alerts radius ring no longer hides under a radar ring at 50 / 100 km (km mode).** The alert-radius slider's km stops (50, 60, …, 100) include the two values where the dashed survey ring lands exactly on a radar analysis ring (inner 50 km, outer 100 km) — the dotted ring drew pixel-for-pixel over the radar ring and read as invisible. (In mi mode the radar rings are 30 / 60 mi while the alert ring is still drawn from km, so they already sat ~1.7 / 3.4 km apart and were visible — this is why miles never showed the bug.) When the drawn ring coincides with a *currently-drawn* radar ring (inner whenever radar analysis is on; outer only with the extended radius), it's now nudged 3 km outward so it stays legible. Display-only: the survey *query* radius is unchanged, and mi mode is untouched (the 0.5 km coincidence test never trips there).
- **Nearby-alerts radius ring now reads as blue in light mode.** The ring's light-mode colour was a muted slate (`#3a5a78`) that shared the exact red channel (and a close green channel) with the radar calm-rings' grey (`#3a3938`) — only the blue channel differed, so against the light, colourful basemap it read as "grey with a hint of blue" and was indistinguishable from the two radar rings (reported on-screen). Bumped to a clearly-saturated blue (`#1565c0`) so the survey ring is visibly distinct from the radar rings, as the design always intended. Light mode only; dark mode (`#6a8ca8` cool blue vs the warm-grey radar rings) already read correctly. A rationale comment in `geometry.js` records the red-channel collision so the value isn't "tidied" back to a muted slate later.

### Changed
- **Radar focus mode (MIN) on the 7" Pi is now a pure radar view — the compact place/temp hero overlay is gone.** Entering radar focus (tapping the focus square under the Leaflet +/- zoom controls, or the dock's scrubber/timeline button in the priority model) collapsed the rail and pinned a small `HeroOverlayMin` place/temp/condition card over the top-left of the fullscreen radar. Per the maintainer's direction, focus mode should let the radar truly fill the screen: the hero overlay is removed so nothing sits over the map (the gov-alert `FloatingMiniBanner` still overlays when an eligible alert is active — a deliberate safety exception so focus mode never silently hides a severe alert). The at-a-glance place/temp readout is one tap away in the rail (toggle the focus square back to MID). Applies to both the v3.2 focus toggle and the v3.3 scrubber-into-MIN path. The now-orphaned `HeroOverlayMin` component was deleted. Display-only, no server change.

### Added
- **AI summary view on the 7" Pi (v3.3 priority model).** The dock's IA (sparkle) button — a dead toggle in the priority glance since the AI prose left the rail — now opens a full-rail maximized **AI view** (`AiView`) presenting Claude's existing 3-paragraph summary as labelled sections titled by their **real period**: « Maintenant » / « Ce soir | Cette nuit | Demain » / « Analyse radar ». Mounted lazily (only in the `ai` layout state) so the paid Anthropic call fires on open, not as background overhead; the summary is fetched through a new shared `useAiSummary` hook (extracted from the legacy inline slab) with clean loading / unavailable states. To title the second section concretely, **`GET /api/weather-summary` now returns a `period` field** (`"evening"` / `"overnight"` / `"tomorrow"` / `null`, server-derived from the local hour + data availability; `docs/api.md` updated) — an additive, integrator-visible response change shared with the legacy summary. The view is behind the opt-in `localStorage.forcePriorityViews` flag (7" 800×480 only). EN/FR/ES.
- **v3.2 "3 états radar" — the 7" Pi radar screen now has three layout states (MIN · MID · MAX), one tap apart.** A single `piLayoutState` enum (`"min" | "mid" | "max"`) drives the whole Pi shell via `data-pi-state`, replacing the old two-state focus boolean (kept as a derived `piRadarMaximized` shim so the Leaflet-side consumers — WeatherMap, MapResizer — migrate independently). **MID** (default) is the split screen, but the info column is re-conceived as the radar's *companion* rather than a mini-dashboard: the map answers "where is the precip", the column answers "what does it feel like / when does it change". Top-to-bottom — the gov-alert stack · a slim clock · the hero anchored on **feels-like** · a new **NowcastLine** · air quality · a decision-grade 2×2 (**Wind / Gust / UV / Humidity**) · indoor · a "Prévisions" button into MAX; the forecast chart and the AI prose leave the glance. **MIN** is radar fullscreen (the old focus mode), now with a compact place/temp **HeroOverlayMin** pinned over the map and the dock hidden so the radar truly fills the screen. **MAX** is forecast-forward: the map shrinks to a frozen ~190 px thumbnail (map chrome hidden, RainViewer frame animation paused to spare the Pi GPU) and the forecast chart fills the full-width rail — reached from the "Prévisions" button or by **tapping the NowcastLine**, left via the chart's restore button.
  - **NowcastLine** (new, the keystone): surfaces the radar nowcast verdict the app *already computes* (`getRadarAlertState` — the same state machine the RADAR banner and the auto-tab selector consume) as one glanceable temporal line ("Précipitations fortes qui s'intensifient" + a trend arrow), collapsing to nothing in calm weather. It was previously only shown as a banner above the orange/red alert threshold; now it also rides the lean column and is the contextual shortcut into the forecast.
  - **MetricsGrid** re-spec'd from Wind / Humidity / UV / Pressure to the decision-grade **Wind / Gust / UV / Humidity** (pressure drives no everyday household call; gust + humidity do) — applies to all layouts.
  - LayoutDesktop / LayoutMobile are unchanged — they keep their existing in-rail behaviour (`piLayoutState` is `null` there, and the shared ChartTabs / WeatherMap / MapResizer / MetricsGrid changes are guarded on it). EN/FR/ES. 508 tests green; the full branch passed an adversarial multi-agent review pass. From the Claude Design "Prototype v3.2 — 3 états radar" handoff. *Follow-ups (see ROADMAP): re-surfacing the AI summary on Pi (a MAX tab or dock button), the elastic metrics grid under stacked alerts, and the context-promoted "spotlight" metric tile.*
- **v3.2 alert cards — a new air-quality (`AIR`) alert, plus a compact self-navigating gov card on the Pi rail.** Reworks the MID rail's top-of-rail alert stack so it matches the Claude Design handoff (compact one-row cards, one per source, stacked):
  - **Air quality becomes a banner-producing source (tag `AIR`).** When the server-normalized AQ `category` reaches the health-risk band — `high` (AQHI ≥ 7 / IQA > 100 / EPA AQI > 150) → orange, `veryHigh` → red — a new compact `ambient/AirAlertCard` escalates above the inline `AirCard`: an `AIR` category badge + the index's source badge (`AQHI`/`IQA`/`AQI`) + the reading in the project's existing AQ vocabulary (« 8 · Élevé »), with station / dominant pollutant / observation age behind a tap (`DetailsPopover`). Below the band the reading stays in the inline `AirCard` only — escalating "moderate" would keep the card up nearly year-round. The inline `AirCard`'s AQ row is **suppressed** (`suppressAqRow`) while the alert card is up so the AQHI isn't shown twice (pollen row, if present, stays). New pure `getAirAlertState()` in `ui/alertLogic.js` (keys on the normalized `category`, so one threshold covers AQHI / IQA / EPA AQI), 3 regression tests.
  - **The gov alert card goes compact + self-navigating on the 7" rail.** The `AlertBanner` gov head collapses to a single row — abbreviated severity chip (« AVERT. »), source badge, ellipsized title — and the multi-alert `1 / N` counter becomes a **tap-to-cycle** control that steps through the eligible alerts. This replaces the `AlertMiniCards` "other alerts" stack, **dropped from the Pi rail** to reclaim vertical space (it stays on desktop/mobile, which keep the full Phase-4 head) — but its **"restore N hidden alerts" pill is kept on Pi** (restore-only mode), so an alert dismissed via the detail footer's *Masquer* stays recoverable (without it, a dismissed alert was unrecoverable on the 7" until the 4 h auto-resurface — field-caught 2026-06-18). Tapping the row still expands the full description (`AlertDetailInline`); the full title is one tap away. On Pi the banner ✕ relocates to the detail footer (it crowded the cycle counter). New `SeverityChip` `abbreviated` mode + `alert.severity*Short` keys (EN/FR/ES) — the full word (« AVERTISSEMENT » ≈ 140 px) squeezed the one-row title to nothing.
  - **`AlertBanner`'s radar branch is suppressed on Pi** — v3.2 gives the radar verdict its own always-present surface (`NowcastLine`), so the banner no longer double-renders the same verdict on the MID rail (desktop/mobile keep the radar banner). New badge documented in `CLAUDE.md` + `AirAlertCard` JSDoc. EN/FR/ES. 511 tests green.
- **Auto-select forecast tab (opt-in, Phase 1).** A new **Settings → Local preferences → "Auto-select forecast tab"** toggle (per-device, `localStorage`, **off by default**) lets the forecast chart's metric tab (Temp / Wind / Precip) follow active weather: an ECCC/NWS alert or a forecast threshold (gust ≥ 90 km/h, precip ≥ 70 % over the next 6 h, apparent temp outside −25…32 °C, thunder/freezing-rain now) points the tab at the metric that explains it. A small source-badge reason chip (`NWS` / `ECCC` / `FCST`) marks an auto-switch and clears when the hazard passes; any manual tab tap holds the user's choice for 20 min; a **new** severe/extreme alert always wins. Motivated by — and built for — non-touch displays (a stable monitor with no mouse/keyboard) where the "don't yank an active reader" stage-0 inhibit is skipped (`navigator.maxTouchPoints === 0`): there's no one to interrupt, and the right tab is showing before anyone walks up. Deterministic hazard router (`client/src/ui/autoTabSelector.js`, pure + regression-tested), **null-on-calm**, switches **metric only** (never the 24h/5d period), with hysteresis + dwell anti-flap. No radar yet (Phase 2), no server change. EN/FR/ES. Design of record: `docs/auto-forecast-tab-selection-design.md`.
- **Auto-select forecast tab — Phase 2 (radar nowcast + two gating refinements).** Wires the radar class into the opt-in auto-tab selector and tightens two behaviours. (1) **Radar nowcast** — an active radar echo (RainViewer analysis via `getRadarAlertState`, maxSev ≥ 2 at ≥ mid confidence) now drives the tab to **Precip**, ranked below gov alerts and above the bare forecast. (2) **A2 priority override** — a **red + approaching + high-confidence** radar echo outranks an *orange* (moderate) gov advisory: it surfaces an imminent storm the radar sees before any warning is issued, while a **red** (severe/extreme) gov alert still wins outright and the new-severe-alert puncture still beats everything. (3) **B2 active-reader inhibit scoped to the forecast card** — the touch "don't switch under a reader" gate now keys on recent interaction with the *forecast card itself* (`slabRef` pointer/scroll, 60 s grace) instead of any global screen activity, so the tab can switch while you use the radar but not while you read/scroll the forecast (a tab switch is gentler than the routine RainViewer layer refresh). Non-touch displays (the stable monitor) stay uninhibited; the 20-min manual hold still wins on a tab tap. The A2 override carries **ENTER/EXIT hysteresis** (a "warm-band"): once it has committed Precip it holds the tab while the echo stays red and at least one axis (approaching *or* high confidence) still holds, so a single-tick flicker of the radar trend/confidence near a threshold can't seesaw the tab against a persistent orange gov advisory — only a genuine two-axis recede hands the tab back. The shared priority ladder is now one `pickHazardTab()` helper used by both the gated switch and the chip verdict so they can't drift. Still opt-in, default OFF, metric-only, null-on-calm. No server change. 15 new reducer tests (500 total).
- **The clock's date opens a "Saisons" popover — the next four turning points, year-round.** Tapping the date (desktop: behind the clock-panel hairline; Pi/mobile: the caption above the clock) opens a small popover listing the **next four solstices/equinoxes** with their full names, dates and day-counts (« Solstice de juin · 20 juin · dans 8 j » …). The **date** is the trigger — always on screen — so the list is reachable **all year**, not only near an event. The in-window « Solstice dans 8 j » countdown stays as enriching text beside the date (desktop: inline within the trigger; Pi/mobile: its own line below the clock). Reuses the existing `DetailsPopover` (portal-anchored, palette-aware, Esc / outside-tap to close) — the same shape as the sun/moon popovers — with the house tap affordance (dotted underline, `:active`, ≥ 44 px hit area, zero hover). New shared `Seasons` component (`SeasonsTrigger` + a `seasonCountdownLabel` helper, one home across HeroBand and TimeBlock) + `nextSolarEvents()` astronomy helper; restores the long-form `astronomy.solarEvent.*` names (the list rows) and adds `seasonsTitle` + `solarEventDays` keys (EN/FR/ES). `docs/ui-layout_{en,fr}.md` updated.

### Changed
- **Pi rail affordance redesign (v3.2 / v3.3) — one consistent tap vocabulary across the 7" rail.** Three affordances are now used consistently: a **maximize square** drills into the *same* topic at full size, a **dock button** *changes* topic, and a **dotted underline** opens a *popover* in place. Three concrete changes follow:
  - **NowcastLine is now a status-only radar line.** It no longer maximizes to the forecast on tap (a topic-jump disguised as a drill-in) — it is a plain container, not a button. The calm copy is re-anchored to the radar: instead of restating the sky ("Clear and sunny"), the dry-calm state now reads **"No rain within 100 km"** (the radar outer-ring radius + the active distance unit; "No rain within 60 mi" in miles) with a leading **RADAR** source badge so the line is honestly radar-sourced. The sky-adaptive sun/moon/cloud icon is kept (its low contrast on the quiet calm tier is fixed — the glyph now uses body ink instead of inheriting the soft-accent edge). The light-snow / light-precipitation sub-states keep their explicit wording (radar shows weak echoes there, so "no rain" would be wrong). A new **radar-freshness gate** shows **"Radar unavailable"** when the newest *actual* RainViewer frame is more than 15 minutes old (≈ 1.5 publish cycles), so the calm copy never asserts clear skies on stale data — the freshness is measured on the frame's own timestamp (surfaced from `WeatherMap` onto the radar state), not our fetch-success. New keys `nowcast.calm.noRainWithin` / `nowcast.calm.radarUnavailable`; updated `nowcast.aria` ("Radar status: …", no longer "tap to open the forecast"); removed the dead `nowcast.openForecast`.
  - **Forecast moves to a dedicated dock button.** With the NowcastLine maximize gone, the forecast (MAX view) is reached from a new **forecast button** in a new **"Views" group** of the BottomDock (icon: Carbon `chart-column`). The existing IA/sparkle view-open relocates into the same group, separating "open a full-rail view" (Views) from "manipulate the map in place" (Map). The forecast button is present on the Pi dock in **both** v3.2 and v3.3 so the user is never stranded; its down-state is a plain class toggle when MAX is active (no animated highlight — kiosk-GPU rule). New keys `controls.openForecast` + `controls.groupViews`.
  - **AQI / pollen rows: chevron → dotted underline.** The AirCard rows dropped the trailing chevron in favour of the house dotted-underline popover signal on the "42 AQI" value term (and the same on the pollen worst-allergen term), matching the city-name / moon underlines. The whole row stays the ≥ 44 px tap surface and the detail popover is unchanged.

  EN/FR/ES; `docs/ui-layout_{en,fr}.md` updated. No server change. From the "Pi rail affordance redesign" LLD (`docs/rail-affordance-redesign-design.md`).
- **Dependency maintenance (non-security).** Routine Dependabot bumps with no behaviour change: `@anthropic-ai/sdk` 0.104.1 → 0.104.2 and `body-parser` 2.2.2 → 2.3.0 (server), `postcss-preset-env` 11.3.0 → 11.3.1 (client dev-tree). Lockfiles only (all covered by existing caret ranges — no manifest change); the client `dist` rebuild was byte-identical (the postcss-preset-env patch doesn't alter the compiled CSS). `npm audit` stays at 0 on both trees; build green, 511 tests pass. Clears the last two open Dependabot PRs (#267, #262).
- **Nearby alerts — the radius ring can now be hidden independently of the polygons.** The dashed survey-radius circle and the alert polygons were both gated on the single "Nearby alerts" dock toggle, so you couldn't keep one without the other. A new **Settings → Local preferences → "Show alert radius ring"** toggle (per-device, `localStorage`, **on by default** — the existing look is unchanged) now gates only the ring; the alert polygons stay tied to the dock toggle. Turning it off keeps the alerts' real geometry on the map while dropping the round proxy circle. Kept in *Local preferences* (not Advanced) deliberately: it's a per-screen display choice that any viewer — including a read-only remote/LAN client that can't write `settings.json` — can flip, alongside "Show advisory alerts". Requested by mlcampbe, who wanted the polygon boxes without the ring. EN/FR/ES (`SettingsPanel` inline-trilingual). No server change, no new endpoint.
- **Desktop clock panel — three-tier grammar + seasonal countdown (v3.1 Phase 2 follow-up, C1 · C2; Claude Design v2.3 reference).** A small refinement to the main card, **desktop band only**:
  - **C1** — the HeroBand clock card restructures into the hero's three tiers: a **weekday eyebrow** (« JEUDI », micro mono uppercase) / the focal time (unchanged) / a **hairline + date** (« 11 juin », meta mono). It reuses the hero card's paddings, eyebrow rhythm and 1 px hairline exactly, so tier 1 and the bottom hairline land on the same lines across the two cards — the band reads as one system. The eyebrow carries a real datum (the weekday, the most-glanced clock info), not decorative structure. Size and role are unchanged (B1 still holds — no astro chips). The hero meta-line is now single-line on desktop (it *is* the band's shared hairline); the Pi/mobile TimeBlock keeps its compact stacked form and its wrapping meta-line (a 7" rail is too narrow to forbid wrapping).
  - **C2** — the solstice/equinox countdown (shown in the 14-day window before each event) now joins the date behind the hairline on desktop (« 11 juin · Solstice dans 9 j », same dim ink, no accent — ambient calendar info, not an alert); the Pi/mobile TimeBlock keeps it on its own line under the time. Copy is tightened to the generic event type (« Solstice » / « Équinoxe » instead of « Solstice de juin ») — inside the window only one event is ever upcoming, so the month is redundant. This also fixes a latent i18n bug where the English countdown rendered « in 9 day(s) » (the plural variants were never selected — `count` is now passed). New `astronomy.solarEventShort.{solstice,equinox}` keys (EN/FR/ES); shared `solarEventType()` helper. `docs/ui-layout_{en,fr}.md` updated.
  - **Polish (production pass)** — bumped the **day-mode `--c-border`** from `0.10` → `0.16` alpha: dark-on-cream at 10 % read as near-invisible, so the new C1 hairline and every light-mode card edge / grid + air-card divider were getting lost (kept below the hybrid/alert weight 0.18; day only — the other three palettes read fine). Equalized the two tier-3 line boxes (`line-height: 1.25`) so the band's shared hairline lands on the same line in both cards (the hero meta-line's box is inflated by its 1.2em moon glyph).

### Added
- **Automatic kiosk display-scale for high-density panels.** Small but dense screens (e.g. a 10.1" 800×1280 DSI panel at ~150 PPI) rendered the UI physically tiny because the compositor sat at scale 1 and Chromium laid the page out as a normal-density 1280×800 monitor — buttons came out ~7.5 mm where the 7" reference gives ~8.4 mm, and the extra CSS real-estate packed more in. A new `deploy/detect-display-scale.sh` reads the panel's **physical** size + native resolution from `wlr-randr` (Wayland/wlroots: labwc, wayfire, sway) or `xrandr` (X11), computes the diagonal **PPI**, and derives a scale that brings the **effective** density to `TARGET_PPI` (130 — the density of the 7" official touchscreen the v3 UI was tuned on), snapped to clean quarters (1.25, 1.5, …). `start-server` applies it at every boot — **`--force-device-scale-factor`** for the Chromium family (it sets the device scale absolutely, so it's correct regardless of the compositor scale), a managed **`layout.css.devicePixelRatio`** profile pref for Firefox — so the same panel gets the same physical UI size whatever the screen. The factor is emitted **only when scaling actually helps**, leaving the 7" official screens (≈ baseline) untouched, and it self-corrects if a panel is ever swapped. `install.sh` deploys the helper alongside `start-server` and **reports the detected scale** so the installer can sanity-check a panel with bad EDID dimensions. Override via **`DISPLAY_SCALE`** in `browser.conf` (`auto` / a pinned number / `off`). Detection-only on screens at/below the baseline; no client rebuild.

## [3.1.0] - 2026-06-12

Version jumps 2.19 → 3.1.0 to align with the v3.1 design-pass naming: every screen-level phase of the program (P1 toolbar, P2 main card, P3 radar controls, P4 alerts, P5 forecast, P6 settings, P7 debug) has shipped; P8 (colour-system consolidation) is captured in the roadmap. The v3 Ambient UI has been the default since 2.18 — this release closes its design pass.

### Changed
- **Main card — v3.1 Phase 2 redesign ("Carte principale"; Claude Design P2 v2.1 reference; audit F4 · F5 · F6).** The last screen-level phase of the v3.1 pass — the hero, the air readings and the metric grid get the explicit treatment, on all three layouts:
  - **Hero pyramid.** The hero card interior now reads in three tiers: a mono micro place-row (tap → the existing location popover, dotted-underline affordance), the dominant temperature (Geist Mono 500 tabular, °C top badge) with the condition icon/text and the always-on feels-like beside it, and a new **sun/moon meta-line** under a hairline. The feels-like line (shared `FeelsLikeLine`) gains the §4 **signed delta chip** — `RESSENTI 6° −6°` when |feels − temp| ≥ 2°, value alone below that (the threshold gates the ornament, never the presence — the v2.15.16 always-on ruling stands).
  - **Sun/moon migration (B1·a).** The meta-line (shared `AstroMetaLine`) is now the **only** sun/moon home on screen: sunrise → sunset (inline-SVG arrow, no Unicode glyph) opening the existing `SunDetailsPopover`, and the parametric moon glyph with the **phase name inline** (F4: "Gibbeuse croissante" — short family name "Gibbeuse" on the 7" rail, B4.7) + illumination %, opening `MoonDetailsPopover`. The HeroBand clock panel (now its own card beside the hero) and the TimeBlock keep their date/time/size/position/kitchen-clock role but **lose their astro chip rows and popovers** — one popover, one trigger per screen. Mobile keeps TimeBlock first, above the alert stack.
  - **Air card (§3 option B).** AQI leaves the metric grid for a dedicated **AirCard** above it — rows of `value · MONO LABEL · category pill · chevron` (full-row tap target opening the existing AQ detail popover). The opt-in **pollen** reading joins it as a second row (worst allergen + tier pill; tap → the 6-allergen detail, now with per-allergen tier words and "—" for null allergens); the row hides when the setting is off or upstream has no coverage — the AQI-only card is the canonical view. This also retires the F5 "IQA · IQA" unit/label duplication (the scale label is THE label now).
  - **Strict 2×2 grid with a 4th tile: pressure.** The metric grid is now always Vent · Humidité · UV · **Pression** (new Tomorrow.io field `pressureSurfaceLevel` in `CURRENT_FIELDS` — cache hash bumps once, no extra request volume). A new **pressure-unit preference** joins the Settings units block: **hPa / inHg / kPa** (kPa = the Environment Canada / MétéoMédia reading convention), persisted in `localStorage` like the other units, wired into the Metric/Imperial preset (metric → hPa, imperial → inHg), seeded from the browser locale on fresh installs, and derived once from the precipitation unit (`in` → inHg) on existing installs so US users see their barometer convention without touching Settings. No setting can break the 2×2 anymore (the pollen `spanFull` row is gone). The UV cell goes full-surface tappable with an **SVG chevron** replacing the timid ⓘ (F6); cells without a detail surface carry no chevron (an affordance that leads nowhere is worse than none). The grid's residual `:hover` affordances are dropped for the kiosk `:active` pattern (accent-soft + scale 0.985).
  - **Category tokens, nightRed gap closed.** New `--mx-cat-{good,mod,bad,vhigh}` palette tokens (normative P2 v2.1 table; good=low · mod=moderate · bad=high · vhigh=veryHigh, UV "Extrême" aliases vhigh) drive the air-card pills (ink + `color-mix` bg/border) and the UV qualifier — replacing the palette-blind inline severity colours. In **nightRed all four tiers collapse to the red family and the word alone carries the meaning** — the formerly-missing nightRed override on these cells.
  - EN/FR/ES throughout (new `metrics.pressure` + `astronomy.moonPhaseShort.*` keys); existing qualifier vocabulary reused («Risque faible / Modéré / Élevé / Très élevé») — zero new tier words. `docs/ui-layout_{en,fr}.md` updated; 453 server tests green.

### Fixed
- **Mobile maximized radar no longer hides an active government alert (P4 audit 2026-06-11).** On LayoutMobile, maximizing the radar card promotes it over the entire scroll column — AlertBanner included — so a severe alert (up to a Tornado Warning) could be active with zero on-screen indication while the user studied the radar. The `FloatingMiniBanner` chip (the same severe-alert overlay the Desktop/Pi focus modes already mount, same `useEligibleGovAlerts` eligibility) now appears inside the maximized card, right-aligned under the restore button via a new `belowControls` placement variant that clears both occupied corners (restore button top-right, Leaflet zoom stack top-left) and caps its width so the zoom stack stays tappable on narrow phones. Tapping the chip restores the mini card, revealing the full banner + detail. Mini mode is unchanged (the column's AlertBanner is visible there); no new strings (the chip renders the alert's own title); z-order stays under the dock toast. `docs/ui-layout_{en,fr}.md` updated.
- **`eccc.alerts` request counter no longer over-counts ~5× — it now counts upstream fetches, not cache hits.** Investigated from the Sense HAT kiosk's counters (2026-06-11): `eccc.alerts` showed 729 calls/day (~66/h — exactly the Sense HAT daemon's 60 s poll cadence) vs `nws.alerts` at 134/day, which read as "the ECCC path bypasses its cache and polls the government feed once a minute". The 5-min national-feed cache was in fact working — real upstream traffic was already ~134/day, same as NWS — but `increment("eccc", "alerts")` sat in `tryAlerts` *after* the point-in-polygon scan, so the quota counter ticked once per invocation (every HAT/kiosk poll) instead of once per HTTP request, unlike every other `requestCounter` call site (NWS returns early on a cache hit, before its increment). The increment and the `serviceStatus` record now live in `getFeed()` on actual feed refresh only, and concurrent pollers landing on an expired cache share a single in-flight fetch (new single-flight guard on the feed) instead of racing duplicates. Counter semantics are now uniform across services: a number in the Debug panel's quota table means real upstream requests. New regression suite `test/ecccAlertsCounter.test.js` (6 tests — one fetch + one tick per cache window, single-flight, failure never quota-counted; suite 447 → 453). Server-only, no client rebuild.
- **Settings rail safe-area handling aligned with the Debug rail (Phase 7 split).** Harmonization pass after comparing the two rails: the Debug rail has owned the top + left safe-area insets since its Phase 7 header removal (toolbar owns top + right), while the Settings rail still parked a lone `padding-top` on `.body` — leaving the vertical rail flush against the left screen edge, where a landscape-notched iPhone (PWA) could clip the chips under the notch. The Settings panel now mirrors the Debug split exactly: the rail owns top + left (`max(8px, env(safe-area-inset-top))` / `max(4px, env(safe-area-inset-left))`), the content side (`paneInner`) owns top + right, the horizontal mobile rail (≤ 600 px) owns all three top-adjacent insets, and the 7" compact block keeps the insets alive via `max()` for the landscape-phone case. Zero-inset devices (the kiosk, desktop browsers) resolve every `max()` to the previous constants — rendering is pixel-identical there. Icon sizing was audited at the same time and needed no change (both rails: 22 px normal / 18 px compact). The intentional rail differences stay: Debug keeps its multi-select affordances (pinned counter, corner checkboxes, MAJ badge), Settings keeps its single-select grammar and mobile horizontal flip. CSS-only.

### Added
- **Test wave for the silent-regression hotspots (quality-audit lot D) — 131 new tests, suite 291 → 422.** (1) `updateChecker`'s commit-type vocabulary — five historical silent failures are now locked as regression cases, with the classification extracted into a pure `parseCommitLine` helper (byte-identical behaviour). (2) The client radar geometry (`tierForIntensity`, compass tables, `offsetLatLon`, `buildSamplingPoints`) with the **server contracts hardcoded** so a drift on either side trips the tests. (3) A `verbatimSync` guard that makes the five verbatim-copy test files' "fails loudly on drift" claim actually true — every copied declaration is mechanically compared to its source (normalised), zero skips. (4) The AI summary's calm-day fast path (the gate that skips billed Claude calls), including the cross-file contract on the radar text's "Active" label. (5) The new AQI suite above.
- **Documentation catch-up (quality-audit lot D).** `docs/api.md` gains the 9 undocumented live endpoints (the 7-route Sense HAT control family, `GET /api/pollen`, `POST /api/debug/radar-compression-report`) with verified gating and response shapes, and its version marker is current. `CLAUDE.md`'s architecture map adds the 15 missing server modules, **corrects the inverted Sense HAT description** (no "JSON drop file" exists — the two display daemons poll `GET /api/sensehat` over HTTPS, mutually exclusive via `/api/sensehat-mode`), and adds Open-Meteo to the external-services table. The readme's stale fork version is fixed.
- **Nearby alerts — a configurable-radius "look around me" overlay (display-only).** An optional map layer that paints every active NWS/ECCC weather-alert polygon within a radius of your location over the radar. **Off by default** — a new **BottomDock toggle** (warning-triangle glyph) turns it on, with a **count badge** showing how many alerts are in range, coloured to the worst tier present (red > orange > yellow). A **persistent radius ring** marks the survey extent — a cool-blue dotted circle (red dash-dot in night-red, for night-vision), kept visually distinct from the radar risk rings. The radius is set in **Settings → Advanced → Nearby alerts** (50–100 km / 30–60 mi, default 50, persisted in `advanced.alerts.radius`), and the radar legend gains an alert-tier key + an in-radius count with an honest "+N not mapped" note for alerts that have no drawable polygon. **Strictly display-only** — it surveys, it never fires: the banner, the SenseHat pulse, and alert eligibility are untouched. Want the full text of one? Drag your location into the zone and the normal point-based banner + detail light up. Requested by a SkywarnPlus user (k5map) who wanted a settable radius rather than the point-only banner. EN/FR/ES throughout. **Tap any polygon** for a lightweight popup — the alert's source + severity + title (a scrollable, worst-first list when several overlap at the tapped spot) — with a **"Re-center here"** action that drops your location onto the tap point so the full point-based banner + `GovAlertDetail` open. The popup chrome is palette-aware (it doesn't flash white in night-red).
- **Nearby alerts overlay — Phase 1 (server groundwork).** New `GET /api/nearby-alerts?lat&lon&radiusKm` returns the active NWS/ECCC alert polygons whose area comes within a radius of the point — the data layer for the upcoming **display-only** "Nearby alerts" map overlay (configurable 50–100 km radius; full design in `docs/design-references/nearby-alerts.html`). Unlike `/api/weather-alerts` (point-in-polygon at the exact spot), it fetches broadly — NWS by the state(s) the circle spans (resolved from the circle's bounding-box corners via `api.weather.gov/points`, point→state cached 24 h), plus ECCC's whole national feed — then culls to the circle with a new hand-rolled `circleIntersectsPolygon` helper (`server/govAlertSources/_shared.js`, **no turf.js dependency**). Its edge test catches a large multi-county alert that clips the circle even though its centroid sits far outside (verified live: an OKC 100 km survey correctly picked up a Heat Advisory whose near edge reached ~42 km in while its vertices were ~99 km out). Returns `{ alerts, residualCount, radiusKm }`; `residualCount` flags alerts with no mappable polygon. Strictly display-only — feeds nothing that fires (banner / SenseHat / eligibility unchanged). New geometry regression suite `test/nearbyAlerts.test.js` (228 server tests green).
- **Debug panel now shows the Sense HAT board revision (v1 / v2).** New `detectSenseHatVersion()` reads the HAT ID-EEPROM `product_ver` exposed at `/proc/device-tree/hat/product_ver` — confirmed empirically across both fleet boards (v1 = `0x0001`, v2 = `0x0002`; both share `product_id 0x0001`). Surfaced as a `senseHat` field in `GET /api/debug`'s system info and rendered in the v3 DebugPanel's Server-config section ("none" / "aucun" / "ninguno" when no HAT is attached). Purely informational — handy for fleet inventory across the 8 Pis. Note: the official v2's only hardware deltas are an added colour sensor (I2C 0x39) and the version bump; the LED matrix (`RPi-Sense FB` at 0x46) and IMU (LSM9DS1) are unchanged, so the v1 brightness thresholds carry over and no per-version display behaviour is needed (this corrected an earlier assumption that v2 used a different LED driver). `/proc` read, side-effect-free; 4 regression tests in `test/sensehatDetect.test.js`.
- **Sense HAT radar mode — a coarse top-down radar view on the 8×8 LED matrix, plus a new `auto` mode.** The Sense HAT display selector grows from two modes (Weather / Clock) to **four: Weather · Clock · Radar · Auto**. The new modes reproject the radar analysis disk (0–100 km, or 0–50 km when extended radius is off) onto the matrix: a new pure function `buildRadarGrid()` in `radarAnalyzerCtrl.js` bins the existing per-sample intensities (the same cached pipeline that feeds `GET /api/radar-risk` and the map's per-sample dots — **no extra tile fetches**) into an 8×8 grid, each cell taking the worst-case (max) tier of the samples that land in it. The disk is *inscribed* in the square (corners fall outside and stay dark, so the lit area reads as a circular blob); north is up, east is right, and the cells use the same NEXRAD scheme-6 tier colours as the on-screen radar legend, with clear = off. **Radar mode** shows the grid whenever echoes are in range and a soft-white "you are here" centre dot when the sky is clear (so a dark matrix never looks like a fault). **Auto mode** runs a priority tree — gov alert (existing red/orange breathing pulse) > precipitation falling *on you* (the weather glyph, because radar reflectivity can't tell rain from snow) > radar "something's incoming" (echoes present but dry where you are) > plain sky state — so every weather glyph still plays when it's actually true and the radar earns a distinct "what's approaching" job instead of cannibalising the animations. Wired end-to-end: `GET /api/sensehat` now carries `mode` plus an optional `radar: { grid, litCells, radiusKm }` (computed only in radar/auto mode); `sensehatModeCtrl.js` accepts the four modes (clock runs its own daemon, weather/radar/auto share the weather daemon and differ only in the script's per-poll personality, so switching among them needs no service restart); `tools/sensehat_weather.py` gains the radar render path, the arbitration tree, a radar-specific night brightness floor (`BRIGHTNESS_RADAR_NIGHT = 0.6`, since a lone tier-1 cyan pixel at the default 0.35 falls under the LED visibility floor), and `--state radar` / `--state radar-clear` test slugs for on-hardware colour/brightness/rotation validation. A terminal previewer (`tools/radar_grid_preview.js`, ANSI + PNG + `--live LAT LON`) renders synthetic and real grids without a Pi. The four-way selector is inline-trilingual (Météo/Horloge/Radar/Auto) in the ambient SettingsPanel. Server + tools + client; built clean (`npm run prod`, 0 errors), 206 server tests green.
  - **Hardware-validation follow-up (live on a Pi during a Texas Panhandle storm):** (1) **Fixed the four-option selector overflow** — the new `Auto` button spilled outside the segmented control's border because the four `nowrap` buttons couldn't compress below their combined min-content inside a single `grid4` cell; the Sense HAT block now spans the full row (new `.gridSenseHat` modifier) so the seg gets the whole pane width and its `flex:1` buttons share it evenly, with the brightness slider stacking below. (2) **Added a "Luminosité radar · nuit" slider** (radar/auto modes) so a fully-bright RGB matrix isn't overwhelming in a dark room — mirrors the clock-brightness control: new `advanced.sensehat.radarBrightness` (default 60 %), served in the `/api/sensehat` `radarBrightness` field and applied by `_render_radar` as the night multiplier (daytime stays full); `GET`/`POST /api/sensehat-radar-brightness` persist + restart `pi-sensehat.service` for immediate effect. Orientation (north up) and tier colours (blue/orange/red crisp; green↔yellow is the NEXRAD scheme's inherent close pair) confirmed on real LEDs.
- **Optional advisory-level (yellow-tier) alerts.** A new per-device toggle in **Settings → Local preferences → "Show advisory alerts"** surfaces NWS/ECCC advisory alerts (Flood / Heat / Wind Advisory — CAP severity *minor/low*) that the banner stack hides by default. **Off by default**, persisted to `localStorage` like the other local prefs, so the quieter red/orange-only default is unchanged for everyone who doesn't opt in. Requested by a flood-prone user (k5map, TX) whose Flood Advisories frequently escalate to Warnings. The preference threads through the shared `selectEligibleGovAlerts` filter (via `useEligibleGovAlerts`), so all four banner surfaces agree; the yellow severity strip was added to `AlertBanner` + `FloatingMiniBanner` (the severity chip + mini-cards already styled it) via a new palette token `--c-advisory` — the alert-gold `#f0c000` the map's alert-zone polygon already paints, so the banner strip and the map zone match, collapsing to red in night-red like the other severity strips. Label deliberately says "advisory", never "yellow".

### Changed
- **Radar overlay typography — larger bases, and the font-size preference finally reaches the map.** The S/M/L preference is applied as `zoom` on the scrollable subtrees only (deliberate — the map must stay at native resolution), so the Phase 3 overlays never followed it; their mock-calibrated micro-type (8-9.5 px) also read too small on real screens (maintainer feedback). Every text size on the radar legend, timeline, on-map radius chips and focus toast now computes as `calc(base × --c-font-scale)` with bases raised ~1-1.5 px — labels follow the preference while geometries (40 px buttons, 4 px track, hit areas) stay fixed. The legal attribution strip stays fixed-size (it must fit its 16 px corridor). On narrow rails the forecast panel drops its decorative PRÉVISIONS title (it was truncating to "PRÉ…" and would starve the header at fontSize L); the metric tabs carry the identity there.
- **Forecast panel — v3.1 Phase 5 redesign ("Prévisions, nommées"; audit F9 · F13).** The chart slab becomes a named **Forecast panel**: period pills (`24 h` / `5 jours`) sit next to the PRÉVISIONS title — period is orthogonal to metric, any combination works — and four **labelled metric tabs** (Temp · Vent · Précip · Heures/Jours, icon + word) replace the cryptic carousel dots (F9). Each metric gets a dedicated mono-metric chart (new `MetricChart`): **Temp** = accent line + 10 % area fill + value labels on the max/min key points (new dep `chartjs-plugin-datalabels`); **Vent** = speed line + dashed teal **gust** line + a wind-direction arrow row under the axis (new Tomorrow.io fields `windGust`/`windDirection` hourly, `windGustMax`/`windDirection` daily — same request volume, cache hash bumps once); **Précip** = accumulation bars + dashed probability line. Axes finally read clean (F13): `14°` instead of `14 C`, with non-obvious units (kph/mm) shown once on the top tick. **Numeric summary pills** under each chart (max · min · peak/trough times; avg · gusts · dominant compass; total · max prob · heaviest hour) so the story reads without the curve, plus line-style key pills. An optional **"Précip" overlay chip** (maintainer decision) superimposes subdued accumulation bars + probability on the Temp/Vent tabs — the continuation of the old paired charts, off by default. The hour-by-hour grid keeps its field-tested 8→24-cell density (maintainer decision over the mock's 16) and its cells now show **mm accumulation** instead of probability ("0.8 mm" / "·" when dry). Per-metric colours come straight from the Phase 5 reference (orange/teal/blue; all-red in nightRed). The 5-day declension (not specced in the mock) mirrors the 24 h tabs, with the grid tab reading "Jours". Maximize keeps its mechanics, 44 px hit area, and adopts the shared bracket-icon pair. The legacy paired HourlyChart/DailyChart stay untouched for the v2 tree until its scheduled removal. EN/FR/ES (+ new 8-point compass keys); `docs/ui-layout_{en,fr}.md` updated.
- **Radar map controls — v3.1 Phase 3 redesign (Claude Design v2.1 reference; audit F7 · F8 · F20).** The floating controls over the Leaflet map get the explicit treatment. **(1) Timeline** becomes a full-width bottom bar (rail-aware right inset) — transport cluster (play/pause, step ±1, 1×/2×/4×) with inline-SVG glyphs, the frame timestamp now carries a **"now-tag" chip** ("Il y a 6 min" / "Maintenant" — never a bare `−6 min`, F8) that flips to a dashed **"Prévision · +N min"** chip on nowcast frames, a frame-count sub-line, the return-to-now pill, and a **source/freshness chip** ("RainViewer · 10 min", cadence derived from the live frame spacing) that turns warn-tinted when the frame-list refresh fails (no silent staleness). The track gains a labelled **"Maintenant" marker** at the past→nowcast boundary, a hatched **scrubbable** future zone (extrapolation ≠ observation), and runtime-derived tick labels (−2 h … +30 min). The scrub surface is still the field-hardened invisible native range input (pointer-capture + keyboard a11y preserved). **(2) Legend** is rebuilt bottom-left as three sections — *Rayons d'analyse* (unit-aware, outer ring only when extended radius is on; F7/F20), *Précipitations* (the **real RainViewer colour-scheme-6 six-segment bar**, identical in all four palettes — nightRed keeps the true tile colours, only the chrome collapses to red), *Alertes à proximité* (tier key + honest count) — and **on-map "50 km / 100 km" chips** appear at the rings' SE intersection (hidden on mobile and past zoom 13, like the rings). On the 7" kiosk with the timeline open, the legend collapses to an **"(i) Légende" chip** opening the full legend as an overlay (scrim + ✕ + Escape) instead of vanishing; the mobile layout gets a compact strip whose (i) opens the same overlay as a bottom sheet. **(3) Zoom** goes 40 × 40 px (36 mobile) with localized tooltips. **(4) The radar-focus toggle** leaves the Leaflet bar and becomes a standalone 40 px button below the zoom stack, with a cross-platform four-corner-bracket SVG pair (the old ⛶ glyph rendered inconsistently across platforms) and a confirmation toast; the **mobile card's maximize button adopts the same icon pair** (Carbon arrows retired). **(5) Attribution** anchors flush bottom-right at the dock edge — visible in every state, including the mobile mini-card. New radar-scoped CSS tokens (`--rc-*`, `--map-*`) live in `WeatherMap/styles.css` per palette (deliberately not in `ui/tokens.js`); kiosk surfaces keep the no-hover rule (`:active` only). EN/FR/ES throughout; `docs/ui-layout_{en,fr}.md` updated.
- **Debug panel — Phase 7 mockup parity (F25–F28), the deferred visual decisions land.** Four refinements from the Phase 7 design audit, closing the panel's parity gap with the Claude Design mockup:
  - **F25 — the multi-select is now visible.** The rail head shows a "Shown N / 5" counter pill and each entry carries a corner checkbox (empty ring when unpinned, accent fill + ✓ when pinned), so the rail no longer reads as single-select tabs. Decorative only (`aria-pressed` already carries the state); both shrink on the 7" kiosk; no hover fills (Pi Chromium sticky-fill lesson).
  - **F26 — TRUE/FALSE tags become dot+word status pills.** DEBUG and ALLOW_REMOTE render as a tinted `● ON / ACTIF / ACTIVO` pill; the word carries the meaning so night-red stays legible. ALLOW_REMOTE keeps its warn-orange when on.
  - **F27 — connectivity becomes a hero card atop the Server bucket.** 36 px coloured LED (TCP tier; HTTPS as fallback), plain-words state ("Online · fast network" / slow / degraded / offline), colour-coded TCP + HTTPS readings with the probe target, and the two existing threshold scales moved inside the card. Deliberate mockup divergence: the dual TCP/HTTPS scale (field-tested, tells link-bound from TLS-bound slowness) is kept over the mockup's single scale.
  - **F28 — the raw Dependabot URL becomes a labelled CTA** ("Check security alerts on GitHub" + launch icon + a dim destination meta line). The direct-link exception for the localhost-only Debug panel is now codified in `CLAUDE.md` next to the QR-only rule.
- **Map zoom cap raised 16 → 18 — building-level detail is back.** The May-2026 cap traded zoom depth for stability after an M4 iPad Pro froze at z=17; the AppContext slice split revealed (and fixed) the dominant cause — every zoom step used to re-render the entire app through the monolithic context, now it only re-renders radar-slice consumers, and max-zoom interaction is field-confirmed smooth on the kiosk. `keepBuffer: 2` + `updateWhenIdle` stay in place against Safari's tile-memory pressure (the incident's other half). The radar overlays deliberately keep their z=12 caps — those are DATA-resolution bounds (RainViewer native z=8, ECCC ~1 km/px), not perf caps; past them the radar would only be stretched pixels. **Validation gate before any further raise: a sustained z=9→18 zoom/pan session on the original iPad.**
- **The AppContext is split into seven frequency-grouped slices (context-split step 2b) — the structural fix for the app-wide re-render cascade.** The monolithic 197-entry context is now composed of seven memoized slices, each exposed as its own context: `AppActionsContext` (all 84 stable functions — its identity effectively never changes, so action-only consumers stop re-rendering entirely), `SystemContext`, `LocationContext`, `UiPrefsContext`, `WeatherDataContext`, `AlertsContext` and `RadarStateContext` (the hot radar state). The legacy `AppContext` union remains as a compatibility layer built BY CONSTRUCTION as the spread of the seven slices (disjointness and completeness mechanically verified — 197 = 197), so unmigrated consumers keep working unchanged. Seventeen hot consumers migrated to their slices (WeatherMap + RadarTimeline/RadarLegend, both charts, HeroBand/HeroCompact/TimeBlock, MetricsGrid/IndoorBlock/AiSummaryInline, ControlButtons, the alert cluster, `useEligibleGovAlerts`, both `ui/hybrid.js` hooks) — **and, decisively, the five tree ANCESTORS too** (`App`, `AmbientLayers`, the three layouts): the adversarial review caught that without the ancestors, the union re-mint still re-rendered the whole tree from the root by parent propagation, nullifying the narrow subscriptions below. With the root cut over to the cold slices, a radar-risk poll now re-renders only radar consumers, a weather poll only weather consumers — the clock, dock and charts no longer repaint on every context heartbeat. A cross-check auditor verified all 44 slice destructures field-by-field against the membership map (0 mismatches — the failure mode here is a silent runtime `undefined`, invisible at build time). Remaining on the union: the long tail (Settings/Debug panels, layouts, v2 tree), to migrate opportunistically.
- **AppContext identity churn eliminated (context-split step 2a).** The functions step 1 inventoried as still re-minting on hot state are now permanently identity-stable: the four UI toggles (functional updates where pure, mirror refs where side-effecting — localStorage writes and cross-panel closes stay outside the updaters per StrictMode purity), the gov-alert cycle/select pair (govAlerts mirror ref — the 10-min poll no longer mints identities), and `buildAdvancedSubtree` + its 8 dependent savers/sliders (one `advancedStateRef` mirroring the 17 `advanced.*` atoms). Behaviour is byte-identical on every synchronous path; one deliberate, beneficial delta on the debounced paths: a delayed `advanced` PATCH now reads sibling values at FIRE time instead of schedule time, so a cross-write landing inside the 500 ms debounce window is no longer clobbered by stale sibling values (a latent fix of the documented 2026-05-23 clobber class). Adversarial-reviewed: mirror writers traced exhaustively, no timing window found.
- **AppContext function identities are now stable (step 1 of the context split).** All 42 action functions the provider exposes through the context value (35 in `AppContext.js`, 6 in `useUiPreferences`, 1 in `useScreenSaver`) are wrapped in `useCallback` with verified exhaustive dependencies — previously every provider render minted fresh identities, defeating any downstream `React.memo`, re-running consumer effects keyed on these functions, and blocking the upcoming context-slice work. Zero behaviour change (adversarial-reviewed for stale closures: none); two obsolete `eslint-disable` directives became removable because the effects can now list the memoized callbacks honestly. The functions whose identity still churns on hot state (`buildAdvancedSubtree` and its 8 dependents, the toggle quartet, the gov-alert pair) are inventoried in the PR as the step-2 worklist.
- **The v3->v2 boundary is untangled - the legacy-tree removal is now a safe, mechanical operation.** The audit found that executing the documented v2-tree removal would have BROKEN the default v3 UI: three active v3 components imported from the doomed directories. Fixed by relocation - `ControlButtons` and `weatherCharts/` (Hourly+Daily charts) now live under `ambient/` (they are v3's dock and chart tabs; the v2 InfoPanel/WeatherInfo import them from their new home until removal), and `exportDebugCsv` (+ its `SERVICE_LABELS`/`formatUptime` helpers, shared by both debug surfaces) moved to `ui/exportDebugCsv.js`. The removal list in `CLAUDE.md` now matches the audited scope: the orphan v2-only satellites (root `AlertBanner`, `GovAlertDetail`, `UvAqiBadges`, `RangeSlider`, `Spinner`) joined it, and two genuinely dead files are deleted outright (`CurrentWeather/openweathermap_index.js` and `WeatherMap/WeatherLayer.js` - OpenWeatherMap leftovers imported by nothing).
- **Render-performance pass on the four hottest client paths (quality-audit lot C).** All four are invisible-by-design — same pixels, fewer wasted cycles on Pi-class hardware: (1) **HourlyChart** no longer rebuilds its chart.js options object inline on every render — react-chartjs-2 compares options by reference, so every app-wide re-render (context polls, dock toggles, zoom) forced a full canvas re-layout of an identical chart; the options are now memoized like DailyChart's. (2) **WeatherMap's Leaflet layer props are referentially stable** — `markerPosition`, the radius-ring `pathOptions`, the sampling-point grid (161-481 geodesic computations previously redone in the render body) and the rendered dot markers are memoized, and `RiskRing` memoizes its ring layers + skips re-rendering entirely on unchanged props; previously each render triggered no-op `setLatLng`/`setStyle` SVG work at 1-4 Hz during radar animation. (3) **Mobile pull-to-refresh no longer re-renders the whole layout at ~60 Hz during the gesture** — the pull distance moved out of React state into a ref applied imperatively to the two translated elements; only the discrete states (indicator mounted / armed / refreshing) go through React. (4) **HeroBand's clock ticks once per minute, aligned on the minute boundary** (the display has no seconds; the old 1 Hz tick re-ran the hero's astronomy + formatting work 60× too often), and its three `Intl.DateTimeFormat` instances are memoized instead of rebuilt per render. Client-only; no API change.
- **Dependabot version bumps now wait out a 7-day supply-chain cooldown.** Prompted by the June 2026 "Miasma" worm wave (compromised contributor accounts pushing malicious releases to GitHub/npm/PyPI): worm-published package versions are typically detected and yanked within days, so Dependabot now waits 7 days after a release before proposing it as a version bump (`cooldown.default-days: 7` in `dependabot.yml`, all three ecosystems — server npm, client npm, github-actions). Security updates are exempt by design — Dependabot ignores cooldown for advisory-driven PRs, so CVE fixes (and the existing auto-merge that lands patch/minor ones) still flow immediately. CI config only — no app code change.
- **Dropped the Google Fonts CDN — the app is now fully self-contained on Geist (privacy + offline resilience).** Every page load used to fetch `Rubik` from `fonts.googleapis.com` / `fonts.gstatic.com`, leaking the Pi's egress IP to Google on every boot and silently falling back to a system font whenever the Pi had no internet at boot. The hardcoded `<link>` is gone from `index.html`, and the ~15 surfaces that referenced `Rubik` (the legacy v2 tree — `Settings`, `InfoPanel`, `WeatherInfo`, `AiSummary`, `UpdateModal`, `Debug`, the Chart.js axis labels — plus the shared `GovAlertDetail`, `WeatherMap`, `IndoorTemperature`) now use **Geist**, which was already self-hosted (`client/src/ui/fonts.css`, OFL woff2 under `src/ui/fonts/`) and already the font of the default v3 "Ambient Layers" UI. **This unifies the whole app on one family with zero new files and zero added bundle weight** — and it's a deliberate, modest visual change to those secondary surfaces (Geist is more neutral than the rounder Rubik). A side benefit: Rubik used to render in Light 300 + synthesised bold (only `wght@300` was ever loaded); Geist ships real 400/500/700, so weights are now genuine. Self-hosted woff2 means identical rendering with or without connectivity and a deterministic first paint. Rebuilt `client/dist` (and removed a long-stale orphaned chunk the build had never cleaned). Client-only; no API or server change.
- **Severe-tagged Watches no longer render as red — capped at the orange "Watch" tier.** NWS routinely tags Flood / Flash Flood / Tornado *Watches* with CAP severity `Severe`, which mapped on severity alone painted them red and made a Watch shout exactly as loud as a Warning on the banner, the nearby-alerts overlay and the SenseHat pulse (observed live on a Paducah KY Flood Watch). `capWatchSeverity` in `server/govAlertSources/_shared.js` now caps a watch's normalised severity at `moderate` (keyed off the event name — "…watch" / ECCC "veille"), so the tier drops to orange **and** the SeverityChip word becomes "Watch / Veille" (it re-derives from severity) — every surface stays consistent, and watches sort below real warnings. Non-watch alerts are untouched. Server-only (no client rebuild). Verified live: four active KY/TN Flood Watches now return `severity: moderate / tier: orange`. Closes the ROADMAP "alert tier maps on CAP severity alone" item. New regression suite `test/watchTier.test.js` (231 server tests green).
- **Sense HAT radar tier-1 is now a true blue (0,110,255) instead of the legend's cyan, for LED legibility.** Field-confirmed on both v1 and v2: on the 8×8 LEDs, tier-1 cyan (0,208,208) and tier-2 green (0,200,0) differ only in the blue channel and read as the same blue-green — verified with the `--state radar` demo grid (the user read the known cyan pixel as green). Interestingly the long-suspected weak pair (green↔yellow) turned out fine; the actual confusable pair was cyan↔green. Switching tier-1 to a true blue (less green) separates it from tier-2 at a glance ("beaucoup plus visible" on the real matrix). A deliberate per-device divergence from the on-screen NEXRAD-scheme-6 legend (which keeps cyan to match the actual radar tiles) — documented at `RADAR_TIER_RGB` in `tools/sensehat_weather.py`. The warm tiers (3-6) were already well separated and are unchanged. Tools only — no client rebuild; restart `pi-sensehat` to pick up.
- **Sense HAT brightness sliders: applied live (no restart), debounce bumped, and floored at a consistent 20 %.** A field session on both HAT versions surfaced three related issues, fixed together:
  - **Radar brightness now applies live, without restarting the service.** The radar daemon re-reads `radarBrightness` from `settings.json` on a ~1 s cadence (new `read_radar_brightness()`, mirroring `horloge.py`), and `POST /api/sensehat-radar-brightness` only persists — it no longer restarts `pi-sensehat.service`. The old restart-on-change left a **stuck black frame** when restarts overlapped on fast slider moves (the daemon held the last-written frame while the restarted instance re-fetched before redrawing). Reproduced as "drop the slider low then back up → stays black until you switch modes"; most visible on the v1 HAT, which is less forgiving of the black gap. The radar render-cache key now includes the brightness so a live change forces a redraw.
  - **Brightness-save debounce raised 500 → 1500 ms.** The clock slider still restarts its (separate) daemon for immediacy; the longer debounce coalesces fast moves into one restart so the same restart-storm can't bite there.
  - **Both sliders floored at 20 % on a shared 0–100 scale.** Field-measured: the LED activation threshold is ~50 effective, so at 20 % the heavier tiers stay lit (red 230 × 0.2 ≈ 46) while tier-1 cyan just goes dark (42), and below ~15 % nothing shows — identical on v1 and v2 (the earlier apparent v1/v2 difference was the restart-storm artefact, not the hardware). The clock slider previously started at 0 % (could be driven fully black) and the radar slider at a different min, so the same "%" sat at different thumb positions; pinning both to `min=20` makes the thumb track consistently and keeps every selectable value visible. The v1/v2 detection added earlier stays purely informational (Debug panel) — no per-version floor is needed.
- **Debug panel (v3 ambient) — Phase 7 layout refresh.** The title header is gone and its actions are reorganised around the panel's task structure:
  - **Close moved to the bottom of the rail**, reusing the Settings-panel grammar: a dim, divider-separated exit that never carries the active-section accent, so it doesn't read as a sixth selectable section.
  - **Persistent action toolbar** at the top of the content pane — a live-status dot + an "Updated HH:MM:SS" timestamp (stamped on every `/api/debug` fetch so the displayed diagnostics carry their freshness) plus the **Refresh** action, all of which stay visible while the content scrolls.
  - **Export CSV and Check-for-updates moved into the About bucket** — the panel's housekeeping section — co-locating the update check with its result (local/latest SHA, version, Install). A **"MAJ" badge** now lights up on the About rail entry when an update is waiting, for discoverability.
  - The existing install flow (`POST /api/update` via the Update modal, with its detached-HEAD / non-master / dirty-tree pre-flight gating and `localhostOnly` boundary) is unchanged — Phase 7 only restyles the surface that triggers it.
  - **Rail icons are now inline SVGs** (Iconify) instead of raw Unicode glyphs. The glyphs (`⌬`/`◇` …) rendered at font-dependent sizes across platforms — fine on the Pi's Trixie font, but shrinking to a thin fallback on macOS — so Server/Services looked inconsistent. SVGs render identically everywhere (same lesson as the moon-glyph fix).
- **Rail exit divider is now visible (Settings + Debug panels).** The thin separator line above the "Close" button used `--c-border` (~0.10 alpha), which fell below the visibility floor on the cream day surface, so the divider was effectively absent. Both panels' `.railClose` now use `--c-border-hybrid` (~2× the alpha) so the separator actually reads, in all four palettes.

### Fixed
- **Air-quality math: the EPA band gaps are closed, and an off-scale 1-hour SO₂ reading now reports AQI 200 instead of nothing.** `epaAqiFromConcentration` required a concentration to fall inside a breakpoint band, but the EPA tables have deliberate gaps between bands (PM2.5 ]12.0, 12.1[, PM10 ]54, 55[, CO ]4.4, 4.5[ …) and the OpenAQ path feeds raw/converted floats — a PM2.5 reading of 12.05 µg/m³ landed in the gap and returned **null** (no AQI shown at all). Per EPA's own method, concentrations are now **truncated to each table's decimal precision before lookup** (with a 1e-6 noise-kill so IEEE-754 artifacts like 55.399999... don't truncate below a breakpoint). Also fixed a code/comment mismatch: 1-h SO₂ above 304 ppb returned null while the comment claimed a cap — per EPA (AQI > 200 for SO₂ is only defined on the 24-h average), it now reports 200. The adversarial review then caught that the PM2.5 breakpoint table itself was the **pre-May-2024** one (EPA tightened Good from 12.0 to 9.0 µg/m³ in 89 FR 16202) — updated to the current table, which also ends the OpenAQ-vs-AirNow category divergence around 9-12 µg/m³. New `test/airQuality.test.js` locks the current official EPA reference points, the gap values, AQHI/IQA category boundaries and `haversineKm`.
- **The v3 alert banner carries its leading source badge again (project-rule compliance).** The "every banner identifies its authority at a glance" rule (ECCC/NWS official vs RADAR derived) was honoured by the radar branch but lost by the gov-alert branch, where the source only appeared in a meta chip below. The `SourceBadge` now leads the banner's top row, clustered with the severity chip (chevron stays flush right).
- **Gov-alert detail no longer shows "What's happening" twice (bug C4).** NWS advisories carry both a `* WHAT...` block (the danger itself) and a `* IMPACTS...` block (what the danger does — "Frost could harm sensitive outdoor vegetation"), and the section parser folded both into the same `hazard` type, so the expanded detail rendered two identical "What's happening" headings (observed on the Klamath Falls Frost Advisory, reported by k5map). `IMPACTS` (and `Conséquences` / `Impactos`) now map to their own `impact` section type with a distinct icon (circled !) and heading — "Possible impacts" / "Impacts possibles" / "Posibles impactos". Parser + test copy synced, with a frost-advisory-shaped regression test locking the WHAT/IMPACTS distinction.
- **`settings.json` is now written atomically (tmp-write + fsync + rename).** Every write path used to truncate-then-rewrite the file in place, leaving two real failure windows on Pi hardware: a power cut mid-write could truncate the one file holding all six API keys + the Homebridge credentials (deconfigured kiosk at reboot — escalated as a ROADMAP tech-debt item by the 2026-06 security session), and the Python Sense HAT daemons — which re-read `settings.json` every ~1 s for the live brightness sliders — could catch a half-written file and fail the JSON parse (flagged independently by the 2026-06 quality audit; one fix closes both findings). All five write paths (the four HTTP handlers + the internal `patchAdvancedSubKey`) now funnel through a single atomic writer: serialise to a sibling `.tmp` (0600 from birth), fsync to the SD card, `rename()` over the target — readers see either the old complete file or the new complete file, never an in-between. Regression tests included.
- **Server logs now survive a reboot — moved off `/tmp` (a tmpfs on Trixie) to the XDG state dir.** `install.sh` pinned the systemd log to `/tmp/weather-server.log`; on RPi OS Trixie / Debian 13 `/tmp` lives in RAM, so the log and all its rotated copies vanished at every reboot — exactly the post-freeze forensic moment they exist for (the V3D incident pattern: kiosk freezes → user reboots → evidence gone). New destination: `~/.local/state/pi-weather-station/server.log`. The drop-in, the logrotate config, the debug-panel reader (which now checks the new path, the legacy `/tmp` path, and the macOS repo path), `docs/logs.md` and `CLAUDE.md` all updated together. **Fleet migration: the new path applies the next time `bash deploy/install.sh` runs on each Pi** — until then existing installs keep logging to `/tmp` and the debug panel still finds them.
- **Log rotation actually runs for non-`pi` users, and the "daily" promise is real.** The static logrotate config hardcoded `su pi pi` — on any install where the user isn't `pi` (Bookworm/Trixie ask at imaging; the Debian/Ubuntu/openSUSE desktops install.sh explicitly supports), logrotate rejected the directive and **silently skipped the config forever**, letting the log grow without bound. The repo file is now a template (`__LOG_FILE__`/`__USER__`/`__GROUP__`) that `install.sh` instantiates with the real user, group and path. Also `size 10M` → `maxsize 10M`: plain `size` *replaces* the daily schedule (rotation only ever fired on the 10 MB threshold), while `maxsize` guarantees the daily cycle with the 10 MB cap evaluated at each logrotate run (daily on stock RPi OS). On macOS (no rotation mechanism), `install.sh` now truncates a >50 MB `server.log` at re-install.
- **Re-running `install.sh` no longer silently resets ALLOW_REMOTE and DEBUG to "disabled".** The prompts defaulted to "no" regardless of the current state, so re-running the installer to add a feature (Sense HAT, brightness — an explicitly supported flow) and pressing Enter through the questions turned off remote access and the debug panel on a configured Pi. Both prompts now read the live state from the systemd drop-ins (or the launchd plist on macOS) and default to keeping it, displaying `[currently: enabled/disabled]`.
- **`install.sh` "Reconfigure settings?" is now a merge, not a destructive rewrite.** Answering "y" used to regenerate `settings.json` from the prompt answers alone: a field left empty reset `weatherApiKey`/`mapApiKey` to the `"key"` placeholder, dropped the optional keys and lat/lon, and erased every block the prompts don't cover — including `indoorTemperature` (Homebridge credentials) and the whole `advanced` tree (Sense HAT mode + brightness, AI flags, radar opacities). Now existing values survive unless replaced, unknown blocks pass through verbatim, and the previous file is backed up to `settings.json.bak` (mode 0600) first.
- **`install.sh` hardening for the unhappy paths.** (1) `npm ci` failing mid-flight (it deletes `node_modules` wholesale first) used to kill the script with no explanation, leaving the next reboot to crash-loop into a black kiosk — it now fails with a clear recovery message. (2) The NodeSource setup script was piped `curl | sudo bash`: a curl failure "succeeded" silently (no pipefail) and the following `apt-get install nodejs` pulled the distro's Node instead of v22 — now download-then-execute with an explicit error, plus a post-install version re-check that aborts before `npm ci` rather than failing cryptically later. (3) The service is `restart`ed (not `start`ed, a no-op over a running service) so a re-install actually runs the freshly-pulled code. (4) A stale `nvm.conf` drop-in is removed when the install isn't nvm-based (it pointed `ExecStart` at a deleted `nvm.sh` → crash-loop). (5) `sudo cp` of the logrotate config is guarded — a declined password no longer aborts phases 6-8. (6) The labwc autostart file is appended to, never clobbered (user entries survive). (7) The committed launchd plist uses `__INSTALL_DIR__` placeholders instead of a baked machine-specific path, matching its own header instructions.
- **`uninstall.sh` completeness.** It never touched `pi-sensehat-clock.service` — if the Sense HAT was in clock mode, the LED matrix kept displaying the time *after* "Uninstall complete", driven by an orphaned unit pointing at a deleted script. It also left `/etc/logrotate.d/weather-server` behind, and — the nastiest one — declining the "Are you sure?" confirmation for nvm removal **still scrubbed every nvm line from the shell profiles** (an `&&`/`||` fall-through), leaving nvm on disk but unloadable so `node`/`npm` vanished from new shells despite an explicit "no". All three fixed; the script also cleans the server logs (XDG + legacy `/tmp`, including rotated copies) and offers to disable systemd lingering (opt-in — it may serve other user services).
- **Sense HAT weather reads hit the shared Tomorrow.io cache again (was: silent quota burn on every poll).** `sensehatCtrl._weatherFromCache` still built the pre-2026-05 3-segment cache key (`current:lat:lon`) while proxyCtrl has been writing 4-segment keys (`type:fieldsHash:lat:lon`) since the fields-hash migration — so the shared-cache read missed **forever** and every `/api/sensehat` poll (60 s LED-daemon cadence) fell back to an internal `/api/weather/current` call, quietly consuming Tomorrow.io quota (25 req/h free tier) and likely contributing to the observed fleet 429s. Same bug class that had already hit the AI summary's paragraph 2; aiSummaryCtrl was migrated to proxyCtrl's `getCacheKey` at the time, sensehatCtrl was missed. Now imports the canonical key builder, with a new contract-regression suite (`test/sensehatWeatherKey.test.js`) so the next key-schema change breaks tests instead of the Sense HAT. Found by the 2026-06-10 quality audit (lot A).
- **Stale-position responses can no longer overwrite fresh data after a map pan.** Four location-keyed pollers (gov alerts + nearby alerts in `AppContext`, radar risk in `WeatherMap`, AI summary in both `AiSummaryInline` and the v2 `AiSummary`) lacked the in-flight cancellation flag the AQI/pollen effects already had — a slow response for the *previous* position could resolve after the effect re-ran for the new one and display the old location's alerts/rings/narrative for up to a full poll interval (10-15 min for alerts and the Claude summary). All five sites now use the same `cancelled`-flag pattern; pure harmonisation, no new design.
- **Mobile: the radar-timeline scrubber preference is no longer silently flipped off on every mount.** LayoutMobile's auto-deactivate effect (scrubber off when the radar card is minimised) also fired on the mount pass — where the lifecycle effect initialises `mobileRadarMaximized` to `false` — and `toggleRadarTimelineVisible()` persists to `localStorage`, so every mobile session start overwrote the saved preference (defeating the "default true so first-time users see the timeline" intent). The effect now keys on the maximized→mini *transition* (previous-value ref), not the value.
- **Sense HAT daemons: an active alert pulse now survives a server restart, and the LED matrix clears on service stop.** (1) `horloge.py` treated a failed `/api/sensehat` poll identically to "no active alert" — one missed poll during an in-app update restart logged "Alert cleared" and killed a live tornado pulse. Fetch failures are now distinguished (sentinel) and the last known alert state is kept through outages, bounded by a 15-min staleness window; `sensehat_weather.py` (which already kept state, but indefinitely) gets the same bounded window. (2) `sensehat_weather.py` had no SIGTERM handler, so `systemctl --user stop pi-sensehat` left the matrix frozen on the last weather frame indefinitely; it now clears the display and exits 0 (mirroring `horloge.py`), in daemon and test modes alike. (3) Mode switches (`POST /api/sensehat-mode`) are serialised through a promise chain — two rapid toggles could interleave their stop/start sequences at the systemctl boundaries and leave **both** daemons driving the matrix.
- **Settings API: boolean `false`, `0` and `""` are now accepted as setting values, and a malformed body gets a clean 400.** `setSetting`'s `!val` guard silently rejected legitimate falsy values, and a request without a parsed body threw a TypeError into the default HTML error handler instead of returning JSON.
- **Indoor temperature: enabling the feature in Settings now takes effect within one poll interval (was: required a server restart).** The Homebridge polling loop only started when `indoorTemperature.enabled` was already true at boot; the interval now always runs and each tick re-reads settings (no-op while disabled, `unref()`ed so it never holds the process). A disabled tick also drops the cached reading so re-enabling with a different sensor can't briefly serve the old sensor's values.
- **"Extended radius" toggle label now follows the distance unit.** It hardcoded "(100 km)" even in imperial mode, where the outer radar ring is actually 60 mi; the label now reads "(100 km)" / "(60 mi)" per the user's unit (Settings → Advanced → AI · radar analysis). Pre-existing label, surfaced by imperial-unit field use; client-only one-liner.
- **Radar brightness slider now affects the matrix in daytime too (was night-only).** The "Luminosité radar · nuit" slider only scaled the radar grid at night — in daytime `_render_radar` always used full brightness, so the slider had no visible effect and read as broken (reported at 20 % in the morning showing full-brightness LEDs). Unlike the radar slider, the clock slider always applied, which is why it "worked". Made the radar brightness apply in **both day and night** (same as the clock), dropped the `· nuit` from the label ("Luminosité radar" / "Radar brightness" / "Brillo radar"), and renamed the internals accordingly (`BRIGHTNESS_RADAR_NIGHT` → `BRIGHTNESS_RADAR_DEFAULT`, `radar_night` → `radar_brightness`). `is_day` is no longer part of the radar render-cache key (it no longer changes the brightness). Tools + client + server-comments + docs.
- **Toggling an advanced setting no longer wipes the Sense HAT mode + brightness.** Observed live: with the Sense HAT in **Radar** mode, enabling **"Sampling points"** (`advanced.ai.showSamplingPoints`) made the matrix fall back to **Weather** after one poll (~30 s). Cause: the client persists advanced flags by PATCHing the **whole** `advanced` blob — rebuilt from React state by `buildAdvancedSubtree()` — and `PATCH /setting` with `key: "advanced"` replaces the entire blob. But `buildAdvancedSubtree()` has no `sensehat` section (the Sense HAT mode + clock/radar brightness are owned by a separate hook + the `/api/sensehat-*` endpoints), so every advanced-flag toggle silently erased `advanced.sensehat` → `resolveMode` fell back to its `weather` default and the saved brightnesses were lost too. Fixed server-side with a pure `preserveServerOwnedAdvanced()` helper in `settingsCtrl`: when an incoming `advanced` PATCH omits `sensehat`, the existing sub-block is spliced back in. The fix lives at the server boundary (not by teaching the client to send `sensehat`) so the Sense HAT block stays owned by exactly one writer — no two-source race. 4 regression tests in `test/settingsCtrl.test.js`. Server-only change — no client rebuild; deploy with `git pull` + `systemctl --user restart pi-weather-server`.
- **Sense HAT settings no longer appear on Pis without a HAT.** The availability probe (`sensehatModeCtrl.probeAvailable`) ran `python3 -c "import sense_hat"`, which only proves the **Python package** is installed — not that the **hardware** is attached. The `sense_hat` module imports fine on any host with the apt package (and `deploy/install.sh` installs it during setup), so `GET /api/sensehat-available` returned `true` on the 6 HAT-less Pis in the fleet and the v3 SettingsPanel rendered the whole Sense HAT block (display-mode selector + brightness sliders) where it does nothing. Replaced the module-import check with `detectSenseHatHardware()`, a sysfs scan for the LED-matrix framebuffer (a `/sys/class/graphics/fb*` whose `name` or backing `device/driver` basename contains "sense", e.g. "RPi-Sense FB" / "rpisense-fb"). It mirrors the daemon's `_find_sensehat_fb` detection but **deliberately drops that function's `/dev/fb0` fallback** — fb0 is the HDMI/DSI framebuffer present on every Pi, so the fallback would report "present" everywhere. Side-effect-free (no subprocess, no device open → no contention with a running `pi-sensehat.service`); returns `false` on hosts with no sysfs (the macOS dev box). 6 regression tests in `test/sensehatDetect.test.js`, including the exact "only the HDMI framebuffer → false" case the old probe got wrong. Server-only change — no client rebuild; HAT-less Pis drop the block after `git pull` + `systemctl --user restart pi-weather-server`.

### Security
- **Install-time hardening: API keys + Homebridge credentials no longer pass through `ps`-visible argv, and the Homebridge TLS probe verifies when it can.** Two Tier-2 items from the 2026-06-09 audit (#16, #17). (1) `deploy/install.sh` passed secrets as **`python3` command-line arguments** in three places — the `settings.json` generation (six API keys + lat/lon), the Homebridge sensor-discovery probe, and the indoorTemperature writer (each carrying the Homebridge password) — and argv is world-readable (`ps aux`, `/proc/PID/cmdline`), so any local user could read the secrets for the lifetime of the process during the install window. All three now pass secrets via the **environment** (`/proc/PID/environ` is owner-only `0600`); only the non-secret output path stays on argv. (2) The Homebridge sensor-discovery probe disabled TLS verification unconditionally (`ssl.CERT_NONE`); it now **tries a verifying connection first** and only falls back to unverified — with a printed warning — when the server presents an unverifiable certificate (commonly self-signed over HTTPS), narrowing the install-time MITM window for valid-cert setups without breaking the common `http://` / self-signed cases. The third audit item (#15, the NodeSource setup script run under `sudo bash` with no integrity check) is **left as a documented decision** in `ROADMAP.md` — the genuine fix (NodeSource's GPG-keyring + apt-source method) is a node-bootstrap rewrite better landed with an on-Pi test than shipped blind. **`install.sh` only — affects the next install/re-install, not the running fleet (which deploys via `git pull` + restart); smoke-test on one Pi before relying on it, since CI can't exercise `install.sh`.**
- **Per-peer ceilings on the two resource-amplifying remote endpoints.** Two Tier-2 follow-ups from the 2026-06-09 audit, both bounding what a single `ALLOW_REMOTE` peer can drive (no effect on a localhost-only Pi). (1) **`/api/weather-summary`** — the per-process 10/min billed-Claude-call ceiling (from the earlier campaign) now has a **per-peer sub-ceiling of 4/min** layered under it, so one remote client can no longer consume the whole global budget and starve other remote clients; the local kiosk stays exempt. (2) **`/api/nearby-alerts`** — one request fans out up to ~5 outbound NWS `/points` calls, so a new **per-peer concurrency cap (3 in-flight, remote clients only)** bounds the instantaneous outbound amplification (and the risk of getting the Pi's IP throttled by NWS); a peer over the cap gets HTTP 429. Both are reusable: the per-peer Claude window keys on the socket peer in a `BoundedMap`; the new `createPerPeerConcurrencyGuard` lives in `server/singleFlight.js` alongside the single-flight guard. New per-peer cases in `test/aiSummary.cache.test.js` + `test/singleFlight.test.js` (447 server tests green). **Server-only — no client rebuild, no new dependencies.**
- **Debug CSV export hardened against spreadsheet formula injection.** The shared `q()` cell-quoting helper (`client/src/ui/exportDebugCsv.js`, used by both the v2 Debug page and the v3 panel) now prefixes formula-trigger cells with `'` — `=`, `@`, tab and CR always; `+`/`-` only when the cell isn't a plain number, so negative coordinates (`-12.345678`) keep importing as numbers in Excel. Defence in depth (the one attacker-influenced column already shows the non-spoofable socket peer since the 2026-06 audit); closes the deferred "CSV `'`-prefix" item from the audit roadmap. Regression tests in `test/exportCsvQuote.test.js`.
- **Closed the four resource-bound stragglers the 2026-06-09 campaign missed, and coalesced concurrent billed Claude calls.** Follow-through from the 2026-06-10 quality audit (lot A): the AirNow and OpenAQ coordinate-keyed caches are now `BoundedMap`s with periodic expiry sweeps (same pattern as `nws.js`); the response-time KPI middleware skips 404s so a remote URL scanner can't mint unbounded stats entries; `compressionStats`' per-frame median array is capped (FIFO window). On the paid path, `/api/weather-summary` gains **in-flight coalescing** — concurrent requests that miss the summary cache for the same key now share ONE build (one radar pipeline, one Claude call) instead of each paying for their own — and the Tomorrow.io backfill inside that path is finally counted in the quota counter + service status (it was invisible except on failure, understating real API usage on the debug panel).
- **Bounded the resources a remote read-client can consume on an `ALLOW_REMOTE=true` Pi (denial-of-wallet / quota-burn / OOM hardening).** From the 2026-06-09 audit: with remote access enabled, a hostile LAN/VPN peer could (a) bypass the rate limiter and (b) drive unbounded paid Anthropic calls + unbounded memory growth. No auth gate was bypassed — the fix closes a resource ceiling. Five parts:
  - **Rate limiters + client tracker now key on the connection's socket peer (`req.socket.remoteAddress`), not the X-Forwarded-For-spoofable `req.ip`.** Under `trust proxy` (set when `ALLOW_REMOTE`), `req.ip` honours the client-supplied `X-Forwarded-For`, so a remote client could rotate the header to mint unlimited rate-limit buckets (bypassing the 120 req/min limit entirely) and unlimited `clientTracker` entries. Both now derive from the kernel-level socket peer, which a header can't forge — extending the `e4a9e72` locality fix to the rate-limit/tracking layer. New `server/rateLimitKey.js` (wraps express-rate-limit's `ipKeyGenerator` for IPv6 normalisation).
  - **`/api/weather-summary` denial-of-wallet guards.** `lang`/`tempUnit`/`speedUnit` are now validated against their enums and snapped to defaults before reaching the cache key (junk values can no longer expand the key space); the cache key quantises lat/lon to ~1.1 km so sub-km jitter can't bust the cache; the Anthropic client is built with `maxRetries: 1` (was the SDK default 2) + a 30 s timeout; and a **per-process sliding-window ceiling caps remote-induced billed Claude calls at 10/min** regardless of distinct cache keys (remote cache-miss requests get HTTP 429 when saturated; on a 429 the client keeps showing its last cached summary). The **local kiosk is exempt** from the throttle, so a remote flood can't starve the on-device refresh. 10/min is far above the fleet's legitimate traffic (~one call per location per 15-min TTL window).
  - **Bounded every coordinate-keyed in-memory cache.** A new `server/boundedCache.js` provides `BoundedMap` (hard entry cap + FIFO/LRU eviction) and `pruneObjectCache`/`sweepExpired` sweepers. Applied to `summaryCache` (aiSummaryCtrl), `tileCache`/`analysisCache`/`riskCache` (radarAnalyzerCtrl — tileCache capped tightest at 48 since it holds ~1 MB decoded PNG buffers), the in-memory `weatherCache` (proxyCtrl — was pruned on disk but never in memory), and the point/state/area caches (nws.js). Each cap is far above the legitimate working set; periodic sweeps reclaim expired-but-under-cap entries.
  - **`clientTracker` Map capped at 1000 most-recent clients** (LRU), so it can't grow without bound on a long-running process.
  - Tests: new `test/boundedCache.test.js`, `test/rateLimitKey.test.js`, `test/clientTracker.test.js`, plus new cases in `test/aiSummary.cache.test.js` (unit validation, throttle, cache cap). 257 server tests green. **Server-only change — no client rebuild; deploy with `git pull` + `systemctl --user restart pi-weather-server`.** No new dependencies. No effect on a localhost-only (default) Pi; the guards matter only when `ALLOW_REMOTE=true`.
- **`settings.json` is now created and kept owner-only (`0600`).** The file holds the six API keys plus the `indoorTemperature` Homebridge credentials, but the default umask left it `0644` (world-readable), so any other local account on the Pi could read the secrets (a local-precondition exposure, also from the 2026-06-09 audit). Fixed on both write paths: `deploy/install.sh` `chmod 600`s the file on creation (every path — fresh config, `settings.example.json` copy, and the indoor-temperature merge), and the server now re-tightens it on every startup via `settingsCtrl.ensureSecurePermissions()` (called from `index.js`) — so an **existing fleet install created `0644` self-tightens on the next `systemctl --user restart`**, no manual step needed. Every `settingsCtrl` write also passes `mode: 0o600` so a freshly created file is locked down from the first byte. Mirrors the existing `0600` chmod of the TLS key files. 3 regression tests in `test/settingsCtrl.test.js`. **Server + install.sh — no client rebuild.**
- **Remote `GET /settings` masking is now default-deny, and every response carries baseline security headers.** Two more hardening items from the 2026-06-09 audit. (1) `maskForRemote` (the remote-client settings view) projected through the `ALLOWED_KEYS` whitelist *first*, so an **unrecognised** top-level key — one hand-added to `settings.json`, or left over from an older build — can no longer reach a remote client verbatim; the mask is allow-list driven, not deny-list. (A key deliberately added to `ALLOWED_KEYS` is whitelisted and still passes — if it carries a secret it must also be added to the booleanise/strip sets; default-deny guards the unknown-key case.) (2) A new `server/securityHeaders.js` middleware (mounted first) stamps `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Content-Security-Policy: frame-ancestors 'none'` on every response, and `X-Powered-By` is disabled. Set by hand rather than via `helmet` to keep the dependency footprint minimal; deliberately no HSTS (self-signed cert + `:8080` HTTP fallback) and no script/style CSP (the SPA relies on runtime inline styles + Leaflet). New `test/securityHeaders.test.js` + default-deny cases in `test/settingsCtrl.test.js` (265 server tests green). **Server-only — no client rebuild, no new dependencies.**
- **Disk-write hardening: debounced the API-quota counter and gave `settings.json` a single owning writer.** Two Tier-2 items from the 2026-06-09 audit. (1) `requestCounter.increment()` ran a synchronous `fs.writeFileSync` on **every** external-API call — an SD-card write that blocked the event loop and amplified any request flood. It now marks the counters dirty and a coalesced flush persists them at most once a minute (plus a flush wired into `index.js`'s existing graceful-shutdown handler, so a `systemctl restart` doesn't drop the last window). (2) `sensehatModeCtrl.persistSensehat` wrote `settings.json` directly with raw `fs` — a second, unsynchronised writer that bypassed the key whitelist and the `0600` file mode. It now routes through a new `settingsCtrl.patchAdvancedSubKey()`, so the file has exactly one owning module: the write respects the whitelist + file mode and is **serialised** against other internal writes (rapid Sense HAT slider POSTs can no longer interleave their read-modify-write). New `test/requestCounter.test.js` + merge/serialisation cases in `test/settingsCtrl.test.js` (276 server tests green). **Server-only — no client rebuild, no new dependencies.**
- **Endpoint guards: rate-limited `GET /api/brightness` and a concurrency lock on `POST /api/update`.** Two more Tier-2 items from the 2026-06-09 audit. (1) `GET /api/brightness` had no rate limiter, but on the ed-ddc backend each read forks `ed-ddc-server` (~150 ms `execSync`) — an unrated, spammable read that could block the event loop. It now carries `apiLimiter` (120 req/min) like the other public reads. (2) `POST /api/update` had no concurrency guard: two overlapping invocations would fire two `git pull` + `npm ci` runs against the same checkout and could corrupt the working tree / `node_modules`. A new single-flight guard (`server/singleFlight.js`) rejects an overlapping update with HTTP 409 (`reason: "update-in-progress"`) and auto-releases when the in-flight response settles, so a failed update can be retried. While here, the updater's two direct-exit fallbacks (the rare `systemctl restart`-failed path and the dev/macOS path) now call the graceful `shutdown()` — flushing the request counters + weather cache — instead of a bare `process.exit(0)`, matching the SIGTERM path. New `test/singleFlight.test.js` (281 server tests green). **Server-only — no client rebuild, no new dependencies.**
- **Build/CI supply-chain hardening: dist-file-set check, pinned Actions, and `output.clean`.** Three Tier-2 items from the 2026-06-09 audit. (1) **webpack `output.clean: true`** wipes `dist/` before each build so renamed/removed chunks don't linger as committed orphans (a stale `1.bundle.min.js` survived rebuilds until it was hand-deleted in the Geist PR); verified every committed dist file is re-emitted, so cleaning removes nothing that isn't regenerated. (2) **CI now verifies the committed `client/dist` file set is reproducible** — after `npm run prod` it fails if a fresh build adds or removes any file under `dist/` (an orphan chunk, or a chunk-layout change that wasn't committed). It intentionally does *not* byte-compare minified JS: the committed bundle is built on macOS and webpack/terser minification isn't byte-identical to a Linux CI build (terser mangles a few identifiers differently), so content drift across the macOS-build / ubuntu-CI boundary is expected and ignored — only the environment-independent file set is gated. (3) **GitHub Actions are pinned to full commit SHAs** (with version comments) instead of mutable tags — a moved `@v6`/`@v3` tag can't swap in malicious code; prioritised `dependabot/fetch-metadata` since it runs in the `contents: write` auto-merge job. Dependabot's `github-actions` updater keeps the pins current. CI / build config only — no app code change.
- **Deploy hardening: the cleartext fallback never binds the LAN, and the kiosk debug port is off by default.** Two Tier-2 items from the 2026-06-09 audit. (1) When the TLS cert is unavailable the server falls back to cleartext HTTP on `:8080`, but it now **binds `127.0.0.1` only — never `0.0.0.0`, even under `ALLOW_REMOTE`** — so masked settings + traffic can't be sniffed unencrypted over the LAN; remote access stays down (with a loud startup error) until a cert exists. `deploy/harden-kiosk.sh` no longer opens `:8080` in the firewall to match (only `:8443`). (2) The kiosk browser's Chrome DevTools **remote-debugging port (`:9222`) is now off by default** — while open, any local process could attach and drive the kiosk session to reach the localhost-gated endpoints. It's gated behind `KIOSK_REMOTE_DEBUG=true` in `deploy/start-server` (set the env var or add it to `browser.conf`) for the rare diagnostic session. Server + deploy scripts — no client rebuild. **Existing installs:** the `:8080` bind tightens on the next service restart; the debug-port gate and firewall change apply after `git pull` (the firewall rule only changes if you re-run `harden-kiosk.sh`).

## [2.19.0] - 2026-06-02

### Security
- **`GET /api/health` no longer leaks the internal Homebridge host:port to remote clients.** Found during a 2026-05-30 targeted security re-test of the server delta since the April PEN test. The endpoint is rate-limited but not localhost-gated, and returned each service's error comment verbatim. The indoor-temperature poll recorded that comment from the raw axios error, so a code-less Homebridge failure surfaced `connect ECONNREFUSED <host>:<port>` / `getaddrinfo ENOTFOUND <host>` — disclosing the internal host:port to any remote caller (when `ALLOW_REMOTE=true`), violating the host-stripping invariant `GET /settings` already enforces for the `indoorTemperature` block. No credentials were ever exposed (auth failures surface as a 401 status). Two-layer fix: `indoorTempCtrl` now records the error **code only** (never the host-bearing message), and `getHealth` **redacts** any IP / host:port from `issues[].comment` for non-local callers (defense in depth for any present or future comment source). Covered by new `redactHostInfo` unit tests.
- **NWS zone geometry fetch refuses HTTP redirects (`maxRedirects: 0`).** The `api.weather.gov` allowlist validates the initial URL but axios does not re-check a 3xx `Location`, which could steer the fetch to an arbitrary host. Legitimate zone endpoints answer 200 directly, so this rejects nothing real while closing the SSRF redirect gap (defense in depth).
- **Localhost access gates no longer trust `X-Forwarded-For` — fixes a `localhostOnly` bypass + `GET /settings` secret-disclosure when `ALLOW_REMOTE=true`.** Found and confirmed during a 2026-05-28 security audit. When `ALLOW_REMOTE=true`, the server runs `app.set("trust proxy", 1)` and every locality check resolved `req.ip` — which, with trust proxy on, is derived from the client-supplied `X-Forwarded-For` header. A direct remote/LAN client sending `X-Forwarded-For: 127.0.0.1` had `req.ip` resolve to `127.0.0.1`, impersonating localhost. Empirically reproduced: a connection from a LAN address with that header passed `isLocalhostIp(req.ip)`, which would have **(a)** returned `GET /settings` **unmasked** — all six API keys (Tomorrow.io, Mapbox, LocationIQ, Anthropic, AirNow, OpenAQ) plus the Homebridge URL/username/password in cleartext — and **(b)** passed every `localhostOnly` write gate (`POST/PUT/PATCH/DELETE /settings`, `POST /api/update`, `/api/sensehat-mode`, `/api/kiosk-location`, `/api/brightness`, `/api/debug/*`). Practically exploitable by any device on the same LAN/VPN as a Pi running `ALLOW_REMOTE=true`. Fix: the security gates (`localhostOnly`, `debugLocalhostOnly`, and the `req.isLocal` masking decision) now key off the raw TCP socket peer (`req.socket.remoteAddress`), which is the kernel-level connection origin and cannot be forged by an HTTP header. Both documented remote paths terminate at loopback so they're unaffected — SSH tunnel and RPi Connect both connect from `127.0.0.1`. A direct VPN/LAN client connects from its real IP and is now correctly treated as remote (read-masked settings, writes rejected), matching the documented "use an SSH tunnel for remote settings" workflow. The security log now records the real socket peer rather than the (spoofable) `req.ip`. `req.ip` remains in use for rate-limit keying + client tracking only. Verified with a before/after repro of the exact `index.js` middleware: pre-fix the spoofed header unmasked settings; post-fix it's blocked while genuine loopback access still passes. Server-only change, no client rebuild.
- **NWS zone-geometry fetcher now allowlists `api.weather.gov` before fetching (`nwsZones.getZoneGeometry`).** Defense-in-depth from the same audit. The zone URLs resolved for the Phase 4d polygon overlay come from the NWS alerts response (`properties.affectedZones`) and were fetched with no host validation. Blindly fetching an upstream-supplied URL is a textbook SSRF foothold: a poisoned response (or any future code path feeding user-influenced data into the function) could have reached internal targets the Pi can see — cloud metadata at `169.254.169.254`, the server's own `localhost:8443` control endpoints, or LAN hosts. New `isAllowedZoneUrl` guard rejects anything that isn't `https://api.weather.gov/...` before any network call, using exact-hostname matching (so `api.weather.gov.evil.com` and a `https://api.weather.gov@evil.com` userinfo trick are both rejected). 6 regression tests added in `test/nwsZones.test.js`. No behaviour change on the legitimate path — real NWS zone URLs all pass. Server-only change.

### Changed
- **v3.1 Phase 6 — the ambient SettingsPanel moves from a stacked + collapsible layout to a single-selection vertical tab rail, reusing the DebugPanel rail grammar.** The four sections (1 · Local preferences, 2 · Configuration & API keys, 3 · Advanced, 4 · Preview) are now rail entries (icon-above-short-label chips: `settings-adjust` / `password` / `construct` / `eye`) with exactly one section visible at a time — a radio model, unlike DebugPanel's multi-select bucket pinning. The panel always opens on section 1 and deliberately does **not** persist the last tab (a settings surface reads better when predictable). The two collapsible disclosures (Advanced + Preview) lose their `DisclosureHeader` chevrons and become plain rail sections; `DisclosureHeader` is removed. The rail copies DebugPanel's tactile hardening verbatim (no hover/active/plain-focus fill, dashed keyboard-focus only, active left-edge accent bar, `blur()` on tap) so the documented Pi-Chromium kiosk lingering-fill bug can't recur, plus the same `≤520px` compact mode (76 px rail, tighter chips) for the 7" screen. The overlay container becomes a flex column (header + flex body splitting into rail + scrollable pane); only the pane scrolls now. A per-section informational footer states where each section's changes land and how they commit (local = live; API = batched via Save; Advanced = each flag POSTs on change; Preview = on reload) — text only, no save button, since the only batched Save remains the API section's keys+coords block. Net-new UX from the approved Phase 6 design: (a) a schematic 3-segment **sleep timeline** (On → Soft sleep → Deep sleep) bound to the live `stage1Delay` / `stage2Delay` (+brightness) values, with semantics corrected from the mockup — the screen never powers off (deep sleep is a black screen + anti-burn-in dot at the brightness floor), and the deep threshold is shown as the absolute sum since `stage2Delay` is incremental; (b) **Override** pills + "Vide = géolocalisation automatique" helper + an **Auto** button (clears the field → falls back to detection) on the Latitude/Longitude overrides, with "never sent to an external service" stated inline; (c) **detechnified labels** — "Saute Claude quand le temps est stable" → "Économie d'appels IA quand le ciel est calme" (the mechanism stays honestly "AI" in the sub-text, the vendor name leaves the UI), and the sleep "Stage 1 / Stage 2" labels become "Veille douce / Veille profonde" to match the timeline. The real provider list, units (Metric/Imperial preset + four fine selectors incl. K and m/s), Sense HAT mode selector and map-style options are unchanged — those were already correct in the panel (the mockup's invented Met.no/OpenWeather/satellite values never entered the codebase). Narrow-width handling: the content's `.paneInner` was `box-sizing: content-box` (this stylesheet has no global box-sizing reset — each control sets its own), so its `width: 100%` + 36 px horizontal padding rendered a border-box 36 px WIDER than the pane and clipped off the right edge at every width — invisible at desktop but exposed once the rail narrowed the pane (reported at 1127/948/620/500 px). Fixed with `box-sizing: border-box` on `.paneInner` (+ `.paneFooter`) and `min-width: 0` so it shrinks to the pane and the grids reflow inside it. The units grid (grid8) further switched from viewport-breakpoint column counts to `repeat(auto-fit, minmax(min(100%, 200px), 1fr))` — because paneInner caps at 880 px, a viewport-based 8-col was always 880/8 = 110 px per cell, too narrow for the "Métrique / Impérial" selector (~145 px min) which overflowed into the next cell at every width; auto-fit reflows from the grid's own width (4 cols at the 880 px cap, 3 on the 7", 2 on a phone, 1 when extremely narrow), dropping a column the instant a cell would get too tight rather than letting text spill. The config grids' breakpoints were bumped to account for the rail (grid2@760, grid4@840). Rail layout is now responsive on two axes: the short-height 7" kiosk (`max-height: 520px`) keeps a vertical 76 px compact rail, while a narrow phone portrait (`max-width: 600px`) **flips the rail to a horizontal scrollable tab bar at the top** so the controls get the full width below it (the active-tab cue moves from a left-edge bar to a bottom underline) — the mobile layout from the approved Phase 6 design. Verified reflow + clipping-free at 500/950/1300 px. Two further refinements aligned with the Phase 6 design's mobile spec: (1) the "Paramètres" title header is removed at all sizes (the per-section header already names the location, and it reclaimed ~60 px of height) and the exit becomes a terminal **"Fermer" action on the rail** — pinned to the bottom of the vertical rail (top divider) and the right end of the horizontal mobile rail (left divider), kept dim so it never reads as a 5th section; a floating top-right × was rejected because it would collide with the section headers' right-aligned pills (MODIFIABLE / active-count). The safe-area-inset the header used to absorb moved to `.body` so the rail still clears the iOS notch on a PWA-installed iPhone. (2) The API-key rows changed from a 4-column grid (whose trailing purpose column truncated — "Tuiles de carte + …" — as the panel narrowed) to a **stacked block**: name + tier, the full purpose line, then a full-width input — the purpose always reads in full and a real key is legible at any width. Verified close-action + stacking at 500/1200 px. All new strings are inline trilingual (EN/FR/ES) per this file's `lbl()` convention; client-only, no server or API changes. Built clean (`npm run prod`, 0 errors).
- **Sense HAT `overcast` animation at night now lifts the brightness multiplier from `BRIGHTNESS_NIGHT 0.35` to `BRIGHTNESS_NIGHT_OVERCAST 0.7` so both wave phases stay above the matrix's visibility threshold — whole matrix uniformly lit instead of the previous "bright band on black" read.** The redesign went through eight iterations on `feat/overcast-night-variant` exploring palette-side fixes (warm tints, narrower contrast, per-pixel dither against RGB565 quantization strobe), each of which traded one artifact for another (sub-threshold trough → missing wave → pastel speckle). The cleanest fix turned out to be at the brightness layer, not the palette: a new per-state override in `_render` doubles the night brightness multiplier specifically for state=="overcast" while is_day=False, leaving every other night state at the default 0.35. With the day palette unchanged (GREY_DARK 75 → GREY_LIGHT 145) at × 0.7 the effective range becomes 53 → 102 (vs. previously 26 → 51) — trough crosses above the visibility floor of ~45 effective, peak doubles, contrast stays at the day variant's natural 1.92×. The night-specific palette / period / dither constants (`_OVERCAST_NIGHT_DARK/LIGHT/PERIOD_TICKS/DITHER_AMPLITUDE`) are kept as named references to the day values plus dither amplitude 0 — inert structure preserved so a future redesign can re-decouple night from day by editing one constant without re-introducing the `_overcast_frame` branching. The eight-iteration calibration history is captured both as a comment block above the constants and as `incident_sensehat_overcast_night_visibility_floor.md` in the agent memory. Day path unchanged (still GREY_DARK/LIGHT + 12 s period + sun-glow halo blend toward `_OVERCAST_SUN_GLOW_COLOR` at × 1.0 brightness). New CLI slug `overcast-night` exposed in `_TEST_STATE_SLUGS` so the variant can be validated in isolation via `python3 tools/sensehat_weather.py --state overcast-night` (the existing `overcast` slug still maps to the day variant). No protocol or API changes — purely a `tools/sensehat_weather.py` brightness override; restart `pi-sensehat.service` to pick up. Pre-change, the night variant reused the day palette (`GREY_DARK 75` → `GREY_LIGHT 145`, period 12 s) with just the sun-glow disabled — at `BRIGHTNESS_NIGHT × 0.35`, the trough landed at effective 26 (below the matrix's practical visibility threshold) so the dim phase pixels read as off, and the visible bright band crossed the matrix every ~6 s reading as "something moving in grey" rather than overnight cloud cover. Iterations 1-3 (commits `5daf507` → `90d1b01` → `2318313`) tried progressively brighter palettes bounded by `GREY_LIGHT`, all still too dim or only partially visible; iteration 4 (commit `bfafb6e`) lifted that ceiling but field-tested with two side effects (yellow cast too intense + light stroboscopic flicker). Iteration 5 (`bca3b2e`) addressed both but narrowed contrast to 1.10× to give the dither more headroom — wave was no longer perceptible. Iteration 6 (`1a0db97`) widened contrast back to 1.26× to restore the wave but surfaced a "pastel speckle" — individual pixels took green/cyan/magenta casts instead of uniform warm-grey, traced to the dither × asymmetric RGB565 quantization interaction (G's 4-step boundary can be crossed by a ±4 dither while R/B's 8-step boundary stays untouched, breaking the intended R > G > B channel ordering). Iteration 7 (this commit) halves the dither amplitude. Final constants: `_OVERCAST_NIGHT_DARK = (155, 150, 147)` and `_OVERCAST_NIGHT_LIGHT = (195, 190, 187)` — raw values exceed `GREY_LIGHT 145` so that after the × 0.35 multiplier the matrix lands at effective 51-68, comfortably above the visibility floor at both wave phases. The unequal R > G > B channels (~8 raw units of R over B, half iteration 4's offset) give a subtle warm cast (~3 effective units of R-B differential) without the previous sodium-yellow read. Period stays at `_OVERCAST_NIGHT_PERIOD_TICKS = 250` (~30 s, 2.5× slower than the day variant's 12 s). A new per-pixel static dither (`_OVERCAST_NIGHT_PIXEL_DITHER`, ±2 RGB units after the iter-7 reduction from ±4, identical pattern to fog's `_FOG_PIXEL_DITHER` with seed 43 to keep speckle distinct) is applied to the night-only output — at the moderate 1.26× contrast iteration 6 lands at, wave-induced shifts of ~1 RGB unit per tick can move many pixels across RGB565 quantization boundaries (R/B in 8-unit steps, G in 4-unit steps) simultaneously, reading as synchronous LED clicks rather than smooth drift; the per-pixel dither breaks that synchrony so transitions appear continuous. Iterations 1-3 didn't surface this strobe because pixels under the visibility floor never lit, masking the artifact. Day path unchanged (still GREY_DARK/LIGHT + 12 s period + sun-glow halo blend toward `_OVERCAST_SUN_GLOW_COLOR`, no dither). New CLI slug `overcast-night` exposed in `_TEST_STATE_SLUGS` so the variant can be validated in isolation via `python3 tools/sensehat_weather.py --state overcast-night` (the existing `overcast` slug still maps to the day variant). The seven-iteration calibration history is captured both as a comment block above the constants and as `incident_sensehat_overcast_night_visibility_floor.md` in the agent memory, with the lesson that the SenseHat matrix has two distinct thresholds (per-channel RGB565 activation ~25 raw effective, and perceptual visibility ~45 effective) plus a synchronous-quantization artifact at narrow contrast that must each be respected — a palette can light up channels without being perceived, and can be perceived without appearing smooth. No protocol or API changes — purely a `tools/sensehat_weather.py` palette/timing/dither tweak; restart `pi-sensehat.service` to pick up.
- **Alert overlay toggle labels shortened to "Afficher la zone" / "Masquer la zone" (FR), "Show zone" / "Hide zone" (EN), "Mostrar zona" / "Ocultar zona" (ES).** Field follow-up to the action-footer alignment polish below (commit `9d69925`). Even with the buttons growing to claim the full row width on a narrow rail, the FR label "AFFICHER SUR LA CARTE" (21 chars) still wrapped mid-text after the icon ate ~42 px of the 237 px-wide button — leaving "AFFICHER SUR LA" on one line and "CARTE" detached on the next. Two paths considered: (a) reduce icon size / padding to claw back ~10 px, (b) shorten the label. Picked (b) — semantically "la zone" is more precise than "sur la carte" because the polygon paints the **alert zone** (the geographic region the warning covers), not "something on the map" generically. The aria-labels keep their explicit phrasing ("Afficher la zone d'alerte sur la carte radar" etc.) since screen readers benefit from full context. The map-icon glyph stays as the visual signal for "this acts on the map" — the verb pair just no longer competes with that context. All three locales aligned: pair length now 14-16 chars across the board, fits comfortably on the 7" Pi rail and looks more compact on Desktop too.
- **Alert detail action footer ("Réduire" / "Afficher sur la carte") now fills the row width and stacks cleanly to full-width buttons on narrow rails.** Field observation on a 7" Pi night-mode screenshot 2026-05-29: the "AFFICHER SUR LA CARTE" label was wrapping mid-text inside its button ("AFFICHER SUR LA" + "CARTE" on a second line, with "CARTE" visually detached from the map icon because it aligned with the span's left edge — the right side of the icon's gap). Root cause: the `.actionButton` rule was `display: inline-flex` (buttons stay at their natural content width) without a `flex` grow setting, so a button whose content can't fit a single row neither widened nor cleanly took the whole row — it just wrapped its text mid-flight. Two CSS changes: `align-items: center` → `align-items: stretch` on `.actionFooter` (so when buttons wrap to separate rows each row sizes uniformly), and `flex: 1 1 auto` + explicit `justify-content: flex-start` on `.actionButton` (so buttons fill the available row width, sitting side-by-side on a wide rail and stacking to full-row width on a narrow rail). Effect: on the 7" Pi rail the two buttons stack with each label fully readable on a single line; on Desktop the buttons remain side-by-side but now each claims half the available width (slightly more "filled" visual rhythm vs. the prior natural-width pair). Pure CSS change; no JSX.
- **"Voir sur la carte" → "Afficher sur la carte" on the alert overlay toggle (FR locale only).** Immediate follow-up to the "Cacher → Masquer" polish below. After the verb on the active side switched to "Masquer", the inactive side still said "Voir", which left a mixed register (CTA-style "Voir" against state-toggle "Masquer"). The FR convention across every major OS UI (Apple, Microsoft, Google, GNOME) for visibility toggles is the symmetric pair "Afficher / Masquer" — "Voir" is reserved for CTAs and links ("Voir tout", "Voir les détails"), not for state toggles. Aligning the visible button with the aria-label which already said "Afficher" closes a pre-existing asymmetry noted in the previous polish entry. `alert.showOnMap` updated; aria-label was already correct. EN ("Show on map") and ES ("Ver en el mapa") unchanged — same register-decision is already right in those locales.
- **"Cacher de la carte" → "Masquer de la carte" on the alert overlay toggle (FR locale only).** Polish pass after field-testing the Phase 4d / PR #2 stack on three Pis. Maintainer's read: the rest of the v3 UI carries a polished register (palette `ambient`, Geist typography, severity chip vocabulary), and "Cacher" came off as the most colloquial verb in the otherwise composed wording set — closer to a casual UI than the rest of the surface. "Masquer" is the standard FR UI verb across professional software (macOS / iOS / Apple FR, Google Maps FR, Microsoft 365 FR) and matches the tone better. `alert.hideOnMap` and `alert.hideOnMapAria` both updated. Aria pair retains its "Masquer" verb consistency. The active-state label flip ("Voir sur la carte" → "Masquer de la carte") still works the same way — only the verb register shifts. EN ("Hide from map") and ES ("Ocultar del mapa") are unchanged — the equivalent register decision is already correct in those locales. Side observation: the FR `showOnMap` text still says "Voir" while `showOnMapAria` already says "Afficher" — a pre-existing asymmetry left in place for now (a separate decision whether to unify to "Afficher / Masquer" for pure UI-pair symmetry, or keep the slightly warmer "Voir / Masquer" mix).

- **Right-rail chevron removed on LayoutPi and LayoutDesktop; replaced by the Leaflet RadarFocusControl already used as the topleft "focus radar" toggle.** v3.1 consolidation following the Claude Design Phase 4 audit (2026-05-28). Pre-consolidation, three layouts shipped three different collapse mental models: LayoutMobile used a custom 44 px `mapMaximizeButton` floated on the map card, LayoutPi + LayoutDesktop used a vertical-bar chevron pinned to the map's right edge driving `infoPanelCollapsed`, and LayoutDesktop additionally exposed a Leaflet RadarFocusControl in the topleft for full-viewport "focus radar" mode — two intersecting toggles on the same layout, different positions, different glyphs, two different bits of context state. Reconciled to one mental model: tap the Leaflet ⛶ control in the topleft (sitting under zoom +/−) to hide the panels and let the radar fill the column; tap again to restore. Same control now renders on Pi + Desktop, conditioned on whichever of `piRadarMaximized` or `desktopRadarMaximized` is the active layout's sentinel. New `piRadarMaximized` state in `AppContext` mirrors the existing `desktopRadarMaximized` / `mobileRadarMaximized` sentinel pattern (null when layout is inactive, false on mount, true on user tap, null on unmount). LayoutPi's `infoPanelCollapsed`-driven `.layout.collapsed` rules renamed to `.layout.focused` and now react to `piRadarMaximized === true`; LayoutDesktop's `.layout.collapsed` rules deleted entirely (`.layout.focused` already covered the focus-mode case). `infoPanelCollapsed` itself remains in AppContext for v2 InfoPanel back-compat (the legacy `experimentalUiC=false` path still reads it via the v2 component tree) but carries no v3 layout role anymore. `FloatingMiniBanner` keeps its severe-alert safety-net role: still rendered when `focused === true` AND an eligible red/orange alert is active, so a Tornado Warning is never invisible behind a "give me more map" tap. Side effect: audit finding B2 (chevron `:hover` sticky on tactile Chromium, "drop don't gate" lesson from `incident_hover_gate_insufficient_chromium_touch.md`) is resolved by deletion — the component carrying the problematic `:hover` rule no longer exists. Two i18n keys retired (`controls.expandPanel`, `controls.collapsePanel`); the existing `controls.focusRadar` / `controls.restorePanels` cover the new control on Pi as well.

### Fixed
- **Settings (and other essential) dock buttons no longer fall off the right edge of the BottomDock on a narrowed desktop window.** Found while field-testing the Phase 6 settings panel at mobile width: the dock's "hide secondary buttons" collapse was gated at `max-width: 479px`, but a desktop browser can't be resized below its ~500 px minimum window width — so the gate never fired on a narrowed desktop window, the full 13-icon dock stayed overcrowded, and the rightmost essentials (the ⚙ settings gear, the health dot) overlapped or pushed past the dock edge and became un-tappable. The user couldn't even open Settings to reach the panel. Bumped the collapse breakpoint to `max-width: 600px` (still `and (orientation: portrait)`), which covers both the desktop-minimum case and every phone in portrait while leaving the 800 px-wide 7" kiosk (landscape) untouched. No JS or markup change — one breakpoint in `BottomDock/styles.css`; the essentials were already validated to fit at ≤479 px (iPhone SE 375 px), so they fit comfortably at 500-600 px. Pre-existing issue, unrelated to the Phase 6 panel changes.
- **Active-alert counter no longer counts sub-threshold (yellow-tier) gov alerts — fixes "1 / 2 but no second card".** Follow-up to the counter-overflow fix below, from the same Nicolet field report (2026-05-29/30): the banner showed "1 / 2" while only one alert was ever displayable and no second mini-card existed. Root cause: the four ambient gov-alert surfaces each derived "the displayed set + the current alert" independently and disagreed. `AlertBanner` (counter + primary index) and `AlertDetailInline` indexed into the dismissal-filtered list of **all tiers**, so a yellow-tier ECCC alert (`severityToTier` → `"yellow"` for minor/low severity) inflated the denominator without ever clearing the red/orange SHOW gate that `AlertMiniCards` uses — hence a count of 2 with one card. `FloatingMiniBanner` was worse: it indexed the **raw** `govAlerts` array, not even applying the dismissal filter. Consolidated all four onto one shared derivation: new `selectEligibleGovAlerts()` helper in `ui/alertLogic.js` (keeps only red/orange tiers) + new `useEligibleGovAlerts()` hook that layers the dismissal filter, the tier gate, and the `govAlertIdx % length` resolution in one place. `AlertBanner`, `AlertDetailInline`, `FloatingMiniBanner` and `AlertMiniCards` now all read `{ eligibleGovAlerts, safeIdx, currentAlert }` from the hook, so the counter, the detail body, the collapsed-rail overlay and the mini-cards list can never disagree on the set again. Mini-card taps now pass an index into the eligible list (was the visible-list index), kept consistent with the banner's re-mod; the AppContext bound `idx < govAlerts.length` still holds since the eligible list is a subset. Nicolet now reads "1 / 1" with no orphan card. Side benefit: `FloatingMiniBanner` now respects dismissals. 4 regression tests added in `test/alertLogic.test.js` (incl. the Nicolet yellow-inflation case). Legacy v2 banner (`components/AlertBanner`, `GovAlertDetail`) intentionally untouched — it's a separate, removal-queued render path. Client-only change.
- **Active-alert counter no longer overflows the card's right edge on the 7" Pi rail.** Field observation on a Sense HAT kiosk screenshot 2026-05-29: with two ECCC alerts active, the meta-row counter rendered the full "1 / 2 alertes actives" string, which bled past the right edge of the alert card. Root cause: `.metaRow` (`ambient/AlertBanner`) is a non-wrapping flex holding the (internally-wrapping) `AlertMetaChips` row plus the counter, and the counter carries `flex-shrink: 0` — so once the widest chip plus the verbose counter text exceeded the narrow rail width, the counter refused to shrink or wrap and overflowed instead. Fix: the visible counter now uses a compact `"{{current}} / {{count}}"` form (new `alert.activeAlertsCountShort` key in all three locales) while the full "1 / 2 active alerts" phrasing is retained on the `aria-label` for screen readers. Matches the design's footer-counter intent (the JSDoc already described it as "mirrors the design's footer counter"). Client-only change; i18n keys added, no server work.
- **Synchronized Tomorrow.io request burst is now spaced out, eliminating the self-inflicted 429s at the source.** Companion to the health-chip fix below. The client fired `current` + `hourly` + `daily` in the same instant on mount (and again whenever the hourly/daily interval realigned with a current tick — every 60 min / 24 h), and the AI-summary path re-fetched `current` on a cache miss — up to four calls hitting Tomorrow.io's free tier (~3 req/s cap) in the same second, which returned 429s the health chip then surfaced. Two layers, defending the constraint where it lives. **Server (hard guarantee):** a lightweight dispatch spacer in `proxyCtrl` (`createSpacer` / `spaceTomorrowCall`, 350 ms minimum gap) serializes the *kick-off* of every Tomorrow.io call — not their completion, so calls still run concurrently on the wire, just started far enough apart to stay under the per-second cap. It sits at the API-key boundary and is shared by all four call sites (the three proxy endpoints + the AI-summary re-fetch in `aiSummaryCtrl`), so it holds no matter how many clients (kiosk + remote viewers) drive one server. **Client (defence-in-depth):** the three weather pollers in `AppContext` now start staggered (0 / 2 s / 4 s offsets), which both avoids the synchronized burst and permanently phase-shifts the intervals so they don't realign later. New tests in `test/proxyRetry.test.js` cover the spacer (first-call immediacy, concurrent drain spacing, no queue-wedge on a slow caller).
- **Health chip no longer flips red on a transient Tomorrow.io blip.** A single upstream HTTP 500 ("Temporary issue due to an unknown internal error" — recovers in <21 s) or a burst-induced 429 used to paint the health dot critical-red and keep it red until the next successful poll: up to 1 h for the hourly poller and 24 h for the daily one, because their last success always predated the 35 min `RECENT_SUCCESS_WINDOW_MS`, so the recent-success suppression never applied to them. Two layered fixes. **(A) Resilience** — the three Tomorrow.io proxy calls (`weatherCurrent` / `weatherHourly` / `weatherDaily`) now retry once after a ~1.5 s backoff on transient errors only (HTTP 5xx + 429), via a shared `retryTransient` / `weatherGet` helper in `proxyCtrl.js`; deterministic 4xx (invalid key, bad coords) and network timeouts are not retried (a timeout retry would just delay the stale-on-error fallback). This absorbs the vast majority of blips before they're ever recorded as a failure. **(B) Classifier** — a service must now fail `MIN_CONSECUTIVE_FAILURES` (2) polls in a row before the health classifier flags it. A new `consecutiveFailures` counter on each `serviceStatus` entry increments on failure and resets to 0 on any success, so one blip bumps the counter to 1 and stays invisible; only a sustained failure reaches the threshold and surfaces. The recent-success window is retained as the fast-suppress for the duplicate AI-summary Tomorrow.io call path on the 10 min current poll. Trade-off: a genuine outage now needs two failed polls to surface (worst case ~48 h for the daily endpoint, but the 10 min current poll still surfaces a real Tomorrow.io outage within ~20 min). New tests: `test/proxyRetry.test.js` + `test/healthClassifier.test.js`. Server-only change, no client rebuild.
- **AlertDetailInline map overlay no longer orphan-paints after the user collapses the detail panel.** Design audit B1 (2026-05-28). When the user tapped "Voir sur la carte" on an expanded gov-alert detail, the `highlightedAlertId` set into AppContext drove a tier-coloured GeoJSON polygon on the radar (Phase 4d shipped in `765da0b`). Two paths could leave that polygon painted with no visible toggle to dismiss it: (1) the user collapsing the panel via the AlertBanner head row or the "Réduire" button (`setGovAlertExpanded(false)`) — the action footer that owns the "Cacher de la carte" toggle then unmounts, leaving the polygon stranded on the map; (2) the component itself unmounting on a layout switch (Pi → Mobile via window resize). AppContext already cleared `highlightedAlertId` on `govAlertIdx` change (cycling alerts), but neither the collapse nor the unmount paths cleared it — until the user re-expanded the detail AND re-tapped the same button, the overlay was effectively orphaned. New cleanup in `AlertDetailInline/index.js`: two `useEffect`s placed **before** the early `return null` guards (so they respect Rules of Hooks despite the component's conditional rendering paths) — one tracking `govAlertExpanded` and clearing the overlay when it flips to false, one bare-cleanup on unmount. Pure client change; no server or i18n work needed. Aligns the overlay's lifecycle with the panel's expanded-state lifecycle.
- **Pull-to-refresh listeners no longer tear down and re-install at ~60 FPS during a pull (LayoutMobile).** Design audit B3 (2026-05-28). The PTR effect in `LayoutMobile/index.js` had `[pullArmed, pullDistance, refreshing]` in its dependency array. Because `setPullDistance` fires on every `touchmove` (the indicator follows the finger as the user pulls), `pullDistance` changed ~60 ×/s during a pull, which tore down the four touch listeners (`touchstart`, `touchmove`, `touchend`, `touchcancel`) and re-installed them at the same rate — ~240 add/remove ops per second of pull. No events were dropped (cleanup + setup are synchronous in the same React commit on a single-threaded JS runtime) but the work was pure waste, and a code-smell red flag for anyone auditing the effect later. Migrated the three state values read inside the handlers into mirror refs (`pullArmedRef`, `pullDistanceRef`, `refreshingRef`) kept in sync via three single-state `useEffect`s. The PTR effect itself now subscribes once on mount (deps `[]`, with an inline `eslint-disable-next-line react-hooks/exhaustive-deps` comment explaining the intent) and the touch handlers read the latest values from refs. A pull now only triggers the React renders that update the indicator's visual position — not the listener-rebuild churn. Pure perf change; behaviour identical (gesture still arms at threshold, reloads on release-above-threshold, springs back below). Existing `ptrStateRef` pattern unchanged. Out-of-scope follow-up noted by the same audit: `touchmove` is still `{ passive: true }`, so `preventDefault()` is impossible — iOS PWA rubber-band may double-paint with the indicator. Separate ticket if observed on device.
- **Debug panel rail tabs — third pass: dropped `:hover` background entirely + reset `:active`.** The two previous attempts (commit `cecb320` adding `@media (hover: hover) and (pointer: fine)` gate, commit `654f027` neutralising the user-agent `:focus` default) **didn't fully resolve** the residual-fill bug on the Pi 7" kiosk; maintainer confirmed 2026-05-28 that previously-tapped (but now inactive) tabs still kept a subtle tint, despite the cleaner active-state diagnosis (left-edge accent bar present = truly active vs. residual fill without bar = bug). Following the same arc the BottomDock investigation took (commit `f20b8a2` removed dock hover entirely after gating proved insufficient), this commit drops the rail-tab `:hover` background outright. The `.railButtonActive` selector (left-edge accent bar + accent-soft fill) remains the canonical "this tab is active" indicator — the only signal the maintainer needs since the bar is the unambiguous cue. Hover on desktop becomes a no-op, but the affordance loss is minor: the active indicator is already strong enough. Also added a defensive `.railButton:active { background-color: transparent }` to neutralise any user-agent `:active` default that might also paint a faint fill on touch. Hover on other interactive elements outside the rail (header action buttons, etc.) is unchanged.
- **Debug panel rail tabs no longer keep a residual fill on previously-tapped (but now inactive) tabs.** Follow-up to the `:hover`-gating fix in commit `cecb320`. Maintainer reported on 2026-05-28 that even after the hover fix landed, switching between rail tabs left previously-tapped tabs visibly tinted — with a fill subtler than `.railButtonActive` (no left-edge accent bar, the canonical active-state cue), yet still visibly lit against the cream day palette. Root cause: Chromium's user-agent default `:focus` style paints a faint background on a tapped `<button>` that lingers until focus moves elsewhere. The React handler does call `e.currentTarget.blur()` in onClick, but on some Pi Chromium configurations the blur fires one re-render frame after the focus is applied, which is enough for the user to perceive the residual fill. Existing CSS only handled `:focus-visible` (the keyboard-focus variant), leaving the mouse / touch `:focus` case to the browser default. New explicit `.railButton:focus { background-color: transparent; outline: none }` neutralises that user-agent default; `.railButton:focus-visible` continues to layer the dashed accent outline on top for keyboard nav. The left-edge accent bar (`.railButtonActive::before`) remains the canonical "this tab is active" indicator — unaffected by this change.
- **Settings panel — copy-notice button + dropdown options no longer stick "hovered" after a tap on the Pi.** Sibling audit after the Debug-panel rail-tab fix below surfaced two more `:hover` rules in `SettingsPanel/styles.css` with the same un-gated bug class: `.remoteNoticeCopyBtn:hover` and `.dropdownOption:hover`, both painting `var(--c-accent-soft)`. The dropdown case is particularly impactful because `.dropdownOptionSelected` paints the exact same colour — without the gate, a tap that briefly hovers an option on Pi tactile leaves that option looking selected until the user taps elsewhere, which is misleading (user might think they did pick the value). Both rules now sit behind `@media (hover: hover) and (pointer: fine)`, identical to the dock and Debug panel fixes. macOS desktop hover behaviour is unchanged.
- **Debug panel left-rail tabs no longer look "stuck pressed" after a tap on the Pi 7" kiosk.** Same root cause as the BottomDock investigation closed by commit `faef3c3`: a `:hover` background rule (`.railButton:hover` painting `color-mix(in srgb, var(--c-accent-soft) 60%, transparent)`) was applied without an `@media (hover: hover)` gate. On Pi Chromium kiosques, `(hover: hover)` evaluates falsely as true on some configurations and there's no natural pointer-leave event on touch, so the just-tapped tab kept its hover fill until the user tapped elsewhere — which made it visually indistinguishable from the actually-active tab (`.railButtonActive` paints `var(--c-accent-soft)` plain, a colour very close to the hover's 60 %-mixed variant). Maintainer reported the symptom 2026-05-28: after navigating SERVEUR → SERVICES → SERVEUR, both SERVICES and À PROPOS continued to look pressed alongside the actually-active SERVEUR. Fix: same gate pattern as the dock — `@media (hover: hover) and (pointer: fine)` requires the primary input to be precise (mouse / trackpad), which excludes a tactile Pi as primary even when a USB mouse is plugged in (touch stays primary, pointer reports as coarse). CSS-only; no JSX changes.

### Added
- **HTTPS latency now has its own colour-coded value + a second mini-scale below TCP's.** Follow-up to the dual-latency split landed in `66536d8`. The HTTPS value (full HEAD round-trip, including DNS + TCP + TLS) was previously rendered as raw diagnostic info without colour, while the TCP value carried a traffic-light tag and a mini-scale. After visual review with Claude Design and the maintainer, HTTPS gets the same treatment — its own tier helper (`httpsLatencyTier`) with **wider thresholds** (≤ 400 ms green, 400-800 ms yellow, > 800 ms red) calibrated to acknowledge the TLS handshake's natural 200-300 ms cost. The two mini-scales now stack vertically below the indicator, each prefixed by a `TCP` / `HTTPS` label in mono 9 px so the user can tell which marker reads which value. HTTPS scale uses a 0-2000 ms domain (vs. TCP's 0-1000) because HTTPS calls realistically range further than raw TCP — 2 s is the point where the `/api/update` 90 s exec timeout starts feeling tight. Segments and percentages: TCP unchanged (20 % green / 30 % yellow / 50 % red), HTTPS at 20 % / 20 % / 60 %. Either row suppresses independently if its probe failed (e.g. a middlebox blocking HTTPS but not TCP, or vice versa).
- **Internet indicator in the Debug panel now reports its probe target and splits latency into TCP + HTTPS, with traffic-light colour coding on the TCP value.** Followed up on a 2026-05-27 user question — "Internet: EN LIGNE · 431 ms… what does 431 ms even measure?" The historical indicator was a single number that conflated raw link latency with TLS handshake cost, which made it impossible to tell whether a high value meant "your link is slow" or "this is normal cold-HTTPS overhead". New format: `Internet: EN LIGNE · 1.1.1.1 · TCP 14 ms · HTTPS 297 ms`. The host (`1.1.1.1`, Cloudflare's neutral anycast endpoint) is surfaced explicitly. TCP latency is measured via a raw `net.Socket` 3-way handshake — no shell-out to `/bin/ping` so no `setcap` headaches on Linux. HTTPS latency stays as it was (full HEAD round-trip, including DNS + TCP + TLS + HEAD response). Traffic-light colour coding applies ONLY to the TCP value (the "raw ping" mental model): ≤ 200 ms green, 200-500 ms yellow, > 500 ms red. Thresholds borrowed from a Claude Design recommendation that originally targeted the single ambiguous value — applied here to TCP because that's the measurement they actually correspond to (TLS handshake alone routinely puts HTTPS in the 200-300 ms range even on a healthy link, which would yield false yellows). HTTPS remains uncoloured as raw diagnostic info — the gap between TCP and HTTPS reveals whether a slow indicator is link-bound (TCP high) or TLS-bound (TCP low, HTTPS high). New mini scale visual below the indicator: a 240 px-max horizontal bar split into three coloured segments (20 % green / 30 % yellow / 50 % red on a 0-1000 ms scale) with a vertical marker positioned at `tcpLatencyMs / 1000 × 100 %` (clamped); helps users internalise the threshold scale visually without needing to memorise the numeric tiers. `online` now resolves to true if EITHER probe succeeds (TCP or HTTPS) — defends against middleboxes that mangle one protocol but not the other.

### Fixed
- **Sense HAT alert pulse no longer drops when Tomorrow.io rate-limits (429).** Observed live on the Saskatoon kiosk 2026-05-28: the LED matrix stopped pulsing red on an active ECCC heat warning. The pi-weather-server's Debug panel showed "Services · Critique" — Tomorrow.io was 429-ing. Root cause: `sensehatCtrl.getSenseHatData` treated the weather fetch as critical path — any axios failure returned `502 "Could not fetch current weather"` immediately, **before** the alert fetch at step 5. So a Tomorrow.io rate-limit dropped the entire `/api/sensehat` response, including the alert override the LED matrix needed to keep pulsing. Inverted: the weather fetch now leaves `weatherData = null` on failure and the rest of the pipeline continues. The optional-chained unwrap at step 4 (`values = weatherData?.…?.values ?? {}`) propagates nulls into the response without crashing, and the Python script's `classify(weather_code, ...)` already handles `weather_code = null` as 1000 (Clear) — so worst case on a Tomorrow.io outage is "default weather animation for a few minutes" instead of "alert pulse silently drops". Server-side only, no client rebuild required.
- **AlertBanner gov-alert title moved to its own row so it isn't squeezed by the severity chip.** Follow-up to the partial fix that landed earlier the same day. The line-clamp / overflow-wrap tweaks did let the title wrap, but on the Pi 7" rail (~250 px) the title still only had ~100 px after the severity chip + chevron + dismiss button took their share — wrapping to 2 lines produced `"A"` then `"V.."` instead of the actual "Avertissement de chaleur". Real fix: the title was promoted out of `.topRow` (which now contains only `[chip] ... [chevron]`, chevron flush-right via `justify-content: space-between`) and onto its own row below, where it gets the full container width. This matches the Phase 4a CHANGELOG entry that said *"title now sits on its own line with the chevron at the far right"* — a structural intent that was lost in the original implementation. Cap raised from 2 to 3 lines (still defensive against pathological upstream titles) since a full-width row easily fits ~30 chars per line at 15 px. Companion `.topRow` change: `align-items` returns from `flex-start` to `center` since chip and chevron are both single-line elements again.
- **AlertBanner gov-alert title no longer truncates to a single letter on the Pi 7" rail.** Observed live on the Montreal kiosk 2026-05-28 with a Saskatoon ECCC heat warning: the head row showed `[ AVERTISSEMENT ] A. ⌃ ✕` — the title "Avertissement de chaleur" was clipped to just "A." with no recovery path. Root cause: `.govAlert .title` had `white-space: nowrap` + `text-overflow: ellipsis` + `flex: 1`, which combined with the severity chip eating 80-120 px on FR (uppercase "AVERTISSEMENT" is 12 chars) left ~100 px for the title in the 250 px-wide Pi rail. Even on shorter labels (English "WARNING" is 7 chars), titles like "Severe Thunderstorm Warning" exceeded the available width. Fix: title now wraps onto a second line via `overflow-wrap: anywhere` + a 2-line cap through `-webkit-line-clamp: 2` (so a pathologically long upstream title can't blow up the head height). Companion `.topRow { align-items: flex-start }` (was `center`) keeps the severity chip and chevron anchored to the top when the title grows downward, matching the natural reading direction. Headline alerts now read fully on the rail; the line-clamp only kicks in for titles over ~70 chars, which is unusual in NWS / ECCC vocabularies.

### Fixed
- **Sense HAT overcast animation no longer paints "blue / white / blue" diagonal waves at night.** Observed live on the Montreal kiosk 2026-05-28: with weatherCode 1001 (Cloudy) at night, the Sense HAT matrix displayed alternating blue-cyan and white-grey waves rolling diagonally — instead of the intended three-shade greyscale wave (GREY_DARK ↔ GREY_MID ↔ GREY_LIGHT). Photographed evidence confirmed clearly blue pixels in the dark phase of the wave. Root cause: the previous `GREY_*` constants had `B = R + 5` (an imperceptible blue tint at full brightness). At night, `BRIGHTNESS_NIGHT = 0.35` scales GREY_DARK to `(24, 24, 26)` — a level where R and G fall **below the LED's activation threshold** but B (one unit higher) crosses it, painting a pure-blue pixel. The Sense HAT's RGB565 quantisation (5-bit R, 6-bit G, 5-bit B) amplifies this asymmetry near the threshold. Fix: equalised R = G = B across the three shades (now `(75, 75, 75)`, `(110, 110, 110)`, `(145, 145, 145)`, keeping the higher of the old R/B as canonical so brightness is preserved). All three channels now light together or stay off together, painting a true grey regardless of brightness multiplier. Python-only change, no server restart required — the script auto-reloads at the next 60 s poll cycle.

### Fixed
- **NWS zone-based alerts (Red Flag Warning, Heat Advisory, etc.) now show their polygon overlay on the radar.** Phase 4d follow-up after the maintainer confirmed live on 2026-05-28 that Winslow AZ had two active Red Flag Warnings without the "Voir sur la carte" button — the symptom Claude Design's chat had flagged: most NWS alert types publish against `properties.affectedZones` (URLs to `/zones/forecast/{id}` or `/zones/fire/{id}`) rather than carrying an inline `feature.geometry`. AccuWeather visibly does the zone resolution; our Phase 4d had punted on it. New `server/govAlertSources/nwsZones.js` module: in-memory cache `Map<zoneUrl, {geometry, expiresAt}>` (24h TTL), `getZoneGeometry(url)` with a 5 s per-zone fetch timeout and null-fallback on any failure, `mergeAsMultiPolygon(geometries)` to combine the resolved polygons into a single MultiPolygon Leaflet renders directly. In `nws.js` `tryAlerts`, after the normalize+filter pass, alerts with null geometry trigger a parallel `Promise.all` over their `affectedZones` URLs, then assign the merged polygon back to the alert before caching the result. Performance: first call after a restart for a previously-unseen zone set takes ~750 ms (3 fetches × 2 alerts at Winslow, all in parallel); subsequent calls hit the 24h zone cache and resolve in ~50 ms total. Cache is shared across alerts — Red Flag Warnings clustered in a state typically reuse the same handful of fire zones, so the first alert pays the network cost and every sibling is free. Graceful degradation: any per-zone fetch error is silently dropped, all-fail leaves `alert.geometry: null` so the button simply doesn't render (same UX as before this commit, no regression). NWS service status comment now also reports how many alerts have a resolved geometry: `2 alert(s) at 35.0200,-110.6900 (2 with geometry)`.
- **ECCC alert text no longer drowns the real content in 100+ repeated footer lines.** Observed live 2026-05-28 on a Saskatoon heat warning fetched via the ECCC pygeoapi instance: the `alert_text_fr` field carried the actual alert content (~3 KB of weather forecast + health instructions) followed by **127 consecutive repetitions** of "Émis par Environnement Canada et le gouvernement de la Saskatchewan", bloating the payload to 12 KB and rendering the alert detail unreadable on the kiosk (the user had to scroll past hundreds of lines of footer to find the next paragraph of useful content). Likely caused upstream by ECCC's multi-region alert fusion where the issuing-authority footer is appended for each merged region without dedup. New `dedupeConsecutiveParagraphs` helper in `_shared.js` splits the text on blank-line boundaries (`\n{2,}`) and skips any paragraph whose trimmed content matches the previous paragraph's trimmed content. The first occurrence is always preserved, so the legitimate single footer remains. Net effect on the Saskatoon payload: 12 037 chars → 3 412 chars (-72 %), 127 → 2 occurrences of "Environnement Canada" (the one inside the prose + the one in the final footer). Applied defensively to both NWS and ECCC normalisers — no-op on healthy payloads.

### Added
- **Gov-alert polygon overlay on the radar (v3.1 Phase 4d).** Final slice of the v3.1 alert-panel refonte deferred from Phase 4c. The expanded `AlertDetailInline` now ends with a two-button action footer above the QR section: **« Réduire »** (always present, collapses the detail slab so the radar map underneath reclaims focus) and **« Voir sur la carte »** (conditional — only renders when the current alert carries a `geometry` field). Tapping the second button sets a new `highlightedAlertId` in `AppContext` and triggers a Leaflet `<GeoJSON>` overlay on the `WeatherMap`, styled by tier (red `#e60000` for warnings, orange `#ee7710` for watches, yellow `#f0c000` for advisories) with a 2 px border and 15 % fill so the polygon reads clearly against the radar tiles without obscuring them. A `map.fitBounds(bounds, { padding: [40, 40], maxZoom: 11 })` runs on highlight change so the user actually sees the zone (generous padding gives surrounding context; the `maxZoom: 11` cap prevents over-zoom on a small single-county polygon). Second tap on the button clears the overlay; the button label and `aria-pressed` flip to « Cacher de la carte » while active. Active state styled with `--c-accent-soft` background + accent border so the user sees "this is engaged". **Server side**: `nws.js` and `eccc.js` normalisers now propagate `geometry: feature.geometry || null`. ECCC always carries one (the server-side `pointInPolygon` filter depends on it), NWS carries it for geo-targeted alerts (Tornado Warning, Severe Thunderstorm Warning) but not for broad zone-based ones like Special Weather Statement — when null, the "Voir sur la carte" button simply doesn't render, while "Réduire" stays put as the universal affordance. **Decision on shape**: Claude Design originally proposed three flavours (always-shown button with disabled state when no geometry, always-shown button that fetches `affectedZones` from NWS API to merge polygons, or replace with a plain "collapse" button). We landed on the hybrid: collapse always + show-on-map when meaningful. Disabled-state was rejected because the maintainer's most common NWS payload (Special Weather Statement, used as the mockup reference) has no geometry, which would have left the button disabled most of the time. Fetching affected zones was rejected because of the extra network round-trips and complexity on an embedded Pi. The hybrid honours both intents — universal control via "Réduire", precision overlay when the upstream payload supports it. 6 new i18n keys × 3 locales: `alert.collapse` + `collapseAria`, `alert.showOnMap` + `showOnMapAria`, `alert.hideOnMap` + `hideOnMapAria`. Defensive CSS state-reset on the new buttons (`:focus { background: transparent; outline: none }`, `:active { background: transparent }`, `-webkit-tap-highlight-color: transparent`) follows the pattern locked in by `incident_hover_gate_insufficient_chromium_touch.md` so a freshly-tapped action button doesn't keep a residual fill on Pi tactile.

### Added
- **GitHub Git-Operations status now surfaces in the HealthIndicator popover.** Motivated by the 2026-05-27 morning incident where GitHub's Git Operations was in degraded performance, causing the in-app `git pull` to time out without any upstream-side hint visible to the kiosk owner. GitHub is special among our upstreams because we never call it from runtime (the in-app updater spawns `git pull` as a one-shot child process — no `recordServiceCall` ever fires for it), so the statuspage is our only signal for it. Implementation: `server/debugCtrl.js` `PROVIDER_STATUS_APIS` gains a 7th entry (`statuspage-component` against `https://www.githubstatus.com/api/v2/components.json` for the "Git Operations" component); `fetchProviderStatus` is now exported so `healthCtrl.js` can consume it. `/api/health` response gains a new `providerStatus: { github: { name, indicator, description } }` field. The HealthIndicator popover renders a new "Upstream services" section below the existing issue list, with a colour-coded dot keyed by the statuspage indicator (`none` → green, `minor` → yellow, `major` → orange, `critical` → red, `maintenance` → blue, `unknown` → grey) and the localised status label ("Opérationnel" / "Performance dégradée" / "Panne partielle" / "Panne majeure" / "En maintenance" / "État inconnu"). The chip's color classification is **unchanged** — `providerStatus` does NOT influence the green/yellow/red logic. Rationale: the kiosk is fully functional without GitHub (only the update flow is affected), so painting the chip yellow for a GitHub-only issue would mis-represent the system state. The popover section is the right level of detail — visible when the user taps the chip, invisible otherwise. Other providers in `PROVIDER_STATUS_APIS` (Tomorrow.io, Mapbox, etc.) keep their statuspages in the Debug panel only — those have direct `recordServiceCall`-backed signals through the regular service pipeline, so surfacing their statuspage in the popover would be redundant or confusingly conflicting. 7 new i18n keys × 3 locales (EN / FR / ES): `health.providerStatusHeader`, `health.provider.github`, and the six `health.providerIndicator.*` entries.

### Fixed
- **Debug panel key/value rows now wrap long values instead of clipping with an ellipsis.** Observed on the Sense HAT kiosk at 800×480: the `VERSION` line (`pi-weather-station v2.18.1 · 260df42`) was cut mid-commit-SHA, and the `REPO` line (`github.com/thicla01/pi-weather-station`) ended in `…pi-weather-st` with the trailing characters invisible. Both values carried genuinely useful diagnostic data that's awkward to recover on the kiosk (no mouse for the hover tooltip, no easy access to the CSV export). Loosened `.kvValue` to allow wrapping: `white-space: normal` (default) + `overflow-wrap: anywhere`. The first break attempt is at whitespace (so `v2.18.1 · 260df42` splits cleanly at the spaces or middle dot before any character-level break), and `overflow-wrap: anywhere` is the safety net for single unbreakable tokens like a long URL. Row heights become slightly variable as a result, but completeness wins over strict grid regularity for a debug panel that's already an in-depth view. `.rowName` (Services tab — service status rows) and `.quotaName` (Services tab — quota cards) keep their ellipsis since they live in grid layouts at ~140 px column widths where wrapping would make the grid jagged; those are revisitable if field testing shows the same problem there.
- **Post-update reload now reliably picks up the new bundle (Chromium heuristic cache fix).** Observed on the Sense HAT kiosk on 2026-05-27: in-app updater ran, `git pull` confirmed the device was on the latest commit, but the UI didn't show the changes until a manual hard refresh. Root cause: webpack outputs `bundle.min.js` (and split chunks `1.bundle.min.js`, `810.bundle.min.js`) with FIXED filenames across builds, and `express.static` was serving them without an explicit `Cache-Control` header. Chromium then computed a heuristic `max-age` from `Last-Modified` (~10 % of the file's age — for a bundle that's been on disk a few hours, that's tens of minutes of cache the browser serves WITHOUT revalidating). So after `systemctl restart pi-weather-server` wrote a new `bundle.min.js`, the kiosk's `window.location.reload()` would happily serve the pre-update copy from the local cache until the heuristic timer expired. Tiered Cache-Control now applied to `dist/`: (1) hashed assets (`[contenthash][ext]` — fonts, JSON, etc.) get `public, max-age=31536000, immutable` since the filename itself changes on content change; (2) bundle / chunks / HTML / license txt (fixed names, content changes per build) get `no-cache` — forces an `If-Modified-Since` revalidation on every request, server replies 304 Not Modified when unchanged (~150 bytes per check, negligible cost), guaranteeing a post-update reload always picks up the fresh bundle; (3) PWA icons / favicon (fixed names, change rarely) get a 24 h max-age so they stay out of the reload path without locking them in forever. The existing `Cache-Control: no-store` on `/api/*` is unchanged. Server-side only; no client rebuild required.
- **`/api/update` no longer fails with a cryptic message on slow / VPN'd Pis.** Observed on a Pi reached via VPN + RPi Connect (a field unit): the in-app updater returned `git pull failed: Command failed: git pull --ff-only` with no stderr, but a follow-up SSH `git status` showed the branch had actually pulled cleanly and was on the latest commit. Root cause: the `exec` call wrapping `git pull` had a 30 s timeout, but a Pi reaching github.com through a VPN tunnel routinely needs 40-60 s to complete handshake + fetch. Node's `exec` killed the child with SIGTERM at the 30 s mark and propagated `pullErr.message = "Command failed: git pull --ff-only"` with empty stderr (git hadn't had time to write anything). The pull usually completed in the background after the kill — explaining the "clean status" anomaly — but the API call still returned an error. Two changes: (1) bumped `exec` timeout to 90 s so VPN'd / mobile / congested-Wi-Fi pulls have comfortable margin (local pulls stay sub-second so the bump is invisible there); (2) added explicit timeout detection in the error handler (`pullErr.killed` or `pullErr.signal === "SIGTERM"`) that returns a 504 with a clear actionable message — "git pull took longer than 90 seconds and was aborted… the pull may have completed in the background, wait a moment then retry" — instead of the bare "Command failed" string. Server-side only; no client rebuild needed.
- **HealthIndicator suppression window widened to outlive the slowest poll cadence.** Companion to the unconfigured-alternative fix below. The `RECENT_SUCCESS_WINDOW_MS` threshold that gates both `isFailure` (a service is allowed to flake once if it succeeded recently) and `suppressedByGroupSibling` (an alternative-chain service's failure is suppressed if a regional sibling succeeded recently) was at 10 min — but the AQ refresh poll runs at 30 min (`AQI_REFRESH_MS` in `AppContext.js`). So for 20 min out of every 30 min cycle, MELCC RSQA's last success had aged out of the window, and any sibling failure (EPA AirNow 401 because of an invalid key, OpenAQ 401, etc.) re-surfaced on the chip even though MELCC was actively serving the user's AQI. Bumped the window to 35 min (slowest poll + 5 min buffer) so the previous-cycle success stays counted until the next cycle's success lands. Trade-off: a service that genuinely starts failing now takes up to ~35 min to surface, but we can't detect a regression faster than the poll itself — narrowing the window below the poll cadence just creates false positives without speeding up real-failure detection. Particularly relevant for a kiosque that physically travels between regions (e.g. demo unit tested in US, then brought back to Canada) where a previously-successful EPA AirNow develops a regional 401 — the bumped window plus `isUnconfiguredAlternative` suppression covers both transitions cleanly.
- **HealthIndicator no longer reports "degraded" for air-quality sources that have never been configured / never been relevant to the user's region.** Observed live on 2026-05-26 at a Montreal kiosk: chip turned amber listing `EPA AirNow — HTTP 401 · fetch failed` and `OpenAQ — HTTP 401 · locations search failed`, while `MELCC RSQA (Montreal)` was responding correctly with the user's actual AQI (35 IQA). Two layered causes: (1) AirNow's `pointInUSBox` geofence is intentionally permissive — `lonMin: -180, lonMax: -65` to cover Alaska + Hawaii + Puerto Rico — but that also includes Eastern Canada (Montreal at -73.6° lon falls inside). So AirNow gets called for Montreal, hits a 401 (either no key configured or the key is invalid for this region), and records a failure. (2) OpenAQ has no geofence at all and tries every lat/lon as long as a key is set — same 401 outcome for the same reason. Existing `ALTERNATIVE_GROUPS` suppression compares `lastSuccess` ages, but if a service has NEVER succeeded (no `lastSuccess` at all), the sibling-suppression check returns false. New suppression rule in `healthCtrl.js`: a service in an alternative-chain group with `lastSuccess === null` is ignored as a failure — by definition it hasn't regressed (it's never been up), so reporting it as "degraded" is misleading. Once a user properly configures the service and it succeeds once, `lastSuccess` is populated and any subsequent failure goes back to being reported normally. Critical services (Tomorrow.io, Mapbox, etc.) are NOT in any alternative group, so a critical service that's never succeeded still surfaces — that's a real config problem the user needs to see. Net effect for the Montreal kiosk: `MELCC RSQA (Montreal)` works, MELCC RSQAQ + ECCC AQHI are dormant siblings (also `lastSuccess: null`, suppressed by the same rule when they're not the active region), EPA AirNow + OpenAQ are dormant unconfigured-for-this-region siblings (suppressed by the new rule), so the chip stays green as it should.
- **Unstructured alert paragraphs now use the same dividers as parsed sections.** When the alert parser can't find structure (e.g. an ECCC English thunderstorm watch with no `*WHAT...` NWS keywords or `Dangers :` French headings — observed live on the 2026-05-26 Portneuf QC alert), it falls back to splitting the description on `\n\n` and rendering plain paragraphs. The previous styling left those paragraphs as a wall of prose with only a small `margin-bottom: 10px` between them — visually inconsistent with the structured-section path right next to it which renders sections separated by 14 px margin + 14 px padding + a 1 px border-top divider. New `.text + .text` rule applies the exact same divider treatment between consecutive paragraphs in the fallback. The dividers carry no semantic load (no icon, no lead row) — they're purely a rhythm cue so an unstructured ECCC EN advisory and a structured NWS Severe Thunderstorm Warning use the same visual grammar. Applies in both the top-level fallback path (when the entire description has no structure) and inside `.intro` (the leading prose before the first heading when the parser DID find structure further down). Pure CSS change; no JSX or parser logic touched.
- **Hover affordance restored on dock buttons (desktop-only), now safely gated.** With Chromium's tap-highlight overlay neutralized (commit `8a229df`), the `:hover` background can come back on the dock without re-introducing the sticky-grey symptom users reported on the Pi. New gate: `@media (hover: hover) and (pointer: fine)` instead of just `(hover: hover)`. The `(pointer: fine)` clause requires the **primary** input to be precise (mouse / trackpad) — a Pi tactile kiosk reports `pointer: coarse` as its primary even with a USB mouse plugged in (touch stays primary), so this combination matches only real desktop sessions. Defensive: even if a hover event accidentally fires on a tactile Pi (which the previous `(hover: hover)` solo guard couldn't always prevent), the painted overlay is `color-mix(in oklab, var(--c-text) 8%, transparent)` — a neutral 8% text tint that's visibly distinct from `--c-accent-soft` (the `.button-down` toggle-ON fill), so even a hypothetical residual misfire wouldn't be misread as a stuck toggle. macOS Chrome / Firefox / Safari users see hover restored exactly as it was after commit `1c1ea02`.

### Fixed
- **Chromium's default tap-highlight overlay no longer sticks on dock buttons after a tap (Pi-only bug).** Final piece of the dock-button "stuck-looking after tap" investigation. Earlier passes targeted `:active` (commit `1c1ea02`), then `:hover` (commit `f20b8a2`), but the user reported the symptom still reproducing on both Pis tested (one with USB mouse, one without; Multitouch DSI confirmed enabled on at least one of them). Root cause: `-webkit-tap-highlight-color` was never overridden on `.container > div` in `ControlButtons/styles.css`, so Chromium's browser-level default (`rgba(0, 0, 0, 0.12)` translucent grey rectangle painted on tap) was the actual sticky overlay — not anything our CSS was doing. The overlay is touch-only (mouse events don't trigger it, explaining why macOS Chrome / Firefox never showed the bug), persists until the next pointerdown elsewhere on the Pi (no natural pointer-leave on touch), and matches the user's description verbatim ("a grey colour that looks like mouse-over"). Reproducible on every Pi regardless of Multitouch DSI mode or USB-mouse presence because it's browser-level, not platform-level. Fix: `-webkit-tap-highlight-color: transparent` on `.container > div`. The property inherits, so the grouped-mode `.container.grouped .group > div` buttons are covered too without needing a duplicate rule. Same pattern `HealthIndicator` already uses on `.dotButton` (line 38) and `.chipButton` (line 255) — which is exactly why the chip never exhibited the same bug. The CSS now matches that precedent across the dock. Mental-model note: the `-webkit-` prefix is misleading (it's not Safari-specific) — the property is implemented in Chromium / WebKit-derived browsers and ignored elsewhere; Firefox Android has its own equivalent (`tap-highlight-color: none` in some builds, no effect in others) but doesn't paint a default highlight, so kiosk-Firefox users aren't affected.
- **Dock buttons no longer paint a sticky hover overlay on Pi touchscreens.** Follow-up to `1c1ea02` — that pass had remapped the dock's `:hover` background from `--c-accent-soft` (which collided with `.button-down`'s toggle-ON fill) to a neutral 8% text overlay, and gated the rule behind `@media (hover: hover)` so it would only paint on hover-capable devices. Field-tested on the Pi 7" kiosk: Chromium evaluates `(hover: hover)` as true on some configurations (Multitouch DSI mode off, mouse-emulation pointer events from the official touchscreen, a USB mouse plugged in for kiosk maintenance), so the `@media` guard does NOT reliably exclude tactile devices. When it falsely matches on a tactile Pi, the `:hover` painted at tap-time stays applied until the next pointerdown elsewhere (touch has no natural pointer-leave event) — the just-tapped button reads as "stuck in a hover state" with the neutral overlay. Dropped the `:hover` background rule entirely. Aligned with v2.14.74 which had already removed the hover `color` change on the SVG icons for the same touch-sticky reason, and with HealthIndicator's chip (no hover state, `[aria-expanded]` as the sole accent signal). Affordance loss is minor — dock buttons are identifiable by grouped icon layout, and `.button-down !important` still paints `--c-accent-soft` on real ON toggles (timeline, legend, automatic, night-red, AI summary, radar rings, settings-open, debug-open). The complementary maintenance recommendation — enabling Multitouch on DSI-1 per `docs/troubleshooting-touchscreen.md` — also helps because mouse-emulation taps are what made `(hover: hover)` falsely match in the first place, but the CSS fix lands the behaviour deterministically regardless of per-Pi config.
- **Mobile dock toast now sizes to its content instead of spanning the entire viewport.** An earlier fix (`bcb5669`) set `left: 12px` + `right: 12px` on the toast when the viewport was ≤ 600 px, to defeat a clipping bug where per-button anchoring near the dock's right edge made the browser's shrink-to-fit width starve the box ("6+ line wraps on a 70-char French toast that should fit on 2 lines"). That solved the clipping, but flipped to the opposite problem: short toasts like "Marqueur affiché" / "Mode jour activé" stretched the full viewport-width on phones with masses of empty horizontal space, reading as a much heavier banner than they should. New approach on narrow viewports: `left: 50%` + the existing CSS default `--toast-tx: -50%` (the same translate the wide-viewport per-button mode already uses) centres the toast on the VIEWPORT rather than the tapped button. Width becomes intrinsic to the text content, capped by the pre-existing CSS `max-width: min(360px, calc(100vw - 24px))` so long toasts still get ~360 px (the 2-line budget on Geist 13) and short toasts stay as wide as their text. The per-button visual anchor is intentionally dropped on phones — accepted trade-off since the dock is small, the user's finger is right there, and honest sizing wins over precise pointing. The `useLayoutEffect` clamp that nudges the toast away from a viewport edge now runs in both modes (was skipped in the old full-width mode); it's a no-op when the max-width does its job but defends against any future content path that overflows via padding / border math.
- **BottomDock toast no longer hides behind the radar map on small screens.** Third iteration on a recurring class of bug — previous fixes were `position: absolute → fixed` (commit `282e53a`, to escape the LayoutPi `.layout` overflow clip) and `z-index: 20 → 1500` (commit `0018c32`, to clear Leaflet's panes at z-index 1000 and the radar scrubber at z-index 500). Both fixes were silently invalidated by Phase 1 v3.1 (commit `7aeb430`) when `backdrop-filter: blur(8px)` was added to `.dock` for the frosted-glass look. Per the CSS Filter Effects spec, a non-`none` `backdrop-filter` creates BOTH a containing block AND a stacking context — which confined the toast's z-index 1500 to the dock's internal stacking context. On LayoutDesktop the dock is `position: absolute; z-index: 10`, so the confined toast still rode on top of the map via the dock's own positioned context. On LayoutPi (CSS grid, dock cell statically positioned) and LayoutMobile (flex column, dock as last child with no z-index), the dock had no stacking context of its own in the root, so Leaflet's panes at z-index 1000 painted over the dock entirely — including the toast confined inside it. Fix: lift the dock cell into the root stacking context with `position: relative; z-index: 1100` in both `LayoutPi/styles.css .layout > :last-child` and `LayoutMobile/styles.css .layout > :last-child`. 1100 wins against Leaflet's panes (1000) and the scrubber (500), stays below SettingsPanel / DebugPanel (5000) so opening either still covers the dock. The bug was reproducible across the Pi fleet (variable Chromium versions) and on macOS Firefox + Chrome with the browser window resized below ~1280 px (LayoutPi threshold). Cross-referenced in `incident_dock_toast_stacking_context.md` so the next contributor to add `filter` / `backdrop-filter` / `transform` / `will-change` to any dock-ancestor element knows the pattern.
- **BottomDock buttons no longer look "stuck on" after a tap or hover.** Two unrelated CSS rules were independently painting the dock's `--c-accent-soft` token outside of the canonical `.button-down` (toggle-ON) state, creating a visible ambiguity where non-toggle actions (recenter, marker, contrast, refresh) and dismissed toggles (settings close, debug close) looked indistinguishable from a real ON toggle until the user moved on to the next button. (1) `BottomDock/styles.css` set `--ctrl-btn-active: var(--c-accent-soft)` — same fill as `.button-down`. On touchscreens `:active` stays applied after the tap until the next pointerdown elsewhere (Chromium and Firefox both — the touch pointer has no natural "leave" event), so the just-tapped button kept its accent fill. (2) `ControlButtons/styles.css` `@media (hover: hover)` set `:hover { background-color: var(--c-accent-soft) }` on grouped-mode buttons — also matching `.button-down`. On desktop the cursor parks on the just-clicked button, `:hover` persists until the user moves the mouse, and a non-toggle button reads "still on" until then. Fixes: (1) `--ctrl-btn-active: transparent` in the dock — no `:active` press flash on touch; the `notify()` toast already confirms tap registration. (2) `:hover` background changed to a neutral `color-mix(in oklab, var(--c-text) 8%, transparent)` overlay tied to the palette's text token, so the hover affordance stays present on desktop but visibly different from the accent-soft toggle-ON fill. `.button-down !important` continues to win in both directions, so real ON toggles (timeline, legend, automatic, night-red, AI summary, radar rings, settings-open, debug-open) keep their accent fill as designed. Discrimination is intrinsic to which JSX nodes carry the `styles.buttonDown` class — non-toggles (recenter, marker, refresh) and OFF-state toggles drop back to a clean transparent surface the moment the press / hover ends.
- **Moon-phase glyph now renders as an inline SVG so the orientation is consistent across macOS and the Pi kiosk.** Previously the moon phases (`🌑🌒🌓🌔🌕🌖🌗🌘`) rendered as Unicode emoji, which relied on the host OS's emoji font: Apple Color Emoji on macOS draws waxing phases with the lit side on the right (Northern Hemisphere convention) and Noto Color Emoji on the Pi (Trixie / Bookworm Chromium) draws them with the orientation reversed. The Pi rendering looked "inverted" in night + nightRed modes specifically — the dark slab background made the high-contrast lit shape obvious, so the wrong orientation became unmistakable. (Dusk and clair were technically affected too but the lower contrast in those palettes masked the issue.) New `~/components/ambient/MoonGlyph` is a parameterised SVG: a `<circle>` filled with `--c-moon-dark` (the shadow side) with a `<path>` filled with `--c-moon-lit` (the lit phase) drawn on top. The path is generated by a pure `moonLitPath(fraction, cx, cy, r)` helper in `~/ui/astronomy` — bounds the lit area with one half of the disc edge and one half of the terminator ellipse (an ellipse whose horizontal radius `r × |cos(2π × fraction)|` collapses to a vertical line at the quarters and to the disc edge at new / full). Sweep flags choose left vs right side of the disc (NH waxing on the right, waning on the left) and the inner ellipse's bulge direction (crescent bulges into the lit side, gibbous bulges into the dark side). Defensive: empty path at near-new-moon (k < 0.005) skips drawing entirely; a full-disc double-arc shape at near-full-moon (k > 0.995) avoids near-degenerate ellipse artefacts; non-finite / out-of-range fractions wrap safely. New palette tokens `moonLit` / `moonDark` × 4 palettes propagated as `--c-moon-lit` / `--c-moon-dark` via `AmbientLayers`. Day palette tokens were initially mirrored from the v3.1 synthesis design (`moonLit: #1c1810` dark + `moonDark: #d8cfb8` light — silhouette style with a dark "lit" shape on a light disc) but field-tested as confusing: users read the dark crescent as the shadow side and mistook a waxing crescent for waning gibbous. Aligned day on the same "dark disc + bright lit shape" convention every other palette uses (`moonLit: #f4e4a8` cream-yellow, `moonDark: #7a6a48` warm brown) — matches universal emoji iconography (Apple Color Emoji, all standard moon icons) so the visual reading is consistent across all four modes. **Also fixed**: portaled `DetailsPopover` was missing `--c-moon-lit` / `--c-moon-dark` in its explicit CSS-var copy whitelist, causing `MoonDetailsPopover` to render the moon as a fully-black disc regardless of palette (the portal renders to `document.body`, outside `.ambientRoot`'s variable injection scope). Added both tokens to the whitelist so the popover inherits the active palette like the rest of the moon UI. 12 new tests in `test/moonLitPath.test.js` lock the eight phases (new, waxing crescent, first quarter, waxing gibbous, full, waning gibbous, last quarter, waning crescent) plus edge cases (non-finite input, out-of-range fractions wrapping modulo 1, terminator-width tracking the cosine). Verified end-to-end across day, night, and night-red palettes on macOS — Pi validation deferred to the next field session but the SVG is fully platform-agnostic so the original bug class is now structurally eliminated.

### Added
- **Multi-alert mini-cards list + passive counter + restore dismissed (v3.1 Phase 4c).** Third and final slice of the v3.1 alert-panel refonte. The cycle pill "1 / 2" in the head that used to scroll between active alerts is replaced by a **list of mini-cards** below the primary card, each showing one of the OTHER active alerts (severity chip + truncated title + chevron, tier-coloured left border). Cards sort by severity descending — warnings rise above watches rise above advisories — with ties broken by expiration (earlier expiry → higher in the list). Tap a card to swap it into the primary slot; the previous primary moves down into the list (or disappears if dismissed/expired). New component `AlertMiniCards` lives as a sibling under `AlertDetailInline` in all three layouts (LayoutDesktop, LayoutPi, LayoutMobile). The head's cycle pill becomes a **passive informational counter** ("1 / 3 active alerts") — same position in the meta-chips row but no longer a button, since cycling moves to tap-on-card. `AppContext` gains `selectGovAlert(idx)` — bounds-checked, used by the mini-cards' tap handler to jump to a specific alert by its position in the visible alerts list (the same list AlertBanner picks from, NOT the absolute govAlerts list — keeping the index space consistent across components prevents the "primary appears as both head and mini-card" duplication that surfaces when dismissals shift the visible position). **Restore-dismissed pill** at the bottom of the alert area surfaces when `localStorage.dismissedAlerts` holds at least one non-stale entry — closes the UX recovery loop from 4a feedback ("how do I get back an alert I accidentally hid?"). Tap calls `restoreAll()` from `useDismissedAlerts`; the pill disappears the moment the count drops to 0. Pill uses Geist Mono 10 px in `--c-text-dim` to read as a calm maintenance affordance, not an alert. **Cross-component dismiss-state sync** — the hook now dispatches a `CustomEvent("pi-weather-dismissed-alerts-changed")` on every write and every instance in the tab listens for it. Without this, each instance had its own React state copy and only re-read localStorage on its 60 s purge tick, leading to a noticeable 1-2 min lag between a restore in AlertMiniCards and AlertBanner stopping to show the radar fallback. Custom event closes that gap to a single render frame. Also listens for the native `storage` event so multi-tab kiosk setups stay in sync. 5 new i18n keys × 3 locales: `alert.activeAlertsCount` (with `_one`/`_other` plural variants), `alert.selectAlertAria`, `alert.restoreDismissed` (also pluralised), `alert.restoreDismissedAria`. End-to-end verified on a 2-alert NWS scenario at Panama City FL (Special Marine Warning + Rip Current Statement) — dismiss/restore flow, swap-by-mini-card, counter updates, restore pill appearance/disappearance all live across day/night/nightRed palettes.
- **Government-alert body — structured-section parser for NWS + ECCC text (v3.1 Phase 4b).** Second slice of the v3.1 alert-panel refonte. The wall-of-text description that used to render as flat `\n\n`-split paragraphs now flows through a unified parser (`~/ui/alertParser.js`) that produces a list of `{ type, lead, detail }` sections — each rendered by `AlertDetailInline` with a tier-specific icon, a localized lead row, and the upstream detail text. Fallback to paragraph-split rendering when the parser detects no structure, so unstructured ECCC summaries (e.g. simple watch alerts) still display readably. Six canonical section types, each with a dedicated Carbon icon: `hazard` ⚠ (HAZARD / IMPACTS / Dangers / Risques — the danger itself), `observation` 🔭 (binoculars; the timestamped sighting in NWS `At <time>, severe thunderstorms were located...` leads), `source` 📡 (radar-weather; the `SOURCE...Radar indicated.` instrument meta), `where` 📍 (Affected areas — `WHERE...` / `Locations impacted include...` / `Special X Warning for...`), `when` 🕒 (`WHEN...` / `Until <time>` / `Timing:` / `Période :`), `action` ⚡ (`PRECAUTIONARY/PREPAREDNESS ACTIONS...` / `What to do:` / `Mesures à prendre :`), plus an `intro` paragraph and a neutral `section` fallback (document icon) for headings the parser recognises but can't classify. **Parser strategy:** (1) try NWS asterisk split (`/(?:^|\n)\s*\*\s+/`), with pre-processing that promotes embedded `HAZARD...` / `SOURCE...` / `IMPACT...` ALL-CAPS keywords to their own section starts (NWS Special Marine Warnings embed these inside bullet bodies rather than as bullets themselves); (2) try ECCC heading split on `^([A-Z][\w' À-ÿ]+)\s*:\s*$`; (3) fall back to single intro section. Heading extraction handles three shapes — ALL-CAPS-keyword + `...` (canonical NWS), mixed-case lead + `...`/`:` (NWS Marine Warning's `Special Marine Warning for...`, `Locations impacted include...`), and time-prefix + comma (`At 538 PM CDT,` / `Until 845 PM CDT`). Classification uses ordered regex matching so longer-specific patterns (`what to do`) beat the bare prefix (`what`). **NWS metadata scrubber** strips three parasite patterns from the intro before rendering: (a) the `<Alert Type> issued <date> at <time> by NWS <Office>` header (already shown in title + meta chips), (b) NWS internal product codes like `SMWTAE` / `TORWWS`, (c) `The National Weather Service in <City> has issued a` dangling sentence that NWS deliberately writes as incomplete (the first asterisked bullet completes it, but post-parsing the dangling `a` reads as truncated). After scrubbing, NWS alerts with no remaining intro content skip the intro section entirely. ECCC intros pass through untouched. **Server side**, the `eccc.js` `sentAt` extractor now reads `publication_datetime` (the actual ECCC pygeoapi field name) instead of looking up the CAP-spec `sent` which the pygeoapi instance renames. **Layout details:** the `SectionBlock` falls back to using the parser's `lead` as the detail when `detail` is empty, so short single-line sections like `Until 845 PM CDT.` (lead-only, no body) still render visibly instead of silently dropping. Section icons use `--c-accent` at full opacity (not `--c-accent-soft` — the soft variant is a 16-18 % alpha tint meant for backgrounds, not foregrounds; it rendered icons as invisible washouts on the night palette). Three intensity tiers (full text / accent icon / dim detail) keep the visual hierarchy readable across all four palettes. 6 new i18n keys × 3 locales: `alert.sectionHazard` / `sectionObservation` / `sectionSource` / `sectionWhere` / `sectionWhen` / `sectionAction`. New module `~/ui/alertParser.js` covered by 22 tests in `test/alertParser.test.js` — including the real NWS Special Marine Warning payload from Bay County FL (2026-05-25), ECCC English + French heading formats from Thunder Bay, and edge cases (empty input, asterisks-without-leading-newline, embedded ALL-CAPS keywords, mixed-case leads with comma delimiters). Verified end-to-end against a live NWS Flood Watch in Pensacola FL, a Special Marine Warning at Panama City FL, and an ECCC severe thunderstorm watch at Lac St-Jean QC — across day, night, and night-red palettes.
- **Government-alert banner — severity chip, meta chips row, and click-to-expand head (v3.1 Phase 4a).** First slice of the v3.1 alert-panel refonte proposed by Claude Design — resolves the audit's F15, F16, F17 findings and lays the groundwork for the structured-body parser (Phase 4b) and the multi-alert mini-cards list (Phase 4c) coming next. **Head row now leads with a `SeverityChip`** — triangle icon + uppercase label ("Advisory" / "Watch" / "Warning") + palette colour. Three signals carried redundantly so the chip survives night-red mode (where all tier colours collapse to red but the icon + word still discriminate) and colour blindness. Severity values from the alert payload (`minor` / `moderate` / `severe` / `extreme`) map to the three tier slugs; `extreme` collapses to `warning` visually because the wall-of-red palette + the label inside the chip already convey the extra urgency. 9 new palette tokens per mode (`sevAdvBg/Border/Ink` × 3 tiers) propagated to CSS as `--sev-{adv|watch|warn}-{bg|border|ink}`. **Title now sits on its own line** with the chevron at the far right — the whole head is the toggle (F15: stop the chevron-aiming game), tappable anywhere to expand. **Meta-chips row under the title** carries the issuing office (`NWS Gray ME` / `ECCC ON`), a `Issued Nh ago` chip in the palette accent for freshness (F16), and an `Expires <weekday> HH:MM` chip — three pieces of glanceable info that used to require expanding the banner to read. Server-side, both `nws.js` and `eccc.js` normalisers gain `sentAt` (from upstream `properties.sent`) and `senderName` (from `properties.senderName` for NWS, `ECCC <province>` fallback for ECCC) so the client can render the meta chips for both sources without branching. **`AlertDetailInline` simplified** — the in-component toggle button is gone; the slab reads `govAlertExpanded` from a freshly-hoisted `AppContext` state and renders only when the banner is expanded. A separate cycle pill (`1 / 2`) lives at the right end of the meta-chips row as a transitional affordance until Phase 4c's mini-cards list lands and makes multi-alert navigation tappable inline. New components: `SeverityChip`, `AlertMetaChips` (with internal `formatIssued` / `formatExpires` time-formatting helpers). 11 new i18n keys × 3 locales under `alert.*` (severity labels, "Issued N ago" forms in min/hour/day granularity, "Expires {when}", expand/collapse ARIA strings). Verified visually on EDT-zone NWS feed (Severe Thunderstorm Warning + Special Weather Statement multi-alert scenario).
- **Toolbar grouped into three labelled sections + traffic-light status chip (v3.1 Phase 1).** The flat row of dock icons in `BottomDock` now splits into three labelled groups — **Map · Display · System** (FR: Carte / Affichage / Système, ES: Mapa / Visualización / Sistema) — separated by 1 px hairline rules. Scanning three groups of 4-7 icons reads in one fixation; the previous 13-icon row required pattern-matching against memorized positions. Group labels are uppercase Geist Mono 9 px and CSS-hide on viewports ≤ 980 px (7" Pi kiosk + phone landscape) so the dock fits the icons themselves first; the visual grouping is preserved by the separators alone at those widths. The `HealthIndicator` dot also lands its first real surface upgrade — converted into a pill-shaped status chip pinned to the right edge of the dock, containing the coloured disc (✓ glyph on green, ! glyph on yellow/red) and the short label `Services · OK / Dégradé / Critique / Hors ligne`. The text portion CSS-collapses on the 7" Pi (icon-only pill) and shrinks to a transparent disc target on phone portrait, so the glanceable signal survives every breakpoint. Implementation: `ControlButtons` gains a `grouped` boolean prop (default false — the legacy v2 `InfoPanel` consumer keeps the flat row untouched), `HealthIndicator` gains a `chip` boolean prop with the same backward-compat default, and `BottomDock` passes both flags. The shared toast positioning logic still anchors against `e.currentTarget.getBoundingClientRect()` — group wrapping doesn't affect the toast's viewport coordinates. The chip background uses `--c-surface-hybrid` (96 % alpha) so it lifts visually off the dock's `--c-surface` (85 %), matching the "surface-2" elevation step in the synthesis design. From the v3.1 synthesis mockup proposed by Claude Design; deltas P2/P4/P5 (compact alert, fixed 2×2 metrics, side-column reorg) deferred. 6 new i18n keys × 3 locales (`controls.groupMap/groupDisplay/groupSystem`, `health.chipPrefix/shortOk/shortDegraded/shortCritical/shortOffline`).
- **Tap-for-details popover on the location name (city chip).** Mirrors the moon / sun popover pattern shipped earlier in this Unreleased cycle — tapping the location in the hero band (`HeroBand` on desktop, `HeroCompact` on Pi/mobile) opens a `LocationDetailsPopover` listing the full LocationIQ reverse-geocode payload that `LocationName` necessarily truncates to fit the panel: city / town / village, neighbourhood, county or MRC, state or region, country (with ISO 3166-1 alpha-2 code), postal code, and the marker's precise coordinates to 5 decimals. Rows render only when LocationIQ returned a value for that field, so a sparsely-mapped point doesn't show empty rows. Fallback row when the reverse geocode failed (ocean, unmapped area, no API key) still shows the marker coords + a "no address found" note so the popover is never empty. Coordinates use `mapGeo` (the marker position) rather than LocationIQ's snapped `lat`/`lon` — matches the user's mental model of "where am I looking?" since LocationIQ may shift up to a few hundred metres to the nearest mapped feature. Implementation hoists the reverse-geocode fetch out of `LocationName` into `AppContext` as `reverseGeoResult` so both the name component and the popover read from the same source without duplicating the request; `LocationName` becomes a pure display component. Three-state sentinel (`undefined` = in-flight, `null` = settled empty, object = data) avoids the brief lat/lon flash on cold boot, and the previous payload stays in place across `mapGeo` changes until the new fetch settles — same UX as the pre-hoist behaviour. The underlying `reverseGeocode` service already cached by coord pair, so re-pointing the marker at a previously seen location costs zero extra requests. 10 new i18n keys × 3 locales under `location.*`. Reuses the generic `DetailsPopover` shell (palette-faithful portal mode, viewport clipping, backdrop + Esc dismissal) so the popover inherits all the polish already shipped for the moon / sun / UV / AQ surfaces.
- **Tap-for-details popover on the sunrise / sunset chips.** Parallels the moon-phase chip's `MoonDetailsPopover` (shipped in v2.17). Tapping either the ☀ sunrise or 🌙 sunset chip in the clock panel opens a `SunDetailsPopover` with two sections: **Today** (first light, last light, day length — sunrise/sunset themselves are intentionally omitted because they're already on the chip that opened the popover) and **Tomorrow** (first light, sunrise, sunset, last light, day length). "First light" and "last light" are the civil twilight begin/end (~30 min before sunrise / after sunset) — useful for outdoor planning and the metric the maintainer specifically asked for. Day length renders as "Xh YYmin" computed from upstream `day_length` seconds; em-dash fallback on polar edge cases (sun never rises / never sets) or when an upstream call failed. Both chips open the same popover (single `sunOpen` state, sunrise chip is the anchor for positioning). Mutual exclusivity with the moon popover — opening one closes the other so the two never visually collide in the narrow Pi/mobile rail. Data source: `sunrise-sunset.org` (same as the chip values themselves, so the popover times are guaranteed consistent with what the user already sees on the kiosk surface — Tomorrow.io's daily-payload sunriseTime/sunsetTime would have introduced ±1-2 min divergence from a different horizon algorithm). Server-side, `/api/sunrise-sunset` gains an optional `tomorrow=1` query param that fan-outs to two parallel upstream calls and returns `{ results, tomorrowResults }`; tomorrow's failure is non-fatal (logged, omitted from response, popover renders em-dashes for that section). Backward-compatible: without `tomorrow=1` the endpoint's shape is unchanged. AppContext gains `sunriseSunsetToday` / `sunriseSunsetTomorrow` as the full upstream payloads (not just sunrise/sunset — kept the raw shape so future popover iterations can pull additional fields like nautical/astronomical twilight without another schema migration). 8 new i18n keys × 3 locales under `astronomy.*`.
- **Dependabot security PRs auto-merge for patch + minor bumps.** Triggered by the CVE-2026-8723 `qs` follow-up: Dependabot had already opened PR #157 with the fix 24 h earlier but it sat unmerged until a direct manual push superseded it. New workflow `.github/workflows/dependabot-auto-merge.yml` watches PRs from `dependabot[bot]`, reads the PR's metadata via `dependabot/fetch-metadata@v2`, and enables auto-merge (`gh pr merge --auto --squash`) when both: (1) the PR fixes a published security advisory (`ghsa-id` output non-empty), and (2) the bump is `version-update:semver-patch` or `version-update:semver-minor`. Major-version security bumps still need manual review (breaking-change risk). Non-security weekly maintenance bumps also stay manual — keeps the maintainer in the loop for the regular cadence. Prerequisites set up alongside: `allow_auto_merge` enabled at repo level, plus branch protection on `master` requiring `server tests` + `client build (lint + webpack)` to pass before any PR merges. Branch protection runs with `enforce_admins: false` so the maintainer's existing direct-push-to-master workflow is unaffected — only Dependabot's PRs (which aren't admins) are gated by the CI requirement, which is exactly the safety net we want.
- **Sense HAT overcast — sun glow shows where the sun is behind the clouds.** Captures the familiar real-world cue where you can usually guess where the sun is on an overcast day because that patch of sky is noticeably brighter. New `_overcast_sun_glow(row, col, sun_row, sun_col)` helper produces a Gaussian-shaped (σ=1.5) brightness contribution centred on the sun's position; the overcast frame adds it on top of the diagonal wave when `is_day` is True. Peak boost is `+30 R, +25 G, +10 B` (warm tint — slightly more red/green than blue, suggesting diffused sunlight rather than a pure-white spotlight). At sun centre + wave peak the pixel reaches ~(170, 165, 155), distinctly brighter than the surrounding wave's (140, 140, 145) without going off-scale. Sun position uses the same `_compute_sun_pos` arc that drives `clear-day` and `sunset`, so as the real sun arcs from east to west the bright spot on the overcast sky tracks the same path. Disabled at night (no analogous moon glow yet — possible future iteration). `--state overcast` test mode loops the sun arc over 30 s so the glow drifts across the matrix during validation.
- **Sense HAT fog — drifting density layer + occasional "rift" event.** Once the breath was strobe-free, the unified pulse felt too clinical — real fog has spatial variations and momentary thinnings. Two layers added on top of the existing breath:
  - **Drift (continuous):** slow horizontal sine wave (~60 s period) that modulates each column's brightness by ±4 %, so denser/thinner patches of fog glide horizontally across the matrix like wind-driven mist. The breath remains the dominant effect; this is a quieter second-order character.
  - **Rift (event):** every ~90 s, a Gaussian-shaped brighter zone (peak +15 % brightness, σ=1.2 columns) traverses the matrix from off-screen left to off-screen right over ~3 s. Like a brief patch of sunlight breaking through the fog. Same design philosophy as the clear-night shooting star: 97 % of the time the animation is calm, every minute or two a delightful moment you'd only catch if glancing.
  - Layered additively over the breath + random dither, all clamped to [0, 1]. Max consecutive-tick mean-R delta rises from 5.4 to 6.7 (rift entry/exit creates brief brightening bursts, by design).

### Fixed
- **Settings — narrow-viewport layout: sliders and AI-section toggles no longer overflow their cells.** Three coupled regressions surfaced when testing the panel at sub-720 px viewports (iPhone responsive mode, narrow PWA windows):
  - **Opacity sliders overflowed horizontally past the cell border**, clipping the `%` readout outside the panel. Root cause: native `<input type="range">` has `min-width: auto` ≈ 129 px (intrinsic width), so even with `flex: 1` it floored the `.brightnessRow` min-content at ~193 px. When a `.grid4` cell shrank below that, the row pushed past the cell. Latent since [`6f2a84b`](https://github.com/thicla01/pi-weather-station/commit/6f2a84b) (May 19) — that commit converted grid columns to `minmax(0, 1fr)` and added `min-width: 0` to `.apiKeyInput` as "belt-and-braces" but missed applying the same to `.brightnessSlider`. Fix: `min-width: 0` on `.brightnessSlider`, matching the documented pattern from 6f2a84b.
  - **AI-section toggles' content overflowed sideways into the adjacent cell**, visibly overlapping the next toggle's track/label/sub at ~430 px and below. Root cause: `.toggle` was `display: inline-flex`, which sized the toggle to its content's preferred width (~400 px when label + sub-text are summed) rather than constraining it to the grid cell. Fix: switched to `display: flex` so the toggle fills its cell width and the children wrap inside.
  - **`.grid2` (AI · radar analysis section) stayed at 2 columns even at viewports too narrow to fit a toggle + sub-text per cell**, forcing label and sub to compete for horizontal space and visually overlap. Fix: mobile-first responsive — `.grid2` defaults to 1 column, expands to 2 at ≥ 720 px (same breakpoint as `.grid4`). Each toggle gets the full panel width (~340 px on a 375 px iPhone) at narrow widths.
  - **Visual polish**: AI-section toggle labels now use a fixed-width column (150 px, scoped via `.grid2 .toggleLabel`) so the sub-text starts at the same X coordinate across all rows — labels and subs line up like a tidy two-column table regardless of label length. Width sized to fit the longest FR label "Points d'échantillonnage" without wrapping. Scoped to `.grid2` so `.toggleRow` sleep toggles (no sub) keep their content-sized layout. Also added `min-width: 0` on `.toggleLabel` / `.toggleSub` as defence at very narrow viewports (< ~360 px) so long single words don't push past the cell.
- **Settings — sleep-stage delay dropdown now follows the active palette in night and night-red modes.** The native `<select>` popup is owned by the browser process and ignores CSS-defined option colours — Chromium on macOS forced white text on a system-dark surface (illegible on `nightRed` where `--c-text` should be red; merely lucky-looking on `night` because `--c-text` happens to be near-white cream); Firefox forced white text on a system-light surface (white-on-white in `day`, off-theme otherwise). Iterated through every CSS hack — `option { color }` / `option { background-color }`, `color-scheme: light/dark` on the select, the same at the ambient-root level, explicit `select { background-color }` override — and confirmed none of them is respected consistently in the popup chrome. Replaced `DelaySelect` with a custom `<button>` + `<ul role="listbox">` rendered in the React DOM. The trigger reuses the existing `.fieldBox` visuals (border, accent-soft fill, 30 px height) so the closed state is unchanged; the popup uses `var(--c-bg)` + `var(--c-text)`, with the selected option highlighted in `var(--c-accent-soft)` + `var(--c-accent)` — full palette fidelity in all four modes across Chromium and Firefox on both Pi kiosk and macOS dev. Dismissal mirrors `DetailsPopover`: pointerdown outside + Escape key, with the pointerdown listener deferred via `setTimeout(_, 0)` so the click that opened the menu doesn't immediately close it. ARIA wired up — `aria-haspopup="listbox"` + `aria-expanded` on the trigger, `role="option"` + `aria-selected` on each item. Side-improvement noticed during the investigation: `colorScheme: tod === "day" ? "light" : "dark"` added to the AmbientLayers root so any native form chrome (scrollbars on `.heroSlot`, future native controls) under the ambient tree matches the palette tone — harmless in the current absence of native controls there, defends against the same class of regression on any future addition.
- **`sensehat_weather.py --test` / `--state` refuses to start when `pi-sensehat.service` is active.** Field-test loss: during 2026-05-24 fog validation the user ran `--state fog` while the production daemon was still running, both wrote to `/dev/fb*` in parallel at ~8 Hz each, and the resulting interleaved frames read as "fog with rain superimposed" (the production daemon was rendering rain because it was actually raining outside, mixed with fog from the test). Added a `subprocess` check on `systemctl --user is-active pi-sensehat.service` at both test entry points; if the service is active, log a clear error with the `stop`/`start` recipe and `sys.exit(1)`. Gracefully degrades on hosts without systemctl (dev macOS, non-systemd Linux) — the check returns False and the test proceeds as before.
- **Sense HAT — fog breath stopped reading as stroboscopic.** Field-test feedback after shipping `--state fog`: the supposedly-smooth 6 s breath produced a clear strobe effect. Root cause is RGB565 quantization on a spatially-uniform animation — the framebuffer uses 5-bit R/B and 6-bit G, so the slow breath crosses ~11 R-quantization levels in 3 s (half-cycle), and because all 64 pixels share one identical brightness value, they cross each threshold on the same tick → one synchronized jump every ~270 ms → 3.7 Hz flash perceived as strobe by the eye. Added a static 8×8 Bayer dither pattern that gives each pixel a fixed sub-threshold offset (calibrated to ±0.5 of one R-quantization step in brightness units); neighbouring pixels now cross thresholds at slightly different base brightnesses, so transitions look like smooth fades instead of synchronized flashes. Max consecutive-tick mean-R delta drops from 8.0 (one full R-step jump) to 5.4 (gradual smear). The Bayer pattern is visible as a fine spatial texture only at mid-cycle and trough — at peak brightness it collapses to 1-2 displayed values (high-bit channel ceiling) and is invisible. Overcast doesn't need the same fix because its diagonal wave is already spatially varied — each pixel has its own phase, so quantization crossings happen at different ticks per pixel and no synchronization-strobe arises.

### Added
- **`sensehat_weather.py --state <slug>` — show a single weather state continuously.** Validation aid for inspecting one animation in isolation, without the strobe-like 15 s cycling through 12 states that `--test` does (and that field-tested as visually unpleasant once all states gained animation). Slugs are kebab-case: `clear-day`, `clear-night`, `sunset`, `partly-cloudy-day`, `partly-cloudy-night`, `overcast`, `fog`, `rain`, `rain-light`, `snow`, `ice`, `storm`. Argparse rejects unknown slugs with the full list, so a typo gives an actionable error. The sun-arc states (`clear-day`, `sunset`) loop the full east→west traversal on a 30 s period — fast enough to see the motion, slow enough that it doesn't read as cartoonish.
- **Sense HAT — `overcast` and `fog` are now animated.** The last two static weather frames in the rotation gain motion. Overcast is a rolling diagonal wave that drifts south-west → north-east across the matrix, modulating each pixel through the three canonical grey shades (`GREY_DARK ↔ GREY_MID ↔ GREY_LIGHT`) on a 12 s sine cycle — same three-tone palette as the original static checkerboard, just sliding past instead of held. The math is set up so the sine midpoint lands exactly on `GREY_MID`, which means the wave reproduces the checkerboard's tonal balance in smooth transition. Fog becomes a uniform breathing pulse — all 64 pixels exhale together between 55 % and 100 % of `FOG_COLOR` on a 6 s cycle, slower than the 4 s star twinkle because fog feels heavy. Brightness floor at 55 % keeps the dim phase clearly visible after the night-time `BRIGHTNESS_NIGHT × 0.35` multiplier (≈ 19 % effective), above the visibility threshold the star calibration earlier in the cycle established. Both states promoted to `_ANIMATED_STATES` so the main-loop tick advances every frame.
- **Sense HAT now follows the kiosk's currently-viewed map location.** Before: `/api/sensehat` resolved coordinates from `settings.json` `startingLat`/`startingLon`, falling back to ipapi. So if the user clicked a Texas point with an active Severe Thunderstorm Warning on the kiosk, the Sense HAT at home kept showing the Canada-default location and never lit up — even though the AlertBanner on the same screen was clearly displaying the red alert. New `POST /api/kiosk-location` endpoint (localhostOnly) backed by a tiny in-memory cache in `server/kioskLocationCtrl.js`. The client posts the current `mapGeo` (debounced 1 s after the pan settles) every time the user moves the map view. `/api/sensehat` now resolves the location in this order: kiosk cache → `startingLat`/`startingLon` → ipapi. No TTL on the cache — last write wins, lifetime of the process, server restart reverts to the persistent default. The `startingLat`/`startingLon` semantics are preserved (still "user-chosen persistent default", set via Settings → Avancé → Position personnalisée). Behavior on Pis without an interactive kiosk (display-passif setups with no touch/mouse) is unchanged: nobody clicks, the cache stays empty, `/api/sensehat` falls straight through to settings → ipapi as before. 14 new tests in `test/kioskLocationCtrl.test.js` lock the validation surface (out-of-range lat/lon, non-numeric, NaN, Infinity), the happy path (numeric and string-encoded coords), edge coords (poles + dateline), last-write-wins semantics, and the read-path's clean-copy guarantee.
- **Sense HAT — gov alert breathing-pulse override.** When ECCC or NWS publishes an alert of tier `red` (extreme/severe) or `orange` (moderate) for the resolved coordinates, the 8×8 LED matrix swaps every other display state (weather frames AND clock digits) for a tier-coloured breathing pulse — red `(255, 30, 30)` pulsing every ~3 s for tornado / hurricane / severe-thunderstorm-class events, orange `(255, 140, 0)` pulsing every ~4 s for moderate-tier events like winter storm warnings or freeze warnings. Yellow / minor advisories don't trigger the override (they'd just spam the matrix; the AlertBanner on the kiosk display is the right channel for those). Because the Sense HAT script runs independently of the browser kiosk, the alert remains visible during screensaver stages 1 and 2 — a red glow in the user's peripheral vision at 3 a.m. is the entire point, and is achieved without waking the screen itself. The full-matrix override is intentional: the compromise version (coloured border around a continuing weather animation) was tried in mockups and reads as "fancy weather decoration" rather than "look at me," which isn't what an alert needs to convey across a dark room. Server-side, `/api/sensehat` now includes an optional `alert: { tier, severity, source, event }` field — see `docs/api.md`. Poll cadence on the SenseHat scripts dropped from 10 min to 60 s so an incoming tornado warning is reflected on the LED matrix within a minute of appearing in the upstream feed; the server's 5-minute internal alert-source caches absorb the extra calls without an upstream-fetch increase, and the "Updated" log line is now gated on actual state change so 60 lines/hour of redundant noise don't accumulate.

### Changed
- **AI summary polling now suspends during sleep mode, resumes instantly on wake.** Before: the 15-min Anthropic poll kept ticking through sleep stages 1 and 2, burning one `claude-haiku-4-5` call per cache miss for a screen nobody was looking at (~32 needless summaries on an 8 h overnight sleep). The `ScreenSaver` overlay covers the UI visually but doesn't unmount anything underneath, so `AiSummaryInline` / `AiSummary` kept polling. Hoisted the runtime sleep stage (0/1/2) out of `App/index.js` into `AppContext` so background-fetching components can read it without prop-drilling through `AmbientLayers → LayoutPi → AiSummaryInline`. Both AI summary components now gate their fetch effect on `sleepStage > 0` (early return + cleanup), and since `sleepStage` is in the effect deps, the natural re-run on the `2 → 0` transition triggers an immediate `fetchSummary()` so the slab is fresh by the time the screensaver's 300 ms fade-out completes. Server-side 15-min cache still absorbs back-to-back wake events without paying Anthropic twice.

### Added
- **Sense HAT — partly-cloudy day and night now animate (cloud drift + star twinkle).** Both partly-cloudy frames were static pre-2026-05; they now share a drifting-cloud builder that shifts the canonical cloud shape one column every ~12 s, wrapping at the screen edge so the cloud reappears on the other side. At night the same drift overlays a sky of twinkling stars in the lower half (the upper half is occupied by the cloud), reusing the sine-pulse twinkle from the clear-night animation. The shooting star stays exclusive to the clear-night frame — its diagonal path would clip in and out of the cloud occlusion zone and read as broken.

### Fixed
- **Sense HAT — clear-night twinkle and shooting star never actually played.** Yesterday's `acfbf97` commit added the animation builder but didn't widen the main loop's animation gate, so the clear-night cache key `("clear", False, 0, 3)` was static and only the first frame ever reached the framebuffer. Replaced the bare `state in _ANIMATED_STATES` checks in both `run()` and `run_test()` with a new `_is_animated(state, is_day)` helper that ORs the explicit animated set with the "clear at night" case. Same helper now covers the partly-cloudy day/night drift (`partly_cloudy` is now in `_ANIMATED_STATES` outright).
- **Sense HAT — twinkling stars dropped to "off" for ~1.5 s on every cycle.** Field-test feedback: stars appeared to fully extinguish during the dim phase of the 4 s sine pulse rather than just dimming. Root cause was a math chain I missed when picking the floor: `_clear_night_frame` produces star pixels at brightness in [0.40, 1.00], then `apply_brightness` multiplies the whole frame by `BRIGHTNESS_NIGHT = 0.35` for night-time dimming — combined floor is `0.40 × 0.35 = 0.14` (14 %), below the Sense HAT LED's perceived-on threshold. The sine spends roughly a third of each cycle near its extrema, which matches the reported "1-2 seconds off" perfectly. Bumped `_STAR_BRIGHTNESS_FLOOR` from 0.40 → 0.65 so the effective floor lands at ~23 %, clearly visible, while keeping a ~12 % perceptible swing against the 35 % ceiling.

## [2.18.1] - 2026-05-22

### Fixed
- **v3 default UI showed missing weather data + raw lat/lon location** — regression introduced by the v3-as-default flip in v2.18.0. The v2 `WeatherInfo` component was the trigger for `getWeatherApiKey()` and `getReverseGeoApiKey()` (it ran them in a mount-time useEffect); v3 layouts don't mount WeatherInfo, so the two API keys stayed null on the client, the polling useEffect (gated on `weatherApiKey && mapGeo`) never fired, and `LocationName` fell back to printing the raw latitude/longitude because `reverseGeoApiKey` was missing. Symptom on first paint after upgrade: location row read `45.5604, -73.5341` instead of "Montreal", `MetricsGrid` wind/humidity/UV tiles rendered "—", and `HeroCompact` collapsed to its empty-state slab (the LocationName row alone, no temperature or icon). Air quality kept working because that fetch had already been lifted into AppContext for exactly this kind of mount-dependence bug. Fix: an AppContext-level useEffect that runs both getters on mount, gated on the key not already being set so the optimistic-update path from WeatherInfo's own effect (still present for the v2 fallback) stays a no-op. Validated end-to-end via Chrome DevTools — the missing `/api/weather/current`, `/api/weather/hourly`, `/api/weather/daily`, `/api/reverse-geocode`, `/api/sunrise-sunset` requests now fire on first paint and the UI renders the full Montreal forecast (15 °C / Dégagé / 9 kph / 22% / UV 5 / sunrise 05:13 / sunset 20:27 + hourly strip).

## [2.18.0] - 2026-05-22

### Changed
- **v3 "Ambient Layers" interface is now the default** (`experimentalUiC` flag flipped from `false` to `true` in `AppContext`). Every fresh install now boots into the v3 layout — `LayoutDesktop` / `LayoutMobile` / `LayoutPi`, `HeroBand`, `MetricsGrid`, `BottomDock`, `ChartTabs`, the ambient `SettingsPanel` and `DebugPanel`, the alert banner with collapsible detail slab, etc. Decision made during the Phase 3 tech-debt session after surfacing that active development had been on v3 for weeks (every May 2026 feature shipped first into the `components/ambient/` tree) while v2 only saw bug fixes mirrored from v3 — the dual-UI maintenance cost was paying itself daily. The toggle stays in Settings → Advanced as an escape hatch ("disable to fall back to v2 if you hit an issue") so anyone who finds a v3-only regression can roll back per-device while the fix lands; the v2 `components/Settings/`, `components/Debug/`, and the rest of the non-ambient subtree will be removed wholesale in a future minor version once a few weeks of field testing pass without user-visible regressions. i18n strings updated in en/fr/es so the toggle no longer reads "preview"/"off by default".

### Added
- **Phase 3 tech-debt: AppContext partial split + WeatherMap partial split.** Two coherent slices of the 1877-line `AppContext.js` extracted into self-contained hooks — `~/hooks/useUpdateChecker` (the in-app update flow: 12 state values + the periodic `/api/update-check` poll + the post-update reload poll + the three actions `refreshUpdateCheck` / `triggerUpdate` / `saveSkippedSha`) and `~/hooks/useScreenSaver` (brightness + sleep-mode state with the debounced slider setter). AppContext re-exports the hook returns through its context surface so every consumer keeps working with no call-site change. AppContext.js: 1877 → 1764 lines (-113). Similarly, three sub-components extracted out of the 1981-line `WeatherMap/index.js` into their own files: `RadarTimeline.js`, `RadarLegend.js`, `WeatherLayer.js`. WeatherMap/index.js: 1981 → 1704 lines (-277). Remaining slices (useWeatherData, useUiPreferences, useLocation, the `buildAdvancedSubtree` extraction; WeatherMap's Leaflet control sub-components + geometry helpers) tracked in ROADMAP.md.

## [2.17.0] - 2026-05-22

### Added
- **CI workflow (`.github/workflows/ci.yml`)** — GitHub Actions pipeline running on push to master and on PRs. Two parallel jobs on Node 22: `server` (npm ci + the 46 `node --test` tests) and `client` (npm ci + webpack production build, which fires eslint-webpack-plugin as a side effect). Tech-debt audit identified the absence of CI as a key risk for a multi-Pi fleet that updates via `git pull`; a regression in shared utilities had no automated detection. CI closes that gap going forward.

### Changed
- **`@anthropic-ai/sdk` 0.96 → 0.98 and `debounce` 1.2 → 3.0** — minor bumps closing dependency lag identified in the tech-debt audit. The debounce major version went ESM-only at v2; webpack 5 handles the default-import syntax transparently and the production build compiles with zero new errors. Both bumps verified against the test suite and the production client build before commit.
- **EPA AirNow source switched from the reporting-area endpoint to the raw-station endpoint** — final outcome of the #149 / Decatur, AL coverage saga. The previous endpoint (`/aq/observation/latLong/current/`) returned an empty array for Decatur even though the DECATUR station ~8 km away was publishing fresh hourly readings — the same station that OpenAQ was serving us, sourced from AirNow itself (`provider: AirNow` on the OpenAQ location page). The root cause turned out to be EPA's "reporting area" aggregation layer plus a strict freshness filter: stations whose parent reporting area is offline or stale are silently dropped from `/aq/observation/`, even when the station's own data is current. AirNow's `/aq/data/` endpoint exposes raw station readings without that aggregation gate. Switched the source to `/aq/data/` with an ~80 km bbox (±0.72° lat/lon, matching the old endpoint's 50 mi radius) and a 3 h lookback window; the implementation groups records by station, keeps the latest reading per pollutant, picks the geographically closest station to the query point, then takes the worst-case AQI across its pollutants — same EPA "current AQI" methodology as before, just applied station-side instead of reporting-area-side. Validated against six US sample points (Decatur AL → DECATUR 8 km AQI=26, Manhattan → CCNY 5 km, Boulder → CU 0 km, Anchorage → Garden 4 km, Honolulu → Honolulu 0 km, Montréal → St-Dominique 1 km — closest-wins orchestration correctly defers to MELCC there). Also picks up `observedAt` (UTC timestamp of the winning measurement) so the AirNow path now feeds the same "X ago" age display that OpenAQ pioneered last week. Request counter endpoint key changes from `current` → `data` to honestly reflect what's being called; the persisted `request-counts.json` will grow a new `airnow.data` entry on the first call after deploy (the old `airnow.current` entry stays untouched as historical record).

### Fixed
- **Two latent React anti-patterns surfaced by eslint-plugin-react-hooks@7.x** — both pre-existing fragility, neither user-visible in production. (1) `WeatherMap/RadarTimeline` computed `Math.floor(Date.now() / 1000)` during render, making the frame offset label a side effect of every parent re-render. Hoisted into `useState` seeded once + 30 s `setInterval` so the value only ticks on real time advances (30 s is half the label's minute precision, enough to catch every boundary without overshooting). (2) `WeatherInfo` had a `useCallback` named `restartCycle` calling itself inside its own `setTimeout` — a TDZ self-reference that worked at runtime because the closure resolved at timer fire, but the React Compiler correctly flagged it as fragile. Replaced the recursive setTimeout pattern with a `useEffect`-bound `setInterval` keyed on `cycleKey`; user taps on the chart tabs bump cycleKey, which tears down and rebuilds the interval (same "reset on click" behaviour, no self-reference). Identified by the Phase 1 tech-debt remediation; rest of the ROADMAP's React Compiler readiness work (the 13-site `set-state-in-effect` cluster) remains queued for Phase 3.
- **Debug panel Quota section rendered as endpoint-only rows for services without explicit quotas** — surfaced while validating the OpenAQ age work on macOS localhost. The Services tab renders one quota table per external service; each table's value columns (Hour / Today / Month) are gated on whether the service has a numeric quota cap configured in `server/requestCounter.js`. Five services (`eccc`, `melcc-mtl`, `melcc-rsqaq`, `nws`, `airnow`, `openaq`) are absent from the `QUOTAS` map because they're government / public feeds without published per-period caps — so all three `quotas.{hour,day,month}` values fell through as `undefined`, all three `show{Hour,Day,Month}` flags became `false`, and the resulting rows rendered with only the endpoint name visible (no counts, no totals). The increment was happening server-side, the data just wasn't reaching the screen. Forced the "Today" column to always render — counts for unquoted services display as plain integers (no `/ limit` suffix), styled as `quotaVal` (the default style, since there's no cap to compare against). Hour and Month columns remain conditional on an explicit quota: they're more useful when there's a ceiling to flag.
- **Debug panel mislabeled the EPA AirNow search radius as "50 km"** — surfaced via #149 follow-up. The AirNow `/aq/observation/latLong/current/` endpoint takes a `distance` parameter that is **in miles**, not kilometres — our code passed `50` (the API's max) and the empty-result log line said "no station within 50 km", which made users wonder why their nearby city wasn't being picked up. We were actually already searching ~80 km; the message just lied about it. Renamed the constant `SEARCH_RADIUS_KM` → `SEARCH_RADIUS_MI`, updated the inline comments, and changed the log line to read "no active monitor within 50 mi (~80 km)" — also clarifying that what AirNow returns empty for is specifically *active monitors* (the website pulls from a richer state-agency + reporting-area data set that the observation API doesn't expose). The `stationDistanceKm` field in the response is unaffected — that's a haversine computation in km and remains the right unit for the UI.
- **`install.sh` and `toggle-remote.sh` burned client trust on every run by overwriting `cert.pem` with a V1 (single self-signed, no CA flags) certificate** — the scripts each ran their own `openssl req -x509` block to bake an SSL cert with the user's IP into the SAN. Since the V3 chain refactor (CA + leaf), this was dead code: the server boots, sees `ca-cert.pem` missing → triggers `caNeedsRegen` → generates a self-signed root CA → triggers `leafNeedsRegen` (because the CA was just regenerated) → overwrites the scripts' cert.pem with a freshly-signed leaf. Net result: the user's installed-and-trusted CA was discarded on every `install.sh` re-run or `toggle-remote.sh` toggle, forcing re-trust on every phone / laptop / browser. Both scripts now skip the openssl call entirely and rely on the server's auto-regen path; on `toggle-remote.sh` toggles the server detects the new SAN coverage requirement via `certCoversCurrentHosts()` and re-signs **only the leaf**, keeping `ca-cert.pem` intact so previously-trusting clients stay trusted. The readme's manual openssl recipe was also removed for the same reason and replaced with a pointer to the auto-handling. `docs/ssl-custom-cert_fr.md` / `_en.md` gained a "Certificate architecture" section describing the V3 two-cert chain and the `caNeedsRegen` / `leafNeedsRegen` triggers.
- **In-app updater showed raw `git pull` stderr on root-ownership errors** — when some repository files were owned by `root` (caused by a prior `sudo git pull` or `sudo bash deploy/install.sh`), the update modal displayed the raw "unable to unlink old … Permission denied" stderr blob with no guidance. The server now detects the `Permission denied` pattern in `git pull` output and returns a structured 409 with a clear, actionable message: `sudo chown -R $(whoami):$(whoami) ~/pi-weather-station`.
- **Kiosk did not auto-launch after a power outage — required a manual `sudo reboot`** — User-reported: after the Pi recovers from a power cut the desktop comes up but the browser never opens; only a clean reboot brings the kiosk back. Root cause: `deploy/start-server` (run by the XDG / labwc / wayfire / LXDE autostart entry) waited only 30 s for the server to listen on `localhost:8443` before exiting with an error, and XDG autostart fires exactly once per session — there's no retry. After a power outage the router/switch reboot in parallel with the Pi, so `pi-weather-server.service`'s `ExecStartPre` (`getent hosts ipapi.co` with up to 60 s of DNS retries) can spend its full window before `npm start` even launches; the Node server then takes another ~5-10 s to listen on 8443. Total cold-boot-to-port-ready time can reach ~90-120 s — comfortably beyond the 30 s window. A clean `sudo reboot` skips this because the network is already up and DNS resolves on the first attempt, so the server is listening in ~5 s. Fix: bump the wait window in both `deploy/start-server` and `deploy/start-weather` to 5 min, and log progress every 30 s so the wait is visible in `journalctl --user` / session logs rather than silent. The named timeout (`SERVER_WAIT_TIMEOUT=300`) sits at the top of each loop for easy tuning. The in-app update modal will surface a "start-server changed" warning at the next update so users get directed to re-run `bash deploy/install.sh` to refresh the installed copy in `~/.local/bin/`.
- **Radar-focus mode on LayoutDesktop hid active severe-alert banners** — when the user tapped the Leaflet radar-focus control, the hero band, rail, and chevron were hidden so the radar could fill the entire viewport. But the `FloatingMiniBanner` overlay only triggered on `collapsed`, not `focused`, so an active red/orange gov alert (Tornado Warning, Severe Thunderstorm, etc.) disappeared completely while the user was zoomed into the radar — the worst possible time to lose situational awareness. The condition is now `(collapsed || focused)` so the mini-banner stays visible in both states. Tapping it in focus mode exits focus AND re-opens the rail so the full `AlertBanner` + `AlertDetailInline` are one tap away. Severity gate is unchanged (the banner still filters to `red`/`orange` tiers via its internal `hasEligible` check, so low-severity advisories don't pollute focus mode).
- **Collapsed rail leaked painted artefacts over the map (7" Pi kiosk + active NWS alert)** — when an alert was active and the user retracted the right info-panel via the chevron, content from inside the rail (chiefly the `AlertDetailInline` header, occasionally an `AlertBanner` strip) remained painted over the radar map even though the parent rail was at `opacity: 0`. Cause: children that create their own stacking context (transform / filter / will-change) can bypass the parent's opacity in some browsers; `opacity: 0` alone isn't a paint barrier. Fix: add `visibility: hidden` to both `LayoutPi.collapsed .rail` and `LayoutDesktop.collapsed .rail`, with a delayed visibility transition (`visibility 0s linear 150ms` on collapse, `visibility 0s linear 0s` on expand) so the fade-out animation stays smooth but the rail is fully removed from the paint tree once the fade completes. On expand the inverse: visibility flips immediately to visible, then opacity transitions back up over 150 ms.
- **`FloatingMiniBanner` rendered as floating text with no chip background** — sibling bug surfaced once the rail-collapse leak above was patched. The mini-banner that overlays the map while the rail is collapsed sat on a transparent fill; only `:hover` / `:focus-visible` (which had higher specificity) painted the cream surface. Root cause: the global Ambient reset in `reset.css` (`.ambientRoot button { background: transparent; }`, specificity 0,1,1) was tying with — and source-ordering ahead of — the `.banner { background-color: var(--c-surface-hybrid); }` rule (0,1,0 via CSS Modules). The component fell back to the transparent default in its resting state. A `button.banner` rewrite tied at (0,1,1) but didn't deterministically win in the bundled output; the empirically-robust fix is the doubled-class trick (`.banner.banner { ... }`, specificity 0,2,0) which clearly beats the reset and keeps the existing `:hover` / `:focus-visible` rules unchanged.
- **Moon details popover clipped by the rail at narrow viewports** — the LayoutPi / LayoutMobile rail uses `overflow-x: hidden` so its child slabs can scroll cleanly; the side-effect was that the moon-chip `DetailsPopover` (220-320 px wide, anchored to a chip near the rail's right edge) had its left portion sliced off when content pushed it past the rail's left edge. The header title "MOON" rendered as "ON", the body's first column was dim, and on landscape phones the popover sometimes extended past the viewport bottom forcing an awkward rail-scroll. Refactored `DetailsPopover` with an opt-in `portal` mode: render via `react-dom` `createPortal` into `document.body` with `position: fixed`, computing top/right/left from the trigger's `getBoundingClientRect()` and recomputing on resize + scroll. After the first paint a `useLayoutEffect` measures the actual popover rect and (a) flips to the opposite horizontal anchor if it overflowed (right-anchored popover sliding past viewport left → re-anchors to viewport left at 8 px margin, and vice versa), and (b) detaches from the trigger and lifts the popover up if it would overflow the viewport bottom. The `max-height` is also computed dynamically in portal mode (`min(420, viewportHeight - top - 8)`) instead of the stylesheet's static `calc(100vh - 120px)`, so the popover uses the full available vertical space after clamping. Because the portal renders OUTSIDE the `AmbientLayers` subtree where palette CSS variables (`--c-bg`, `--c-surface`, `--c-text`, etc.) are injected, the portaled popover would have rendered with a transparent background — fixed by copying the relevant palette tokens from the trigger's computed style and re-applying them as inline CSS vars on the portaled element. The moon-chip popover opts into portal mode; UV / AQ / Pollen continue with the original absolute-positioned mode since their cells aren't inside an overflow-clipped container.
- **`PUT /settings` silently wiped untouched top-level subtrees** — regression observed on a fresh install: user toggles the Direction C v3 preview, refreshes, falls back to v2. Root cause: the v2 Settings panel's "Save" button sends `PUT /settings` with only the API keys + lat/lon. The server's `replaceSettings()` did a true full-file replace via `sanitizeSettings(body)`, which dropped any top-level subtree the body didn't carry — notably `advanced.experimental.uiC` (Direction C preview flag), `advanced.ai.*` (AI flags), `advanced.sleep.*` (sleep mode), `advanced.pollen.enabled` (pollen badge), AND `indoorTemperature` (Homebridge sub-object). One subsequent save wiped everything but the API keys. Remote clients all saw v2 because `settings.json` no longer had `advanced.experimental` to expose. Fix: read existing `settings.json` before writing and preserve any whitelisted top-level key the body doesn't include; body values still win on collisions. The PATCH path was already correct (always merge); only PUT was broken.
- **Firefox 150 rejected the trusted cert with `MOZILLA_PKIX_ERROR_CA_CERT_USED_AS_END_ENTITY`** — the previous "self-signed root cert that's ALSO the server cert" pattern (with `basicConstraints=CA:TRUE` on the cert that gets served in the TLS handshake) was accepted by Chrome / Safari / iOS / Android / Edge but explicitly rejected by Firefox 150's stricter X.509 validation. Refactored cert generation to a proper two-cert chain: `ca-cert.pem` + `ca-key.pem` (self-signed root CA, 10-year validity, `CA:TRUE`, `keyUsage=keyCertSign,cRLSign` — never serves TLS) and `cert.pem` + `key.pem` (server leaf, 825-day validity, signed by the CA, `CA:FALSE`, `keyUsage=digitalSignature,keyEncipherment`, `extendedKeyUsage=serverAuth`, SAN with all LAN IPs + hostnames). HTTPS server presents `leaf + ca` in the cert buffer for eager-validation clients. `/api/cert.pem` now serves `ca-cert.pem` (the artefact users install in their trust store); falls back to `cert.pem` if the CA file is missing (legacy installs that haven't regenerated yet). Auto-detects the old self-signed-root format on boot and forces a regen.
- **Console hygiene — three startup errors silenced** — (1) `unpkg.com/leaflet@1.9.4` SRI mismatch: the CDN re-encoded the file so its computed SHA-256 no longer matched the pinned hash, blocking the script. The `<script>` was dead weight anyway since react-leaflet pulls its Leaflet JS from the npm package. Dropped both the `<script>` and the `<link>`; `WeatherMap/index.js` now imports `leaflet/dist/leaflet.css` directly so webpack bundles the stylesheet — self-hosted, no CDN dependency, no future SRI breakage. (2) `apple-mobile-web-app-capable` deprecation warning: added the current standard `mobile-web-app-capable` meta alongside, kept the Apple-prefixed one because iOS Safari still requires it for PWA standalone mode. (3) `/api/indoor-temperature` 404 logged on every poll for users without Homebridge configured: server now returns `200 + { enabled: false }` instead of `404 + { enabled: false }`, since clients already inspect `data.enabled`. Same signal, no devtools network-error spam. The "message channel closed" Chrome warning visible in the same screenshot comes from a browser extension, not from our code.
- **LayoutPi / LayoutDesktop — location marker off-centre (NE) on Pi boot** — regression introduced by v2.16.x mobile work: the new `mobileRadarMaximized` effect inside `MapResizer` was guarded with `=== undefined`, but `AppContext` seeds the flag to `null` (the "LayoutMobile is not active" sentinel) and only LayoutMobile flips it to `false`/`true`. On screens > 7" (LayoutPi / LayoutDesktop) the flag stayed at `null`, which is not `undefined`, so the effect fired on every `latitude` / `longitude` / `zoom` change during boot — a parasitic `invalidateSize()` + `setView()` snapshotted a transient `grid-template-columns` size while the rail was still settling, and Leaflet locked in the wrong centre. The marker ended up offset to the NE; tapping the recenter button worked because `resetMapPosition` does its own `setView` against the now-correctly-measured container. Fix: change the guard to `== null` so it catches both `null` and `undefined`, leaving the effect dormant on Pi / Desktop where the sentinel is never lifted.
- **5-day chart maximized — 5th day (JEU) clipped on phone portrait** — observed on iPhone 12 Pro / SE in Chrome DevTools simulator at fontSize=L. The `.strip.expanded` layout used by `DailyForecastColumns` when ChartTabs is maximized was calibrated for the ~92 px per cell of the 7" Pi rail: 24 px icon column + 4 px gap + Geist Mono 17 px bold "79°" + 6 px column padding → ~67 px min-content per cell. On iPhone 12 Pro portrait the maximized slab is 366 px (390 viewport - 24 side padding), so each of the 5 grid cells gets ~65 px and the rightmost column visually leaks past the slab's right edge. Two coordinated fixes: (1) `grid-template-columns: repeat(5, minmax(0, 1fr))` instead of `repeat(5, 1fr)` so a cell's min-content can no longer push its track wider than 1fr (structural guarantee for any narrow viewport, not just mobile); (2) new `@media (max-width: 799px)` block tightens the expanded layout's own internal sizing — icon column 24→16 px, day/night icons 22/18→16/13 px, tempMax 17→13 px, tempMin 14→11 px, gap 8→4 px, column padding 6→4 px. Keeps the day/night-split icons and the precipitation / accumulation rows, just at sizes that fit the narrower cells. Verified with the DOM: cell width 64.8 px, last cell right edge 365 px vs slab right edge 378 px (13 px clearance).

### Added
- **OpenAQ reading age surfaced in the AQI badge tooltip, MetricsGrid detail popover, and Debug panel** — follow-up to the #149 investigation. OpenAQ's `/v3/locations/{id}/latest` endpoint returns each measurement with a `datetime: { utc, local }` field, but the orchestrator was throwing it away. We were also told (after a 50-state survey, see `docs/research-us-state-aqi-agencies.md`) that OpenAQ's US coverage is almost entirely AirNow data re-served — yet OpenAQ returns stations that AirNow's observation endpoint filters out, presumably because OpenAQ doesn't enforce a freshness window the way AirNow does. So a "Decatur, AL — 7 km" OpenAQ hit might be a fresh hourly reading, or it might be days old. Without exposing the timestamp we couldn't tell. The OpenAQ source now extracts the winning measurement's UTC timestamp into a new `observedAt` field on the orchestrator payload (defensive against shape drift: tries `m.datetime?.utc` first, falls back to `m.period?.datetimeTo?.utc`). The server-side service-status comment includes an English `(5m old)` / `(1h 20m old)` / `(3d old)` suffix for the Debug panel's Services tab; the client uses `date-fns/formatDistanceToNow` (via the new `client/src/ui/formatAge.js` helper) to render the same data locale-aware ("il y a 5 minutes" / "hace 1 hora" / "5 minutes ago") in three places: the AQI badge tooltip on v2 layouts (`UvAqiBadges`), the AQI detail popover on v3 Direction C (`MetricsGrid`, gated behind a new `metrics.detailAge` i18n key), and the Debug panel's Client KPI section. Other sources (MELCC, AirNow, ECCC) don't yet populate `observedAt` — the field is optional in the response contract and clients `&&`-guard it. No filtering or rejection of stale measurements at this stage: this lands purely as diagnostic visibility so we can collect empirical data on how stale OpenAQ readings actually are in the field before deciding whether to gate them out of the orchestrator.
- **`SKIP_CERT_AUTOGEN=true` env var for bring-your-own-cert installs** — Users who supply their own TLS certificate (Let's Encrypt, internal corporate CA, mkcert) had no clean way to keep `server/cert.pem` from being overwritten by the auto-regen logic on the next restart. The previous workarounds — faking a `ca-key.pem` placeholder or commenting out the regen blocks in `server/index.js` — were either fragile (the CN-match check would still trip and re-sign the leaf) or destroyed by every `git pull`. With `SKIP_CERT_AUTOGEN=true` set in the server's environment, `sslOptions()` short-circuits before running any of its openssl checks and uses `cert.pem` / `key.pem` / `ca-cert.pem` (if present) as-is. `ca-cert.pem` is now optional in this mode — Let's Encrypt's `fullchain.pem` already contains the chain in `cert.pem`. If `cert.pem` or `key.pem` is missing while the flag is set, the server fails loudly with a clear error message rather than silently falling back to a self-signed chain (the explicit opt-in means the user has chosen "fail rather than fall back"). Documented for systemd users (drop-in `~/.config/systemd/user/pi-weather-server.service.d/byo-cert.conf` with `Environment=SKIP_CERT_AUTOGEN=true`) and launchd users (`EnvironmentVariables` key in `~/Library/LaunchAgents/com.pi-weather-station.plist`) in `docs/ssl-custom-cert_{en,fr}.md`. The "Known V3 limitation" warning has been removed from those docs since this is now the supported path.
- **Toast feedback when a remote client taps the disabled update icon** — the bottom-dock surfaces a dimmed `updateButtonRemote` variant of the upgrade icon when a release is available, so remote viewers know an update exists. Tapping it previously did nothing (no `onClick` handler — the button was inert by design since `/api/update` is `localhostOnly`). Users reasonably wondered "why is this button here if I can't use it?" Added a tap handler that fires a transient toast just above the button explaining the situation: *"Update available — ask the kiosk admin to install it"* (EN), with localised FR + ES variants. The button keeps its `aria-disabled="true"` (correct semantically — the update action is unavailable to the user) but gains a `role="button"` + `onClick` so the toast affordance is reachable. Same toast mechanism as the rest of the dock (viewport-clamped, anchored to the tapped button, auto-dismiss).
- **First-launch seeding of unit and clock preferences from browser locale** — fresh installs (cold browser profile, freshly imaged Pi) now inherit sensible defaults from the user's locale instead of always landing on the historical hard-coded `f / mph / in / mi / 12h` set. `Intl.Locale(navigator.language).measurementSystem` distinguishes three buckets: `ussystem` → `f, mph, in, mi`; `uksystem` → `c, mph, mm, mi` (UK is genuinely mixed — °C and mm for weather, mph and miles for vehicular); `metric` → `c, kmh, mm, km`. The fallback path for older browsers without `measurementSystem` uses a region check (US/LR/MM → US, GB → UK, else metric). Clock format follows `Intl.DateTimeFormat(...).resolvedOptions().hour12` (en-US → 12h, fr-CA / de-DE / en-GB → 24h). A one-time `systemPrefsSeeded_v1` marker in `localStorage` ensures this runs once per install: existing installs that already have any persisted unit preference are **never** re-seeded — their next reload won't suddenly flip to metric even if their browser locale says fr-CA. Seeded values are written to `localStorage` so subsequent loads find them in the normal lookup path. New helper `client/src/ui/systemPrefs.js` exposes `detectSystemDefaults()` and `prefersReducedMotion()`. Language detection itself was already handled by `i18next-browser-languagedetector` (no change there).
- **Respect OS-level "Reduce Motion" preference** — macOS / iOS Accessibility → Motion, Android "Remove animations", Windows "Show animations off". When the user has expressed this preference at the OS level, the standard WCAG CSS rule (`@media (prefers-reduced-motion: reduce)`) crushes every animation and transition duration to 0.01 ms across the entire app — slabs maximize/minimize without sliding, popovers appear instantly, pull-to-refresh elastic snap-back is removed, etc. No UI toggle in Settings: the user has already told us at the OS level, so honouring that silently is the accessibility-correct behaviour.
- **Tap moon chip for details — moonrise / moonset + next full/new moon** — the moon chip in the sun row is now a button. Tapping it opens a `DetailsPopover` (same shell as the UV / AQ / Pollen badges) with five rows: phase name + illumination %, moonrise time (today), moonset time (today), next full moon date, next new moon date. Moonrise / moonset come from Tomorrow.io's daily payload (`moonriseTime` / `moonsetTime` added to `DAILY_FIELDS`, which orphans cached daily entries on the fleet — fresh fetches pick up the new shape automatically, no manual wipe needed). Next phase dates are computed locally from the synodic-month model in `astronomy.js` (~1 h accuracy). Times follow the marker's local timezone, dates follow the user's locale. The popover anchors to the right edge of the chip on both layouts (rail on Pi/mobile, hero clock panel on desktop) so it stays inside the container. New shared component `MoonDetailsPopover` keeps TimeBlock and HeroBand DRY. New i18n strings `astronomy.moonDetails`, `astronomy.phase`, `astronomy.moonrise`, `astronomy.moonset`, `astronomy.nextFullMoon`, `astronomy.nextNewMoon` (EN/FR/ES).
- **Moon phase + solstice/equinox marker in the clock slab** — roadmap astronomy item. A third chip joins the sunrise/sunset row on every layout (TimeBlock on Pi/mobile, HeroBand on desktop), showing the closest of 8 Unicode moon glyphs and the illuminated fraction as a percentage. When the next solstice or equinox lands within 14 days, a small italic line surfaces below the sun row ("June solstice in 12 days"); otherwise it stays collapsed so it doesn't compete with the always-on sun row. Phase comes from a synodic-month calculation against a NASA new-moon reference (accurate to ~1 h over centuries); solar events use Meeus *Astronomical Algorithms* ch. 27 (mean Julian-date polynomial, ~minutes-accurate). Both run entirely client-side — no API call, no token cost. New `client/src/ui/astronomy.js` module exposes `moonPhase()`, `moonIllumination()`, `solarEventDate()`, `upcomingSolarEvent()`. New i18n strings `astronomy.moonPhase.*` (8 phases), `astronomy.solarEvent.*` (4 events), `astronomy.solarEventIn` with plural variants (EN/FR/ES). The sun row gained `flex-wrap: wrap` so the moon chip can fall onto a 2nd line when the rail / panel is narrow (~300 px) rather than being clipped by `overflow-x: hidden`. Moon glyphs are drawn for Northern-Hemisphere viewing (waxing on the right); the kiosk's primary audience is Quebec / North America so we accept the NH convention.
- **PWA refresh — dock button + pull-to-refresh on mobile** — iOS PWA standalone mode hides Safari's address bar and `reload` UI, leaving users with no built-in way to refresh the app after a fresh deploy short of force-quitting it from the app switcher. Two complementary mechanisms added: (1) a `carbon:renew` button sits in the bottom dock between the moon (night-red palette) and the gear (settings) — taps surface a short "Refreshing…" toast then call `window.location.reload()` after a 200 ms delay so the user sees the confirmation before the page tears down. Useful on the Pi kiosk too where there's no keyboard for `Ctrl+R`. (2) `LayoutMobile`'s scroll container now intercepts touch deltas while `scrollTop === 0`, surfacing a small spinner + "Refresh app" / "Refreshing…" label at the top of the screen as the user pulls down. Crossing the 80 px threshold arms the gesture (border colour deepens); release above the threshold reloads, release below springs back via a 180 ms CSS transition on the container's `transform: translateY()`. Damping factor of 0.5 on the raw delta + a 120 px cap prevents the indicator from running off the visible area on long pulls. Native `touchstart`/`touchmove`/`touchend` listeners are scoped to the `.scroll` element so non-mobile layouts aren't affected; passive flag preserves scroll smoothness elsewhere. New i18n strings `controls.refreshApp` and `toasts.refreshing` (EN/FR/ES).

---

## [2.16.5] - 2026-05-18

### Fixed
- **Maximize buttons + 24h/5j tabs unresponsive when slabs are maximized on iOS PWA portrait** — Even after v2.16.4's 44×44 tap-target bump, user-reported the buttons only registered taps when touched on their **lower half**. Root cause: iOS reserves the **top-right quadrant of a notched iPhone in portrait** (~84 px tall × ~30 % of viewport width) for the Control-Centre swipe-down gesture. When `ChartTabs`, `AiSummaryInline`, and the mobile `mapCard` are pinned at `top: 12px` of the scroll, their top edges land inside that swipe-down lock-out zone — and the tab buttons (24h / 5 jours) plus the maximize chevron at top-right of each slab become unreachable for the iOS gesture system. Changed each slab's maximized `top:` to `max(12px, env(safe-area-inset-top, 0px))` so the slab — and all its top-edge controls — sit below the swipe zone. Fallback to 12 px on non-iOS / non-PWA contexts.
- **Bottom dock icons appeared "slightly masked"** — v2.16.2 added a `padding-bottom: max(8px, env(safe-area-inset-bottom))` to the dock so its surface colour would fill the home-indicator gap. In iOS PWA standalone, `100dvh < physical screen height` (the v2.16.3 finding), which means the padding extended into a region that the page never paints — useless, AND it shifted the icons' visual position by reducing the available content-area height. Reverted to symmetric 8 px top/bottom; v2.16.3's body-bg fix already covers the gap with the palette colour.

### Changed
- **NightRed body bg uses a derived "effective surface" colour (`#270c0c`) instead of `palette.bg` (`#100404`)** — User-reported that on the nightRed palette, the v2.16.3 body bg fill read as plain black against the dock's brighter red `surfaceHybrid` above it. The new colour is the result of compositing `surface rgba(40,12,12,0.85)` over `bg #100404`, matching what the dock visually presents. Other palettes still use `palette.bg` directly since the contrast isn't visible.

---

## [2.16.4] - 2026-05-18

### Fixed
- **Maximize/minimize buttons unresponsive in iOS PWA portrait** — User-reported the action button on `AiSummaryInline`, `ChartTabs`, AND the mobile radar's `mapMaximizeButton` all failed to register taps in PWA standalone portrait mode, but worked in landscape and on the kiosk's mouse pointer. The smaller 28×28 / 36×36 px boxes were below Apple HIG's 44×44 minimum touch target. iOS PWA standalone mode also reserves a top "edge swipe" zone for system gestures (notification-centre swipe-down) that can intercept touches on undersized controls near the top edge in portrait orientation specifically (the zone doesn't extend to the same locations in landscape, which explains why landscape worked). Bumped all three buttons to 44×44 px so the tap area is robust against both factors.

---

## [2.16.3] - 2026-05-18

### Fixed
- **Black "grey bar" persisted at the bottom of the PWA install despite v2.16.2's dock padding** — Confirmed via user screenshots that the bar was ~80 px tall (much larger than the ~34 px home-indicator safe area), and was BLACK in day mode (the palette bg is cream `#f2eee5`), so it couldn't have been the palette bg bleeding through. Root cause: in iOS PWA standalone mode on notched iPhones, `100dvh` doesn't always equal the physical screen height — iOS reserves the home-indicator zone PLUS sometimes additional rendering padding, and fills any uncovered area with the BODY's background colour. The body had no explicit bg before, so iOS defaulted to black. Mirrored the active palette's bg onto `<html>` and `<body>` via a `useEffect` in `AmbientLayers` so any uncovered zone blends naturally with the rest of the kiosk. Tokens are read via JS (`palette.bg`) rather than the CSS variable because body / html live OUTSIDE the `.ambientRoot` subtree where `--c-bg` is defined.

---

## [2.16.2] - 2026-05-18

### Fixed
- **Grey strip at the bottom of the iPhone PWA install** — In standalone PWA mode with `viewport-fit=cover`, the page extends through the iOS home-indicator area at the bottom. The `BottomDock`'s padding stopped at the dock's logical bottom edge, leaving the `safe-area-inset-bottom` gap painted in the default body background (grey in night palette) rather than the dock's surface colour. User-reported: "espace gris dans le bas de la page". Dock padding now uses `max(8px, env(safe-area-inset-bottom))` so the dock's `--c-surface` fills the home-indicator area cleanly. Left and right paddings also pick up `env(safe-area-inset-*)` for landscape-notch coverage.
- **Settings × button not tappable in portrait on PWA install** — Same `viewport-fit=cover` consequence on the OTHER side: the `SettingsPanel` and `DebugPanel` sticky headers sat under the Dynamic Island in portrait, putting the close × button under the island and out of reach. Landscape worked because the island doesn't extend into the top-right of landscape view in the same way. Headers now use `padding-top: max(14px, env(safe-area-inset-top))` so they clear the island on every device.

### Changed
- **Close × button is now a 44×44 px tappable target with a visible border** — User-reported the bare `×` glyph at 20 px was "insufficient for a new user who doesn't recognise the convention". Bumped to 44×44 (Apple Human Interface Guidelines minimum touch target) with a `1px var(--c-border)` outline so the affordance reads as a button rather than an ambiguous glyph. Applied to both `SettingsPanel` and `DebugPanel`. Hover / focus-visible state picks up the accent-soft fill that the other dock toggles use for consistency.

---

## [2.16.1] - 2026-05-18

### Changed
- **Cert Subject CN is now "Pi Weather Station - `<hostname>`"** instead of the bare `localhost` placeholder — user-reported in the iOS profile-install dialog, the certificate's name was just "localhost", which reads as confusing when trusting it from a phone ("trust localhost?"). The new CN makes each Pi distinguishable on devices that have multiple Pis trusted ("Pi Weather Station - weather-pi-1", "...-kitchen-pi", etc.), and immediately answers the "what am I trusting?" question. Hostname is sanitised to alphanumerics + dot + hyphen so a hostname with shell metacharacters can't break the openssl invocation. Existing certs with the old CN are auto-regenerated on next server boot via a new `certHasTargetCN()` predicate that compares the cert's CN against what we'd issue today.
- **SAN now covers both hostname variants** (with and without the `.local` mDNS suffix). If `os.hostname()` returns `weather-pi`, the SAN includes both `weather-pi` AND `weather-pi.local`; if it returns `weather-pi.local`, the SAN includes both forms too. Users who reach the Pi by either name don't hit a hostname-mismatch warning.

---

## [2.16.0] - 2026-05-18

### Added
- **Cert-download helper for remote-device trust** — Three-piece set that lets a user trust the Pi's self-signed certificate on any iPhone, Android, macOS, or Windows device they own. After trust install, the iOS PWA add-to-home-screen flow can fetch the `apple-touch-icon` over the now-trusted secure connection and shows the actual radar glyph instead of the "P" fallback (see the v2.15.18-21 thread for the diagnostic). The browser's "Not secure" warning also disappears.
  - **`GET /api/cert.pem`** — server endpoint that streams the Pi's `cert.pem` with `Content-Type: application/x-x509-ca-cert` (the MIME iOS / Android / macOS recognise as a trust profile) and `Content-Disposition: attachment` so the browser opens its install flow rather than displaying the PEM inline. Not localhost-gated — remote users are exactly who need this, and the certificate is a public artefact (only `key.pem` is sensitive and never leaves the Pi).
  - **"Trust this Pi on this device" block** in the AmbientSettingsPanel's Local-preferences section (section 1, always editable) — small mono-caps label + description + two CTA links (download cert + open the per-platform guide). EN / FR / ES.
  - **`docs/pwa-trust-cert_en.md`** — long-form guide with per-platform steps (iOS, Android 11/13/14+, Samsung One UI, macOS Keychain, Windows Edge + Firefox, Linux NSS). Includes the rationale for why it's needed, where the trust expires (cert is 825 days, regen forces re-install), and a "what if I just don't want the icon" exit option.

### Changed
- **Cert SAN auto-includes every LAN address and the device hostname** — Without this, the Pi's TLS cert only listed `localhost` + `127.0.0.1` in the Subject Alternative Name, so accessing the Pi by its LAN IP (e.g. `https://192.168.1.25:8443`) flagged a hostname mismatch even when the cert was trusted at the OS level — and the iOS PWA install flow failed to fetch the apple-touch-icon over an "untrusted" connection. The cert-generator now collects every non-loopback IPv4 address from `os.networkInterfaces()` plus `os.hostname()` (with the `.local` mDNS variant) and stamps them all into the SAN. Existing certs that don't cover the current hosts are regenerated on next server boot — the new `certCoversCurrentHosts()` predicate compares the cert's SAN against what we'd generate today and forces a refresh when they diverge.

---

## [2.15.21] - 2026-05-18

### Fixed
- **iOS home-screen icon still fell back to "P" after v2.15.20** — User-reported the radar PNG was served correctly (visible at the direct URL) but iOS still showed the letter icon on add-to-home-screen, even after a full iPhone restart and across both Safari and Firefox iOS (which uses WebKit). Cause: the PNGs had transparent rounded corners (the source SVG used `rx="22"` on the outer rect, leaving the corner area outside the rounded shape transparent — measured alpha mean 0.97). iOS's add-to-home-screen flow expects fully-opaque apple-touch-icons because it applies its own corner rounding; combining transparent corners + iOS rounding produces a double-rounded artefact that iOS rejects, silently falling back to the letter glyph. Flattened all three PWA PNGs (180, 192, 512) over `#0A1628` (matches the SVG's outer rounded-rect colour, so the visible content is unchanged — just the corners are filled instead of transparent). Alpha mean now 1.0 across all three. iOS should now accept the icon on the next add-to-home-screen.

---

## [2.15.20] - 2026-05-18

### Fixed
- **iOS home-screen icon fell back to "P on black" instead of the radar glyph** — User-reported v2.15.18: adding the app to the iPhone home screen produced a generic letter icon. Cause: iOS Safari is finicky about `apple-touch-icon` SVG support and silently falls back to "first letter of title on solid background" when the SVG doesn't decode at install time. Replaced with a generated 180×180 PNG (rsvg-convert from the existing favicon.svg). iOS now decodes the icon reliably.

### Added
- **PWA icon PNGs at standard sizes** — Generated 192×192 and 512×512 PNGs for the manifest, plus the 180×180 for iOS. Manifest now lists all three (SVG kept as the fallback `"sizes": "any"` entry). Webpack rule split into a `oneOf` so these specific PWA icons keep their stable filenames (`apple-touch-icon.png`, `icon-192.png`, `icon-512.png`) instead of getting `[contenthash]`'d — required because the manifest references them by relative path, and the browser resolves those relative to the manifest's own URL. Other PNG/SVG assets keep their hashed names for cache busting.

---

## [2.15.19] - 2026-05-18

### Added
- **PWA manifest (`manifest.json`)** so the app is installable from Chrome / Android, not just iOS Safari. Declares the app's display name, short name, description, `display: standalone`, theme + background colours matching the night palette, and points to the existing `favicon.svg` as the icon (SVG with `"sizes": "any"`). Linked from `index.html` via `<link rel="manifest" href="manifest.json">` — webpack processes the JSON into a hashed asset and rewrites the link, the SVG icon resolves against the predictable `/favicon.svg` path.
- **Chrome DevTools PWA testability** — with the manifest in place, the install icon appears in the URL bar when the criteria are met, the Application → Manifest panel shows the parsed metadata, and Lighthouse's PWA audit grades the install-readiness. Android Chrome will offer the "Add to Home Screen" install banner. iOS Safari install flow continues to work via the existing `apple-*` meta tags (manifest is mostly ignored by iOS, which is fine — the two flows coexist cleanly).

---

## [2.15.18] - 2026-05-18

### Added
- **`apple-touch-icon` link** in `index.html` so the existing radar-themed `favicon.svg` is used as the home-screen icon when users add the app via Safari's "Add to Home Screen" (iOS 14+ accepts SVG for `apple-touch-icon`). Combined with the `apple-mobile-web-app-capable=yes` meta tag (already in place since v2.15.0), launching from the home-screen icon opens the app in standalone PWA mode — no Safari toolbar in either orientation. That's the iOS-native answer to the user's "can we hide the address bar?" question, since iOS Safari doesn't expose a page-side API to dismiss the toolbar in browser-tab mode.

---

## [2.15.17] - 2026-05-17

### Changed
- **Feels-like chip sized to feel like a sibling of the main temperature** — User-reported v2.15.15's 18 px value "looks a bit lost in its corner". Bumped the label from 9 → 11 px (base) and added viewport-aware scaling for the value: 32 px on mobile (was 18, against a 56 px headline), 20 px on Pi 7" (against a 30 px headline), and 22 px base for LayoutDesktop. The chip now reads as a confident secondary number rather than a footnote.

---

## [2.15.16] - 2026-05-17

### Changed
- **Feels-like chip now always visible** (when Tomorrow.io returns the field) — User-reported v2.15.15 chip didn't appear in current conditions. The `|feels - temp| ≥ 1` threshold meant the chip silently hid itself in calm conditions where wind chill / heat index don't apply, so the user couldn't tell the feature was working. Dropped the threshold; the chip now renders whenever `temperatureApparent` is in the payload — matches the always-on pattern of Apple Weather, Google Weather, and The Weather Channel. When the perceived temp matches the actual one, the chip simply confirms there's no correction today.

---

## [2.15.15] - 2026-05-17

### Added
- **Feels-like temperature chip in `HeroCompact`** — Fills the horizontal space the v2.15.14 left-pack freed. Right-aligned via `margin-left: auto`, hairline left border separating it from the weather icon. Label in dim mono small-caps ("Ressenti" / "Feels like" / "Sensación") + value in 18 px Geist Mono so the numeral lines up with the big temperature digits to its left. Server now fetches `temperatureApparent` (Tomorrow.io's wind-chill / heat-index field) as part of `CURRENT_FIELDS` — adding the field auto-bumps `CURRENT_FIELDS_HASH`, which orphans the per-Pi cache on next request so the new field flows in without manual intervention.

### Changed
- **Feels-like only renders when meaningfully different from the actual temperature** — Specifically when `|feels - temp| ≥ 1` in the user's selected unit (after rounding). At calm-warm conditions the wind-chill / heat-index correction is often well under 1°, and rendering "20° · Feels 20°" just repeats the headline number. The threshold keeps the chip silent when it has nothing new to say.

---

## [2.15.14] - 2026-05-17

### Fixed
- **Large empty gap between temperature and weather icon after the v2.15.13 revert** — User-reported: "l'icône est complètement à droite, il y a un grand espace avec la température". The base `.tempRow` uses `justify-content: space-between`, which was sized for the v2 baseline (56 px temp + 56 px icon, both nearly filling the slab). With v2.15.13's reduced 30 px Pi sizes, the temp + icon together took ~80 px in a ~270 px rail content area, leaving a ~190 px empty gap between them. Same effect on mobile (smaller proportional gap but still visible). Added `justify-content: flex-start; gap: 12px` overrides in both the `(max-width: 799px)` and the `(min-width: 800px) and (max-width: 1279px)` media queries of `HeroCompact/styles.css` — the temp and icon now sit together at the left of the slab, restoring the v2 visual rhythm.

---

## [2.15.13] - 2026-05-17

### Changed
- **Reverted the merged hero row on both Pi 7" and Mobile** — User feedback after the v2.15.5-12 iteration: the side-by-side fusion of `TimeBlock` + `HeroCompact` cost too much in narrow-column edge cases. 12h-format times had to stack AM/PM below the digits (since "10:37 AM" wouldn't fit inline), `DIMANCHE 17 MAI` wrapped to 2 lines in the cramped right column, and the sunrise/sunset row wrapped too. The "false good idea" pattern resolved by going back to the original v2.14 stacked structure (`TimeBlock` above `HeroCompact`, two separate cards). The reduced typography from the experiment (30 px clock on Pi, 56 px on Mobile) is retained — the stacked cards are still meaningfully shorter than the v2.14 baseline (56 px temp + 40 px clock), so the height-saving goal carries over without the layout-constraint pain. Removed: the merged-row CSS rules (`.heroRow`, `.heroLeft`, `.heroRight` in both LayoutPi and LayoutMobile), the `text-align: right` / `display: block` AM/PM overrides, and the left-pack `justify-content: flex-start` on `.tempRow` — all of which were workarounds for the constrained merged-column geometry.

---

## [2.15.12] - 2026-05-17

### Fixed
- **Pi merged hero — 5-char 12h time still overflowed at v2.15.11** — User-reported with even "1:37 AM" showing the "m" extending past the column edge, and noted "10:37 AM" would overflow more. Two compounding causes:
  - The v2.15.11 inline AM at 13 px next to 36 px digits + 5 px margin made `2.93F + 1.172A ≈ 117 px` against the column's ~109 px content area, so 5-char times overflowed by ~8 px even at fontSize=M.
  - At fontSize=L (`zoom: 1.15` on the rail), contents scale up 1.15× but the column box is grid-fixed at 300 px CSS, so the column shrinks in logical px (115 → ~100 viewport in inner content). A 36 px clock rendered ~121 viewport px wide against the ~100 px column, overflowing further.

  Two fixes:
  1. **AM/PM stacks below the time digits** (`display: block` in the Pi media query) so the inline run is just the digits — no horizontal contribution from AM/PM. "10:37" alone fits both fontSize=M and L.
  2. **Reduced typography to 30 px** (clock + temp + icon) so `2.93 × 30 = 88 px` fits inside the column even after the zoom 1.15 expansion. AM 13 → 13 px stays.

  Verified at fontSize=L with simulated "10:37": time overflow = 0, icon overflow = -14 (icon sits 14 px inside the column).

---

## [2.15.11] - 2026-05-17

### Fixed
- **Merged hero row on Pi 7" overflowed the rail in 12h mode** — User-reported with screenshot: the weather icon bled into the clock area, the right column's clock numeral overflowed the divider, and AM/PM was completely invisible past the rail's right edge. DOM measurements at 1136 px viewport confirmed:
  - `iconBlock` (46 px) ended at x=989 while `heroLeft` ended at x=987 — icon overflowed the left column by 2 px
  - `time` element at 46 px Geist Mono rendered "1:33AM" with the AM span at x=1121-1140, past the rail's right edge (x=1124) so it was clipped from view, while the right-aligned line's left overhang ("1:") spilled back across the divider into the icon zone
  - v2.15.9's typography (46 px clock + 18 px AM) needed ~152 px to render "12:34 AM" inline, but the right column had only ~103 px of usable space

  Dialled typography back from 46 → 36 px on temp/clock/icon and 18 → 13 px on AM/PM, switched the heroRow grid from `1.1fr/1fr` to `1fr/1fr` (parity columns since the time block needs as much room as the temperature block), and added `white-space: nowrap` to `.time` so the clock can never silently wrap. Verified: the 12h max "12:34 AM" now fits in ~105 px with margin to spare; AM/PM ends exactly at the column's inner right edge, fully visible.

---

## [2.15.10] - 2026-05-17

### Fixed
- **Updater missed `style:` commits → "À JOUR" reported despite SHA divergence** — User-reported: between v2.15.7 (`602b984`) and v2.15.9 (`954844c`) every commit was `style:` (right-align TimeBlock, left-pack tempRow, merged hero row on Pi), so the updater's regex filter — which only accepted `feat|fix|perf|release|chore(deps)` — collapsed `commits.length` to 0 and the kiosk reported "À JOUR" even though the version had bumped and the SHAs differed. CSS layout / alignment changes are genuinely user-visible, so `style:` is now in the allowed list. Added a `badgeStyle` teal pill in `UpdateModal` and `style: "Polish" / "Polish" / "Pulido"` strings in the three locales. Same fix shape as the earlier additions of `perf:` (radar prompt token compression) and `release:` (v2.14.0 promotion commit) — both also added after a real update slipped past the filter.

---

## [2.15.9] - 2026-05-17

### Changed
- **Merged hero row on Pi 7" (800-1279 px viewports)** — Same fusion treatment that landed on mobile in v2.15.5/.8 now also applies to the LayoutPi rail. `HeroCompact` (location + temp + condition + icon, left-packed) and `TimeBlock` (date + clock + sunrise/sunset, right-packed) share a single card instead of stacking. Saves ~80 px of vertical scroll on the 480 px-tall 7" screen — meaningful when `MetricsGrid`, `IndoorBlock`, `ChartTabs`, and `AiSummaryInline` all want room below. Component-local typography is dialled down a notch (temp 56 → 46 px, clock 40 → 46 px, weather icon 56 → 46 px) via the `@media (min-width: 800px) and (max-width: 1279px)` blocks in `HeroCompact` and `TimeBlock` so the row fits even at fontSize=L (zoom 1.15) inside the rail's ~261 px logical width. Pi clock + temp now match each other visually (46 px both) — the v2 imbalance (56 vs 40) was a stacking-era leftover. Mobile and Desktop layouts unchanged.

---

## [2.15.8] - 2026-05-17

### Changed
- **Pack the temperature row to the left on mobile (icon included)** — `HeroCompact.tempRow` now uses `justify-content: flex-start` with a small `gap: 12px` on the < 800 px breakpoint, so the temperature numeric, unit, AND weather icon all hug the left edge together. The default `justify-content: space-between` is kept for Pi 7" / Desktop where the larger containers have plenty of room. With this and the v2.15.7 right-align on TimeBlock, the merged mobile hero row reads as a clean symmetric pair: the entire left column packs to the left margin (location → temp + icon → description), the entire right column packs to the right margin (date → time → sunrise/sunset).

---

## [2.15.7] - 2026-05-17

### Changed
- **Right-align TimeBlock content in the mobile hero row** — Date, clock, and sunrise/sunset row now hug the right edge of their column so they mirror HeroCompact's left-aligned location/temperature/description in the opposite column. The merged hero row reads as a balanced pair of outward-facing blocks (temp left-justified ↔ time right-justified) rather than both hugging the centre divider. Pi 7" and Desktop layouts (≥ 800 px) keep the original left alignment.

---

## [2.15.6] - 2026-05-17

### Changed
- **Harmonised TimeBlock typography with HeroCompact on mobile** — In the v2.15.5 merged hero row, the right column's clock (40 px) read as visually smaller than the left column's temperature (56 px), and the date / sunrise-sunset chips matched the same imbalance against the location label and weather description. Added a `@media (max-width: 799px)` block in `TimeBlock/styles.css` that pumps `time` to 56 px, `date` to 12 px, `amPm` to 22 px, and the `sunRow` chips to 14 px — matching HeroCompact's `.tempValue`, `.location`, `.tempUnit`, and `.description` 1:1. Verified at 390 px iPhone reference: "23:59" at 56 px Geist Mono fits inside the right column's ~151 px content width with margin to spare. Pi 7" and Desktop layouts (≥ 800 px) keep the compact original sizes.

---

## [2.15.5] - 2026-05-17

### Fixed
- **NightRed palette preference not persisted on remote clients** — Reloading the page on iOS reverted the user's palette choice. Cause: `sleepNightMode` was server-only (`advanced.sleep.nightMode` in settings.json), but a remote client's PATCH /setting is rejected by `localhostOnly` (HTTP 403). The v2.15.2 optimistic update kept the choice for the session, but the next page load pulled the unchanged server value back into state. Added a `NIGHT_MODE_STORAGE_KEY` localStorage mirror: every `saveAdvancedSleepFlag("nightMode", …)` now writes to localStorage AND attempts the server PATCH; on next boot, if localStorage has a value, it wins over the server's value. On the kiosk's own browser the two stores agree (the PATCH succeeds AND localStorage is set), so this is a no-op there.
- **Radar maximize / minimize button hard to see** — The v2.15.2 button used `--c-text-dim` icon on `--c-surface` background, which reads as cream-on-cream in day mode and nearly disappears over the radar tiles. Bumped to 36×36 with `--c-text` icon, stronger `--c-border-hybrid` border, 18 px glyph, and a subtle drop shadow so the button stands out against any palette + any radar pixel.

### Changed
- **Merged hero row on mobile** — `HeroCompact` (location + temperature + condition) and `TimeBlock` (date + clock + sunrise/sunset) now render as a single shared card with two side-by-side columns instead of stacking as two separate cards. Saves ~120 px of vertical scroll on the iPhone reference viewport. The two child components still render their own `.slab` internally; the new `.heroRow` wrapper styling flattens those inner surfaces with universal child selectors so the pair reads as one card. Suggested by the user during the iOS field test.

---

## [2.15.4] - 2026-05-17

### Fixed
- **Radar legend showed without its colour swatches in mobile maximize** — The v2.15.2 mini-mode hide rule used `[class*="radar-legend"]` to hide the legend container, which also matched descendant `.radar-legend-swatch` spans. The maximize state's `display: revert !important` reset those spans back to `inline`, at which point inline elements ignore the explicit `width: 16px` / `height: 8px` and the swatches collapsed to zero. Narrowed both selectors to the variant modifiers (`radar-legend-dark` / `radar-legend-light` / `radar-timeline-dark` / `radar-timeline-light`) which only exist on the outer container — the descendant swatches keep their natural inline-block display unchanged in both modes.
- **Radar timeline stayed `visible` after minimizing on mobile** — If the user opened the scrubber while the radar was maximized, then minimized, the scrubber's `radarTimelineVisible` state remained `true`. The scrubber itself was CSS-hidden in mini mode and the dock's timeline button was greyed out (per v2.15.3), so the state was effectively unreachable without re-maximizing. Added a `useEffect` in `LayoutMobile` that auto-deactivates the scrubber when the radar minimizes — keeps the dock button's visual state aligned with the actually-rendered scrubber.
- **White tile gaps appeared after zoom-in-then-zoom-out** — Leaflet's default `keepBuffer: 2` unloads tiles around the viewport too aggressively when the user zooms in, so zooming back out forced Leaflet to re-fetch the lower-zoom tiles and left a brief white gap until they arrived. Bumped `keepBuffer` to 4 on both the base Mapbox tile layer and the RainViewer radar layer. Costs a few extra tiles in memory but the Mapbox proxy cache + RainViewer's CDN make the re-display free. User-reported on iOS Safari AND Chrome macOS (this is a Leaflet behaviour, not platform-specific).

---

## [2.15.3] - 2026-05-17

### Fixed
- **Marker + analysis rings drift to the top edge after radar maximize on mobile** — Leaflet keeps the same geographic centre across a container resize, so promoting the 220 px mini card to fill the scroll left the user's lat/lon at the top edge of the new (taller) viewport. Added a maximize-aware `MapResizer` effect: when `mobileRadarMaximized` flips, it calls `invalidateSize()` then `setView([latitude, longitude], zoom)` so the marker pins back to the geometric centre of whatever size the card just became. Same 50 ms + 350 ms bracket the existing rail-collapse effect uses.
- **Radar-timeline + legend dock buttons did nothing in mobile mini mode** — Both overlays are CSS-hidden while `.mapCard` is at 220 px (no readable room), so tapping the dock buttons flipped state without any visible effect. The buttons now grey out via `.buttonDisabled` (opacity 0.35 + cursor default) while in mobile mini mode and surface a `toasts.radarOverlaysNeedMaximize` hint when tapped, pointing the user to the radar's maximize chevron. Pi / Desktop layouts unaffected — the tri-state context value distinguishes "not on mobile" (null) from "mobile mini" (false).

### Known limitation
- **iOS Safari toolbar reappears on orientation change** — When the user rotates the phone into landscape, Safari re-shows its top toolbar even though the app is in `viewport-fit=cover`. This is platform-level behaviour for browser-tab mode and can't be suppressed from the page side. The PWA install path (add to home screen) avoids it: `apple-mobile-web-app-capable=yes` is already set, so installing as a home-screen icon launches in standalone mode without the Safari chrome.

---

## [2.15.2] - 2026-05-16

### Fixed
- **NightRed palette wouldn't disengage from a remote client** — Tapping the moon button on a phone hitting the Pi over the LAN flipped the toast but the palette stayed locked in nightRed. Cause: `saveAdvancedSleepFlag` called `setSleepNightMode(value)` inside the axios `.then()`, which never fires for remote clients because the PATCH /setting endpoint is `localhostOnly` (HTTP 403). Reordered to optimistic update — React state flips BEFORE the PATCH so remote clients get instant UI feedback. The Pi's persisted `settings.json` is intentionally left unchanged on remote (the 403 stands); the local state flip is session-only for that client. Same fix applied to `saveAdvancedAiFlag` for symmetry.

### Added
- **Mobile radar maximize toggle** — The mini radar card (220 px tall by default on `LayoutMobile`) gains a maximize chevron in its top-right corner, mirroring the affordance language used by `ChartTabs` and `AiSummaryInline`. Tapping promotes the card to `position: absolute; inset: 12px` so the radar fills the scroll container — at which point the timeline scrubber and the precipitation legend become readable. Same scroll-to-top behaviour `AiSummaryInline` uses so the maximized card always lands inside the visible area.
- **Mini-mode hide for radar overlays** — In the 220 px mini state, the radar timeline scrubber (clamp-280-480 px wide) and the precipitation legend (6 rows of swatches) crowded or got clipped against the small tile area. Both are now hidden via CSS while `.mapCard` is mini; they re-appear when the card is maximized. 4 new i18n keys (`controls.maximizeRadar` / `controls.minimizeRadar`, EN/FR/ES).

---

## [2.15.1] - 2026-05-16

### Fixed
- **Radar map collapsed to a thin sliver on mobile** — `LayoutMobile`'s `.scroll` container was `display: flex; flex-direction: column`, which gave every child `flex-shrink: 1` by default. When the cumulative content height exceeded the viewport, flex squashed items with explicit pixel heights — the radar `.mapCard` lost the shrink battle and collapsed from 220 px to ~30 px, leaving only the Leaflet attribution row visible. Switched `.scroll` to block layout with `> * + * { margin-top: 10px }` recovering the 10 px rhythm. Explicit pixel heights are now respected unconditionally.
- **AiSummary / ChartTabs maximize escaped the scroll container** — On mobile, the `position: absolute` maximize state in `AiSummaryInline` and `ChartTabs` pinned against `.ambientRoot` (the next positioned ancestor) instead of the scroll container, causing the slab to cover the wrong region. Added `position: relative` to `.scroll`, mirroring the same load-bearing rule on `LayoutPi/.rail`.

---

## [2.15.0] - 2026-05-16

### Added
- **Mobile layout** (`LayoutMobile`) — third Direction C layout alongside `LayoutPi` (800-1279 px) and `LayoutDesktop` (≥ 1280 px), triggered for viewports < 800 px wide (portrait phones, ~375-430 px). Implements **Variant A · Compagnon nomade** from the Claude Design package (see `docs/design-brief-mobile.md` and the design package's `DESIGN-NOTES.md` §14). Single scrollable column stacking `TimeBlock`, `HeroCompact`, `AlertBanner`, `AlertDetailInline`, `MetricsGrid`, `IndoorBlock`, a constrained 220 px radar card, `ChartTabs`, and `AiSummaryInline`, with `BottomDock` pinned below the scroll. Reuses every existing Direction C primitive — no new tokens introduced. Safe-area-aware via `env(safe-area-inset-*)`, PWA-ready (Apple-mobile-web-app meta tags added in `index.html`).
- **Three-way layout dispatch** in `AmbientLayers` — added `MOBILE_MQ` (`max-width: 799px`) alongside the existing `DESKTOP_MQ`. Layout flips live on viewport resize / orientation change via `matchMedia` listeners. `data-layout` attribute on the ambient root now surfaces `mobile` / `pi` / `desktop` for diagnostics.
- **Footer hint on mobile** — small caps reminder that advanced settings live on the Pi (3 new i18n strings, `mobile.settingsHint`, EN/FR/ES).
- **PWA-friendly meta tags** in `index.html` — `viewport-fit=cover` for iOS safe areas, `apple-mobile-web-app-capable` + status-bar style for add-to-home-screen, `theme-color` matching the night palette background.

### Notes
- Mobile layout is gated by `experimentalUiC` (same as the rest of Direction C). Users on the legacy v2 layout are unaffected until they opt in.
- Direction C dock is kept on mobile (vs. the stricter Variant A spec, which omits it). Rationale captured inline in `LayoutMobile/index.js`: the dock buttons are pure view toggles (palette, marker, etc.) and remain useful from any browser — API keys, debug, and the full settings panel stay Pi-only via their own `isLocal` gates.

---

## [2.14.78] - 2026-05-16

### Fixed
- **Daily-forecast icons missing for Tomorrow.io's extended composite codes** — User reported the 5-day columns rendered `c4210` / `c4205` / `c11030` / `c11031` placeholders instead of weather icons. Tomorrow.io's daily endpoint returns expanded composite codes (e.g. 4210 = "Mostly Cloudy and Rain", 1103 = "Partly Cloudy and Mostly Clear", 11030/11031 = 5-digit day/night variant of 1103) that were never mapped in `parseWeatherCode`. Added mappings for the 42xx rain family (4203-4205 drizzle, 4208-4210 rain, 4211-4213 heavy rain, 4214-4216 light rain), the 21xx fog family (2101-2103 light fog, 2106-2108 fog), the 51xx snow family (5102-5108, 5115-5122), and 1103 partly-cloudy. Each composite code reuses the closest existing icon for its primary phenomenon.

---

## [2.14.77] - 2026-05-16

### Fixed
- **Dock toast first/last letters clipped at viewport edges** — When tapping the leftmost or rightmost dock button, the toast was centred on the button via `translateX(-50%)` and bled past the viewport edge: the first one or two letters were cut off on the left side, the last on the right. Added a `useLayoutEffect` in `ControlButtons` that measures the rendered toast's bounding box and, if it overhangs the viewport by more than the 12 px dock-padding margin, shifts the `--toast-tx` CSS custom property by the exact overshoot. Short toasts stay tightly anchored on their button; only long ones get nudged inward, and only as much as needed.

---

## [2.14.76] - 2026-05-16

### Fixed
- **Dock toast still invisible on LayoutPi after the v2.14.75 fix** — the `position: fixed` switch had correctly escaped LayoutPi's overflow clip, but the toast was being painted underneath the radar timeline scrubber (`z-index: 500`) and Leaflet's internal controls (`z-index: 1000`). The dock's `.container` doesn't form its own stacking context on LayoutPi (it's `position: relative` with no z-index, statically positioned inside the grid), so the toast's `z-index: 20` was competing directly with map siblings in the root stacking context — and losing. On LayoutDesktop the dock is `position: absolute`, which created the toast's own context as a side effect and masked the problem there. Lifted the toast's `z-index` from 20 to 1500 — well above the scrubber and Leaflet but still below the modal overlays (SettingsPanel / DebugPanel at 5000). Verified via DevTools (rect + computed styles + ancestor stacking-context audit) on a viewport-resized macOS Chrome to confirm the fix.

---

## [2.14.75] - 2026-05-16

### Fixed
- **Dock toast clipped on small screens (7" Pi, narrow browser windows)** — The v2.14.74 toast used `position: absolute` inside the ControlButtons container, which on any viewport below ~1280 px (LayoutPi path, including the 7" Pi kiosk and resized desktop browser windows) got clipped by `.layout`'s `overflow: hidden`. Users reported "I see a tiny hint that something happened but no readable text". Switched to `position: fixed` with viewport-coordinate `left` + `bottom` set inline by the React handler, so the toast escapes every ancestor's overflow clip and consistently sits 8 px above the top of the tapped button.

---

## [2.14.74] - 2026-05-16

### Added
- **Two debug-only dock toggles** (visible when `isLocal && debugEnabled`):
  - `carbon:circle-dash` button toggles `radarAnalysisEnabled` (the analysis circles on the radar). Uses the same `saveAdvancedAiFlag` setter as the AdvancedSettings → AI panel, so the change round-trips to `settings.json`.
  - `carbon:bot` button toggles `aiSummaryUserVisible` (user-controlled override of the AI summary section). Additionally gated on `aiSummaryAvailable` so it only appears when the Anthropic key is configured. Persisted to `localStorage`.
- **Toast notifications on dock toggles** — Every dock tap surfaces a short transient toast above the tapped button confirming the resulting state ("Mode auto activé", "Marqueur masqué", etc.). Anchored on the tapped button's centre X coordinate (not always dock-centred) so the leftmost button's toast no longer reads as "nothing happened". Frosted-glass styling with `backdrop-filter: blur(6px)` and palette-aware tokens. 2.5 s auto-dismiss, re-keyed on each new toast so consecutive identical-text taps still re-animate.
- **ChartTabs 24h / 5j buttons as individual toggles** — Replaced the unified segmented-control look with two standalone pill buttons sharing the same `--c-accent-soft` active-state language as the dock toggles. Visual consistency: surface transparent when inactive, accent-soft fill when active across all toggle-able controls in the app. Specificity-bumped selectors (`.tabRow .tab` / `.tabRow .active`) so they beat the `.ambientRoot button` reset.

### Changed
- **Dock buttons no longer paint accent on hover** — The earlier `(hover: hover) and (pointer: fine)` gate addressed touchscreen-tap stickiness but didn't help the general case: pure-mouse users saw the icon paint accent any time the cursor sat over a button, which on the day palette read as "this button is in some on-state" — confusing alongside the real `.buttonDown` accent-fill that signals toggled-on. Dropped the hover-color rule entirely; `.buttonDown` is now the sole accent signal in the dock. `:focus-visible` kept for keyboard navigation.
- **Direction-arrows button now disabled-but-visible when rings are off** — Previously rendered conditionally on `radarAnalysisEnabled`, which caused the remaining dock buttons to slide left/right when the debug "radar rings" toggle flipped. Now stays in the DOM with `.buttonDisabled` (opacity 0.35 + cursor default). Tap on the disabled button surfaces a short toast ("Activez d'abord les cercles radar") instead of silently doing nothing.
- **Persistence audit for dock toggles** — Added `localStorage` persistence for `darkMode`, `markerIsVisible`, and `aiSummaryUserVisible`. All dock button states now survive a Pi reboot or a forced page reload.
- **Rename "Hide mouse cursor" → "Hide mouse pointer"** in the Display section of the v3 `SettingsPanel`, and the corresponding `hideMouse` i18n strings in EN / FR / ES.
- **Wind unit "m/s" no longer wraps in the SettingsPanel** — Added `white-space: nowrap` to `.segButton` so the slash in "m/s" stays on one line at wider viewports.
- **ChartTabs cycle dots — removed the inline view label** — The accent-fill on the active dot already carries the active-view state visually, and aria-label / title on each dot keeps screen-readers + keyboard users informed. Dots now centre horizontally in their row.

---

## [2.14.73] - 2026-05-16

### Changed
- **Removed "Hide radar legend" toggle from both Settings panels** — Now that v2.14.72 fixed the dock legend button (it was a latent bug — the button never rendered because of a stale gate), having a duplicate toggle in the Settings panels was redundant. Removed from the v3 `SettingsPanel` (Display section) and the v2 `Settings` (basic preferences). `hideRadarLegend` state + `saveHideRadarLegend` setter still live in AppContext for the dock button.

---

## [2.14.72] - 2026-05-16

### Fixed
- **Radar legend button never appeared on the dock** — Pre-existing latent bug surfaced during the v2.14.71 dock refresh review: `ControlButtons` gated the legend button on `radarSource === "rainviewer" && mapTimestamps && ...`, but `mapTimestamps` lives in `WeatherMap`'s local state, not in `AppContext` — so the destructured value was always `undefined` and the button never rendered. Dropped the `mapTimestamps` part of the gate; the button now appears whenever the radar source is RainViewer and just flips the `hideRadarLegend` preference (legend follows it when timestamps eventually load).

### Changed
- **Manual contrast toggle no longer silently disables auto mode** — Originally the v2.14.71 dock added a dedicated auto-toggle, so the side-effect of `setDarkModeManual` silently turning auto off felt surprising — the user could see auto's state and would prefer to disable it explicitly. Removed the `saveDarkModeAuto(false)` call from `setDarkModeManual`. The auto interval will re-flip the manual choice at the next sunrise / sunset boundary if auto stays on.
- **Removed `darkModeAuto` toggle from both Settings panels** — Now that the dock carries a dedicated auto-toggle button, the segmented control in the v3 `SettingsPanel` and the `ToggleButton` in the v2 `Settings` were redundant. Kept `sleepNightMode` in both panels per user request — that toggle keeps its contextual home in the sleep-mode section since it's tied to that subsystem's documentation, even though the dock also exposes it now.

---

## [2.14.71] - 2026-05-16

### Changed
- **BottomDock icon refresh — all unified to IBM Carbon** — Pre-v2.14.71 the dock mixed 5 different icon families (`carbon`, `ic`, `material-symbols`, `map`) with inconsistent stroke weights and corner radii. Switched every glyph to a Carbon equivalent so the dock reads as a single 24×24 / 2-px grid:
  - Recentrer carte: `map:location-arrow` → `carbon:center-circle`
  - Marqueur ON: `ic:round-location-on` → `carbon:location-filled`
  - Marqueur OFF: `ic:round-location-off` → `carbon:location` (outline)
  - Chronologie radar: `material-symbols:timeline` → `carbon:time-plot` (more semantically accurate: the button opens scrubber controls, not playback)
  - Flèches direction: `material-symbols:near-me-outline` → `carbon:wind-gusts` (specific to directional weather phenomena)
  - Paramètres: `ic:sharp-settings` → `carbon:settings`
  - Légende / Contraste / Debug / Mise à jour: already Carbon, unchanged.
- Marker toggle now uses the state-based filled-vs-outline pattern (filled when visible, outline when hidden) instead of the previous "show-the-action" slash pattern.

### Added
- **Auto dark/light toggle in the dock** — Until now only accessible via Settings → Auto mode. Added a `carbon:automatic` button next to Contrast. `darkModeAuto` flips on tap; persisted to settings.json through the existing `saveDarkModeAuto` setter. `.buttonDown` accent-soft fill signals the active state, same as the timeline / legend toggles.
- **NightRed palette toggle in the dock** — Same accessibility upgrade for `sleepNightMode`. `carbon:moon` button next to Auto; tap flips between standard dark and the long-wavelength red palette. The moon icon is always rendered in the "blood moon" red `#c44040` (matches the nightRed accent token) so the button reads as "this is about the red palette" regardless of which palette is currently active. When the mode is ON the `.buttonDown` accent-soft fill behind the moon signals "currently active, tap to deactivate".
- Six new i18n keys (EN / FR / ES): `enableAutoMode`, `disableAutoMode`, `enableNightRed`, `disableNightRed`.

---

## [2.14.70] - 2026-05-16

### Fixed
- **Radar timeline scrubber appeared offset on LayoutDesktop** — User report: on wider screens the scrubber position felt "a bit random". Cause: the scrubber is positioned `left: 50%` inside the WeatherMap wrapper, which on LayoutDesktop fills the entire viewport. The rail OVERLAYS the right side, so centring at 50 % puts the scrubber to the right of the visible (non-rail) area centre. With the chart-maximize toggle changing the rail width from 320 → up to 960 px, the offset varied between 160 and 480 px — read as "random" to the user.
- Introduced `--c-rail-visible-width` on `LayoutDesktop`'s `.layout` rule — mirrors `--c-rail-width` when the panel is open, drops to 0 px on `.collapsed`. The scrubber's `left` is now `calc(50% - var(--c-rail-visible-width, 0px) / 2)` so it always centres in the visible map area. LayoutPi doesn't define the variable; the `0px` fallback keeps the scrubber centred in its own grid column (which already excludes the rail).

---

## [2.14.69] - 2026-05-16

### Fixed
- **Recenter button off-centre after collapsing the panel on 7"** — User report after v2.14.68: collapsing the right panel and then pressing the recenter button left the marker slightly off-centre on the 7" Pi. Cause: `MapResizer` called `map.invalidateSize()` 50 ms after `infoPanelCollapsed` toggled, but the LayoutPi grid template transitions over 200 ms — Leaflet snapshotted the container mid-transition, so its internal `_size` cache held a smaller value than the final visible map. Pans computed against that stale size landed off-centre. Now `MapResizer` fires two invalidations: one at 50 ms (live refresh during the transition) and one at 250 ms (after the transition completes, latching the final size for pan math).

### Changed
- **Radar timeline scrubber — nightRed palette overrides** — Last visual element the night-vision palette didn't reach. The scrubber chrome hard-coded amber `#f08200` for the forecast label, the return-to-now button, the play-active state, the scrubber gradient's nowcast portion, and the "now" tick marks; it also used a yellow `#f0e600` grab-state thumb and a generic dark-grey slab backdrop. Added a block of `:global(.ambientRoot[data-palette="nightRed"]) .radar-timeline-*` overrides that swap every literal colour for a nightRed-family token — `var(--c-accent)` (≈ `#c44040`) for the accents, `var(--c-text-dim)` for the muted past-track segment, `var(--c-surface-hybrid)` for the slab fill. Light, dark, and dusk palettes keep their original amber accents.

---

## [2.14.68] - 2026-05-16

### Fixed
- **Recenter map button pushed the marker too far left on the 7" Pi** — User report: pressing "Recentrer la carte sur la position actuelle" on the 7" kiosk put the marker on the far-LEFT edge of the visible map area instead of centring it in the rail-free zone. Cause: `useRailOffset()` in WeatherMap applied a horizontal shift equal to the rail's width on every layout, but the shift only makes sense when the rail OVERLAYS the map (`LayoutDesktop`'s full-bleed map + floating rail). On `LayoutPi` the rail sits in its own grid column and the map column is already the visible map area — the extra shift pushed the centre way right, dropping the marker against the left edge of the screen. Gated the shift on the presence of `[data-ambient-hero]` (set only by `LayoutDesktop`): when absent, the layout is `LayoutPi`-class and no offset is needed, so both `x` and `y` stay at 0. `LayoutDesktop` behaviour is unchanged.

---

## [2.14.67] - 2026-05-16

### Fixed
- **Ukrainian flag still visible in nightRed despite v2.14.66 rule** — User report: the flag remained visible in nightRed even after the CSS hide-rule was added. Cause: Leaflet's own stylesheet ships `display: inline !important` on `.leaflet-attribution-flag`, which my v2.14.66 `display: none` (without `!important`) couldn't override. Added `!important` to the override so it wins the cascade.

---

## [2.14.66] - 2026-05-16

### Fixed
- **Leaflet attribution duplicated on palette switch** — v2.14.65 used a React `key` on `<AttributionControl>` to force the control to remount when the palette flipped (so the new `prefix` prop took effect). Side-effect: each remount caused the tile layers to re-register their attribution strings without the previous strings being cleaned up, so cycling between palettes accumulated "© Mapbox, RainViewer" lines (one extra line per switch). Replaced the React-side toggle with a pure CSS rule that hides `.leaflet-attribution-flag` only when `[data-palette="nightRed"]` is active on `.ambientRoot`. The AttributionControl mounts once and stays put; no remount, no duplicated attributions. License analysis from v2.14.65 still applies — BSD-2-Clause allows hiding the flag.

### Changed
- **Leaflet attribution flag — kept in standard palettes, dropped in nightRed only** — v2.14.64 dropped the Ukrainian flag `🇺🇦` from the AttributionControl prefix on every palette. User preference: keep the flag visible in day / dusk / night (it's a humanitarian gesture from the Leaflet maintainers since v1.9.3, and the blue + yellow read fine against those basemaps), but drop it in nightRed where the yellow stripe disrupts the dark-red look. Implemented via the CSS rule described in the Fixed section above.
- **Location marker — palette-specific marker selection** — Similar split: v2.14.64's target DivIcon replaced the default Leaflet blue pin on every palette. User preference: the familiar blue teardrop pin stays in day / dusk / night (it reads cleanly on those basemaps and is the standard map idiom), and only swaps to the palette-aware target marker in nightRed where the bright blue clashed with the deep-red background. Conditional rendering via two distinct `<Marker>` elements with a `key` so Leaflet rebuilds the marker DOM when the palette flips.

---

## [2.14.64] - 2026-05-16

### Changed
- **Leaflet attribution prefix — Ukrainian flag dropped** — Default Leaflet `AttributionControl` prefixes the library credit with `🇺🇦 Leaflet`. The flag emoji's yellow stripe read as a bright contrasting band against the dark-red nightRed basemap (user feedback: "il y a l'icône de Leaflet qui a une partie blanche, ça attire l'attention"). Overrode the prefix to just `"Leaflet"` — keeps the legal attribution, and the existing `.leaflet-control-attribution` CSS already tints the text to `var(--c-text)`. Same treatment on every palette.
- **Location marker — palette-aware target icon** — User report on the 7" Pi: the default Leaflet blue teardrop pin was hard to see at glance distance and clashed with every dark palette. Replaced with a `DivIcon`-based target marker (22 × 22 px): a 2-px ring + a 6-px filled centre dot, both using `var(--c-accent, #b85a18)` so the marker auto-tints with the active palette (soft amber on day, deeper amber on dusk, copper on night, deep red on nightRed). A subtle 1-px white halo keeps it visible against cluttered radar tiles. v2 layouts that mount `WeatherMap` outside `.ambientRoot` fall back to the literal amber colour via the CSS variable's default.

---

## [2.14.63] - 2026-05-15

### Fixed
- **AI summary — English radar paragraph started with French label "Analyse radar:"** — User report from a real test zone (severe thunderstorm watch over Iowa): the AI summary's third paragraph opened with `Analyse radar:` even though the rest of the summary was in English. Cause: the prompt instruction seeded the French label `"Analyse radar : "` and asked Claude to translate when the language wasn't French — Claude sometimes kept the French seed verbatim instead of translating. Added a per-language label dictionary (`RADAR_PARAGRAPH_LABEL_BY_LANG`) with `Radar analysis: ` / `Analyse radar : ` / `Análisis radar: ` and updated the prompt to pass the matching language's label directly, with explicit "do not translate or rephrase the label" instructions. Same trick the existing `CALM_RADAR_BY_LANG` uses for the calm-day fast path.

### Changed
- **Radar risk circles — dedicated nightRed palette** — In nightRed mode (sleep-stage-1 long-wavelength sleep palette) the bright yellow `#f0e600` and red `#e60000` ring colours used in light and dark mode read as alien intrusions against the anthracite-red basemap. User feedback: « en mode rouge, ça détonne ». Added a `nightRed` branch to `RING_RISK_STYLE` so the radar circles stay inside the red family while still escalating clearly:
  - **Calm** (no precipitation): `#c04848`, weight 2, dashed `6 6` — unchanged. Matches the nightRed `text` token.
  - **Yellow → Warn**: `#a82828` (medium-saturation deep red), weight 4, dashed `6 6`. Deeper and thicker than calm.
  - **Orange → Mid**: `#8c1818` (rust-red), weight 5, dashed `4 4`. Tighter dash density signals an extra step.
  - **Red → Danger**: `#6b0808` (deepest blood-red), weight **7**, **solid** stroke. The continuous trace breaks the dash rhythm of the lower tiers, making severe risk unmistakable at a glance even at 7" kiosk distance.
  - Alarm escalation now runs on three axes — saturation, stroke weight, dash pattern — instead of relying solely on hue. Robust for daltonian readers and preserves the dark-adapted vision the nightRed palette aims to support.

  Light and dark mode tiers are unchanged.

---

## [2.14.62] - 2026-05-15

### Fixed
- **Rain accumulation looked like a negative number, then became a missing-glyph box** — Two-step regression after v2.14.60 added the accumulation row:
  - User first reported `─ 0.9 mm` reading as `-0.9 mm` (negative). The prefix `─` (U+2500 BOX DRAWINGS LIGHT HORIZONTAL) was intended as a neutral water-marker but visually indistinguishable from a minus sign at small sizes.
  - First fix swapped it to `💧` to match the precipitation-probability row above. Worked on the 7" Pi (which has `fonts-noto-color-emoji` installed) but on the 10.1" HMI kiosk the emoji rendered as a Unicode replacement box (`𗈫 35%`) — that host doesn't ship the color-emoji font.
  - Final fix: replaced both `💧` and `❄` characters with Iconify SVG icons (`@iconify/icons-wi/raindrop`, `@iconify/icons-wi/snowflake-cold`). Bundled inline in `bundle.min.js`, inherit colour via `currentColor`, immune to the host's font configuration, and scale crisply at any zoom level. The precipitation-probability row uses the same raindrop icon as the rain-accumulation row, keeping the visual category consistent.
- **Maximized chart card needed scrolling to see the bottom on tall Pi viewports** — The v2.14.60 chart card (slab ~406 px declared) extended beyond the visible rail at higher font-scales, requiring vertical swipe to reach the cycle-dots row. Reduced `.slabMaximized .chartArea` height on sub-1280 from 280 → 240 px (LayoutDesktop's 320 px is unchanged). New slab total ~366 px fits on shorter viewports even at zoom 1.30. The 24h hourly columns view at compact typography (~226 px content) centres with ~7 px top/bottom — tight but reads as a single block.

### Known follow-up
- `ScreenSaver/index.js` still uses text-style emoji (`☀ ☂ ❄`) for its weather code → icon mapping. These have better font fallback than the colorful `💧`/`❄` we just removed, but if the 10.1" HMI kiosk shows replacement boxes during sleep mode, swap to Iconify there too.

---

## [2.14.60] - 2026-05-15

### Changed
- **DailyForecastColumns — expanded layout now works on 7" too** — User feedback after v2.14.59: night icons missing on the 7" 5-day card, and the daily strip floated in too much vertical empty space (only ~100 px of compact content centred in a 280 px chartArea). v2.14.59's `effectiveExpanded = expanded && isDesktop` gate cured the "désordonnées" symptom but went too far — it stripped the night icons the user wanted to see AND left the chart card mostly empty. Restructured the layout:
  - JSX gate removed: `effectiveExpanded = expanded` (every maximized viewport renders the day/night icon split + accumulation row).
  - CSS moved the `.strip.expanded` LAYOUT rules out of the `@media (min-width: 1280px)` block — they apply at every width now. Baseline sizes are tuned for the 7" Pi's ~92 px cells: 22 px day icon, 18 px night icon, 17 px max temp Geist Mono, 14 px min temp, 11 px precip / accumulation. The `@media` block at the bottom OVERRIDES these with bigger desktop sizes (32 / 26 / 26 / 18 / 13 px).
  - `<InlineIcon>` width/height props dropped from the JSX so the SVG sizing follows the CSS font-size (1em), letting the same JSX work at two scales.
  - The compact 1-icon JSX path (used when `expanded` is false, i.e. non-maximized rail) is unchanged — still appears in the standard rail compact view at every viewport.

  Net: 7" maximize now shows day icons paired with max temps, night icons paired with min temps, plus precip % and accumulation lines when relevant — the full richer information the desktop view offers, just at a smaller scale that fits the narrower rail. The chart card fills the chartArea with meaningful content instead of being mostly empty.

---

## [2.14.59] - 2026-05-15

### Fixed
- **7" maximize regressions from v2.14.58** — Field test on the 7" Pi after pulling v2.14.58 surfaced three coordinated problems, all rooted in the same architectural mismatch: the 320 px chartArea and the new richer daily-expanded JSX layout from v2.14.57 were applied unconditionally, but the daily-expanded CSS was gated `@media (min-width: 1280px)`.
  - **5-day data disordered**: DailyForecastColumns rendered the richer JSX (day/night icon split, precipitation %, accumulation row) on the 7" too, but its CSS only kicked in at ≥ 1280 px. Sub-1280 fell back to default styles and the columns stacked at varying heights. Fix: added a `useIsDesktop()` hook (same matchMedia pattern HourlyForecastColumns uses) and derived `effectiveExpanded = expanded && isDesktop` so the 7" renders the compact 1-icon layout even when maximized, matching what the CSS knows how to style.
  - **Charts overflow downward**: The 320 px chartArea pushed the slab total height past the 7" rail's ~428 px after the dock. Fix: made the chartArea height responsive — 280 px on sub-1280 (`LayoutPi`), 320 px on ≥ 1280 (`LayoutDesktop`). The 7" slab now totals ~406 px, comfortably inside the rail.
  - **24h data with too much top/bottom margin**: On the 7", compact hourly-columns typography produces only ~226 px of content. At 320 px chartArea, `align-content: center` distributed ~47 px above and below — the content visually floated, parts had to be scrolled to. Reverting to 280 px on sub-1280 (same fix as the overflow) brings the centring slack to a normal ~27 px top + bottom.

---

## [2.14.58] - 2026-05-15

### Fixed
- **Daily expanded — weather icons missing (showed raw "c10010" codes)** — User report from a Pi: the v2.14.57 expanded 5-day layout rendered placeholders like `c10010 21°` instead of the day/night icons + temp. Cause: Tomorrow.io's `weatherCodeDay` / `weatherCodeNight` fields return 5-digit codes (4-digit base + 0/1 day-night flag — e.g. `10010` = "Cloudy + day variant", `10011` = "Cloudy + night variant"), but `parseWeatherCode` in `ui/weatherCodes.js` was matching only the 4-digit family used by the legacy `weatherCode` / `weatherCodeMax` fields. Fix: normalise codes > 9999 down to their 4-digit base before the switch statement. The 4-digit input path is unchanged so the compact view and v2 InfoPanel keep working identically.
- **24h expanded — tight top and bottom margins** — At expanded desktop typography (38 px icons, 20 px monos), the 3 rows × 8 columns × ~93 px per row + gaps came out to ~295 px of content, just over the 280 px chartArea fixed height set in v2.14.55. `align-content: center` had no slack to distribute so the cluster overflowed slightly, eating the breathing room at top and bottom. Bumped chartArea height in maximized mode from 280 px → 320 px to give ~25 px of slack, which centring distributes as 12-13 px above and below — "marges normales" the user requested.
- **5-day expanded — columns with precipitation desync'd from dry columns** — User report: in v2.14.57's expanded daily view, columns that had a precipitation line (FRI/TUE) shifted the cluster down relative to dry columns (SAT/SUN/MON), so the day labels stopped lining up across the 5 columns. Cause: `.strip.expanded` had `align-items: center` which centred each cell vertically within the row; cells with more content were taller and their content centred lower. Switched to `align-items: start` so all cells anchor to the row's top edge — day labels, day-icons, max temps, etc. all line up across the 5 columns regardless of whether the precipitation rows render below. Dry days simply end taller-empty at the bottom of their cell, but the visually important top alignment holds.

---

## [2.14.57] - 2026-05-15

### Added
- **DailyForecastColumns — richer expanded layout** — When `ChartTabs` is maximized on LayoutDesktop, the 5-day card now uses a denser per-column layout that surfaces two new dimensions of data:
  - **Day / night icon split**: instead of a single `weatherCodeMax` glyph at the top of each column, the expanded layout pairs a `weatherCodeDay` icon with the max temp on row 1 (sun/cloud/etc.) and a `weatherCodeNight` icon with the min temp on row 2 (moon/cloud-moon/etc.). The icon ↔ temp pairing creates a stronger semantic link: max happens in the daytime, min overnight.
  - **Precipitation accumulation**: under the existing probability percentage, an extra line shows `─ X.X mm` (rain) or `❄ X.X cm` (snow) when the accumulation is meaningful (≥ 0.5 mm rain, ≥ 5 mm snow = 0.5 cm). Imperial users see inches. Days with no precip don't render this line, so the strip stays clean for dry forecasts.
  - Day/night codes and accumulation values fall back to the legacy `weatherCodeMax` / no-value when missing — stale caches still render cleanly.
- `DAILY_FIELDS` in `proxyCtrl.js` extended to request `weatherCodeDay`, `weatherCodeNight`, `rainAccumulation`, `snowAccumulation`. The `DAILY_FIELDS_HASH` bump orphans cached daily entries automatically on first request after upgrade.
- The compact view (used on the 7" Pi and in the non-maximized rail) keeps its current layout unchanged.

---

## [2.14.56] - 2026-05-15

### Changed
- **ChartTabs / AiSummaryInline maximize — radar shows through below the focused card** — User feedback after v2.14.55 sized the maximized slab to its content height: the area BELOW the slab still rendered as a tall dark rectangle because the rail's other contents (MetricsGrid, IndoorBlock, the unfocused sibling slab) kept painting at the widened rail width. On LayoutPi the rail's own opaque `--c-bg` background painted the dark strip too. User report: "on se trouve à déployer une zone relative au fond d'une carte qui serait pleine hauteur et qui fait toute la largeur de notre zone presque noir".
- Fix: when either `data-chart-maximized="true"` or `data-ai-maximized="true"` is active on a rail child, the `:has`-based rule now (a) hides the OTHER rail children via `display: none` so they don't paint below the focused card, and (b) on LayoutPi only, also transparents the rail's own background and left-border so the radar map shows through where the rail used to be opaque. Net effect: the maximized card is a clean island over the radar — anything below it reveals the basemap.

---

## [2.14.55] - 2026-05-15

### Changed
- **ChartTabs maximize — slab no longer stretches the full rail height** — User feedback on a tall desktop monitor: the maximized chart card stretched all the way down the rail. The line chart took a near-1:1 aspect ratio (unusual for a time series), the 5-day columns view sat with data justified to the top under a sea of empty space, and the 24h hourly columns floated centred but with similarly excessive padding above and below. Reworked the maximize geometry so the slab sizes to its natural content height instead of filling the rail:
  - `.slab.slabMaximized` switched from `inset: 12px` (stretch rail) to `top/left/right: 12px; bottom: auto` (top-anchored, content-sized).
  - `.slabMaximized .chartArea` swapped `flex: 1 1 0` (claim remaining slab space) for a fixed `height: 280 px`. 280 px is tuned so the 24h hourly-columns view at expanded desktop typography fits comfortably (3 rows × ~90 px + gaps), line charts get a near-3:1 aspect ratio at the desktop rail width (~924 px × 280 px), and the 7" maximized rail (~428 px tall) still has ~60 px slack between the slab bottom and the rail bottom.
  - `DailyForecastColumns` strip updated to use `align-content: center` + `justify-content: center` on the column flex, matching `HourlyForecastColumns` behaviour, so the single 5-day row centres vertically in the 280-px chartArea instead of sticking to the top.

Net result: the maximized chart card is the same physical size on every viewport regardless of which view is active. Rail siblings below it become visible again when the maximize is shorter than the rail — the affordance now reads as "make this card bigger" rather than "take over the rail".

---

## [2.14.54] - 2026-05-15

### Fixed
- **ChartTabs — slab height jumped between views** — User insight: cycling between the line-chart views and the columns view shortened the chart card by ~22 px because the colour legend row (grey/blue dots) only rendered for line views. The shorter card pushed the AI Summary card up, so users saw one sentence less of the summary when columns were active. The v2.14.53 padding-top hack on `HourlyForecastColumns` was treating the symptom, not the cause.
- Fix: `ChartTabs` now ALWAYS renders the `legendRow` div, populated only when `showLegend` is true. The empty row keeps a `min-height: 16 px` so it reserves the same vertical space whether it shows the colour key or not. The slab stays the same total height across all six view combinations; the AI Summary card below it never moves. Removed the v2.14.53 padding-top compensation from `HourlyForecastColumns/.strip` since it's no longer needed.

---

## [2.14.53] - 2026-05-15

### Fixed
- **Chart gridlines invisible in dark / nightRed mode** — User report: gridlines visible on the light surface but "almost invisible" against dark and nightRed. Cause: Chart.js's default grid colour `rgba(0,0,0,0.1)` doesn't survive on dark backgrounds. Added a `gridColor(darkMode, nightRed)` helper alongside the existing `fontColor()` in `client/src/components/weatherCharts/common.js`, with three branches: `rgba(58,57,56,0.18)` (light), `rgba(246,246,244,0.14)` (dark), `rgba(192,72,72,0.16)` (nightRed). Wired into both `HourlyChart` and `DailyChart` for the x-axis and primary y-axis (y1's grid stays suppressed to avoid double horizontal lines).
- **HourlyForecastColumns — first row flush against the tab bar** — User feedback: the 24h columns view had the hour labels (21h, 00h, 03h…) practically touching the tabs above, while the 5-day columns view next door had a comfortable gap. Cause: the hourly strip's 3-row grid filled the chartArea right to the top edge, whereas the 5-day single-row grid stretched its tall cell so the day label sat with breathing room above it visually. Added `padding-top: 10 px` to `.strip` so the cluster shifts down. `align-content: center` still distributes the rows naturally in the remaining grid height. Applies to both compact and expanded modes on every screen size.

---

## [2.14.52] - 2026-05-15

### Added
- **Stale-on-error fallback for Tomorrow.io weather endpoints** — User report after a fleet-wide Tomorrow.io 429 storm: "the UI blanks to —". When `weatherCurrent` / `weatherHourly` / `weatherDaily` fail (429 rate-limit, network error, timeout) the proxy now checks `getStaleFromCache(key)` and, if a past payload is within a 24 h recovery window (`MAX_STALE_MS`), serves it back as a 200 response instead of bubbling the error to the client. The serviceStatus row still records the upstream failure so the debug panel reflects reality; the user just doesn't see a blank.
  - `getFromCache` no longer deletes entries on expiry (kept around for the stale lookup).
  - `loadCacheFromDisk` and `saveCacheToDisk` accept entries up to 24 h past their expiry so the recovery window survives a daemon restart.
  - `staleServed` counter added to `getCacheStats()` — surfaced in the debug panel as a signal of fleet-wide quota pressure.

### Fixed
- **ChartTabs cycle dots — actually invisible because of CSS reset** — Three rounds of trying to fix dot visibility (v2.14.40, v2.14.50, v2.14.51) all kept failing for the same hidden reason: `client/src/ui/reset.css` ships a `.ambientRoot button { background: transparent; border: 0; padding: 0 }` rule whose specificity (0,1,1) BEATS the CSS-module `.dot` rule (0,1,0). Every `background-color` and `border` declared on `.dot` was silently wiped by the reset — leaving 0-sized invisible buttons. Bumped the dot selectors to `.cycleDots .dot` / `.cycleDots .dotActive` (0,2,0) so they win the cascade. The visible-from-the-start text label sat right next to the invisible dots, which is why the row was rendered but the dots themselves looked missing.
- **i18n — missing English chart view labels** — Side-by-side test of localhost macOS (English) and remote Pi (French) revealed the macOS instance was displaying raw i18n keys: `charts.viewdailycolumns` (lowercased by CSS) under the chart card instead of the translated label. Root cause: when the new view-cycle keys were added in v2.14.40 the Edit on `en.json` errored out silently and was never retried, so only `fr.json` and `es.json` got the six new strings. Filled in the missing English entries — every locale now has the same key set.

---

## [2.14.51] - 2026-05-15

### Fixed
- **ChartTabs cycle dots — still too faint after the v2.14.50 bump** — User report after the visibility rework: still not seeing them. v2.14.50 used `opacity: 0.55` on the whole element which multiplied against the already-dim `--c-text-dim` token, ending around ~30 % effective alpha — easy to miss on a textured radar surface bleeding through the slab. Drops the element-level opacity entirely and uses a solid fill at `--c-text-dim` plus a matching 1-px border so the dot reads crisp on every palette. Size 10 → 12 px, active scale 1.15 → 1.25. Hover lifts both fill and border to `--c-text`. No more chained transparency.

---

## [2.14.50] - 2026-05-15

### Changed
- **ChartTabs cycle dots — visibility bump** — User report: "we were supposed to put 3 little dots at the bottom — they're not really there". The dots were in fact rendered but the inactive state used a 1-px border at `var(--c-border-hybrid)` which resolves to `rgba(42, 38, 32, 0.18)` in day mode — practically invisible against the cream surface. Reworked the visual:
  - Size 8 → 10 px, gap 8 → 10 px, hit-target ring kept at ~24 px
  - Inactive: outline-only → soft solid fill at `var(--c-text-dim)` with 55 % opacity (reads as a dim dot on every palette)
  - Active: filled `var(--c-accent)` at 100 % opacity, plus a `scale(1.15)` bump to reinforce which view is current
  - Hover lifts inactive opacity to 85 %

---

## [2.14.49] - 2026-05-15

### Added
- **ChartTabs — chart legend restored** — User feedback: the two-line graphs (grey + blue) had no colour key in v3 `ChartTabs`. The Chart.js native legend stays disabled (vertical space is scarce in compact mode, and the canvas title sits where the legend would go), so a small custom legend row now renders above the chart with two dots and labels — grey for « Température » / « Vent », blue for « Précipitations », keyed off the active view. Visible only for the line-chart views (`temp` / `wind`); hidden for the columns view since the icons + temperature labels there are self-descriptive. Mirrors the v2 `WeatherInfo` `ChartLegend` pattern.

---

## [2.14.48] - 2026-05-15

### Fixed
- **HourlyForecastColumns — sparse layout in expanded mode on tall viewports** — On the 24h-tab columns view, with ChartTabs maximized on a desktop monitor (and thus the chart area ~600 px tall), the 3 rows of cells stretched to ~200 px each because of `grid-auto-rows: 1fr` combined with `align-items: stretch`. The cells' content (icon + hour + temperature, ~60 px tall) sat at the top of each row, leaving ~140 px of dead vertical space below. User feedback: "les données ont l'air perdu parce que le tableau est trop grand". Fix: `grid-auto-rows: auto` so rows take their natural height, plus `align-content: center` on `.strip` so the 3-row cluster sits in the middle of the chart area with the leftover space distributed top and bottom as breathing room. Gap bumped from 4 px → 8 px between rows so the strip still reads as a deliberate grid rather than a tight clump.

---

## [2.14.47] - 2026-05-15

### Changed
- **AiSummaryInline maximize — rail widens on both layouts** — Same affordance ChartTabs got in v2.14.46. When the AI summary slab is maximized it now emits `data-ai-maximized="true"` on its root, and both `LayoutPi` and `LayoutDesktop` have their existing `:has` rules extended (comma-separated selector) to match either `data-chart-maximized` or `data-ai-maximized`. Result: opening the AI summary in maximized mode widens the rail to `min(60vw, 600px)` on LayoutPi and `min(60vw, 960px)` on LayoutDesktop, so the user can read the full three paragraphs (current conditions / period forecast / radar analysis) without scrolling on the 7" kiosk.

  Distinct attribute names per slab (`data-chart-maximized` vs `data-ai-maximized`) instead of a shared `data-slab-maximized` because other rules need to target the slabs individually — `HourlyForecastColumns`'s `.expanded` typography only fires on the chart-maximized state, not the AI one.

---

## [2.14.46] - 2026-05-15

### Changed
- **ChartTabs maximize — rail widens on LayoutPi too** — Until this version only `LayoutDesktop` (≥ 1280 px) widened the rail when the chart was maximized; on the 7" Pi the slab grew in height only (covering its rail siblings). Now `LayoutPi` carries its own `:has([data-chart-maximized="true"])` rule that swaps `grid-template-columns` from `1fr 300px` (340 px at ≥ 1280 px) to `1fr min(60vw, 600px)`. On the 800-px-wide 7" kiosk this gives the chart card a 480-px-wide rail (60 %) while keeping ~320 px for the map; on 1024-px screens the rail reaches 600 px. The same 200 ms `grid-template-columns` transition used by the chevron collapse animation drives the open, so the rail slides smoothly into place rather than snapping.
- **HourlyForecastColumns — dense layout now lives on LayoutPi too** — With the wider maximized rail the dense 24-cell × 1-hour grid physically fits at sub-1280 widths. Reverted the v2.14.45 `effectiveExpanded` JS gate so the strip uses the dense layout whenever `expanded` is true, regardless of viewport. The CSS `.expanded` *typography* overrides (icon 38 px, temp 20 px Geist Mono) stay gated behind `@media (min-width: 1280px)` because cells at 7" maximize are ~55 px wide — fine for the compact 26-px icons but too small for the desktop's 38-px ones. Net result: 7" maximize now shows the same 24-hour 1-hour-step grid as desktop maximize, just with the compact-sized text and icons.

---

## [2.14.45] - 2026-05-15

### Fixed
- **HourlyForecastColumns — expanded mode overflowed on the 7" Pi** — Field report: pressing the chart maximize button on the 7" kiosk produced visible column clipping on the right of the rail. Cause: only `LayoutDesktop` (active at viewport widths ≥ 1280 px) widens `--c-rail-width` when the chart slab emits `data-chart-maximized="true"`. `LayoutPi` (< 1280 px, used by the 7" kiosk and any sub-1280 desktop) leaves the rail at its native width. `ChartTabs` was passing `expanded={maximized}` to `HourlyForecastColumns` unconditionally, so the dense 24-cell layout (8 cols × 3 rows × 1-hour step) and the larger expanded typography were applied to a rail that hadn't actually widened — hence the overflow.
- Fix: `HourlyForecastColumns` now derives an `effectiveExpanded` flag = `expanded && isDesktop`, where `isDesktop` tracks `(min-width: 1280px)` via `matchMedia` with a `change` listener. Below 1280 px the chart maximize still works (the slab still covers other rail items, AiSummary-style), but the strip itself stays at the compact 8-cell × 3-hour layout. The CSS `.expanded` rules are additionally wrapped in `@media (min-width: 1280px)` as defence-in-depth against any pre-React-hydration flash. The desktop (≥ 1280 px) maximize behaviour is unchanged.

---

## [2.14.44] - 2026-05-15

### Changed
- **ChartTabs maximize — wider rail + bigger hourly columns** — When the chart card is maximized:
  - **Rail width cap** raised from `min(50vw, 720px)` to `min(60vw, 960px)`. On a 1920×1080 monitor the rail reaches 960 px (50 %), on 1280 px it reaches 768 px (60 %), capped at 960 px on 2560 px ultra-wide. Past ~960 px the chart axes read fine and extra width just stretches the canvas without adding information.
  - **HourlyForecastColumns — expanded typography**: icon 26 → 38 px, hour 11 → 13 px, temperature 14 → 20 px (Geist Mono for clean numeric alignment), precipitation 10 → 12 px, gap 4-6 → 8-10 px. The compact (default rail) sizing is strictly untouched — the new values only apply inside `.strip.expanded` which is gated on the `expanded` prop passed by `ChartTabs` when maximized.
  - Untouched: compact mode at every font-scale (P / M / G) on the 7" kiosk, the line-chart views, and `DailyForecastColumns` (which scales naturally with the wider rail without typography changes).

---

## [2.14.43] - 2026-05-15

### Changed
- **HourlyForecastColumns — multi-row layouts** — Both density modes now stack cells vertically so each cell breathes instead of fighting for horizontal room:
  - **Compact** (~320 px rail): 2 rows × 4 columns at a 3-hour step → 8 cells covering 24 h. Each cell ~75 px wide (vs ~38 px on the previous single-row 8-column layout), so the icon and temperature don't compete for space.
  - **Expanded** (~50 vw rail when ChartTabs is maximized): 3 rows × 8 columns at a **1-hour step** → 24 cells covering 24 h hour-by-hour. Same ~75 px cell width as compact, just three rows of them — the full hourly granularity is now visible at a glance.
  - Both modes share the same per-cell typography (icon 26 px, hour 11 px, temp 14 px) since the cell widths converge on the same ~75 px target — the variable is row count and step, not cell size.

---

## [2.14.42] - 2026-05-15

### Changed
- **HourlyForecastColumns — full 24-hour coverage** — The previous layout showed 6 columns at a 2-hour step, covering only the next 12 hours despite living inside the "24 heures" tab. Reworked to two density modes, both spanning the full 24-hour window:
  - **Compact** (default rail, ~320 px wide): 8 columns at a 3-hour step. Icon scaled down to 24 px, hour/temp/precip slightly tighter so 8 cells fit at ~38 px each.
  - **Expanded** (rail widened by ChartTabs maximize, ~50 vw): 12 columns at a 2-hour step. Icon back to 28 px, type at the previous values — ~55 px per column gives the strip real breathing room.
  - `HourlyForecastColumns` accepts a new `expanded` prop; `ChartTabs` passes `maximized` through so the density mode swaps automatically when the user maximizes the chart card. The strip never silently truncates: the tab label now matches the data span.

---

## [2.14.41] - 2026-05-15

### Fixed
- **HourlyForecastColumns — missing weather icons** — Field-test report: the new 24h "Colonnes horaires" view rendered the hour label and temperature but no weather icon (only the "—" placeholder). Cause: `HOURLY_FIELDS` in `proxyCtrl.js` only requested `temperature`, `precipitationProbability`, `precipitationIntensity`, `windSpeed` — `weatherCode` was never pulled because the v2 `HourlyChart` line chart didn't need it. Added `weatherCode` to `HOURLY_FIELDS`; the cache key versioning introduced in v2.14.6 (commit 300d1f2) bumps the `HOURLY_FIELDS_HASH` automatically, so every Pi will discard its stale hourly cache and refetch on the next request — no manual `rm weather-cache.json` required.
- **HourlyForecastColumns — title overlapping rightmost columns** — The "Prochaines 12 heures" title was absolute-positioned at `top: 4px; right: 6px` and bled over the last column's hour / temperature on both the compact rail (≤ 320 px) and the expanded rail (~ 700 px). The cycle dots already display a "colonnes horaires" label below the chart area, which is enough — removed the in-strip title entirely (and its unused i18n usage / `useTranslation` import).

---

## [2.14.40] - 2026-05-15

### Added
- **ChartTabs — 3-view cycle per tab with dot indicators** — Each tab now cycles through three views:
  - **24h tab**: temperature + precipitation line / wind + precipitation line / **new** `HourlyForecastColumns` (6 columns covering the next 12 hours at 2-hour intervals: hour · weather icon · temperature · precipitation %).
  - **5d tab**: temperature + precipitation line (v2 `DailyChart`, brought back into `ChartTabs`) / wind + precipitation line (v2 `DailyChart` altMode) / existing `DailyForecastColumns`.
  - A row of three dots beneath the chart area shows which view is active and is tappable to jump directly. The legacy tap-on-chart gesture is preserved (advances by one). View indices are persisted to `localStorage` per tab so the user's preference survives reloads.
  - The two line charts (`HourlyChart`, `DailyChart`) gained a controlled-vs-uncontrolled `altMode` + `onAltToggle` prop pair: when `ChartTabs` passes them, the chart respects the parent and forwards taps to the cycle handler; when absent (v2 `InfoPanel`), the charts keep their internal state and previous tap-to-toggle behaviour.
  - New `HourlyForecastColumns` component mirrors `DailyForecastColumns`'s visual language (column with day/hour label, weather icon, temperature, precip %) at hourly granularity. Sized to feel proportional to the daily strip, with a small "Prochaines 12 heures" / "Next 12 hours" / "Próximas 12 horas" title pinned top-right.
  - New i18n keys: `charts.hourlyColumnsTitle`, `charts.cycleView`, `charts.viewTempPrecip`, `charts.viewWindPrecip`, `charts.viewHourlyColumns`, `charts.viewDailyColumns` in EN / FR / ES.

---

## [2.14.39] - 2026-05-15

### Added
- **ChartTabs maximize (24h / 5-day chart card)** — New ↗ button at the right end of the tab row promotes the chart slab to `position: absolute; inset: 12px` over its rail, exactly like AiSummaryInline's maximize button. The maximized slab emits `data-chart-maximized="true"` on its root, and `LayoutDesktop`'s stylesheet uses `:has([data-chart-maximized="true"])` to grow `--c-rail-width` from its default 320 / 360 px to `min(50vw, 720px)`. The HeroBand's `right` offset already references `--c-rail-width` via `calc()` (and was already transitioning over 200 ms), so the band smoothly slides leftward and the rail widens together. Chart.js's `maintainAspectRatio: false` + `responsive: true` already in place means the canvas reflows automatically. On LayoutPi (7" kiosk) the rail is already ~half the screen, so the maximize behaves like AiSummary's: same width, slab covers siblings. ↘ button restores the compact rail width.

This is Approach A from the ROADMAP "Expandable chart card" entry. Approach B (centred modal) and C (compact → tall → wide → modal stepper) remain backlog options if A's 50 vw cap proves too cramped in real use.

---

## [2.14.38] - 2026-05-15

### Fixed
- **AI summary — paragraph 2 (forecast) silently dropped on every Pi** — Field-team report (2026-05-15): the AI weather summary stopped rendering the period-forecast paragraph (« ce soir 18h-21h » / « cette nuit 21h-5h » / « demain ») a few days ago. Cause: commit `300d1f2` (v2.14.6, 2026-05-13) versioned the weather cache key schema in `proxyCtrl.js` from 3 parts (`type:lat:lon`) to 4 parts (`type:fieldsHash:lat:lon`) so future field-list changes auto-invalidate disk-cached entries — but `aiSummaryCtrl.js` was not updated and kept reading with 3-part keys. Both `getHourlyFromSharedCache()` and `getDailyFromSharedCache()` returned `null` for every lookup → `secondSection` stayed empty → the prompt and the calm-day fast path both rendered only paragraphs 1 (current) and 3 (radar). `getWeatherFromSharedCache()` had the same bug but masked it via a fallback fresh API call inside the controller. Fix: `proxyCtrl` now exports `getCacheKey` and `{CURRENT,HOURLY,DAILY}_FIELDS_HASH`; `aiSummaryCtrl` imports and uses them so the two modules cannot drift again. All three lookups now hit the cache correctly; paragraph 2 reappears on first AI summary refresh after upgrade.

---

## [2.14.37] - 2026-05-15

### Changed
- **HeroBand — stacked LocationName + larger date/sun row** — Two-part adjustment to balance the panel against the large temperature numeral:
  - **LocationName `stacked` prop**: New variant renders the city (or first segment before the last comma) on its primary line and the country on a smaller secondary line at 0.65em. Splitting on the LAST comma keeps multi-word regions intact ("Washington, D.C., USA" → "Washington, D.C." + "USA"). The HeroBand passes `stacked` so "Montréal, Canada" reads as a bold "Montréal" with "Canada" underneath rather than getting visually lost on a single small line.
  - **HeroBand `.placeLabel`**: Font bumped 16 px → 28 px (default) / 20 px → 34 px (≥ 1600 px), weight 500 → 600. The stacked country line scales automatically via the relative `0.65em` rule.
  - **HeroBand clock panel**: `.clockDate` 12 px → 14 px (default) / 14 px → 16 px (≥ 1600 px); `.clockSunRow` 12 px → 14 px (default) / 14 px → 16 px (≥ 1600 px); `.clockTime` 52 px → 56 px (≥ 1600 px); `.clockAmPm` 18 px → 20 px (≥ 1600 px); `.clockSunRow` gap 18 px → 20 px (≥ 1600 px). The clock panel now reads as proportional to the new larger location panel.

---

## [2.14.36] - 2026-05-15

### Changed
- **HeroBand — ultra-wide cap + wider font scaling** — At viewport widths beyond 1600 px the three HeroBand panels stretched to 500 px+ each, leaving large expanses of empty space (reported by k5map). Two changes:
  - Added `max-width: 1600px` to `.band` — the band stops growing at 1600 px regardless of how wide the monitor is, keeping the content-rich look of the design reference.
  - Extended the `@media (min-width: 1600px)` block to include the Location panel (`font-size: 16 px → 20 px`, `padding: 24px 32px`) and the Clock panel (`date: 12 px → 14 px`, `clockTime: 44 px → 52 px`, `AM/PM: 16 px → 18 px`, `sun row: 12 px → 14 px`, `gap: 14 px → 18 px`, `margin-top: 8 px → 10 px`, `padding: 24px 32px`). The Temperature panel already scaled at ≥ 1600 px; the other two panels now follow, so all three read as proportional rather than the Location and Clock panels feeling small next to the large temperature digit.

### Docs
- **`docs/ui-layout_en.md`** — Full rewrite for v3 Direction C: LayoutPi ASCII diagram, LayoutDesktop ASCII diagram, HeroBand panels table, BottomDock ControlButtons table, Overlays table, Palette/time-of-day modes table. Replaces the v2 split-grid description.
- **`docs/ui-layout_fr.md`** — Translated to French, aligned with the v3 Direction C rewrite above.

---

## [2.14.35] - 2026-05-14

### Fixed
- **BottomDock — icon size** — Dock icons were rendered at browser default (~16 px). Explicit `width: 24px; height: 24px` on `.dock :global(svg)` fills the 36 px usable area (52 px dock − 8 px padding × 2) comfortably.
- **nightRed palette — text contrast** — Two colour tokens were insufficient for readability of non-bold / secondary text (reported by k5map):
  - `text` bumped `#c04848 → #d05050`: contrast vs. the dark card surface increases from ~4:1 to ~5.1:1, clearing WCAG AA for normal-weight text at normal size.
  - `textDim` bumped `#783030 → #b84848`: the old value had a contrast ratio of only ~2.25:1 — effectively illegible for small text. The new value reaches ~4:1, matching the old `text` token's level and making unit suffixes, sub-labels, and secondary metadata readable in nightRed mode.

---

## [2.14.34] - 2026-05-14

### Fixed
- **v3 BottomDock — button contrast and palette consistency** — Two visual issues with the control-button row at the bottom of the 7" Pi layout:
  - **nightRed mode — icons invisible**: The v2 ControlButtons stylesheet paints button cells with a mid-grey gradient (`#5d5c5c → #4e4e4e`). In nightRed mode the icon colour is `--c-text: #c04848` (warm red). Red on grey has a contrast ratio of only ~1.24:1 — effectively indistinguishable. Root cause: the v2 hard-coded greys are palette-unaware and fight the Direction C tokens.
  - **day mode — colour mismatch**: Switching from dark to light mode turned the button bar from "black" (dark surface + dark grey buttons) to a warm brown-orange. The grey gradient buttons clashed with the day-mode cream dock surface (`rgba(255, 250, 240, 0.85)`).
  - **Fix — CSS custom properties**: Added `--ctrl-btn-bg`, `--ctrl-btn-active`, `--ctrl-btn-down`, `--ctrl-btn-border`, `--ctrl-btn-border-l` custom properties to `ControlButtons/styles.css` with the v2 values as fallbacks. `BottomDock/styles.css` overrides them on `.dock` with Direction C tokens: transparent button backgrounds (dock surface shows through, giving icons ~4:1 contrast in nightRed), `--c-accent-soft` for active/down states, and `--c-border-hybrid` for dividers. v2 layouts that embed ControlButtons outside the dock are unaffected.

---

## [2.14.33] - 2026-05-14

### Fixed
- **v3 SettingsPanel — AI · Analyse Radar section always 2 columns** — The 4 toggles with sub-text in the AI subsection were laid out in a `grid4` (4 columns). Inside the 880 px max-width body each cell was only ~200 px wide — too narrow for labels like "Points d'échantillonnage" + their sub descriptions, which wrapped to 3–4 lines and misaligned rows on the 10" screen (not caught by the `max-height: 520px` kiosk fix from v2.14.32). Added a new `.grid2` CSS class (always 2 columns, `align-items: start`) and applied it to the AI section so each toggle cell gets ~400 px on all viewports.

---

## [2.14.32] - 2026-05-14

### Fixed
- **v3 SettingsPanel — Advanced section layout at 800×480** — Several layout issues in the expanded Advanced (Avancé) section:
  - **grid4 → 2 columns on kiosk**: Added `@media (max-height: 520px)` override that forces `.grid4` to 2 columns. This fixes three subsections at once: (1) AFFICHAGE — "Opacité radar · sombre" no longer overflows to the right (sliders get ~360 px each); (2) ANALYSE RADAR — 4 toggles with sub-text now render in 2 rows of 2 rather than a cramped 4-column layout; (3) VEILLE — each cell has enough width for its content.
  - **fieldLabel nowrap**: Added `white-space: nowrap; overflow: hidden; text-overflow: ellipsis` to `.fieldLabel` (same treatment as `.segLabel` in v2.14.31) so labels like "Opacité radar · sombre" never wrap to a second line at narrow cell widths.
  - **Veille structural fix**: Separated the Sleep section's mixed Toggle/Field `grid4` into distinct rows — Toggles in `toggleRow` (horizontal, flex-wrap) and Fields in their own `grid4` blocks. This removes the visual height mismatch that appeared when a horizontal Toggle (track + label, ~24 px tall) and a vertical Field (label above box, ~30 px tall) shared the same grid row.
- **v3 SettingsPanel — API key fields uniform width** — Each `.apiRow` is an independent CSS grid instance; with `1fr auto` the `auto` description column varied per row (shorter text → wider input). Changed to `2fr 1fr` so both the key input (⅔) and description (⅓) use fixed fractions of the available space, making every key field exactly the same width. Removed the `max-width: 220px` cap from `.apiUnlocks` (now constrained by the `1fr` column) and added explicit `text-align: left`.

---

## [2.14.31] - 2026-05-14

### Fixed
- **v3 SettingsPanel — responsive layout for 7" kiosk (800×480)** — Two issues were visible at the Raspberry Pi 7" touchscreen resolution:
  - **Sticky header opacity**: The header used `background-color: var(--c-surface)` which resolves to `rgba(…, 0.85)` (15% transparent). When the user scrolls, section content bled through the semi-transparent header. Changed to `var(--c-bg)` (always fully opaque) so scrolled content is fully covered.
  - **Compact header padding**: At 800×480 the header's default 14 px vertical padding consumes precious space. Added a `@media (max-height: 520px)` rule that reduces vertical padding to 8 px.
  - **"Carte · sombre" label wrapping**: In the AFFICHAGE `grid4` the "Carte · sombre" seg label wrapped to two lines at 800 px cell widths, and the stretch alignment of the grid caused the segmented control track to sit lower than its neighbours. Fixed with `white-space: nowrap; overflow: hidden; text-overflow: ellipsis` on `.segLabel` and `align-items: start` on `.grid4`.

---

## [2.14.30] - 2026-05-14

### Fixed
- **v3 DebugPanel — responsive layout for 7" kiosk (800×480)** — Several layout issues appeared when viewing the v3 Debug panel at the Raspberry Pi 7" touchscreen resolution:
  - **Zoom cap**: The panel-boost zoom (1.15–1.32×) applied to a `position: fixed; inset: 0` overlay compresses the effective viewport, pushing rail chips out of view. Capped at `zoom: 1` when `max-height ≤ 520 px` (the kiosk detection threshold).
  - **Header — icon-only buttons**: Action buttons ("Refresh", "Export CSV", "Check update") showed icon + text label at 800 px, consuming ~220 px of header width and causing the header row to overflow. At `max-height ≤ 520 px`, the text labels are now hidden (`display: none`) via `.actionLabel`; button padding tightened. The `title` attribute on each button preserves accessibility.
  - **Rail chips — compact size**: The 96 px rail and 10 px chip padding were too large at 800 × 480. Under the compact breakpoint the rail narrows to 76 px, chips use tighter padding (7 px 2 px), and icon/label sizes are reduced (18 px / 8 px) so all 5 tabs fit without vertical overflow.
  - **gridTwo wrapping on VERSION**: `@container (min-width: 800px)` split the KV grid into two columns at the kiosk width, halving each column to ~328 px. Long values like "pi-weather-station v2.14.27 · 7de9b57" then wrapped on every hyphen — five-line VERSION rows. Replaced the container query (and the `container-type: inline-size` it required on `.bucket`) with `@media (min-width: 1080px)` — the kiosk stays single-column, standard desktop displays get the two-column layout.
  - **kvValue hyphen-wrapping**: CSS's default word-break treats hyphens as break opportunities, so "pi-weather-station" was three lines. Added `white-space: nowrap; overflow: hidden; text-overflow: ellipsis` to `.kvValue`.
  - **RÉSEAU URLs wrapping to 3 lines**: `container-type: inline-size` on `.bucket` triggers a Chrome layout bug where block children cannot stretch to the parent's width (their intrinsic inline size resolves to ~0). Both `width: 100%` and `display: flex → block` rewrites on `.netList`/`.netUrl` were ineffective while the containment was in place. Removing `container-type` and switching to viewport media queries fixed the rendering immediately.
  - **gridQuota columns**: Quota grid now uses `@media (min-width: 700px)` for 3-col and `@media (min-width: 1400px)` for 4-col, replacing the `@container` rules that depended on the removed containment.
  - **Pane padding**: Reduced content-pane padding under the compact breakpoint (10 px top, 12 px sides, 16 px bottom) to free more usable area for bucket content.

---

## [2.14.29] - 2026-05-15

### Changed
- **HourlyChart + DailyChart — raw HTTP error no longer shown to user** — "Request failed with status code 429" (and similar axios messages) were displayed verbatim below the translated error label, exposing HTTP internals to kiosk users. The translated label ("Impossible d'obtenir les prévisions sur 24 heures" / daily equivalent) is sufficient for the user; detailed diagnostics remain available in the Debug panel.

---

## [2.14.28] - 2026-05-15

### Fixed
- **v3 ChartTabs — hourly chart Y-axis truncated at fontSize=L** — HourlyChart's wrapper div ships a legacy `width: 255px; height: 115px` from the v2 WeatherInfo panel. In v3's ChartTabs the slab is wider (~276 px usable) and the rail applies `zoom: 1.15` at fontSize=L, so Chart.js's layout math underestimated available space and truncated the right Y-axis labels ("60%" appeared as "6"). A `.chartArea > div` override in ChartTabs/styles.css forces the chart wrapper to `width: 100%; height: 100%` so Chart.js measures the real container and allocates proper axis padding at every font size. v2's WeatherInfo layout is unaffected (the rule is scoped to ChartTabs).

---

## [2.14.27] - 2026-05-15

### Fixed
- **v3 AiSummaryInline maximize broken on LayoutPi (7" Pi)** — `.slabMaximized` does `position: absolute; inset: 12px` to fill the rail when maximized, but LayoutPi's `.rail` was a plain CSS-grid item with no positioning, so the slab pinned to `.layout` (or the viewport) instead. Result on the 7" kiosk: the maximize button didn't visibly do anything — the slab stayed in its flex slot with an inset relative to the wrong ancestor, the background didn't cover the rail's other items, and the body text read through to map labels in light mode. LayoutDesktop already had `position: absolute` on its rail so the bug was specific to LayoutPi. Adding `position: relative` to `.rail` fixes the pinning. Additionally, when entering maximize mode the rail is now scrolled to top — without this, if the user had scrolled down to read the collapsed summary, the maximized slab (correctly positioned at the rail's content origin) sat above the visible viewport and required a manual scroll-up to see.

---

## [2.10.2] - 2026-04-27

### Fixed
- **API key fields visible on remote (read-only) with the same amber notice** — same UX gap as Advanced settings before v2.10.1: API keys, Anthropic key, and custom coordinates were hidden entirely on remote, leaving users wondering where they went. Show them everywhere; on remote, render API keys as a coloured "Configured" / "Not configured" status (the actual key string is never sent to remote clients — server-side masking continues to return booleans), render coordinates as a plain read-only text value, and show an amber notice at the top of the section pointing to the SSH-tunnel workflow. The localhostOnly write boundary on `PATCH /setting`, `PUT /settings`, etc. is preserved unchanged.

---

## [2.10.3] - 2026-04-27

### Fixed
- **Pre-flight check no longer trips on harmless untracked files** — the in-app updater's `local-changes` check used `git status --porcelain` to detect anything that would conflict with `git pull --ff-only`. That command also lists untracked files (with `??` prefix), which `git pull --ff-only` doesn't actually touch — they live outside git's view entirely. Result: harmless backups like `settings.json.bak` blocked the updater with a misleading "uncommitted changes" message. Add `--untracked-files=no` so only real conflicts (modified, staged, deleted, renamed files) trigger the rejection.

---

## [2.14.26] - 2026-05-15

### Changed
- **v3 DebugPanel — "Install update…" button and `needsManualUpgrade` notice translated** — surfaced from the About bucket's Update check section only when an update is available, the install CTA was rendered in English in every locale. Now reads `Installer la mise à jour…` (FR) / `Instalar actualización…` (ES). The fallback "This install is too old for the in-app updater. Run `bash deploy/install.sh` on the device to upgrade." message (shown when `needsManualUpgrade` is set, e.g. pre-v2.4.1 installs) is also fully localised in FR + ES around the unchanged shell-command code block.

---

## [2.14.25] - 2026-05-15

### Changed
- **v3 DebugPanel — more user-facing labels translated in Server bucket** — four remaining English strings localised in FR/ES:
  - `POWER OK` tag in the Power status row → `ALIMENTATION OK` / `ALIMENTACIÓN OK`
  - `avg` suffix in the response-times rows + radar compression stats → `moy` / `prom`
  - `frames` in the radar compression stats → `trames` / `tramas`
  - `Export report` button → `Exporter rapport` / `Exportar informe` (plus the success message `Exported` → `Exporté` / `Exportado`)
- `PowerStatusRow` and `RadarCompressionRow` now receive `lang` as a prop so they can localise their own chrome. `ms` (milliseconds) and `req` (requests) intentionally stay English — universal IT abbreviations.

---

## [2.14.24] - 2026-05-15

### Changed
- **v3 DebugPanel — selective KV-key translation for the user-facing labels** — most KV keys (uptime / rss / heap used / cpu temp / fan rpm / commit / hostname / hardware / os / init / DEBUG / ALLOW_REMOTE / local sha / latest sha / page load / fps / js heap / screen / lat / lon / zoom / aqhi / etc.) stay English on purpose — they're shared technical vocabulary developers use across locales. But a handful of more user-facing labels were translated: `name` (nom / nombre), `version` (versión), `branch` (branche / rama), `license` (licence / licencia), `latest ver` (dernière ver / última ver), `available` (disponible / disponible), `hits` / `misses` / `hit rate` / `entries` in the Cache stats block, and the `Internet: ONLINE / OFFLINE` status (EN LIGNE / EN LÍNEA, HORS LIGNE / DESCONECTADO). The `v3-ambient (preview)` UI flavour string also now reads `aperçu` / `vista previa` in FR / ES.

---

## [2.14.23] - 2026-05-15

### Added
- **v3 SettingsPanel — full Spanish translations** — the panel previously used a two-locale ternary pattern (`lang === "fr" ? "FR" : "EN"`) for ~50 strings, so Spanish users saw English text everywhere except for the few rows that already had explicit ES values (font size segment, tier badges, etc.). Added a shared `lbl(lang, en, fr, es)` helper at the top of the file (same convention DebugPanel uses), then converted every two-locale ternary to three-locale via `lbl(...)`. 49 conversions across Local preferences, API keys, Advanced (Display/AI/Sleep/Diagnostic), Preview, and the RemoteNotice. Spanish translations were drawn from the i18n glossary in `docs/localization-glossary.md` and are pending native-speaker validation (the glossary's `☐` cells will be flipped to `☑` as rows are confirmed).

---

## [2.14.22] - 2026-05-14

### Added
- **v3 SettingsPanel — full Phase 8b port of the Advanced subsections** — closes the "Phase 8b — Full port of the remaining advanced settings" placeholder that lived under the Sleep subsection since 2.14.18. Two new subsections inside the Advanced disclosure, sitting before Sleep:
  - **Affichage / Display** — `lightModeStyle` (Mapbox light style: `light-v10` / `light-v11` / `streets-v12`), `darkModeStyle` (`dark-v10` / `dark-v11`), `radarOpacityLight` slider (0.05–1 in 0.05 steps, % display), `radarOpacityDark` slider (same shape). Wired to the existing `saveAdvancedDisplayFlag` + `setRadarOpacityLightLive` / `setRadarOpacityDarkLive` context helpers.
  - **IA · analyse radar / AI · radar analysis** — four toggles: `radarAnalysisEnabled`, `extendedRadarRadius` (saves under JSON key `extendedRadius`), `showSamplingPoints`, `calmDayFastPath`. Each carries a short FR/EN/ES `sub` explaining the impact. Wired to `saveAdvancedAiFlag`.

### Changed
- **BrightnessSlider generalised into RangeSlider** — same JSX + CSS, now accepts `format` (callback) and arbitrary `min/max/step` so the new radar-opacity sliders can share the implementation. `BrightnessSlider` retained as a thin alias for the existing call site readability.
- **Removed the Phase 8b note** — the placeholder explaining "the rest will land later" is no longer truthful now that Display + AI are in. The advanced section reads cleaner without it.

---

## [2.14.21] - 2026-05-14

### Changed
- **v3 SettingsPanel — API key tier badges localised** — the `REQUIRED` / `OPTIONAL` sub-labels under each provider name now follow the active language: `REQUIS` / `OPTIONNEL` (FR), `REQUERIDO` / `OPCIONAL` (ES). Fall-through preserves the raw tier string for any future custom values.
- **v3 SettingsPanel — "NEW · Direction C" badge removed from the Sleep subsection** — the marker was a Phase-5 dev-time tag pointing reviewers at "this is the newly-ported section". Since the section is now stable + shipped, the marker just added noise next to the section title. Sleep stands on its own.

### Removed
- **v3 SettingsPanel — Copier button removed from the Latitude field** — the button was a port hangover from the Debug panel's Current-Position row (where it makes sense as a one-tap diagnostic copy). In Settings the value is already user-editable, so copying it to clipboard was redundant. Debug keeps its inline copy affordance untouched.
- **v3 SettingsPanel — "lock" glyph next to section numbers 2/3/4 removed** — the panel used `⚿` (U+269F) as a "Local only" cue, but the Geist/Rubik font stack doesn't carry that codepoint so the browser fell back to a tofu rectangle next to the section numbers. The same information is now communicated by the green "MODIFIABLE" pill on section 2 (sections 3/4 are implicitly local-only via the same write-path), so the glyph was pure noise. `lockIcon` prop is dropped from both `SectionHeader` and `DisclosureHeader`.

---

## [2.14.20] - 2026-05-14

### Fixed
- **v3 DebugPanel — service-call pills correctly coloured by HTTP code** — the recent-service-calls table coloured pills by comparing `info?.status === "ok"`, but the server stores the numeric HTTP code (200 / 503 / etc.), not a string. So every successful 200 fell through to the `err` branch and rendered red regardless of outcome. Replaced with a `httpStatusKind(status)` helper: 2xx → ok (green), 4xx → warn (orange), 5xx → err (red), anything else → neutral.
- **v3 DebugPanel — "Statut fournisseurs" (was "Status fournisseurs")** — corrected the FR section title; "status" is an anglicism, "statut" is the standard French noun.

### Changed
- **v3 DebugPanel — more strings localised**:
  - `TRUE` / `FALSE` boolean tags → `VRAI` / `FAUX` (FR), `VERDADERO` / `FALSO` (ES) on the `DEBUG` and `ALLOW_REMOTE` rows
  - Atlassian Statuspage indicators (`NONE` / `MINOR` / `MAJOR` / `CRITICAL` / `MAINTENANCE`) → FR/ES equivalents (`AUCUN` / `MINEUR` / `MAJEUR` / `CRITIQUE` / `MAINTENANCE`, and ES equivalents)
  - `UP-TO-DATE` / `YES` in the update-check row → `À JOUR` / `OUI` and `AL DÍA` / `SÍ`
  - `BLOCKED` security-events tag → `BLOQUÉ` / `BLOQUEADO`
  - `last fetch:` and all "empty state" placeholders (`No remote clients tracked yet.`, `No security events.`, `No provider status available.`, `No service activity yet.`, `No quota data tracked yet.`, `Cache is empty.`, `No radar snapshots yet.`, `No logs to show.`) localised in FR + ES
  - Vulnerability scan notice body text localised in FR + ES

---

## [2.14.19] - 2026-05-14

### Fixed
- **v3 DebugPanel — content no longer overflows the viewport at boosted zoom** — 2.14.18's panel font boost (1.32× at L) made `.kvKey min-width: 110 px` effective ~145 px, padding short labels out and pushing the "About this build" right column off-screen. Reduced `min-width` to 80 px (tight on the longest realistic localised key) and tightened the `gridTwo` column gap from 24 → 12 px. Added a container-query fallback that drops `gridTwo` to single column under 360 px bucket width, so dense buckets stay readable when stacked two-up at narrow desktop widths.
- **v3 SettingsPanel — Save button always fires when clicked** — the button's `disabled` attribute used to gate on `isDirty` (no edits → no save). Users reported "no visual feedback" on click after the panel font boost made the button look the same in both states. Now the button stays enabled whenever a save is possible (local mode + saveSettingsToJson available + not already in-flight). A no-op save still flashes "✓ Saved" so the user knows the click registered; server-side the save is idempotent.
- **v3 DebugPanel — section titles + bucket labels translated** — user reported a French-mode panel mixing FR overlay chrome with EN bucket content. Localised the five bucket labels (`Server` → `Serveur`, `About` → `À propos`, etc.) and the dozen most-visible section titles (`Server config`, `Network`, `Update check`, `Vulnerability scan`, etc.) into FR/ES alongside EN. KV row keys (uptime, rss, heap used, etc.) stay English on purpose — they're shared technical vocabulary and translating them would noise up the dense table without helping readers.

---

## [2.14.18] - 2026-05-14

### Changed
- **v3 SettingsPanel + DebugPanel — baseline font size bumped by ~15 %** — user feedback after 2.14.17: "the current Large should be the new Small". The panels house dense forms with 8–11 px labels which read as too small at kiosk distance even at the L step. Added `PANEL_FONT_ZOOM_BOOST = 1.15` multiplier in `src/ui/fontSize.js` and a new `resolvePanelFontSizeZoom()` resolver; SettingsPanel and DebugPanel now use it. Net effect: panel S(0.85)×1.15 ≈ main M, panel M(1.0)×1.15 = main L, panel L(1.15)×1.15 ≈ 1.32. The main UI (HeroBand, rail, slabs) stays on the original scale via the standard `resolveFontSizeZoom`.
- **v3 SettingsPanel — API key inputs styled like the Lat/Lon fields** — the API key text inputs used `var(--c-bg)` (slab background) which made them visually flat against the slab and easy to miss as editable. Switched to `var(--c-accent-soft)` (same fill as the `.fieldBox` wrapper on Lat/Lon), with a `var(--c-surface)` focus state. Now reads as a clearly interactive row at a glance.

### Added
- **v3 SettingsPanel — Brightness slider** — previously rendered as a read-only Field that just showed the current percentage with no way to change it. Replaced with a `<input type="range">` wired to `setBrightnessLive` (debounced server POST already in AppContext). Min comes from `brightnessMinPercent` (server-reported floor), max is 100, step 1. Thumb + track use the accent token. Slider sits in a `.brightnessRow` styled like the Lat/Lon fieldBox so the visual family stays consistent.

---

## [2.14.17] - 2026-05-14

### Fixed
- **v3 SettingsPanel + DebugPanel now scale with the text-size preference** — the S/M/L choice in Settings drove the rail and HeroBand zoom via `--c-font-scale`, but the SettingsPanel and DebugPanel overlays render as siblings of `<AmbientLayers>` in the React tree, so they're outside `.ambientRoot` and never saw the cascaded CSS variable. Result: changing text size did nothing inside the two overlays where the dense forms benefit most from it. Extracted the `FONT_SIZE_ZOOM` map into a shared `src/ui/fontSize.js`, then applied `zoom: resolveFontSizeZoom(fontSize)` as inline style on both overlays so they scale consistently with the rest of the v3 UI.

### Changed
- **v3 SettingsPanel — text-size labels now follow the active language** — the segmented control showed `S / M / L` regardless of locale. EN keeps `S / M / L` (universal clothing-style sizing), FR and ES switch to `P / M / G` (Petit/Moyen/Grand · Pequeño/Mediano/Grande). Section label also translated: "Taille texte" (FR) / "Tamaño texto" (ES) / "Font size" (EN).

---

## [2.14.16] - 2026-05-14

### Changed
- **Temperature unit "badge" repositioned to the top of the digit (MétéoMédia / TWN style)** — the previous baseline alignment dropped the small `°C` to the bottom-right corner of the big number, where it read as orphaned and easy to miss. Switched to `align-items: flex-start` on `.tempBlock` so the unit's top edge hugs the digit's top edge — same convention MétéoMédia and other weather brands use. Unit font also nudged up from ~33 % of the digit size to ~38 % (24 → 28 px on default breakpoint, 28 → 34 px on the wide-display breakpoint, 22 → 22 px on HeroCompact) so it carries enough presence at kiosk distance. Applied to both `HeroBand` (LayoutDesktop) and `HeroCompact` (LayoutPi) for parity.

---

## [2.14.15] - 2026-05-14

### Changed
- **Map controls reorganisation** — three small layout polishes now that the v3 bottom dock has plenty of room for additional toggles:
  - **Direction-arrows toggle** moved from a Leaflet imperative control at the map's top-left (next to the zoom +/-) into the bottom dock as a regular `ControlButtons` entry. Same `radarAnalysisEnabled` gate. Uses the Iconify `material-symbols/near-me-outline` icon (vs the previous unicode ↗ glyph rendered inline in the Leaflet anchor). State still lives in `showDirectionArrows` on context — same toggle behaviour, different render site.
  - **Radar-legend visibility toggle** added to the bottom dock too, gated on `radarSource === "rainviewer" && mapTimestamps` (same conditions the legend itself checks). Reads/writes `hideRadarLegend` via the existing `saveHideRadarLegend` context helper. Uses Iconify `carbon/legend`.
  - **Radar legend pinned to the left edge with the same edge-gap as the cards** (`left: var(--c-edge-gap, 16px)` instead of the 70 px clearance for Leaflet zoom that 2.14.12 used). The zoom controls move down to the same anchor (next item), so the 70 px clearance is no longer needed — they no longer compete vertically anyway since legend is at bottom and zoom at top.
  - **Leaflet zoom controls aligned with the cards' top edge** — Leaflet's defaults anchor at `top: 10px / left: 10px`; cards sit at `--c-edge-gap` (16 px). Override `.ambientRoot .leaflet-top.leaflet-left` so both stacks land on the same guide line. v2 layouts unaffected because the scope keeps the override out of their tree.

i18n keys added in EN / FR / ES: `controls.showRadarLegend`, `controls.hideRadarLegend`.

---

## [2.14.14] - 2026-05-14

### Changed
- **v3 map centring — now also accounts for the HeroBand height** — 2.14.13 fixed the horizontal off-centring caused by the right rail, but on LayoutDesktop the HeroBand at top-left still covered the upper portion of the outer 100 km radar analysis circle. Extended the `useRailOffset` hook (renamed to return `{x, y}`) to also measure the HeroBand's rendered height via a stable `[data-ambient-hero]` data attribute added to the HeroBand wrapper in LayoutDesktop. `panWithRailOffset` applies the Y offset by subtracting half the HeroBand height from the projected pixel Y, which pushes the marker visually DOWN past the band. LayoutPi stacks the hero info inside the rail (no top-left coverage) and so doesn't need a Y offset — `[data-ambient-hero]` is absent on Pi, the measurement returns 0, and behaviour matches 2.14.13. v2 layouts are still unaffected.

---

## [2.14.13] - 2026-05-14

### Changed
- **v3 map centring — marker now sits at the visual centre of the visible area, not the rail-overlapped one** — Leaflet's stock centring puts the marker at viewport-centre, but in v3 ambient layouts the right rail covers the right 320–360 px of the map. So a geographically-centred marker ended up visually north-east. Added a `panWithRailOffset` helper that projects the marker latLng to pixel coords, shifts the pixel point right by half the rail width, then unprojects — Leaflet centres on the shifted point and the marker lands at the visual middle of the non-rail area. Wired into `PanHandler` (covers map-click navigation + every `setPanToCoords` consumer), plus a new `InitialOffsetCentering` effect that re-centres on initial mount (MapContainer's `center` prop is only honoured once and ignored thereafter), plus `RailOffsetTracker` that re-pans whenever the rail collapses or expands. v2 layouts and v3 layouts in collapsed-rail mode get `railOffsetX = 0` and fall through to the stock Leaflet behaviour, so nothing changes for them. Future full-screen-radar mode (Phase 11) gets the same automatic 0-offset behaviour.

---

## [2.14.12] - 2026-05-14

### Fixed
- **Radar legend moved to bottom-LEFT in ambient mode** — 2.14.11's reset.css rule never matched because `.radar-legend` is CSS-Modules-hashed in the DOM while reset.css uses literal unhashed selectors. The legend stayed pinned bottom-right, behind the AI Summary slab. Moved the rule into `WeatherMap/styles.css` using the `:global(.ambientRoot)` escape hatch so the hashing aligns, and repositioned to `left: 70px; right: auto` — clears the Leaflet zoom buttons' column and stays well left of the rail regardless of font-scale or screen size.

---

## [2.14.11] - 2026-05-14

### Changed
- **Dashed radar circles in nightRed mode now use the dominant red** — 2.14.9 picked `#8c5a5a` (muted brick grey) for calm-tier rings, hoping that staying subdued would keep them out of "alert" territory. User preferred matching the same red family as the rest of the night-red UI, so switched to `#c04848` (the `nightRed.text` token). Risk-tier rings (yellow / orange / red overlays) intentionally stay louder since they're alert signals.
- **UpdateModal — nightRed palette overrides** — the in-app updater modal hardcoded dark-blue / green / amber tones (`#2a2a2a` container, `#1d4ed8` update button, `#3a2a14`/`#f59e0b` service-file warning, `#7dd3a8` command-block text). Felt visually disconnected when the rest of the UI was night-red. Added a `containerNightRed` class applied alongside `containerDark` when `useTimeOfDay() === "nightRed"`. Overrides only the visually-loud elements (container fill, cmd-section terminal, amber notice, update button) — the dark baseline still drives the smaller touches. Colours hardcoded to mirror the `nightRed.*` tokens from `tokens.js` because the modal sits as a sibling of `<AmbientLayers>` in the React tree and so can't pick up the `.ambientRoot` CSS variables.

### Fixed
- **Radar precipitation legend was hidden behind the v3 right rail** — the legend is positioned `bottom-right` of the map, which in v3 layouts is exactly where the right rail sits. Added an `.ambientRoot .radar-legend` rule that shifts the legend left by `rail-width + edge-gap` so it lands just left of the rail's outer border. v2 layouts don't define the CSS variables, so the legend stays at its original `right: 10px` for them.

---

## [2.14.10] - 2026-05-14

### Fixed
- **v3 nightRed mode — Leaflet zoom controls actually tint now** — 2.14.9 added `.ambientRoot .leaflet-bar a` rules but Leaflet's stylesheet (loaded from unpkg.com) ships rules that effectively pin `background-color: #fff` and `color: #000` plus a `text-shadow` that creates a halo around the +/- glyphs. Beat them with matching specificity + `!important` on the colour rules, kill the text-shadow, and cover the `:link / :visited / :hover / :focus / .leaflet-touch` states the Leaflet base styles target. Same treatment for the attribution strip.
- **v3 nightRed mode — Chart.js axes and title** — Chart.js draws on canvas so CSS variables can't reach it; the title (`Temp. 24 heures / Précipitations`) and axis ticks (`10 C / 5 C / 0 C` on the left, `1% / 0% / -1%` on the right, `22 / 01 / 04 …` on the X axis) remained near-white in nightRed mode. Extended the `fontColor()` helper with a `nightRed` flag returning `rgba(192, 72, 72, 0.85)` (matches the `nightRed.text` palette token), and threaded `useTimeOfDay() === "nightRed"` from both `HourlyChart` and `DailyChart` into their respective `buildChartOptions` calls so every text element on the chart picks up the palette.
- **Custom "↗" arrow control — active-state colour palette-aware** — the v3 imperative Leaflet control hardcoded `#2563eb` / `#fff` for its toggled-on state. Replaced with `var(--c-accent, #2563eb)` / `var(--c-bg, #fff)` (inline style CSS-var resolution Chromium does natively); ambientRoot descendants pick up the active palette, v2 layouts fall through to the original blue via the var() default.

---

## [2.14.9] - 2026-05-14

### Changed
- **v3 nightRed mode — dashed radar circles, radar legend, and Leaflet built-in controls now follow the palette** — the calm-tier rings rendered with a desaturated warm grey (`#a8a097`) in dark mode, but nightRed (sleep-stage-1 long-wavelength preference) still got the same grey — visually disconnected from the red-tinted slabs around them. Added a `nightRed` branch in `buildRingLayers` that picks a muted brick (`#8c5a5a`) for calm rings; the bright yellow/orange/red risk overlays intentionally stay loud regardless of palette since they're alert signals. The radar legend's text colour now reads from `var(--c-text)` with a fallback to the original near-white, so it picks up the active palette automatically in ambient layouts (v2 layouts keep the original grey via the fallback). Leaflet's zoom buttons + attribution strip + custom anchor controls were also tinted via global rules scoped to `.ambientRoot`, using `var(--c-surface) / var(--c-text)` so they auto-adapt to whichever palette is active. v2 layouts are untouched because the scope keeps the overrides out of their tree.

---

## [2.14.8] - 2026-05-14

### Fixed
- **v3 AiSummaryInline — maximize mode now fully opaque** — `--c-surfaceHybrid` (96 %) from 2.14.7 wasn't enough: the residual 4 % transparency was still picking up white-sky / yellow-rain / dark-water patches from the map in light mode, making the AI text's contrast inconsistent line by line. Switched to `--c-bg` (the only palette token guaranteed 100 % opaque on every mode). The backdrop blur stays as a safety net.

---

## [2.14.7] - 2026-05-14

### Changed
- **v3 AiSummaryInline — slab opacity bumped to `--c-surfaceHybrid` in maximize mode** — the rest-state fill (`--c-surface`, ~85 % opacity) lets the radar bleed through the slab, which is the right look when the slab floats above the map. In maximize mode the slab covers MetricsGrid + ChartTabs, not the map, so the underlying tiles read as visual noise behind the AI text. Reuse the `--c-surfaceHybrid` token (~96 %, originally introduced for the severe-alert hybrid mode) plus a 6 px backdrop blur — cleans up whatever residual transparency remains so the prose reads on a uniform, calm backdrop.
- **v3 AiSummaryInline — slab grows to fit 3 paragraphs when rail has the space** — the 2.14.2 `max-height: 360 px` cap sat there as a guard against "AI slab dominating the rail on tall displays", but in practice it truncated the 3rd paragraph (the `Analyse radar` block, typically the longest) on common layouts where the rail offered more than 360 px to the slab — 1280×800 Macs being the obvious case. With `flex: 1 1 0` the slab already naturally claims all remaining rail space without being able to overflow, so the cap was pure footgun. Removed. Min-height floor (160 px) preserved as a guard against very crowded rails.

---

## [2.14.6] - 2026-05-14

### Fixed
- **Weather cache no longer serves stale-shape responses across upgrades** — `proxyCtrl.js` persists the in-memory cache to `weather-cache.json` (loaded on startup, saved every 5 min). On the 2.14.4 → 2.14.5 upgrade — which extended the Tomorrow.io daily field list with `temperatureMax` / `temperatureMin` / `weatherCodeMax` / `precipitationProbabilityMax` for the v3 5-day column strip — the disk cache held entries built against the OLD 4-field list and kept serving them after the restart. The v3 React state was populated with the obsolete shape on first fetch and never refreshed (daily polling cadence is 24 h), so the strip rendered with missing icons and identical max/min temperatures. Fix: include an 8-char SHA1 of the requested field list in every cache key (`daily:abc12345:45.5017:-73.5673` instead of `daily:45.5017:-73.5673`). When the field list changes between releases, the new hash mismatches all legacy keys → cache miss → fresh fetch → new shape. `loadCacheFromDisk` also explicitly skips pre-2.14.6 entries (3-part keys) so the on-disk file self-cleans on first startup after upgrade.
- **Browser cache of API JSON cleared at the source** — Chromium can hold onto API responses for hours when the server doesn't send `Cache-Control` (heuristic max-age based on `Last-Modified`). This masked the cache-shape bug above and made debugging painful — `curl` returned fresh fields while the kiosk's `axios` call inside AppContext still got the cached stale shape. Added an Express middleware that emits `Cache-Control: no-store` on every `/api/*` response except `/api/tiles/*` (tiles are content-addressable and benefit from aggressive caching). Future upgrades that change response shape are automatically picked up on the next reload.

---

## [2.14.5] - 2026-05-13

### Fixed
- **v3 DailyForecastColumns — second pass on the missing icons** — 2.14.4's container shape fix (block-level, `font-size`-driven, mirroring HeroCompact) didn't move the needle for the user. Two changes that should: explicit `width={30} height={30}` props on `<InlineIcon>` so the SVG sizes off pixels rather than the 1em-relative font-size cascade, and switched the colour token from `var(--c-accent)` to `var(--c-text)` — the active palette's accent can sit close to the surface fill on some dark-mode combinations, and `--c-text` is the guaranteed-contrast token. The placeholder when the icon is falsy now shows `code N` (the numeric Tomorrow.io code) instead of just `—`, so a future debug round can distinguish "data not arriving" from "data arrived but icon not rendering" at a glance.

---

## [2.14.4] - 2026-05-13

### Fixed
- **v3 DailyForecastColumns — weather icons now render** — the column strip was correctly receiving `weatherCodeMax` from the server (curl-confirmed against `/api/weather/daily`), `parseWeatherCode` returned the expected `{icon, descKey}` object, but the icon never appeared. Root cause: the `.iconRow` CSS shipped in 2.14.2 was a `display: flex; height: 32px` container with `font-size: 28px`, and Iconify's `InlineIcon` was getting starved of vertical room by the parent flex computation. Switched to the same context HeroCompact uses successfully — block-level `font-size: 30px`, `line-height: 1`, no flex on the parent. SVG renders as expected at all five columns.

---

## [2.14.3] - 2026-05-13

### Changed
- **v3 AiSummaryInline — chevron removed, header simplified** — once the dedicated maximize button shipped (2.14.2), the expand/collapse chevron added a second toggle for a behaviour nobody asked for: hiding the AI body inside the slab. The summary body now always renders when the slab is mounted; users hide the slab entirely by collapsing the right rail at the layout level. Header layout cleaned up: title on the left, single action button (maximize / restore) on the right.
- **v3 ChartTabs — segmented control style** — separate bordered pills (2.14.2) read as two independent buttons rather than a "pick one of two views" selector. Switched to the platform-standard segmented-control idiom: a single bordered container wraps both options, the active option is filled with the accent token, the inactive is transparent inside the container with a soft-accent hover state. The unified outer outline makes the relationship between the two halves immediately legible.

### Fixed
- **v3 DailyForecastColumns — tolerant field lookup** — the 2.14.2 component read `temperatureMax` / `temperatureMin` / `weatherCodeMax` / `precipitationProbabilityMax` directly. If the server is still serving a cached pre-2.14.2 daily response (the daily cache TTL is 6 h), those fields are missing and the strip shows "—" everywhere except the day labels. Added fallbacks: temp falls through to `temperatureApparentMax`/`Min` then to plain `temperature` (avg used as both high and low when no spread is available), weather code falls through to `weatherCodeFullDay` / `weatherCodeDay` / plain `weatherCode`, precip probability falls through to plain `precipitationProbability`. The strip now renders something useful regardless of which payload shape the server hands it.

---

## [2.14.2] - 2026-05-13

### Changed
- **v3 ChartTabs — tabs now read as buttons** — the "24 hours" / "5 days" pair previously rendered as 11 px UPPERCASE-letter-spaced labels on a transparent background, distinguishable only by colour shift. Users read them as a section header and missed the interaction entirely. Switched to full pill buttons: bordered, background-filled, equal-width, 12 px non-uppercase text, accent fill on the active tab, hover/focus states with brightness and outline. A separator line below the tab strip gives the chart area a clear visual home.
- **v3 5-day forecast switched from Chart.js line to a column strip** — new `DailyForecastColumns` component replaces the v2 `DailyChart` line graph for the "5 days" tab inside `ChartTabs`. Each column shows the day abbreviation, weather icon (via `parseWeatherCode` + Iconify wi/* set), high temp (bold), low temp (dim), and precipitation % when ≥ 30 %. Matches the Claude Design "Next 5 days" mockup. The hourly tab still uses the Chart.js line — a temperature curve over 24 h is the right shape for that range. Server-side `/api/weather/daily` field list expanded to include `temperatureMax` / `temperatureMin` / `weatherCodeMax` / `precipitationProbabilityMax`; Tomorrow.io returns all of them in the same call, so this is a payload size bump only — no extra API cost. v2 DailyChart stays in the bundle for v2 layouts.

### Added
- **v3 AiSummaryInline — maximize / restore button** — the chevron alone only toggled the body's visibility, with no equivalent of v2's "expand into the panel" behaviour that let the user give long radar paragraphs more room to breathe. Added a dedicated maximize button in the slab header (Iconify `carbon/maximize` / `carbon/minimize`). Tap to promote the slab to `position: absolute` over the rail at z-index 5 — the body claims the entire rail height minus the header. Tap again to restore to flex flow. The button is hidden when the body is collapsed (nothing to maximize) and shows an `aria-pressed` state when active. Header structure refactored: the title row is now a separate `.header` wrapper containing the toggle + a `.headerActions` group with the maximize and chevron buttons side-by-side, each with their own `:focus-visible` outline and hover state.

---

## [2.14.1] - 2026-05-13

### Fixed
- **In-app updater silent about the 2.14.0 release** — `updateChecker.js` only flags an update as available when there's at least one commit matching the conventional-commits filter (`feat:` / `fix:` / `perf:` / `chore(deps):`). The 2.14.0 commit used a `release:` prefix and the subsequent cleanup used plain `chore:`, neither of which the filter recognised — so `commits` came back empty and `updateAvailable` stayed `false`, even though `localSha !== latestSha`. The kiosk reported "up to date" while sitting two commits behind a tagged release. Add `release` to the recognised set and log the precedent inline. Same trap as the `chore(deps):` addition from the May 2026 Dependabot incident. Client-side: new `update.release` i18n key (EN/FR/ES) and a violet `.badgeRelease` style so release commits read distinctly in the UpdateModal.

---

## [2.14.0] - 2026-05-13

### Changed
- **v3 "Ambient" interface promoted from experimental to opt-in preview** — the Direction C / Ambient Layers UI (Phases 0 through 9b) is now reachable by every user without `DEBUG=true` on the service. Removed the debug gate around the toggle in `AdvancedSettings`; relabelled the section from "Experimental" to "Preview" with clearer messaging that v3 is a full rebuild covering the dashboard, settings, and debug panels and that v2 remains the production default. Internal settings key stays `experimentalUiC` so existing `settings.json` files don't need migration. v3 SettingsPanel mirrors the same relabel ("Aperçu" / "Preview" section). i18n keys renamed (`experimentalGroup`/`experimentalUiC`/`experimentalUiCHint` → `previewGroup`/`ambientPreview`/`ambientPreviewHint`) in EN / FR / ES.

### Added
- **Bug-report breadcrumb in Debug → About** — `ui: v3-ambient (preview)` row so reports gathered during the coexistence window unambiguously identify which front-end was active. v2 Debug doesn't have an About card; absence of the row implicitly identifies v2.

### Fixed
- **AI summary slab in v3 — multiple paragraph rendering issues fixed in one pass**: body scroll cap was unreachable (replaced with flex-based sizing — slab claims remaining rail space, body fills inside, scrollbar always inside the visible viewport); paragraph split too strict (Claude occasionally emits single newlines, switched to `split(/\n+/).filter(Boolean)` in v2 + v3); paragraph spacing invisible (bumped to 16 px gap, prefixed `.body .text` to escape the `.ambientRoot p { margin: 0 }` reset in v3); scrollbar widened from 6 → 8 px and recoloured for visibility.
- **Weather data never refreshed in v3 layouts** — polling (10 min current / 60 min hourly / 24 h daily) lived in the v2 `WeatherInfo` component which v3 doesn't mount, so once the initial `setMapPosition` fetch fired the data went stale (~5 h in production). Lifted the polling effect into `AppContext`; every layout v2 / v3 alike gets fresh data without depending on a specific component being rendered.
- **Air-quality (IQA / AQHI / AQI) never refreshed in v3 layouts** — same shape as the weather-refresh bug: the v2 `UvAqiBadges` owned the 30 min `/api/air-quality` fetch. v3 read `aqhiInfo` from context but never had it populated. Lifted to AppContext.
- **MetricsGrid AQI tile lost the scale identifier** — three scales reach the client depending on source (`iqa` Quebec, `aqhi` Canada, `epa` US), and the same number means very different things across them. Surface the scale in the unit slot (`5 IQA` / `Bonne`) mirroring how `kph` anchors the wind value.
- **SettingsPanel API keys read-only on localhost** — Phase 8a regression. Restored editable inputs + Save button flow batching all 6 keys + lat/lon through `saveSettingsToJson()`.

### Added
- **Debug panel — install-update CTA in About** — reads live `updateAvailable` from AppContext so the YES tag flips immediately after `Check update`; `Install update…` button closes Debug and opens the UpdateModal. `needsManualUpgrade` swaps the button for a `bash deploy/install.sh` instruction.
- **Debug panel parity with v2 — full port of remaining sections**: Server bucket gets LAN URLs + Internet badge, init manager, power status, radar compression KPI + Export report, recent logs block. Client bucket gets full client KPIs (page load, FPS, JS heap, screen, API resource-timing). Services bucket gets per-service quota tables (hour / day / month + TOTAL, coloured by tier). Storage bucket gets radar AI snapshots (collapsible details, Copy per entry, Export JSON section-level). About bucket gets Dependabot vulnerability scan link. Header gets Export CSV button (reuses v2's `exportDebugCsv` via named export).
- **Debug panel pinned-bucket state persists across reload** — Set serialised to localStorage on every change, validated against current BUCKETS on init.

---

## [Unreleased]

### Added
- **Direction C UI preview — Phase 0 scaffolding** — first PR of the multi-phase rollout that culminates in v3.0.0 (full UI refresh based on Claude Design's Direction C / Ambient Layers package). Adds an `advanced.experimental.uiC` boolean to `settings.json` (default false), threaded through `AppContext` as `experimentalUiC` with the matching `saveAdvancedExperimentalFlag()` helper. When `true`, `App/index.js` renders the new `<AmbientLayers />` component (currently a placeholder card confirming the wrapper is wired) in place of the legacy WeatherMap + InfoPanel grid. The toggle lives in Advanced settings under a new "Experimental" group, **gated by `DEBUG=true`** so production kiosks and remote viewers never see it during the rollout cycle; the group migrates to a dedicated "Expérimental" section in Settings during Phase 8 and becomes visible to all local users at that point. i18n keys `settings.advanced.experimentalGroup` / `experimentalUiC` / `experimentalUiCHint` added in EN / FR / ES. The placeholder uses the warm-grey palette tokens from the Direction C design as a smoke test that the new visual language is reachable. See `docs/ui-direction-c-implementation-plan.md` for the full 11-phase plan.

### Added
- **Minimal test suite for the radar trend pipeline** — first automated tests on the project. `test/radarTrend.test.js` encodes the three live cases that shaped the v2.13 trend overhaul (a band approaching, a band drifting, intensification in place) as regression assertions, plus coverage of `summarizeRingTrend` intensity-weighted tie-breaks and `computeTrendConfidence` scoring. 12 assertions, ~140 ms total. Runs via `npm test` using Node's built-in `node --test` runner — no test framework dependency. Internal helpers exposed via a `__test` export on `radarAnalyzerCtrl` so the public surface stays clean. New `### Tests` section added to `CLAUDE.md` documenting the convention.

### Changed
- **README mentions v2.13 alert features in the layout description** — the screenshot caption block now calls out the leading source badge (`RADAR` / `ECCC` / `NWS`), the optional confidence pill (green / amber / red), tap-to-cycle through multiple gov alerts, the collapsible alert-detail section with the kiosk-safe QR code, and the optional direction-arrow overlay on the map. Debug-panel feature list grew an entry for the new "Radar snapshots" section (last 10 AI-summary radar payloads + per-snapshot Copy + section-level Export JSON + inline failure-reason capture).

---

## [2.13.0] - 2026-05-11

### Fixed
- **Upgrade no longer blocked by stale `client/dist/` files** — second case of the same trap that earlier hit npm lockfiles (k5map, May 2026, v2.2.5 → v2.13.x). After the lockfile auto-discard landed in PR #90, the same user hit it again on `client/dist/bundle.min.js` — the compiled React bundle, also committed to git so Pis don't rebuild. Webpack output (the main bundle + chunked siblings + `bundle.min.js.LICENSE.txt`) gets regenerated on every PR upstream, and if a Pi had once run `npm run prod` locally (e.g. an old `--rebuild-client` install.sh invocation), the local copy drifts from upstream and `git pull --ff-only` refuses with "Your local changes to the following files would be overwritten by merge: client/dist/bundle.min.js". Extended the auto-discard list in both upgrade paths (`POST /api/update` in-app updater + `deploy/install.sh`) to also cover `client/dist`. Same rationale as the lockfile case: nobody hand-edits these files, they're 100 % auto-generated, and the next `git pull` writes the upstream copies back. Targeted `client/dist` as a directory pathspec so all current AND future generated files inside (chunked bundles, LICENSE, etc.) are covered automatically without enumerating each one.

### Changed
- **GovAlertDetail: QR points directly to the alerts table (`#alerttable` anchor)** — previous URL (`/canada_X.html`) dropped the user on a national map and required manual drill-down to their region. Switched to ECCC's home page with the `#alerttable` fragment, which scrolls directly to the alerts table on load. ECCC's site uses IP / browser geolocation to detect the visitor's region, so the alerts shown match where the phone is when the QR is scanned (typically right at the kiosk). Coordinates are NOT appended as URL params — ECCC's static HTML shows no evidence of reading lat/lon from the URL, and emitting the user's exact location to an external destination would leak in logs / referrers (violates our privacy posture). Comment in `SOURCE_LINKS` tracks the URL evolution (`/warnings/...` → `/canada_X.html` → `/index_X.html#alerttable`) so the next maintainer hits the precedent.
- **GovAlertDetail: QR-only footer (no text link)** — the text link alongside the QR was a one-way trap on the kiosk (no keyboard, no browser chrome, no way back) and not much better on desktop (user lands on an upstream page they then have to navigate manually). Maintainer call: ship QR-only. Both audiences scan the code — kiosk users with their phone, desktop users by aiming their phone at the screen or right-click → Save Image As. QR bumped from 80×80 to 96×96 now that it's the sole affordance. Footer collapses to QR + caption ("Scannez pour ouvrir sur votre téléphone"). i18n `govAlertDetail.linkLabel` removed. New rule in `CLAUDE.md`: "External links from the kiosk are kiosk-hostile — use QR codes only, never raw `<a>` elements" — applies to any future feature that wants to point at an external URL.

### Fixed
- **GovAlertDetail: footer (QR + link) always reachable, regardless of body length** — previous attempt bumped the scroll cap from 30vh to 65vh, but the section's outer container had no overall cap, so on tall messages the footer was still pushed below the InfoPanel's visible viewport. User report: "on prend toute la place disponible mais on ne peut pas aller vers le bas". Restructured the inner layout: outer `.container` capped at `calc(100vh - 280px)` (viewport height minus clock + banner + controls + padding + buffer), with `display: flex; flex-direction: column; min-height: 0`. The `.body` becomes `flex: 1` and `overflow: hidden`. The `.scrollArea` drops its own max-height and becomes `flex: 1; min-height: 0; overflow-y: auto` — it grows to fill whatever space remains after the footer. The `.footer` stays `flex-shrink: 0` so it keeps its natural height (the QR can't squish below readability). Net effect: short messages display in their natural height with no scroll; long messages show as many paragraphs as fit, with the footer (QR + link) always pinned to the bottom of the section and always visible. `min-height: 0` on the flex chain is the critical bit — without it, the inner `overflow: auto` is silently ignored because flex children default to `min-height: auto = content height`.

### Added
- **GovAlertDetail: QR code in the footer pointing to the official source page** — clicking the text link in a kiosk-mode browser was a one-way trap: no browser chrome, no Back, no way to return to the kiosk app without a keyboard (user had to Ctrl+F4 to escape, landing on an internal error). QR code in the footer (rendered via `qrcode.react`'s `QRCodeSVG` — 80×80 px, amber on white in light mode, amber on transparent in dark mode, no network needed) gives the kiosk user a phone-first path: scan, read on the personal device, kiosk stays put. The text link stays alongside the QR for users hitting the kiosk via SSH tunnel from a desktop browser where clicking works fine. Caption "Scannez pour ouvrir sur votre téléphone" / "Scan to open on your phone" / "Escanee para abrir en su teléfono".
- **GovAlertDetail: description body now takes the panel's available space when expanded** — previous cap (`clamp(120px, 30vh, 320px)`) created strong pressure to collapse the section right after opening it; the maintainer's intent is the opposite: when the user has chosen to read a gov alert, give them the room. Cap raised to `clamp(180px, 65vh, 560px)`. The weather-info area below the alert still scrolls internally; if it ends up too squeezed, the user collapses the alert detail (the chevron toggle stays visible). New rule documented in `CLAUDE.md` ("Gov-alert detail section — reading-first UX") so future maintainers don't shrink it again without context.

### Fixed
- **GovAlertDetail: external link no longer 404s** — the `/warnings/index_X.html` paths I had hard-coded as the link targets returned 404 on ECCC's current site (the user landed on "Nous ne pouvons pas trouver cette page Web" with no easy way back from a kiosk-mode browser). Verified the breakage with a quick `curl` sweep against the candidate URLs: all `/warnings/*` paths are 404, only the root domains and the `/canada_X.html` national-overview pages return 200. Switched the link targets to `meteo.gc.ca/canada_f.html` and `weather.gc.ca/canada_e.html` — stable landing pages with a clickable map and current warnings highlighted by province. Comment in the `SOURCE_LINKS` table notes the breakage history so the next "let me deep-link this" instinct hits the precedent first.
- **GovAlertDetail: long descriptions are scrollable and the source link stays reachable** — observed live on the Saskatchewan rainfall warning test: ECCC's full description (5 paragraphs, ~470 chars in French including the standard closing "Veuillez continuer à surveiller…") expanded the section past the bottom edge of the InfoPanel, hiding the "Voir toutes les alertes ECCC" link entirely. The section sits in `.alertArea` which isn't part of the scrollable `weatherInfoContainer`, so the overflow was simply clipped — user reported "le plus loin que je peux voir c'est la ligne qui se termine par #SKMeteo". Wrapped the description paragraphs in a `.scrollArea` div capped at `clamp(120px, 30vh, 320px)` with internal `overflow-y: auto` (plus `-webkit-overflow-scrolling: touch` for kiosk touchscreen momentum, and a thin amber-tinted custom scrollbar that matches the section's left-border accent). Short descriptions still fit in their natural height without an inner scrollbar; long ones get an inner scroll. The source link is rendered OUTSIDE the scrollArea so it's always pinned at the bottom of the expanded section regardless of body length.

### Added
- **GovAlertDetail: collapsible "alert detail" section under the banner** — banner used to display only the alert title (e.g. "Rainfall warning"), while the actual descriptive text from ECCC / NWS (`alert_text_fr` / `alert_text_en` — typically several sentences about expected accumulations, timing, recommendations) was being received and silently dropped. New collapsible section sits right under the AlertBanner inside the `.alertArea` wrapper. Default state collapsed (just the header "Détails alerte ECCC" / "ECCC alert detail" / etc. with chevrons on both sides for an obvious tap target on the kiosk touchscreen). Expanded state shows the description paragraphs + a discreet underlined link to the source's public warnings page ("Voir toutes les alertes ECCC ›"). Cycle position is shared with the AlertBanner via lifted state in `AppContext` (`govAlertIdx` + `cycleGovAlert`) — tapping the banner to advance to the next alert also swaps the description shown here, so the two stay in lockstep. The SHOW gate matches AlertBanner exactly (≥ 1 orange/red alert at the point) so minor-only situations stay silent. When the currently-displayed alert has no body text (occasional `special weather statement` entries with empty `alert_text` after status flips to `ended`), the section keeps the title and shows a discreet "no additional detail" note instead of disappearing, so cycling feels consistent across alerts. Visual language mirrors the AiSummary section (italic body, same chevron family) but with an amber left border that pairs visually with the warning banners above. External links go to landing pages (`meteo.gc.ca/warnings/index_f.html` / `weather.gov`) rather than deep-linked alert IDs — ECCC's public site doesn't expose stable permalinks matching the API IDs, and a generic landing page avoids ever sending the user's lat/lon as a URL parameter to the destination. i18n keys `govAlertDetail.title` / `linkLabel` / `noDetail` with `{{source}}` interpolation, in EN/FR/ES.
- **AlertBanner: tap to cycle through all active government alerts** — previously the banner showed only the highest-severity gov alert and silently dropped everything else, even when multiple alerts were active at the user's point. Now the banner becomes tappable when more than one gov alert exists: a `+N` pill (matching the source-badge geometry, slightly darker translucent fill) sits between the source badge and the title to indicate how many additional alerts are queued. Each tap advances the cycle A → B → C → A. The cycle includes minor/yellow alerts too — once the banner is showing because at least one orange/red alert exists, the user can browse the full list (frost advisories, special marine, etc.) in the same banner without going to a separate page. The SHOW gate is unchanged (still requires ≥ 1 orange/red active) so minor-only situations stay silent, preserving the original "don't devalue serious alerts with chatter" intent. Banner background colour follows the currently-displayed alert's tier — cycling into a yellow alert visually softens the banner to mustard (`#ca8a04`, white-text-readable), cycling back to a severe one returns it to red. Cycle index resets to 0 when the underlying alert list shrinks (alert expired, new payload). Keyboard accessibility: `Enter` / `Space` advance the cycle when the banner has focus, with a visible focus outline. i18n key `alert.cycleAria` (FR/EN/ES) provides the screen-reader description. The legacy `pickGovBanner` helper is removed since the cycle-aware logic supersedes it.

### Added
- **Radar-snapshot debug entries now record WHY the radar block was missing** — observed live on a Rivière-Nouvelle kiosk: AI summary came back with only 2 paragraphs, debug snapshot read `(no radar block in prompt)` — accurate but uninformative. Cross-checking the Services panel revealed `RainViewer (analyzer)` had returned 502 at exactly the moment the AI summary fired, but that diagnosis was 3 clicks away from the snapshot itself. Threaded a `radarUnavailableReason` variable through `aiSummaryCtrl.js` that captures the actual failure cause in three cases: (a) `analyzeRadar()` catch fires — captures `err.message` and emits a `console.warn` for the journalctl trail; (b) `analyzeRadar()` returns null silently (RainViewer 502 / no frames / etc., recorded internally via `recordServiceCall` before the early return) — reads the most recent `RainViewer (analyzer)` entry from `getServiceStatus()` and surfaces its status code + comment; (c) radar analysis disabled in settings — labels accordingly. The captured reason is woven into the snapshot's `radarText` field as `(radar unavailable: …)` for fast-path summaries and `(no radar block in prompt — …)` for Claude-path summaries. Diagnosis is now self-contained inside the snapshot — no need to cross-reference Service Status or systemd logs to know what went wrong.

### Fixed
- **Per-direction trend now requires real precipitation at both endpoints (no more spurious arrows from intensification-in-place)** — observed live on a kiosk: several orange "drifting" arrows pointed inward from directions where the radar showed scarcely any precipitation 45 min earlier. Decoding the snapshot: the peak in the NNE direction at t-45 was a `very light` cell at 100 km (effectively noise), and at `now` the peak was `heavy` at 65 km. The algorithm dutifully reported "the peak shifted inward by 35 km" and classified the direction as drifting — but the band hadn't actually moved. It had **formed in place** (intensified from noise to heavy) over the window. Same trap also fires when peak intensity at "now" is `very light` — pure sampling noise drifting a few km between frames triggers a trend label. Fix: in `computePerDirectionTrends`, both endpoints' peak intensity must be ≥ 2 (light tier or stronger) for any non-stable trend classification. If either endpoint sits at intensity < 2, the direction is forced to `stable`. Filters out: bands that intensify in place (peakOld < 2), bands that dissipate (peakNow < 2), and tenuous wisps drifting around at noise level (both < 2). Keeps everything that matters: bands with persistent moderate-or-stronger intensity that actually move. Also fixes a related smaller bug — `computeTrendConfidence`'s monotonicity check treated `drifting` as if it were `leaving` (the trend conditional only branched on `approaching`), so drifting cases never got the +25 monotonicity bonus even when their mid-frame peak position did sit between t-45 and now in the expected inward direction.

### Added
- **AlertBanner: new `drifting` trend label for "motion detected, ETA unclear"** — observed live on a kiosk: user sat in a heavy precipitation band that was visibly drifting around them, banner read `RADAR · 0% · Heavy precipitation in your area`. The 0 % confidence pill was technically correct (the dominant direction had `inwardShift ≥ threshold` but the projected arrival exceeded the 60-min ETA gate, so the trend was classified `stable` and the confidence-on-stable formula `(1 − |shift|/threshold) × 100` returned 0 %), but read as "the system has no idea what's happening" when the truth was "there's significant motion here that just doesn't qualify as approaching by the strict ETA gate". Introducing a fourth trend value `drifting` between `approaching` and `stable`: per-direction trend now becomes `drifting` whenever `inwardShift ≥ threshold` but the ETA gate fails (band moving inward but too slowly / too far to project a sub-60-min arrival). `summarizeRingTrend`'s tie-break order is now `approaching > drifting > leaving > stable`. Drifting bands are surfaced with their own banner wording (`Heavy/Severe precipitation drifting around you` / `Précipitations fortes/sévères en mouvement autour de vous` / `Precipitación fuerte/severa desplazándose en su zona`) — and crucially, the drifting label is shown regardless of confidence bucket. The whole point was to surface this case explicitly; falling back to position-only on the low-confidence path would defeat that goal. The confidence pill on the badge still carries the nuance. Drifting is also surfaced on the arrow overlay with a third colour (amber #d97706 / #fbbf24) — visually distinct from approaching's red and leaving's blue, reading as "movement detected but not urgent". The bumped-tier logic is unchanged: bumping is still tied to `approaching` only, since drifting by definition lacks the imminent-arrival signal.

### Fixed
- **WeatherMap: arrow head V no longer reversed** — the V-shape arrowhead's wings were computed in the wrong direction, opening forward of the head instead of trailing behind it. Visually this read as a "Y" rather than an arrow, with the apex at the wrong end of the line. User feedback: "j'ai de la difficulté à interpréter les flèches". Fix flips the wing-bearing logic so wings open opposite to the direction of motion (approaching: wings trail outward; leaving: wings trail inward). Arrows now read like normal arrows — apex forward, legs trailing.
- **AlertBanner: confidence pill restyled to match the RADAR source badge** — bright solid-fill variants (green/amber/orange with dark text) clashed with the banner's red/orange tier colour. User feedback: "ça jure un peu". Restyled to mirror `.source-badge` exactly (same font geometry, white text, semi-transparent fill) with only the hue differing per bucket. The bucket-coloured fill at ~55 % alpha lets the underlying banner show through, so the pill reads as an integrated extension of the badge rather than a separate pasted-on element.
- **WeatherMap: arrow toggle visually matches the +/− zoom buttons** — `↗` (U+2197) renders visibly smaller than `+` and `−` at the default 22 px Leaflet font size, even though all three buttons share the same 30×30 cell. Bumped the arrow glyph to 26 px with an explicit 30 px line-height so the trio reads as a single uniform stack.
- **Upgrade no longer blocked by stale npm lockfiles** — observed in production on a v2.2.5 → v2.12.0 upgrade attempt: the in-app updater rejected the upgrade because `package-lock.json` had been silently rewritten by an earlier `npm install` on the device, and `git pull --ff-only` refused with *"Your local changes to the following files would be overwritten by merge: package-lock.json"*. Same trap kept the manual `git pull` flow blocked, leaving the user stuck on a recovery recipe (`git checkout -- package-lock.json` then `bash deploy/install.sh`) that nobody guesses without help. Both upgrade paths now self-heal: (a) the in-app updater (`POST /api/update`) runs `git checkout HEAD -- package-lock.json client/package-lock.json` before its dirty-tree pre-flight check, so a lockfile-only drift no longer trips the local-changes 409 (other tracked-file modifications still block as before — the safety boundary is unchanged); (b) `deploy/install.sh` does the same lockfile reset at startup, then runs `git pull --ff-only` even when already on master (previously only switching from a non-master branch would pull). The lockfile auto-discard is safe because both files are 100 % auto-generated by `npm install`/`npm ci` — nobody hand-edits them — and `npm ci` regenerates them deterministically from the upstream copy after the pull. Errors from the discard step are tolerated (file may not exist on a partial clone, or already be clean — both are fine to ignore).
- **WeatherMap: arrow-toggle button now uses a proper Leaflet control** — initial implementation rendered the toggle as an absolutely-positioned `<button>` at z-index 1000, which looked correct but caught no clicks: every tap on the button propagated through to the map underneath, registering as a "select new location" action instead of toggling the overlay. Replaced with `ArrowToggleControl`, a thin component that uses Leaflet's `L.control` + `L.DomEvent.disableClickPropagation` so the toggle behaves like the built-in zoom +/- buttons (same styling base, same event handling, same topleft stack). The control is created once on mount; subsequent prop changes (active state, tooltip text) are reflected onto the existing DOM element via a separate effect to avoid tearing it down on every toggle.

### Added
- **WeatherMap: optional direction-arrow overlay** — small toggle button below Leaflet's zoom +/- controls (top-left corner of the map) flips an SVG arrow overlay on/off. Each arrow corresponds to a direction the analyzer has classified as `approaching` or `leaving`; stable directions are filtered out server-side because drawing arrows on bands that aren't moving would be pure visual noise. Arrow visuals encode three pieces of information at once:
  - **Position** — anchored at the peak sample's lat/lon (computed client-side via `offsetLatLon` from the peak distance + the bearing for that direction; same math the dot overlay already uses).
  - **Direction** — pointing toward the user when the band is approaching, away from the user when leaving. The head includes a small V-shape (~30° wing angle, 25 % of the arrow length) so the direction reads at a glance even on a busy radar map.
  - **Magnitude** — arrow length scales with the inward shift over the trend window, clamped to 0.4×–1.5× of half the peak distance so a fast-moving band reads visually heavier than a small drift but a single long arrow can't cross the whole ring and obscure others.
  - **Confidence** — opacity = confidence/100 (floored at 0.25 so even low-confidence arrows stay visible). Stroke weight scales gently with `peakIntensity` (cap 4 px). Approaching arrows use a warm hue (red), leaving uses a cool hue (blue) — independent of the dashed-circle tier colour so the arrows don't blend into the ring they sit on.

  Server side: `directionVectorsFromMap` reads the per-direction map produced by `computePerDirectionTrends` and emits `[{ direction, peakDistance, peakIntensity, magnitude, trend, confidence }, ...]` per ring in the `/api/radar-risk` payload. Client side: state lives in `AppContext` (`innerDirectionVectors` / `outerDirectionVectors`); the toggle (`showDirectionArrows`) is persisted in `localStorage` so a power user debugging a kiosk doesn't lose the overlay across reloads. Default OFF — kiosk view stays clean.

  i18n: `radar.showDirectionArrows` / `radar.hideDirectionArrows` for the button title (FR/EN/ES).

### Added
- **AlertBanner: confidence pill + confidence-aware wording** — visible follow-up to the trend-confidence pipeline shipped earlier in this session. The radar-derived banner now renders a second pastille beside the existing `RADAR` badge with the ring-level trend confidence as a percentage (e.g. `RADAR · 85%`). Three colour buckets following the bucket helper in `AlertBanner/index.js`: green (≥ 70 % — high confidence), amber (40–69 % — middling, the data points the right way but doesn't overwhelm the threshold), saturated orange (< 40 % — barely supports the label). Saturation tuned so the orange "low" pill stays readable against the banner's own orange tier — solid background + dark border. Government banners (`ECCC` / `NWS`) keep their single source badge; confidence has no meaning for an authoritative feed and showing 100 % everywhere would be visual noise. Companion change in the wording: when confidence is in the middle bucket, the `Approaching` / `Leaving` keys are swapped for hedged variants (`ApproachingHedged` / `LeavingHedged`, e.g. "Précipitations sévères qui semblent s'approcher" instead of "approchent"); when confidence is below the low cutoff, the trend label is dropped entirely and the wording falls back to the position-only `Near` / `Approaching` (location-based, not trend-based — same key the no-trend path already uses), so the banner doesn't claim a movement direction it isn't sure of. Bumped wording (the analyzer's tier-escalation case) is not hedged: the bump itself already encodes "the analyzer thinks this is real enough to escalate the tier", so confidence-based softening on top would double-count uncertainty. Four new i18n keys per locale: `redApproachingHedged`, `redLeavingHedged`, `orangeApproachingHedged`, `orangeLeavingHedged`. Thresholds named (`CONFIDENCE_HIGH = 70`, `CONFIDENCE_MID = 40`) at the top of `AlertBanner/index.js` so future tuning is a one-line change.

### Fixed
- **Ring-trend summary now intensity-weighted (no more "leaving" overriding an active threat)** — observed live on a kiosk: the AI summary said "very heavy band approaching from WNW, ETA 30-45 min" while the alert banner read "Précipitations sévères mais s'éloignent". Both signals came from the same RainViewer snapshot pipeline; both should agree. The mismatch came from `summarizeRingTrend`'s old "any approaching wins, then any leaving wins, else stable" rule. Decoded from the radar text export the user shared: WNW had a very heavy peak that moved from 85 km to 45 km over 45 min — clearly approaching at ~50 km/h — but the per-direction logic classified it as `stable` because the projected arrival (57 min) didn't clear the 30-min ETA gate. Meanwhile a weak SW band that had dispersed (heavy at 75 km → very light at 95 km) cleared the `leaving` threshold by inward-shift magnitude, and the ring summary collapsed to "leaving" purely because no other direction had `approaching`. Two coordinated changes:
  - **Intensity-weighted summarization** — `summarizeRingTrend` now picks the direction with the highest peak intensity in the latest frame and returns that direction's trend. Same band that defines the displayed tier (red/orange/yellow) also dictates the trend label. Tie-breaker on equal peak intensity: `approaching > leaving > stable`. Closes the loophole where a weak dispersing band overrides an intense approaching band on a different bearing.
  - **Wider arrival gate** — `arrivalLimitMin` raised from 30 to 60 min. A band 50 km out moving at 50 km/h is genuinely approaching and the user benefits from being warned 50 min ahead, not only when the band is ≤ 30 min away. The bump-to-next-tier still applies, so the banner upgrades to "approaching" wording (not just "near") whenever this fires.
- **Per-direction trend confidence (0–100) exposed end-to-end** — every per-direction trend now carries a confidence score. For `approaching`/`leaving`: built from inward-shift magnitude (up to 60 pts at 2× threshold), monotonicity across the mid frame (up to 25 pts when the t-15 frame's peak distance lies between t-45 and t-0 in the expected direction), and intensity persistence (up to 15 pts when both endpoints are ≥ light precip — guards against single-pixel noise). For `stable`: inverse of evidence-for-movement, so a direction sitting well below threshold reads as "definitely stable" while a direction blocked only by the ETA gate reads as "barely stable". Confidence is surfaced in `getRiskLevels`'s response (`inner.trendConfidence` / `outer.trendConfidence`) and threaded through `AppContext` (`innerTrendConfidence` / `outerTrendConfidence`) so the debug panel, future banner-hedging logic, and AI-summary prompt enrichment can read it. Diagnostic log line now includes `@N%` after each trend label so journalctl forensics can grep on confidence.

### Added
- **AlertBanner: radar-derived banner now carries a `RADAR` source badge** — observed live on a Montreal kiosk where a "Précipitations sévères mais s'éloignent" banner appeared during an approaching front. The user (correctly) wondered whether the banner came from ECCC, since ECCC alerts use the same orange/red visual style and a leading `ECCC` badge that the locally-derived banner lacked. Side-by-side comparison made the gap obvious: the ECCC alert (e.g. "Avis de gel") had its provenance tagged, while the radar-derived banner read as if it were from a third party. Symmetry restored — `AlertBanner/index.js` now renders a `<span className={styles.sourceBadge}>RADAR</span>` for the radar path, mirroring the existing `NWS` / `ECCC` badges from `pickGovBanner`. Same CSS class, same visual proportions; the only thing the user sees differently is the prefix. New rule added to `CLAUDE.md` ("Alert banners — always identify the source") so any future banner-producing source ships with its own short uppercase tag (3-5 chars) from day one. Also documented the three-source taxonomy in `docs/ai-summary.md`'s feature matrix and in the `AlertBanner` JSDoc.
- **Debug panel: per-snapshot Copy button + section-level Export JSON** — follow-up to the radar-snapshots section. The CSV export at the panel level flattens multi-line `radarText` into single rows with ` | ` separators, which is fine for spreadsheet inspection but awkward for diagnostic sharing where the per-direction radar formatting matters. Two new export affordances on the snapshots specifically: (1) a small "Copier" / "Copy" / "Copiar" button that appears at the top of each expanded snapshot, copying a plain-text rendering of that single entry to the clipboard (header line + radar text + summary, with original newlines preserved) — fastest way to paste a problematic case into a chat or issue. Includes a transient "Copied!" feedback that resets after 1.5 s, scoped per index so concurrent clicks don't race. (2) An "Export JSON" / "Exporter JSON" / "Exportar JSON" button on the section header that downloads `radar-snapshots-<timestamp>.json` containing the full array as it came from the server (preserves all metadata: `ts`, `lat`, `lon`, `lang`, `source`, multi-line `radarText`, `summary`). The clipboard API requires a secure context — localhost satisfies it, and the catch handler is silent because the failure modes (insecure context, denied permission) all fall outside what the kiosk encounters in practice. i18n keys for EN / FR / ES.
- **Debug panel: recent radar snapshots section** — when the AI summary's radar paragraph disagrees with what the kiosk's radar map visually shows (observed live on a Montreal kiosk where Claude reported "stationary or slightly receding" while the animation clearly showed a band approaching from the west), the maintainer needs to see exactly what the analyzer fed into Claude to decide whether the bug is in the analyzer's compression, in the prompt, or in Claude's interpretation. New server-side ring buffer (capacity 10, FIFO) in `aiSummaryCtrl.js` records every emitted summary alongside the `radarText` block that produced it, with metadata (`ts`, `lat`, `lon`, `lang`, `source: "fast-path" | "claude"`). The buffer is exposed through `getRecentRadarSnapshots()` and surfaced in the localhost-only `GET /api/debug` payload as `radarSnapshots`. New `RadarSnapshotsSection` in the Debug panel renders each entry as a `<details>` block (timestamp + location + lang + source in the summary line, expanding to the full `radarText` and the resulting summary in monospaced `<pre>` blocks). Snapshots are also flattened into the CSV export ("RADAR INPUT" and "SUMMARY" columns, with internal newlines joined by ` | ` so each snapshot fits one row). i18n keys added in EN / FR / ES. The buffer is in-memory only — it survives the cache window of any individual summary but is wiped on server restart, which is the right tradeoff for a debug aid (no need to grow a database).

### Fixed
- **AI summary's paragraph 2 no longer disappears (two distinct fixes)** — observed in production on two different kiosks: (1) on a Red Bay (Newfoundland) kiosk in calm conditions, the fast-path output rendered only paragraphs 1 and 3, with the period forecast silently missing; (2) on a Quebec City kiosk under active radar (Claude was invoked, fast path correctly bailed), Claude folded the period forecast as a trailing sentence inside paragraph 1 ("...vent à 11 km/h. Aucune précipitation n'est attendue.") instead of producing a standalone paragraph 2. Two distinct root causes, both addressed in this change. **(a) Fast-path gate 3 was permissive when Tomorrow.io was unavailable.** `isCalmStableState` checked `if (typeof periodMaxPrecip === "number" && periodMaxPrecip >= 20) return false;` — a `null` `periodMaxPrecip` (Tomorrow.io hourly/daily cache miss for the relevant interval) silently passed the gate. The fast path then fired with `periodKind` and `periodSummary` also null, so `buildCalmDayTemplate`'s `[p1, p2, p3].filter(Boolean)` dropped paragraph 2 entirely. Tightened to require an actual numeric `periodMaxPrecip`: the gate now refuses `null` and defers to Claude. Slightly more expensive than rendering a 2-paragraph template, but always correct — the fast path is a confidence-based optimisation, and missing forecast data means we don't have confidence. **(b) Claude's prompt didn't enforce paragraph separation strongly enough.** The per-paragraph instructions said "The first paragraph covers current conditions" / "The second paragraph covers tonight's evening" without explicitly forbidding a fold. Claude Haiku 4.5 occasionally optimised for brevity and merged a short period-forecast sentence into the current-conditions paragraph. Three reinforcements: (1) the global instruction now demands `\n\n`-separated paragraphs that "MUST stand on their own — never merge content that belongs to a different paragraph as a trailing sentence"; (2) the current-conditions slot explicitly says "do NOT add a closing sentence about the upcoming forecast"; (3) the period slot explicitly says "STANDALONE paragraph … MUST be separated from the current-conditions paragraph by a blank line and must not be merged into another paragraph as a trailing sentence, even if its content is short." Together these close both rendering modes for the same observable bug.
- **AI summary's radar paragraph stays radar-only (no forecast bleed)** — observed live on a kiosk pointed at Anticosti Island: current conditions calm but tomorrow's precipitation probability at 75 %, fast path correctly bailed and Claude was invoked. Claude's third paragraph started faithfully with `Analyse radar : Aucune précipitation n'est actuellement détectée dans un rayon de 100 km` (radar-correct), then drifted into `mais une dégradation est attendue demain avec l'arrivée des précipitations prévues` — bleed from the period-forecast section into what's labelled as a radar observation. Plausible source given the model's instinct to be contextually helpful, but the bleed is misleading: the user reads "Analyse radar :" as "what the radar shows" and Claude's secondary clause was sourced from Tomorrow.io's daily forecast, not from the radar snapshots. Tightened the per-paragraph instruction in `aiSummaryCtrl.js` to spell it out: *"describe ONLY what the radar shows … Do NOT reference the period forecast (paragraph N already covers that) — the radar paragraph is strictly about radar observations."* Also adds an explicit fallback for the no-precipitation case: *"If the radar shows no precipitation in the surveyed annulus, say so plainly without speculating about future conditions."* The fast path's templated radar paragraph already had this discipline ("rien à signaler dans les {distance}"); this brings the Claude path in line with it so the two rendering modes produce structurally consistent output.
- **Calm-day fast path now renders three paragraphs (was over-aggressive at one)** — the fast-path implementation that shipped earlier this session collapsed every calm-day summary to a single sentence ("Currently 7°C with cloudy and 64% humidity. Wind at 12 km/h. No precipitation expected in the near term."), which felt like a regression compared to the 2-3 paragraph output Claude produces on the same conditions. Original intent was "skip the LLM tokens spent on the third paragraph" but the implementation also dropped paragraph 2 (period forecast) and 3 (radar status) from the rendered output. Three coordinated changes: (1) `analyzeRadar` is now called BEFORE the fast-path gate so the snapshot is available either way — small CPU cost (tile cache hit + ~5-10 ms PNG decode), no Anthropic cost; (2) `isCalmStableState` grew a fourth gate that requires the radar snapshot to be fully clear (no "Active" block in the formatSnapshot output), defending against the case where Tomorrow.io reports calm but RainViewer shows an approaching band — in that case Claude takes over so the summary stays honest; (3) `buildCalmDayTemplate` now renders three paragraphs to mirror Claude's output structure — current conditions (paragraph 1), period forecast for the user's relevant window (paragraph 2, with new per-language `PERIOD_LABEL_BY_LANG` map covering `evening` / `overnight` / `tomorrow`), and radar paragraph 3 with the same `Analyse radar : ` / `Radar analysis: ` / `Análisis radar: ` prefix Claude uses, saying "rien à signaler dans les 50 km / 100 km autour" depending on the user's `distanceUnit` and whether `extendedRadius` is on. The token savings remain (still no Claude call on calm days), but the user-perceived information loss that the maintainer flagged is fixed. Cache key, TTL, and counter-non-incrementing behaviour unchanged.

### Added
- **AI summary "calm-day fast path" — skip Claude when nothing's happening** — cost-management optimisation motivated by reviewing 5 historical kiosk captures: ~40 % of them showed conditions where the AI summary added marginal value over the data already visible in the InfoPanel (no precipitation, low forecast probability, calm radar). New `advanced.ai.calmDayFastPath` setting (default ON) gates a server-side fast path: when the current weather code is benign (no active precipitation in the 4xxx-8000 range) AND current precipitation probability < 20 % AND the period forecast's max precipitation probability < 20 %, `aiSummaryCtrl.js` skips both the Claude call and the radar analyzer call entirely, then returns a templated localised summary built from the same Tomorrow.io values that would have entered the prompt. Per-language templates for EN / FR / ES, with a small `CALM_COND_BY_LANG` table covering the ~10 benign weather codes. Cache writes happen as before (15-min TTL keyed by `lat:lon:lang:period:units`), so the fast-path summary is reused for the cache window. The Anthropic token counter (`requestCounter.anthropic.summary`) does NOT increment on the fast path — the saved calls are clearly visible in the Debug panel's Quotas stripe. New toggle in Settings → Advanced → AI weather summary group; Claude is still invoked the moment any of the three gates trip, so the user never misses an active weather scenario. Expected impact at the typical kiosk cadence (96 calls/day at the 15-min cache TTL): ~40 % saved tokens on calm days. The hint copy explicitly tells the user "no quality loss — Claude is still called whenever something interesting is happening" so the toggle's intent is unambiguous.

### Changed
- **AlertBanner and radar-zone circles no longer require an Anthropic API key** — the rain-alert banner (`Severe precipitation in your area`, `Heavy precipitation intensifying`, etc.) and the dashed analysis-zone circles on the map were previously gated on `aiSummaryAvailable`, which goes false the moment the server returns 503 because no Anthropic key is configured. That coupling was a bug: the underlying `/api/radar-risk` endpoint is purely deterministic (RainViewer tile sampling + tier classification, no LLM call), so its outputs are useful regardless of whether the AI summary's natural-language paragraph is generated. Two fixes: (1) `riskFetchEnabled` in WeatherMap dropped its `aiSummaryAvailable` predicate — the poll now runs whenever a location is known and `radarAnalysisEnabled` is true; (2) the dashed circles are no longer hidden when there's no Anthropic key. To make the absence of AI legible at a glance, the calm-tier circle is rendered with reduced opacity (`0.85` → `0.35`) and a sparser dash pattern (`6 6` → `3 9`) when the AI summary isn't available — the analysis zone is still locatable but visually recedes. Coloured tiers (yellow / orange / red, set when precipitation actually exists in the zone) intentionally ignore this — alerts need to stay loud regardless of AI availability. Side benefit: `advanced.ai.radarAnalysisEnabled = false` is now a clean cost-management knob — disables the AI summary's third paragraph (no Anthropic tokens spent on radar narration) without killing the AlertBanner. Settings hint i18n updated EN/FR/ES to make the new scope explicit. `docs/ai-summary.md` updated to describe the visual distinction.

### Added
- **Sleep-mode stage 2 now drops the backlight to zero (where the panel allows it)** — follow-up to the screensaver feature, motivated by a field observation: the 10" ED-HMI3010 panel has severe LCD backlight bleed in dark rooms, and the previous 10 % brightness floor in stage 2 didn't fully mitigate it. Stage 2 now sends `{ percent: 0, allowOff: true }` to `POST /api/brightness`; the server's `writeBrightness()` helper grew an `opts.allowOff` flag that lowers the floor from MIN_PERCENT (10 %) to 0 specifically for this single write. The slider in the regular Settings UI does NOT pass it, so the 10 % safety floor still protects users who'd otherwise yank brightness to 0 by mistake during normal operation. On panels that honour 0, the backlight goes fully off (cleanest anti-burn-in + maximum bleed mitigation). On panels whose driver clamps internally (some industrial all-in-ones — confirmed on a defective ED-HMI3010 unit), the hardware floor takes over silently. Touch wakes the screen instantly regardless (the touch driver is independent of the backlight), and the wake handler restores the pre-sleep brightness as before. An earlier iteration exposed a `sleepStage2Brightness` slider with range 0-50 %; it was removed after testing showed the knob added UI clutter without buying anything (panels that accept 0 should always go to 0; panels that don't accept 0 won't be helped by writing 5 % instead since the floor is hardware-bound regardless).
- **Sleep mode / screensaver — design A "Loom Sand"** — opt-in two-stage screensaver to protect the kiosk's LCD from burn-in and give the device a polished always-on appearance. After `sleepStage1Delay` minutes of inactivity, fades to a fullscreen minimal clock at a configurable dimmed brightness — italic serif date, ultra-thin sans-serif weight 200 time with tabular numerals, footer with weather glyph + temperature + condition (all three honour the user's existing 12 h/24 h, °F/°C/K and locale settings). After `sleepStage2Delay` minutes more, switches to a black screen with a single 4 px dot that repositions on a 5×5 grid every 5 minutes (anti-burn-in), with hardware brightness floored to its minimum. Three colour variants driven by `darkMode` and a new `sleepNightMode` toggle: **day** (cream `#f3eee7` / anthracite `#1a1816`), **night-cream** (anthracite / cream), **night-red** (near-black `#0a0808` / warm red `#cc4422`). The night-red variant uses long-wavelength red — same principle astronomers and pilots use to preserve night vision — minimal impact on melatonin, friendlier for a kiosk visible from a bedroom or hallway. Three coordinated visual decisions came out of kiosk testing: weather icon bumped from the design's 1.05 em to 2 em with `vertical-align: -0.15em` so it stays glanceable from across the room (the typography hierarchy is already carried by size + weight, so the icon needed to match); a 350 ms transparent-overlay grace period on wake absorbs the synthetic click that would otherwise reach the WeatherMap underneath and reposition the marker (chain: `pointerdown` wakes idle hook → `setStage(0)` → React unmounts before `pointerup`/`click` fire → ghost click hits the map); night-red unified to a single `#cc4422` across date/time/footer/dot rather than the original spec's `#ff6644` time + `#cc4422` date/footer split, because the saturation jump between two reds reads as a hue shift on the actual display rather than as a luminance hierarchy. Idle wake on `pointermove` / `pointerdown` / `touchstart` / `keydown` / `wheel`; the hook is a no-op when sleep is disabled (no listeners attached, no interval) so cost is zero for users who haven't opted in. Brightness orchestration is best-effort: the user's pre-sleep value is captured once on stage-1 entry and restored on wake; failure (no backlight, HDMI monitor, missing udev write permission) silently no-ops without breaking the visual. New "Sleep mode" group inside Advanced settings with six controls (`sleepEnabled` toggle / `sleepStage1Delay` dropdown / `sleepStage1Brightness` slider — hidden when no backlight / `sleepStage2Enabled` toggle / `sleepStage2Delay` dropdown / `sleepNightMode` toggle); sub-controls render conditionally so the section stays compact when sleep is off. All defaults OFF — existing installs see no change. Persisted under `advanced.sleep.*` (mirrors the `advanced.ai.*` and `advanced.display.*` patterns). Visual reference at `docs/design-references/sleep-mode.html` (Claude Design mock); React port at `client/src/components/ScreenSaver/`.

### Documentation
- **`docs/maptiler-cloud-plan-b.md` — empirical findings + ROADMAP follow-up** — followed up the initial doc-only Plan B with a live PoC against the maintainer's free-tier MapTiler key (20-character format, confirmed working). Added a "PoC findings (May 2026)" section documenting what we actually observed: IP geolocation returns Montréal coords with same accuracy as ipapi.co plus the timezone field directly (would let us drop `tz-lookup` if we switched); reverse geocoding's `language=fr,en,es` parameter returns all three languages simultaneously in a single call (real architectural advantage over LocationIQ's one-call-per-language pattern); all four documented map styles return valid PNG 256×256 with sensible file sizes; `streets-v4` is the closest to Mapbox `streets-v12` but with a more pastel palette that would require re-tuning the cream `rgb(238, 236, 232)` panel; `outdoor-v4` is a genuine new capability (lake names, terrain, no Mapbox free-tier equivalent) and worth adding as a 5ᵗʰ style option rather than a Mapbox replacement; `base-v4` too sparse for kiosk use, `hybrid-v4` niche. Doc nit fixed: documented field `languages` in the geolocation response is actually `country_languages` in the live API. The new ROADMAP entry below captures the actionable finding.
- **`ROADMAP.md` — new medium-term entry: `outdoor-v4` as a 5ᵗʰ map style option** — lake names, terrain features, and outdoor POIs surfaced by MapTiler's outdoor style for users in rural / cottage / mountain settings. Incremental addition (not a migration off Mapbox): new optional `mapTilerApiKey`, server-side tile-source selector (`mapbox` default / `maptiler` for this style), 5ᵗʰ value in the existing Advanced settings style picker. Free tier (100k tile requests / month) comfortably covers the 7-Pi fleet's ~30k actual usage. Estimated effort ~2-3 h. The other MapTiler styles tested (`streets-v4`, `base-v4`, `hybrid-v4`) explicitly noted as not worth shipping individually. — reference document for "if any of Mapbox / LocationIQ / ipapi.co becomes problematic, here's the prepared Plan B" rather than an active integration plan. Captures MapTiler Cloud's offerings (raster tiles, vector tiles, forward + reverse geocoding, IP geolocation), the free-tier limits (100k tile requests/month combined with geocoding, 5k map sessions/month — comfortably above current fleet usage), the relevant caveats (no commercial use on free tier, attribution required, no SLA), and per-service integration effort estimates. Also surfaces what we'd lose if we swapped Mapbox today (the cream `rgb(238, 236, 232)` panel tuned to `streets-v12`'s exact palette — a tuning cost separate from the technical swap) and what we'd gain (an `outdoor-v4` topo basemap Mapbox doesn't offer for free, more generous free quota). Maintainer holds a working free-tier key as of May 2026 so ad-hoc testing is unblocked. Verdict: don't switch today, but the path is documented if needed.
- **`docs/ai-summary.md` — explains the AI summary end-to-end** — new reference that walks through the feature from the user's tap to Anthropic and back. Splits the work explicitly into "what runs locally on the Pi" (cache lookup, Tomorrow.io / RainViewer fetches, PNG decoding for the 161-or-481 sample-point radar grid, intensity tier mapping, snapshot compression, unit conversions, prompt assembly) and "what runs at Anthropic" (one stateless `messages.create` call with the assembled prompt). Lists the five caching layers in order with their TTLs (summary 15 min, weather 15-30 min, tile 12 min, analysis 5 min). Documents the model-upgrade procedure: changing `claude-haiku-4-5-20251001` on line 362 of `aiSummaryCtrl.js` is the single mandatory edit; `max_tokens` / `temperature` / per-paragraph wording are tunables that may want re-tuning per release but never block the upgrade. Privacy posture spelled out — no user identifier, no IP, no history goes to Anthropic; the call carries only the assembled prompt. Linked from nowhere yet (will be added to `readme.md` if useful) so it stays a reference the contributor finds via `docs/` when they need it.

### Fixed
- **`install.sh` prompts for the AirNow and OpenAQ API keys** — the air-quality feature shipped with two new optional API keys (`airNowApiKey` for the US AirNow service, `openAqApiKey` for the global OpenAQ fallback) but the install script's interactive setup never offered to write them. New users had to discover the existence of those services post-install, then add the keys via the Settings panel (which triggered a server restart, and only worked from localhost). Two new prompts in Phase 2, marked optional, with the signup URLs documented inline above the read calls; both keys flow through the existing Python heredoc that builds `settings.json`. Either, both, or neither can be left empty — the server-side air-quality controller silently no-ops for the sources that aren't configured, falling back to the remaining ones (MELCC RSQA Montreal, RSQAQ provincial Quebec, ECCC AQHI Canada-wide). Existing installs are unaffected (no migration needed; the prompt only fires on the "configure API keys now" branch).
- **AlertBanner says "intensifying" instead of "approaching" when precipitation is already falling** — observed in a May 9 St. Louis screenshot: inner ring red + bumped, current weather code 4001 ("Rain"), 98 % precipitation probability, marker squarely under heavy radar tiles, yet the banner read "Precipitation approaching". The bumped-tier branch in `getRadarAlertState` was returning the generic `alert.approaching` key regardless of context, which made the banner read as a contradiction whenever the trend bump fired while rain was already falling at the location. Two coordinated changes: (1) the bumped branch now picks `alert.${tier}Approaching` (tier-specific — "Severe" or "Heavy" — instead of generic, matching the wording style of the other branches) when the user is currently dry, AND (2) when `currentWeatherData.weatherCode` reports active precipitation (Tomorrow.io codes 4xxx rain, 5xxx snow, 6xxx freezing rain, 7xxx ice pellets, 8000 thunderstorm), it picks new `alert.${tier}Intensifying` keys instead — semantically accurate (the bump means "a more severe band is moving in") and consistent with what the user is actually experiencing out the window. The orphan `alert.approaching` key was removed from EN/FR/ES locales since no code path emits it any more.
- **In-app updater now surfaces dependency-only batches** — observed live on a fleet of 7 Pis after the 2026-05-07 Dependabot batch (express 4 → 5, body-parser 1 → 2, plus minor groups) was merged: `/api/update-check` returned `updateAvailable: false` on every Pi despite the SHAs differing by 8 commits, and the modal-trigger button never appeared. Root cause was the commit-prefix filter in `updateChecker.js` which only accepted `feat:` / `fix:` / `perf:` — every commit in the batch was `chore(deps):` and got dropped on the floor, leaving `commits=[]` and the gate `updateAvailable = shasDiffer && commits.length > 0` falsy. Filter now also accepts `chore(deps):` and emits a normalised `type: "deps"` (matched against the literal `chore(deps)` capture so plain `chore:` commits still don't qualify), `UpdateModal` recognises the new type with a slate-grey badge to visually distinguish dependency upgrades from feat/fix/perf, and EN/FR/ES have a short `update.deps` label ("Deps"). Kiosks already on a recent commit will pick up the next dependency-only batch via the in-app button as soon as they're updated past this fix.
- **"Now" tick marker actually visible on the kiosk** — follow-up fix to the previous patch: the markers were defined but invisible on the 10.1" HMI kiosk (Bookworm + the Chromium it ships) because the show/hide mechanism leaned on `opacity: calc(var(--show-now-marker, 0) * 0.85)`. PostCSS's `var()` fallback emits a sibling `opacity: calc(0 * 0.85)` declaration first, and on the kiosk the calc-on-opacity-with-var path either short-circuits to the fallback or doesn't override it consistently — net effect: opacity stayed at 0 regardless of the runtime variable value. Replaced the var-based gate with a conditional className: the wrapper gets `radar-timeline-scrubber-wrap-with-now` only when nowcast frames are present, and the pseudo-element selector targets that class — no calc, no opacity dance, just present-or-absent. Bumped tick visual weight at the same time (3 × 8 px with a 1 px white outline + z-index 3) so they stand out against both the gray-past and amber-nowcast portions of the track at a glance.
- **Scrubber hit-zone extended vertically + visible "now" tick marker** — even after the dwell-time pointer-event fix, field testing on the 7" / 10" kiosks reported ~20 % missed grabs that didn't follow the dwell pattern. Root cause: the input element was only 10 px tall (8 px on small), so a finger landing slightly above or below the visible track fell outside the input box entirely (the 32 px-wide thumb above the track was decorative — not interactive — outside the input bounds). Three coordinated tweaks: (1) input height bumped from 10 → 32 px (8 → 24 px on the 7") so the user has a full thumb-diameter vertical hit zone, with the visible track still rendered at its original 10/8 px height via `background-size: 100% var(--track-h) no-repeat center`. (2) `margin-left` on the scrubber wrapper bumped 6 → 12 px so the leftmost-frame thumb has finger-room between it and the step-forward button — previously they visually touched and a missed tap on the thumb caught the button instead. (3) Inter-row gap inside the timeline overlay bumped 4 → 8 px (and the controls row's `margin-top` 2 → 4 px) so a finger drifting upward by a few pixels from the scrubber lands in empty space rather than on the speed or "Now" buttons in the labels row. New "now" tick marker — two short amber hairlines (top + bottom of the input wrapper) at the past→nowcast boundary — stays visible regardless of where the thumb sits, complementing the existing colour gradient (which becomes invisible exactly when the thumb covers the boundary). The marker fades out automatically when there are no nowcast frames available (no point marking "now" if the entire track is past). Implemented with a wrapper `<div>` around the input so we can use `::before`/`::after` pseudo-elements (not supported on `<input>` directly), with `--past-frac` and `--show-now-marker` CSS variables passed through inline style.
- **Scrubber thumb grabs on first tap, no dwell-time required** — after the padding-based hit-area fix, field reports went from ~20 % grab success to ~80 %. The remaining 20 % came with a smoking-gun observation: *"si je laisse mon doigt plus longtemps sur le curseur, le taux de succès augmente"*. That dwell-time dependency is Chromium's heuristic for native `<input type="range">` on touch devices — the browser tries to decide whether a touchstart on the thumb is a drag-start or a tap-on-track, and a quick tap on the kiosk's resistive-ish screen often resolved as a (no-op) tap. Override by attaching pointer-event handlers (`onPointerDown` / `onPointerMove` / `onPointerUp` / `onPointerCancel`) directly on the input: `setPointerCapture` keeps subsequent moves on the input even when the finger drifts off it, `e.preventDefault()` suppresses the native range input's own touch handling so the two don't fight, and `updateFromClientX` reads the input's `getBoundingClientRect()` + computed left/right padding (already configured to match the thumb radius) so the touch x-coord maps to the same trackable range the gradient calc uses. `onChange` stays for keyboard accessibility — Tab focus + arrow-key stepping go through the native handler unchanged. Mouse goes through the same pointer-event path as touch since Chrome unifies them.
- **Radar legend auto-hides while the timeline is open on the 7" Pi kiosk** — observed on the 7" kiosk with the InfoPanel deployed: opening the radar timeline while the legend was visible left the rightmost portion of the scrubber sliding under the legend block. Both elements are pinned to `bottom: 24px` (legend at `right: 10px`, timeline centred), and at small-screen widths the centred timeline reaches into the legend's column. The legend has higher z-index (1000 vs 500) so it visually masks the scrubber's right end — a purely visual issue (legend has `pointer-events: none`, so taps still go through) but ugly enough to make the scrubber feel broken at the rightmost frame. The legend now hides automatically while `radarTimelineVisible && isSmallScreen` (same `(max-height: 520px)` query that drives the other small-screen layout adaptations); on the 10" touchscreen and on desktops there's enough horizontal room that the two never collide, so no behavioural change there. Reappears the moment the timeline is closed. The existing `hideRadarLegend` setting still works as a permanent override.
- **InfoPanel-collapse toggle now also offered on the 10" Pi touchscreen (1280×800)** — the floating tab on the right edge of the radar map that lets the user hide the InfoPanel was gated behind `(max-height: 520px)`, which only matched the 7" Pi kiosk (~480 px tall). On the 10" touchscreen at 800 px height the toggle never appeared, so users had no way to maximise the radar view. Decoupled from the existing 520 px breakpoint (which still drives chart-tabbing and the compact radar-timeline variant — both should stay off at 800 px since the InfoPanel is tall enough to keep both forecast charts stacked) and bumped the collapse breakpoint to `(max-height: 820px)`. Most desktop monitors (1080+ px) stay above this and don't see the toggle. Added a safety net: if the viewport grows past the breakpoint mid-session (e.g. user attaches an external monitor) while the panel is collapsed, the panel auto-restores so it's not stranded with no toggle to bring it back. App's local `isSmallScreen` renamed to `canCollapsePanel` since it now diverges from the same-named flag in WeatherInfo. `touch-action: manipulation` added on the toggle button to match the radar-timeline controls' tap behaviour.
- **Scrubber thumb easier to grab at the rightmost frame** — follow-up to the v2.11 timeline touch-target sizing: at the rightmost frame position, the thumb sat flush against the timeline container's right border, leaving no finger margin to land on it. The leftmost position didn't have this problem — the step-forward button visually buffers the thumb on the left, but the right side ran straight into the container edge. Two coordinated tweaks: thumb 24 → 28 px (default), 20 → 24 px on the 7" kiosk variant — bigger grab target everywhere, not just at the extremes. Scrubber margin asymmetric — 0 → 12 px on the right (default), 0 → 8 px (small) — so the thumb at value=max sits well inside the container with finger room to either side.
- **Scrubber thumb fully grabbable at both extremes (proper fix)** — the previous round of touch-target work helped at the rightmost frame but missed the actual root cause, and reports kept coming in for both extremes ("difficile à attraper complètement à droite OU complètement à gauche"). Native `<input type="range">` renders the thumb's *centre* at the value's position in the trackable range, so at value=min the thumb's centre sits at the input's left content-edge — and the thumb's left half visually extends *outside* the input element. That left half is decorative (Chrome doesn't clip a styled thumb) but **not interactive** — only the half overlapping the input is grabbable. Mirror problem at value=max. The user effectively had half the hit area at the extremes that they had in the middle of the track. Fix: add horizontal padding equal to the thumb radius to the scrubber input, which insets the trackable range so the thumb is fully within the input element at both ends. The visible gradient still spans the input's full width via a `calc()` expression that aligns the past→nowcast colour break with the thumb's actual position — the JSX now passes `--past-frac` as a unitless 0-1 number instead of a percentage string so the calc can do `var(--thumb-w) / 2 + var(--past-frac) * (100% - var(--thumb-w))`. A single `--thumb-w` CSS variable drives both the thumb dimensions and the gradient/padding offsets, so the small-screen variant only needs to override one value (24 px on the 7" kiosk vs 32 px default — also bumping default 28 → 32 for slightly more grab area now that the layout is settled). Asymmetric right-margin from the previous fix retired since the padding handles the edge case symmetrically and properly.

### Added
- **Radar source toggle — Environment Canada as an alternative to RainViewer (Phase A: visual layer only)** — new Settings → Advanced "Radar source" preference (`rainviewer` (default) / `eccc`), persisted to `localStorage`. When `eccc`, the Leaflet radar layer switches from RainViewer's pre-rendered PNG tiles to Environment Canada's WMS GeoMet endpoint (`geo.weather.gc.ca/geomet`, layer `RADAR_1KM_RRAI`) for **6-min update cadence** vs RainViewer's ~10-min and authoritative Canadian radar (32 sites + NA composite, source of truth that RainViewer is downstream of). The radar timeline scrubber, play/pause control, and colour-scale legend are RainViewer-specific (the legend's palette matches RainViewer's intensity encoding, the scrubber drives RainViewer frame URLs) — they're hidden when `eccc` is active. **Server-side analyzer keeps using RainViewer regardless**, so tier/trend/AlertBanner stay on the same data path; this is purely a visible-layer swap. Phase B (port the analyzer to MSC's OGC API Coverages, with auto-source per `req.ip` geolocation, and wire ECCC's WMS time-dimension into the scrubber) is captured in `ROADMAP.md` and deferred behind real-world validation of Phase A on the Canadian fleet. Attribution per ECCC terms ("Radar courtesy Environment Canada"). EN / FR / ES under `settings.radarSource*`.
- **Radar animation timeline overlay (play/pause already existed; now scrub + speed + nowcast)** — the radar tile-cycling toggle in the bottom control bar has worked since v1, but it was a binary play/stop with a fixed 1-second-per-frame cadence and a hard-coded 10-frame past-only window. Three coordinated additions turn it into a proper storm-tracking control: (1) `getMapTimestamps` now fetches both `radar.past` (10 historical frames every 10 min) and `radar.nowcast` (3 short-range forecast frames) from RainViewer's `weather-maps.json` and tags each frame with `kind: "past" | "nowcast"`, so the timeline can surface the next 30 minutes of predicted radar in the same scrub. (2) New `<RadarTimeline>` overlay docked at the bottom-centre of the map shows the current frame's local time (timezone-aware via `mapTimezone`), a relative offset (`−40 min` / `now` / `+10 min`), a scrubber slider with a two-tone track (grey for past, amber for nowcast — split point driven by a CSS variable so the user can see at a glance where "now" sits), and a 1× / 2× / 4× speed-cycler button (`radarSpeed` lives in AppContext, persisted to localStorage). When the playhead lands on a nowcast frame the offset label switches to amber and adds a "forecast" prefix so observed and predicted radar are never confused. (3) The animation effect's per-frame interval is now `MAP_CYCLE_RATE / radarSpeed`, so the speed cycler takes effect immediately without restart, and the resolved current index is centralised through `radarFrameIdx` in AppContext (with a `lastPastIdx` default that anchors the playhead at the most recent past frame on initial mount — so the user sees current radar on first load, not the 90-min-old first past frame). Small-screen variant via `@media (max-height: 520px)` keeps the bar at clamp(220px, 50vw, 360px) and shrinks the speed button so it doesn't compete with the InfoPanel-collapse toggle on the right edge. EN / FR / ES strings under `radar.timeline.*` (`now`, `plusMin`, `minusMin`, `forecast`, `speedAria`, `scrubberAria`).
- **RainViewer in the Debug panel's Provider status section** — the panel's "Provider status" stripe queried five upstream status pages (Tomorrow.io, Mapbox, ipapi.co, LocationIQ, Anthropic Claude) but RainViewer was conspicuously absent despite powering both the radar map and the AI-summary radar paragraph. Adding it the conventional way (scrape `status.rainviewer.com/api/v2/status.json`) didn't work because RainViewer's status page is hosted on Hyperping rather than Statuspage.io and its public surface is a React SPA with no stable JSON endpoint. New `api-ping` provider type instead pings the actual RainViewer API URL the radar code already uses (`api.rainviewer.com/public/weather-maps.json`), with three indicator buckets: `none` when the response comes back under 3 s, `minor` when it's responsive but slow (≥ 3 s), `major` on timeout / unreachable. Slightly different semantics from the other entries — answers "is RainViewer's API currently answering?" rather than "is RainViewer self-reporting issues?" — but functionally what the kiosk owner cares about, and the latency reading surfaces slow-but-up situations that pure status-page scraping wouldn't. Cached 30 min like the other entries.

### Changed
- **Debug panel `npm audit` section retired in favour of a per-fork link to the repo's public dependency-PRs page** — the section read `<repo>/npm-audit.log` from disk and dumped its contents, but the file was a stale snapshot from the last `install.sh` run (since v2.4.x) and went out of date the moment Dependabot patched anything. Pis that ran an older `install.sh` were showing a long list of vulns that had already been resolved upstream, while macOS dev machines that never ran the old `install.sh` showed nothing at all — a confusing "did you run the script?" question that the section was never meant to ask. Renamed to "Vulnerability scan"; server now derives a per-fork URL pointing at `/pulls?q=is%3Apr+label%3Adependencies` from `git remote get-url origin` (same path the in-app updater uses, so a fork at `elewin/pi-weather-station` lands on its own PR list automatically). The PRs view is the public-facing source of truth for what Dependabot has opened and merged; the equivalent `/security/dependabot` alerts page is private to maintainers (404 for non-logged-in users), which would have been a confusing UX from a kiosk Chromium or a shared screen. The client section renders a one-sentence notice with a clickable link instead of dumping log content. EN / FR / ES strings added (`debug.vulnerabilityScan`, `debug.vulnerabilityScanNotice`); `debug.npmAudit` retired. `npm-audit.log` is no longer read by the server — Pis can safely `rm` the file (uninstall.sh's Phase 8 already cleans it up).
- **In-app updater detects divergence on every installed deploy/ artefact, not just the systemd service file** — the existing `serviceFileChanged` warning that v2.4.5 added to the Update modal hashed `deploy/pi-weather-server.service` against its installed copy at `~/.config/systemd/user/pi-weather-server.service`, but didn't extend that check to the other files `install.sh` copies into the user's home tree. Result: a fix to `deploy/start-server` (the kiosk launcher under `~/.local/bin/`) would land in the working copy via `git pull` but the *running* kiosk would keep using the old launcher until someone re-ran `bash deploy/install.sh` manually — the exact failure mode that hid the Chromium-singleton-lock-on-hostname-change fix from a Pi until it was diagnosed live. Generalises the existing single-file check into `checkDeployArtefactsChanged()` walking a per-platform list (Linux: `pi-weather-server.service`, `start-server`; macOS: `com.pi-weather-station.plist`), runs all the hash comparisons in parallel, and surfaces a `changedDeployFiles: string[]` array in the `/api/update-check` response. The Update modal now lists the divergent files inside the existing amber notice and switches the recommended command to `bash deploy/install.sh` (idempotent, only refreshes what changed) for any non-empty divergence — superseding the previous service-file-only `cp` + `daemon-reload` recipe. The one-click button stays disabled while divergence is detected, same as before. The legacy `serviceFileChanged` boolean is retired (the new array shape supersedes it); EN / FR / ES i18n string renamed to `update.deployArtefactsChanged` with copy reflecting the broader scope. Autostart files (labwc / wayfire / lxsession / XDG `.desktop`) aren't covered yet — their installed paths vary by display server and adding them would require detecting the active DE on the server side; a follow-up task in the project backlog.
- **`uninstall.sh` cleans runtime artefacts unconditionally before the project-dir prompt** — the script used to leave a small set of gitignored runtime files behind whenever the user opted to keep the project directory: `npm-audit.log` (legacy artefact from older `install.sh` runs), `server.log` (macOS launchd), `server/weather-cache.json`, `server/geolocation-cache.json`, `server/request-counts.json`, and the `report/` directory generated on demand by the Debug panel. New Phase 8 wipes all of them inconditionally — they're pure derived data with no user content, so a prompt would just be friction. If the user goes on to remove the project directory in Phase 9, this is a no-op; if they keep it, the working copy now lands as clean as a fresh `git clone`.
- **`install.sh` no longer drifts the lockfiles + Dependabot now owns vulnerability patching** — observed live on the Pi we'd run `bash deploy/install.sh` on after a hostname change: three tracked files (`package-lock.json`, `client/package-lock.json`, `client/dist/bundle.min.js`) sat dirty in the working copy, blocking the next in-app updater run with the misleading "Local uncommitted changes would be overwritten" pre-flight error. Root cause was four separate drift vectors in `install.sh`'s Phase 4: `npm install` re-resolves the lockfile, `npm audit fix` mutates lockfile + `package.json`, the same pair runs again in `client/`, and `npm run prod` rebuilds `bundle.min.js` deterministically-but-not-byte-identically. None of these are needed on a Pi: `client/dist/bundle.min.js` is committed to git so the kiosk serves the canonical master build, and the in-app updater already uses `npm ci` for exactly this anti-drift reason. Phase 4 now (1) installs server deps with `npm ci --no-audit --no-fund`, (2) skips the entire client phase by default — no `node_modules` written under `client/`, no rebuild — falling back to a build only if `--rebuild-client` is passed (developer scenario) or `bundle.min.js` is missing (accidental deletion), (3) drops `npm audit fix` entirely, since auditing on the device produced patches that were untested, inconsistent across Pis, and only ran at install time anyway. Vulnerability scanning + automatic security PRs now live on GitHub via `.github/dependabot.yml`: Dependabot opens grouped weekly PRs (dev-deps and prod-deps grouped separately for both root and `client/`, GitHub Actions on a monthly cadence, major bumps stay individual), reviewed and merged in dev where they can be tested, then propagated to every Pi via the in-app updater's `npm ci`. `readme.md` and `docs/logs.md` updated to point at Dependabot for current vuln status and to label the legacy `npm-audit.log` as no-longer-updated. Net diff in `install.sh`: -25 lines, install completes in seconds instead of minutes on the Pi, future installs no longer leave the working copy dirty.
- **Per-direction trend weighting — samples in "leaving" directions count one tier less for the ring's tier decision** — the morning false-positive screenshot was caught by hysteresis (one rogue pixel can't promote a ring on its own anymore), but a related failure mode would still slip through: a real precipitation band passing the user from approach to recession sits at the same raw intensity throughout, so two samples both at intensity 4 in the same outbound direction would still escalate the ring to orange even though the cell is on its way out. Symmetric refinement to the existing approaching-ring tier bump: a sample whose direction has been moving outward by more than the unit-aware shift threshold (5 km / 8 km on the inner / outer ring) over the 45-minute window now contributes its `intensity - 1` to the tier-deciding intensity, while approaching and stable directions keep full weight. Same evidence bar as the existing approaching detection — we only down-weight when the per-direction shift logic has the same confidence it would need to trigger a v2 bump on the other side. `computeRingTrend` was refactored into a `computePerDirectionTrends` primitive (Map<dir, "approaching" | "leaving" | "stable">) and a thin `summarizeRingTrend` collapser that preserves the existing approaching-wins-ties contract for the ring-level label. Diagnostic log gained a `dirs=aA/lL/sS` summary so post-mortem on a "why did the tier drop?" question can confirm the per-direction down-weighting fired.
- **Radar prompt formatter — only non-zero samples listed within the active annulus, fully-clear directions omitted entirely** — the previous "compressed" formatter had a Tier 3 rollup that collapsed an all-clear direction inside the active annulus to a single `DIR : clear` line, but every other direction still listed all 10 of its annulus distances regardless of how many were zero. On mid-cluttered radar geometries (the 0-25 % bucket of the compression-stats report — ~43 % of measured frames), that meant ~12 chars × ~10 distances × ~30 directions even when most of those samples were clear. New behaviour: directions with no precipitation in the annulus are omitted entirely; within an active direction, only the non-zero samples are listed. The aiSummaryCtrl preamble was updated in lockstep to declare the convention to Claude — *"any direction not listed is clear at every sampled distance in the active range, and any distance not listed inside a listed direction is clear at that specific sample point"*. Verified end-to-end: a real Montréal frame went from ~5000 chars compressed to ~2600 (61 % reduction), and Claude's resulting `Analyse radar` paragraph kept the same spatial precision (mentions specific bearings, distance ranges, intensity tiers, and trend) it had before. Compression-stats report taken right after the change shows 100 % of frames now in the 50-75 % bucket.
- **Hysteresis on the radar-ring tier — N-th highest sample (N=2) decides the colour, not the single max** — the morning false-positive screenshot from yesterday had a single sample at intensity 4 sitting right inside the 50 km zone painting the inner ring orange even though the visible cells were 80-100 km out. With 161 inner samples (1 + 16×10) and 320 outer samples (32×10), letting one rogue pixel decide the tier amplifies sampling noise, tile-boundary artefacts, and isolated bright pixels into full alarm-tier escalations. New behaviour: `getRiskLevels` computes the tier from the 2nd-highest sample on each ring instead of the max. A real precipitation cell large enough to matter typically covers several adjacent samples on the dense grid; if only one sample reads heavy and all neighbours read calm, that's much more likely to be sampling noise than a 5 km-wide cell sitting between samples. The `BUMP_MIN_INTENSITY ≥ 2` gate on the v2 trend bump now uses the same hysteretic intensity, so we never bump on a tier we wouldn't have entered without hysteresis. The raw `maxIntensity` is still emitted server-side for the diagnostic log (`[risk] inner=orange↑(max=5,tier=4,…)` makes it obvious when hysteresis is doing work) but is no longer kept on the client — the AlertBanner now reads a new `bumped: boolean` field the server emits directly, since deriving it client-side from `level vs naturalTier(maxIntensity)` broke once the tier and the raw max could legitimately disagree. `naturalTier()` removed from the client.

### Fixed
- **`start-server` clears stale Chromium singleton locks on hostname change** — observed live on a kiosk Pi after a `sudo raspi-config` hostname change: the desktop session came up cleanly but the Chromium kiosk never opened, with no GUI error and no log line obvious enough to find. Root cause turned out to be Chromium's profile lock format: the `~/.config/chromium/SingletonLock` symlink target encodes the holding process's hostname (`HOSTNAME-PID`) as a legacy safeguard for shared-NFS setups, and Chromium refuses to launch when the lock's embedded hostname differs from the current one (« profile in use by another computer »). The kiosk's desktop session has nowhere to surface that error, so the failure is invisible until the user opens a terminal and runs `start-server` by hand. `start-server` now reads the lock symlink target before launching, and clears the lock + companion `SingletonCookie` / `SingletonSocket` files **only when the embedded hostname differs from the current one** — a Chromium genuinely running on the same host keeps its lock untouched. Same defensive cleanup applied for Chrome / Edge / Brave profile dirs (each browser uses its own `~/.config/<vendor>/` subtree). One-line stderr notice when a stale lock is cleared so the next reboot's journal shows what happened.
- **AlertBanner copy softens when the precipitation band is moving away** — yesterday morning's screenshot captured a pure false-positive: orange banner ("Précipitations fortes à proximité"), orange dashed circle, but the actual cells were south-west of Montreal at 80-100 km and visibly drifting outward, the sky was clear at the kiosk, and the AI summary itself said *« elles s'éloignent lentement »*. The original `computeRingTrend` was deliberately silent on departing bands ("departing bands aren't called out separately — they don't change the displayed tier"); the assumption being that a leaving band wouldn't keep the inner ring at orange anyway. That assumption breaks at the boundary — a single sample at intensity 4 sitting right inside the 50 km zone keeps the ring orange even as the cell visibly drifts out. Two coordinated changes: (1) `computeRingTrend` now returns `"leaving"` when no direction qualifies as approaching but at least one shows the symmetric outward shift exceeding the same threshold (approaching still wins ties — an orange ring with two bands, one in and one out, stays a safety concern); (2) `AlertBanner` picks new `alert.orangeLeaving` / `alert.redLeaving` keys when the source ring's trend is `"leaving"` — *« Précipitations fortes mais s'éloignent »* / *« Précipitations sévères mais s'éloignent »* — atones the wording without changing the dashed-circle tier, which still reflects current intensity. EN/FR/ES strings added.
- **Radar prompt formatter falls back to the legacy block when its output would be longer** — the compression metric (added in 1b0d240) had been showing -1.2 % as the worst case across multiple morning reports: in certain mid-cluttered radar geometries (lots of varied non-zero readings, no rollup opportunities), the hierarchical "compressed" formatter's per-direction headers and section overhead outweigh the savings, producing a block 1-2 % longer than the naive baseline. `analyzeRadar` now compares the two outputs and emits whichever is shorter, so the prompt sent to Claude is never larger than naive. Bonus: `compressionStats.record()` already accepts the chosen-vs-legacy ratio, so the metric now floors at 0 % rather than going negative — no clamp needed. Same effective minimum, honest accounting.
- **Radar tiles now rendered at native 512 px (was downscaled to 256)** — same latent bug v2.11.0 caught on the Mapbox basemap, still present on the RainViewer overlay. The radar URL requested 512 px tiles (`/512/{z}/{x}/{y}/...`) but the `<TileLayer>` was missing the matching `tileSize={512}` and `zoomOffset={-1}` props, so Leaflet treated each PNG as a 256 px tile and downscaled it — paying the bandwidth without the resolution. Adds both props on the radar layer and bumps `maxNativeZoom` from 7 to 8 so it stays consistent with the new offset (Leaflet zoom 8 → server zoom 7, RainViewer's documented native ceiling). Visible improvement at kiosk zoom levels (≥ 8) where radar tile pixels were previously aliased. Cherry-picked from [@elewin](https://github.com/elewin)'s upstream [PR #77](https://github.com/elewin/pi-weather-station/pull/77), which applied the same triplet to the radar layer in his fork — his PR description was also where we learned RainViewer has explicitly capped their free-tier API to native zoom 7.

---

## [2.12.0] - 2026-05-04

### Fixed
- **InfoPanel width now scales with the `fontSize` zoom** — the panel column was a fixed 300 screen px while its contents were CSS-zoomed by `fontSize` (`{s: 0.85, m: 1.0, l: 1.15}`). At size L the contents zoomed up 15 % but the column didn't, so the right column of stats (precip / cloud / wind / humidity) overflowed and the panel's right edge clipped the trailing `%` on every value. Symmetric fix: width now scales with the same factor (255 / 300 / 345 px for S / M / L), so the contents always see ~300 CSS px of internal layout space regardless of size. Height was already adjusted via `calc(100dvh / fontSizeZoom)`; width was the asymmetric half that caused the clipping.
- **AQI source selection now picks the geographically closest hit, not just the first one in priority order** — yesterday's strict priority chain (Mtl → RSQAQ → ECCC, first non-null wins) produced an effect-edge bug at a kiosk off the island: the closest Montreal station sat right at the 50 km cap and won the chain, even though the RSQAQ network had a station 8 km away. The orchestrator now runs the two MELCC sources in parallel (each is a single cached upstream fetch, so this is essentially free) and picks the candidate with the smallest `stationDistanceKm`. ECCC stays sequenced after — its per-station walk for defunct stations (up to six HTTP calls) makes it expensive to run speculatively, and its 300 km cap is wide enough that geographic comparison doesn't add value when MELCC has any coverage. Bonus side-effects worth noting: Longueuil now correctly resolves the provincial "Longueuil" station (3 km) instead of crossing the river to a Montreal-island station (4 km), and Laval lands on "Laval - Chomedey" (0 km) instead of any Mtl station ~10 km away. Quebec city and Sherbrooke unchanged because their nearest source had always been clearly closest. Toronto / Vancouver / Newfoundland still ECCC. The 50 km Mtl cap stays as-is — the cap is no longer the load-bearing safety net, just a cheap pre-filter to avoid scoring stations that obviously can't win.

### Documentation
- **`settings.example.json`, `CLAUDE.md`, `SECURITY.md`, `docs/api.md` — list `airNowApiKey` and `openAqApiKey` everywhere** — four spots referenced the old set of API key fields and would have sent fresh installers down the wrong path: the bootstrap template, CLAUDE.md's External Services table, SECURITY.md's settings whitelist section, and docs/api.md's whitelisted-top-level-keys line. Adds the two new keys plus inline rows for AirNow and OpenAQ in the External Services table (and the recently-shipped MELCC sources / gov-alerts services that were also missing from that table).
- **`docs/logs.md` — single source of truth for log locations** — three different sources said three slightly different things about where the server log lived (CLAUDE.md said `<repo>/server.log` flat, the systemd unit's header pointed at `journalctl`, and the readme had `tail -f /tmp/weather-server.log` snippets scattered through install sections), which made for at least one debugging session this morning where journalctl was checked for output that was never going to be there. Captures the full picture in one file: `/tmp/weather-server.log` on Linux (because `install.sh` always writes a drop-in pinning `StandardOutput`/`StandardError` to that path so the file is easy to `tail`/`grep`/`logrotate`), `<repo>/server.log` on macOS (launchd plist points there), what `journalctl` actually contains on Linux (systemd lifecycle events only — start/stop/exit/ExecStartPre — never the application's `console.log`), and the related artefacts that share the directory but aren't logs (`npm-audit.log`, `request-counts.json`). Cross-linked from CLAUDE.md, `deploy/pi-weather-server.service`'s header comment, and the readme's Debug-panel section so anyone following the obvious trail lands on the right answer.

### Added
- **OpenAQ as the global air-quality fallback** — closes the geographic gap left by MELCC (Quebec) + AirNow (US) + ECCC (Canada): for kiosks anywhere outside North America the badge has been falling back to Tomorrow.io's `epaIndex` (paid Air Quality data layer) and silently going dark. OpenAQ aggregates ~150 countries of government-monitoring data via a free per-install API key (sign up at `explore.openaq.org/register`); the source skips silently when the key isn't configured, so a North-America-only install pays nothing for it. New `server/airQualitySources/openaq.js` queries `api.openaq.org/v3/locations` for the nearest station within 25 km, then `/locations/{id}/latest` for the latest reading per sensor — both cached together for 30 min. OpenAQ doesn't pre-compute AQI, so the source converts raw concentrations to EPA-canonical units (µg/m³ for particulates, ppm for O3/CO, ppb for NO2/SO2 — converting from µg/m³ at 25 °C / 1 atm where needed) and applies the official EPA breakpoint formula per supported pollutant (PM2.5, PM10, O3, NO2, SO2, CO), then takes the worst-case sub-index across what the station reports — same methodology EPA itself uses for "current AQI". The new `epaAqiFromConcentration` helper in `_shared.js` is reused by any future source that ships raw pollutants. Slots into the orchestrator's parallel batch as a fourth source; the closest-wins picker handles every border zone naturally without an explicit country gate (a kiosk just inside Mexico picks OpenAQ at 10 km over AirNow at 80 km across the US border, without any code change). Reports `source: "OpenAQ"`, `scale: "epa"`, `kind: "observation"`. New `openAqApiKey` field in Settings (matches the AirNow / Anthropic pattern: per-install secret, masked to a boolean for remote clients via `API_KEY_FIELDS`). Adds `OpenAQ` to the Debug panel's Services section.
- **EPA AirNow as the US air-quality source** — the AQI badge has been dark for any US location since v2.6 because Tomorrow.io's `epaIndex` requires a paid Air Quality data layer the kiosk owner doesn't have. EPA AirNow closes the gap with a free per-install API key (sign up at `docs.airnowapi.org`, rate-limited 500 calls/h, generous for our 30-min poll). New `server/airQualitySources/airnow.js` exports the same `tryAqi(lat, lon, opts)` shape as the existing sources and slots into the orchestrator's parallel batch alongside the two MELCC networks; the closest-wins picker handles US/Canada border zones naturally without an explicit country gate (Plattsburgh NY → AirNow at 5 km wins over MELCC at 30 km across the border; Lacolle QC → MELCC at 5 km wins over AirNow at 30 km). The source returns `{ scale: "epa", kind: "nowcast", source: "AirNow", pollutant: "PM2.5"|"O3"|"PM10", ... }` — the badge already understood the four-tier vocabulary thanks to AQHI/IQA work; new `categoryForEpaAqi` in `_shared.js` maps the 0–500 EPA scale to `low`/`moderate`/`high`/`veryHigh` at the EPA palette's own orange→red split (150). `kind: "nowcast"` is the most accurate label — AirNow reports the NowCast 12-h weighted average for PM2.5/PM10 and 1-h averages for O3, both of which are EPA's official current-observation methodology rather than instantaneous spot values; the badge tooltip surfaces "NowCast" so the user knows the number is real-time-ish but not raw-instantaneous. New `airNowApiKey` field in Settings (matches the `anthropicApiKey` pattern: per-install secret, masked to a boolean for remote clients via the existing `API_KEY_FIELDS` whitelist). Without a key the source no-ops to null and a Canadian-only install pays nothing for it. Adds `EPA AirNow` to the Debug panel's Services section. Verified end-to-end against the live endpoint with `airNowApiKey` configured.
- **Government severe-weather alerts in the AlertBanner (NWS for the US, ECCC for Canada)** — the banner used to derive its tier purely from the radar (orange/red dashed-circle colours surfacing as a localised "Précipitations fortes/sévères" string), which is great for storms that radar can see but silent for warnings that aren't really about precipitation: tornado watches, wind advisories, freezing-rain warnings, heat warnings, etc. Now `<AlertBanner>` first checks for active government alerts at `mapGeo` and lets a NWS or ECCC alert outrank the radar tier — when one is active at orange/red severity, its localised event title (NWS `event` like "Wind Advisory", ECCC `alert_name_en/fr` like "Rainfall warning" / "Avertissement de pluie") plus a `[NWS]` or `[ECCC]` source badge replaces the radar wording. Yellow/minor advisories stay out of the banner on purpose (small craft advisories, frost watches fire often enough that promoting them to a permanent banner would devalue the louder ones); they're still in the API payload for future expansion-on-tap UI. New `GET /api/weather-alerts?lat&lon` endpoint runs the two regional sources in parallel — NWS via the native `?point=lat,lon` query (free, no API key, descriptive User-Agent required) and ECCC via the same `api.weather.gc.ca/collections/weather-alerts` pygeoapi collection that already serves AQHI. The collection's `bbox` filter is non-functional on this instance, so the strategy is to fetch all active Canadian alerts once (≤50 features, ~30-100 KB), cache the list server-side for 5 min, and run point-in-polygon locally per request — bilingual EN/FR is built into every property and preserved through to the client. Each source filters by a rough national bounding box before calling so a Quebec kiosk doesn't generate a guaranteed-400 NWS request every poll, and a Texas kiosk doesn't run a wasted PIP scan over Canadian polygons. Failures isolated: one source erroring out doesn't blank the other. Adds `NWS (severe weather alerts)` and `Environment Canada (severe weather alerts)` to the Debug panel's Services section. Outside US/CA, both sources skip the call and the endpoint returns `{ alerts: [] }` — Europe (MeteoAlarm) and other regions are a roadmap follow-up.
- **Quebec air-quality observations from MELCC (provincial RSQAQ + Ville de Montréal RSQA)** — every Quebec marker was previously falling back to ECCC's twice-daily forecast bulletin (Quebec stations don't currently publish to `aqhi-observations-realtime`); for Montreal the badge value matched the EHHUN forecast 10 km from downtown, and for Quebec city, Sherbrooke and other points off the island the badge had to walk to whatever distant station ECCC could resolve. Two real-observation sources now sit in front of ECCC in the priority chain — both free, both CC-BY, both indexed on Données Québec, no API key:
  - **MELCC RSQA Montréal** (`donnees.montreal.ca` CSV, `vmtl-rsqa-indice-qualite-air`) — covers the island of Montréal, hourly real-time (~50 min after the hour). The CSV is one row per (station, pollutant, hour); the source rolls the latest hour up to one IQA per station via max-of-pollutants per the official methodology, then serves the nearest station within 50 km.
  - **MELCC RSQAQ provincial** (ArcGIS FeatureServer behind `iqa.environnement.gouv.qc.ca`, `rsqaq-indice-de-la-qualite-de-l-air` on Données Québec) — covers all of Quebec except Montreal island (excluded by intergovernmental agreement; the city runs its own network published by the Montreal source above). Hourly real-time, returns the nearest valid station within 200 km.
  Verified end-to-end against the live endpoints on 2026-05-03: Montréal centre-ville now resolves "75 Ontario Est" (IQA=28, observation, 1 km) instead of EHHUN's forecast 10 km away; a point off the island resolves its nearest RSQAQ station (2 km) instead of an ECCC fallback 169 km away; Québec city resolves "Québec — Vieux-Limoilou" (1 km, observation) instead of EHTWR's forecast. Toronto / Vancouver / Newfoundland remain on ECCC AQHI as before. The badge label switches to "IQA" for the Quebec sources and stays "AQHI/CAS" for ECCC; the badge tooltip shows the source-specific label and the Debug panel "AQI SOURCE" row surfaces the chosen station + scale + kind for any backend.
  Refactor: `airQualityCtrl.js` is now a thin orchestrator that walks `[melccMtl, melccRsqaq, eccc]` in order; each source lives in `server/airQualitySources/` and exposes a normalised `tryAqi(lat, lon)` that returns `{value, category, source, scale, kind, stationName, stationDistanceKm}` or null. Adding tomorrow's NWS-alerts and EPA AirNow source slots into the same shape with no orchestrator changes.
- **Debug panel — AQHI SOURCE row** — when the badge resolves an Environment Canada AQHI value, the Debug panel's Client KPIs grid now shows a dedicated row with the chosen station's name, distance, observation/forecast `kind`, and the raw value (e.g. `Cornwall — 109 km — observed — AQHI 2.8`). Without this row the only place to see *why* the badge picked a 109-km-away station for Montreal was the Services table comment, which uses the cryptic station ID and is easy to miss; the dedicated row makes the data quality of the badge legible at a glance. Sourced from `aqhiInfo` lifted into AppContext (the badge component now publishes its existing 30-min poll there instead of keeping local state) so the row updates in lockstep with the badge with zero extra requests.
- **AQHI falls back from observation to forecast when the station's hourly observation is missing** — Quebec province's AQHI stations (EHTWR Quebec, EHHUN Montreal, etc.) currently publish twice-daily forecast bulletins (06:00 / 17:00 local) but their observation pipeline at `aqhi-observations-realtime` returns zero features. The widened-radius fix from earlier today worked around it by walking out to Edmundston / Cornwall (~230 km), but a "Quebec — 230 km" tooltip is misleading when there's a perfectly authoritative AQHI value for Quebec itself, just predicted rather than measured. Now `fetchAqhi(stationId)` tries `aqhi-observations-realtime` first and, when empty, queries `aqhi-forecasts-realtime` for the forecast row whose `forecast_datetime` is the latest hour ≤ now (falls back to the earliest future hour if every row is in the future). The endpoint surfaces `kind: "observation" | "forecast"` so the badge tooltip can honestly say "observed" vs "forecast" — the value is still official Health Canada AQHI either way. Verified: Quebec city now resolves EHTWR's forecast (AQHI=2 at 1 km) instead of Edmundston's observation 230 km away; Toronto continues to prefer FCWYG's live observation. Adds `badges.aqiKindObservation` / `badges.aqiKindForecast` keys in EN/FR/ES.
- **AQHI station-search radius widened to 300 km, walk to 6 candidates** — initial 150 km / 4 candidates was too tight: on May 3 2026 the entire province of Quebec had no active station reporting (EHTWR Quebec, EHHUN Montreal both defunct), so kiosks off the island showed an empty AQI badge despite Cornwall and Edmundston (NB) being within reach. Bumping the cutoff and walk depth lets them pick up Cornwall (169 km) or Edmundston (230 km) — regional rather than local readings, but the tooltip surfaces station name + distance so the user can judge relevance themselves.
- **AQI badge backed by Environment Canada's free AQHI feed** — the AQI badge added a few days ago has never displayed for the kiosk's actual user because Tomorrow.io's `epaIndex` requires the paid Air Quality data layer. Now `<UvAqiBadges>` prefers Environment Canada's free [AQHI](https://api.weather.gc.ca/) (Cote air santé) when the marker is in Canada, and only falls back to Tomorrow.io's `epaIndex` outside coverage. New `GET /api/air-quality?lat&lon` endpoint walks the published `aqhi-stations` list to find the nearest active station within 150 km — defunct stations (Montreal's "EHHUN" is the obvious example: in the published list but returns zero current observations) are skipped by trying the next four nearest until one has a recent observation. Per-station observations cached 20 min server-side; the station list itself cached 24 h. Adds "Environment Canada (AQHI)" to the Debug panel's Services section. Badge tooltip shows the source (Health Canada AQHI vs Tomorrow.io EPA) plus the station name and distance when ECCC is the source. AQI badge tier vocabulary unified to four categories (low / moderate / high / veryHigh) since the underlying scales (AQHI 1-10+ and EPA 1-6) both map cleanly onto Health Canada's four-tier risk model.

### Changed
- **Radar trend tuning: gate bumps on intensity ≥ 2, ring-aware inward-shift threshold** — analysis of a full storm cycle on May 3 2026 (~10h30, 125 polls, 32 v2 bumps) showed two refinements worth shipping:
  - **Bump suppression at intensity 1** — ~25 % of bumps were `max=1 + approaching` events that surfaced an orange banner for what was essentially drizzle. The AI summary already mentions light precipitation in its narrative when relevant; the radar tier doesn't need to escalate for it. New gate: bump only applies when `maxIntensity ≥ 2` on the ring (light + above). All meaningful bumps from the analysed cycle (orange↑ from max=3, red↑ from max=4 sustained 50 min during peak intensity) are preserved.
  - **Ring-aware inward-shift threshold** — inner ring keeps the 5 km / 3 mi threshold; outer ring now uses 8 km / 5 mi. The same physical shift is a smaller fraction of the outer-ring radius (5 km / 50 km = 10 %, vs 5 km / 100 km = 5 %), and the analysed cycle showed only 1 outer bump in 10 h with the inner threshold — too tight to catch genuine outer-ring approaches. The proportional 8 km threshold should produce a more sensible outer-bump rate without flooding it with noise.
- **Radar sampling geometry densified ~10× (57 → 481 points), trend threshold relaxed, server-side trend logging added** — overnight observation showed the previous geometry (8 inner + 16 outer directions, 4 + 3 distances per ring = 57 points) was too sparse to reliably catch real approaching cells: a moderate band that visibly crossed both rings drifted between sample positions, leaving `trend: stable` throughout. Three coordinated fixes:
  - **Geometry**: inner ring is now 16 directions (every 22.5°) × 10 distances (every 5 km / 3 mi from 5–50 km / 3–30 mi); outer ring is 32 directions (every 11.25°) × 10 distances (every 5 km / 3 mi from 55–100 km / 33–60 mi). 481 points total when extendedRadius is on. Where outer bearings match the 16 inner cardinals, samples merge into one direction block in the AI prompt for a denser radial profile per direction.
  - **Trend threshold**: lowered from intensity ≥2 to ≥1 in `computeRingTrend` so light-precip approaches (intensity 1, the most common case in stratiform systems) actually contribute to the inward-shift detection. The denser direction grid absorbs the extra noise from light samples.
  - **Diagnostic logging**: `getRiskLevels` now emits one `[risk]` line per call to `console.log` (visible in `journalctl --user -u pi-weather-server`) with the cache key, both rings' base intensity, trend, and final tier (with `↑` marker if v2 bumped). Lets a "why did the banner fire then?" question be answered from logs instead of guesswork.
- **`advanced.ai.doubleOuterPoints` setting removed** — the new dense geometry always uses 32 outer directions when `extendedRadius` is on, so the toggle no longer has any effect. The setting is dropped from the UI and AppContext; existing `settings.json` entries are silently ignored. Frees up one row in the Advanced settings panel.

### Added
- **Trend-aware radar-risk colouring (v2)** — the dashed-circle tier was previously a "right now" intensity score. Now `getRiskLevels` fetches the same 3-frame sequence (now / -15 min / -45 min) the AI summary already uses, computes a per-direction inward gradient on each ring, and bumps the displayed tier one notch (calm → yellow → orange → red) when at least one direction shows a precipitation peak that has shifted inward by ≥5 km (≥3 mi) over the 45-min window AND its projected arrival at the centre is under 30 min. Operational meteorology treats imminence as part of the warning, not just raw intensity — an "orange that's heading inward" is now displayed as red before the cell actually crosses the intensity-5 threshold. Snapshots are fetched in parallel and most tile reads hit the shared cache populated by the AI-summary analyzer, so the latency stays close to a single-frame fetch. The response now also carries a `trend` field per ring (`approaching` \| `stable`) for diagnostics and future UI use (no client change required for v2).
- **Bright radar-tier ring colours restored in light mode via dark-outline trick** — the previous fix for "yellow rings drown on cream basemap" muted the light-mode yellow tier to a goldenrod amber, which solved visibility but lost the visual link with the radar tile palette and brought the yellow visually too close to the orange tier. New `buildRingLayers` helper renders coloured rings in light mode as a solid dark outline beneath a brighter dashed coloured stroke — the outline does the heavy lifting on contrast, so the bright `#f0e600` / `#f08200` / `#e60000` work cleanly against the cream basemap. Dark mode keeps a single-stroke ring (no outline needed; the dark basemap supplies the contrast). Same solid-outline trick also applied to the per-point dot overlay.
- **Sampling-point dots are now colour-coded by their own intensity** — when the "Show sampling points" overlay is on, each dot used to be a uniform neutral colour regardless of what the radar showed underneath it; you had to mentally cross-reference the radar tile to see which probe was sitting in a heavy band. Now each dot picks its colour from its individual intensity using the same calm / yellow / orange / red mapping the dashed circles use, so a single glance shows exactly which directions and distances are contributing to the inner / outer ring's risk score. `GET /api/radar-risk` now returns `inner.samples` and `outer.samples` alongside the existing aggregate fields; the client builds an O(1) lookup keyed by `${direction}:${distance}` and matches it to the points it draws. Calm samples (intensity 0) keep the original neutral dot — the colour change is a positive signal, not a redundant one.
- **Persistent text alert banner in the InfoPanel for orange / red radar tiers** — the dashed-circle colour already conveys risk visually, but at-a-glance users sometimes miss the chromatic shift, especially on busy radar tiles. A new `<AlertBanner>` lives between the clock area and the scrollable weather section, surfaces a localised one-line message when the radar-risk analyser reports orange or red on either ring, and stays out of the way (renders nothing) for calm and yellow. Wording differentiates "in your area" from "approaching" based on whether the inner or outer ring is the source of the worst tier — so a storm 80 km out reads differently from one already on the marker. Background colour matches the ring tier (orange `#f08200`, red `#e60000`) so the banner and the dashed circles share a single visual language. Yellow stays ring-only on purpose to avoid alert fatigue. Risk state lifted from WeatherMap to AppContext so the banner and the circles consume the same source.
- **Centre sample point at the user's exact location for radar analysis** — the inner ring's nearest probes were at 5 km / 3 mi in 8 directions, leaving a hole on the marker itself: a small precipitation cell sitting right on the user (too narrow to extend out to 5 km in any direction) would slip through the geometry and the AI summary would honestly report "clear" while the radar tile clearly showed rain on top of the user. Both `analyzeRadar` (AI summary text) and `getRiskLevels` (dashed-circle colour) now sample at `(lat, lon)` itself, labelled `C` in the prompt's per-direction grid (`C : 0km moderate`) and rendered as the first sampling-point dot under the marker. Risk score still uses worst-case across the whole inner ring including the centre — no separate tier for "on top of the user", because the existing tier mapping already handles it correctly (a single intensity-5 reading on the centre sample is enough to flip the inner ring red).

### Documentation
- **`docs/radar-classification.md`** — captures the full RainViewer pixel → intensity → tier → display-colour pipeline in one place: the projection step, the 3×3 neighbourhood max sampling, the alpha and palette-distance thresholds, the NEXRAD level-III palette table, the server-side `RISK_LEVELS` mapping, and the client-side `RING_RISK_STYLE` / `DOT_COLOR_BY_TIER` palettes. Also lists the known limitations (single colour scheme, no precipitation type, no movement awareness, worst-case can over-report) and concrete future improvements (larger kernel, median instead of max, multi-frame confidence) — written to make the next "is this still the right tuning?" review fast.

### Changed
- **Radar analyzer samples a 3×3 pixel neighbourhood per probe instead of a single pixel** — single-pixel sampling on RainViewer tiles was noisy: a probe sitting between two bands, on an anti-aliased edge (alpha < threshold), or in a tiny gap inside a band would honestly report "clear" while the surrounding ~100 m on the radar tile clearly showed rain. Now `readPixelIntensity` reads the 3×3 window around each probe and returns the worst-case intensity. Cost is negligible (9 byte reads per probe instead of 1, no extra tile fetches), and the spatial dilution is ±1 pixel = ±100 m at zoom 7, well below the geometry's resolution. Both the AI-summary text and the dashed-circle/dot risk colouring benefit. Visible improvement: sampling-point dots that previously appeared neutral inside a precipitation zone (because the exact pixel landed in an anti-aliasing gap) now correctly pick up the surrounding intensity.
- **AI summary degrades gracefully when Tomorrow.io throttles** — pre-refactor, a single `/api/weather/current` failure (typically a 429 quota-exceeded) made `/api/weather-summary` return 500 and the entire "Résumé IA" section to disappear from the panel — even though the radar analysis and the cached forecast were both still available. Now Tomorrow.io failures are non-fatal: the controller logs the failure to the service status, drops the "Current conditions" paragraph from the prompt, tells Claude not to invent values for it, and renumbers the remaining paragraphs so what *is* available still gets summarised. Only when *all three* sections (current, period preview, radar) are empty does the endpoint return 503 and the client hide the section entirely. The radar analysis path is independent of Tomorrow.io, so most of the time the summary stays useful even during a Tomorrow.io outage.
- **Debug panel pre-registers all known external services** — the "Services" table only listed providers that had been called *at least once* during the current process lifetime. An absent row was ambiguous: "is Anthropic broken or just unused?". Now `serviceStatus` exposes a new `registerService(name)` helper, called at server startup for the eleven known providers (Tomorrow.io × 3, Mapbox, LocationIQ, ipapi.co, sunrise-sunset.org, RainViewer × 2, Claude, Homebridge). Pre-registered services appear with a neutral `—` status and "Not yet called" comment until the first real call overwrites them. The renderer treats null status / null lastCall as the "never-called" state instead of falling through to the error-red badge for `NaN`.
- **Debug panel hides CPU TEMP entirely on hosts without `/sys/class/thermal/thermal_zone0/temp`** — same UX as the new fan-speed row and the brightness slider: when a sensor isn't exposed by the platform (macOS dev machines, x86 without thermal zone 0), the row disappears instead of showing a perpetual "—". `null` from the server is now treated as "not available" rather than "no value yet". On Pis and Linux x86 with thermal zones, behaviour is unchanged.

### Added
- **Debug panel — fan speed (RPM) alongside CPU temp** — new row in the Server KPIs grid, populated from `GET /api/debug/fan-speed` (polled every 5 s while the panel is open, same cadence as cpu-temp). Server-side detection walks `/sys/class/hwmon/*/fan*_input` on first call and caches the resolved path; covers Pi 5 with the official Active Cooler (`/sys/devices/platform/cooling_fan/...` symlinked into hwmon), Pi 4 with PWM-fan overlays, and laptop x86 fans on Linux. The endpoint reports `available: false` on macOS / x86 without an exposed fan / Pis without a cooler — and the row hides entirely in those cases (same UX pattern as the brightness slider). Raw RPM rather than a normalised percentage so the value matches what `cat /sys/.../fan1_input` would print, and a 0-RPM stopped fan stays distinguishable from "no sensor" (null vs hidden row).
- **Radar-risk colouring on the dashed circles (v1)** — the inner and outer dashed circles around the user used to be a constant neutral colour, leaving readers to interpret the underlying radar bands themselves. Now each ring is tinted by the worst-case precipitation intensity sampled on it (calm / 🟡 yellow / 🟠 orange / 🔴 red), aligned with WMO / Météo-France / NWS conventions where intensity drives the colour and worst-case dominates the score. Inner and outer are evaluated independently — inner red = imminent, outer red while inner stays calm = approaching threat. Powered by a new `GET /api/radar-risk` endpoint that reuses the existing radar analyzer pipeline (5-minute cache, shared tile cache with the AI summary so polling adds no RainViewer requests on the common path). Client polls every 5 minutes; gated by the same `aiSummaryAvailable && radarAnalysisEnabled` flags as the circles themselves. Trend-aware bumping ("an orange that's heading inward becomes red before it crosses the threshold") is captured as v2 in `ROADMAP.md`.
- **Default map zoom is now user-selectable, current zoom shown in Debug** — the initial map zoom was hard-coded at `7` in `App/index.js` (was `9` in earlier versions). Adds a slider in Settings → "Default map zoom" with range 4–12, persisted in `localStorage` under `defaultMapZoom`. Sliding the control gives an instant live preview via a new `ZoomLevelHandler` (otherwise the change would only take effect on next load — confusing UX). Independently, a new `MapZoomTracker` listens to Leaflet's `zoomend` event and pushes the current zoom up to AppContext, so the Debug panel can show "MAP ZOOM" alongside the existing "SCREEN" / "JS HEAP" rows. Useful when tweaking the default to find the right starting view, and for diagnostics when users report "the radar looks weird at this zoom."
- **Distance unit setting (mi / km) drives the radar circles, sampling geometry, and AI summary** — previously the AI summary inferred imperial vs. metric distance from `speedUnit` (mph → miles, otherwise km), and the radar circles were hard-coded at 45 km / 90 km regardless of preference. Mph users got their distances in miles in the prompt but still saw `45 km` / `90 km` rings on the map, and there was no way to opt for km in the AI summary while keeping mph for wind. The new toggle in Settings → Units adds an explicit `mi` / `km` choice (default `mi`, matching the existing `mph` default). The Leaflet circles, the sampling-point overlay, and the prompt sent to Claude all switch in lockstep — and the inner/outer circles now round to clean values per unit instead of carrying the same kilometric numbers across both modes:
  - **`distanceUnit=mi`:** inner ring 30 mi, outer 60 mi; sample distances `3/10/20/30 mi` (inner) and `40/50/60 mi` (outer).
  - **`distanceUnit=km`:** inner ring 50 km, outer 100 km; sample distances `5/15/30/50 km` (inner) and `65/80/100 km` (outer).
  Stored client-side in `localStorage` (no server whitelist change). The summary cache key now includes `distanceUnit` so toggling never returns a stale snapshot. Older clients that omit the new query param fall back to inferring from `speedUnit`, so the upgrade is backwards-compatible.
- **`deploy/toggle-debug.sh` — companion to `toggle-remote.sh` for the DEBUG flag** — flipping the bug-icon panel on or off used to mean either editing `~/.config/systemd/user/pi-weather-server.service.d/override.conf` by hand (uncommenting `# Environment=DEBUG=true`, then `daemon-reload` + `restart`) or re-running the full `install.sh` flow. The new script reads the current state from `override.conf` (Linux) or the launchd plist (macOS), asks to confirm the inverse action, edits the env var, and reloads + restarts the service. It preserves the other directives in `override.conf` (StandardOutput, StandardError) untouched and re-comments the line on disable rather than deleting it, so the template stays consistent with what `install.sh` writes. Mirrors `toggle-remote.sh` in shape and naming for muscle memory.

### Documentation
- **`docs/ssl-custom-cert.md` is now bilingual** — the original was in French only, which was inconsistent with the rest of the docs (api.md, security-hardening.md, indoor-temperature.md, etc.) being in English with a `_fr` companion only where one was specifically authored. Renamed the existing file to `docs/ssl-custom-cert_fr.md` and added an English equivalent at `docs/ssl-custom-cert_en.md`. Both `readme.md` and `docs/security-hardening.md` now point to the EN version with a parenthetical link to the FR version.

### Changed
- **`install.sh` indoor-temperature prompt now lists Homebridge sensors and lets you pick by number** — previously the script asked for the exact `serviceName` string up front, leaving the user to track it down via the curl + jq recipe in `docs/indoor-temperature.md` before re-running install. Now the script queries `/api/auth/login` and `/api/accessories` itself (Python's `urllib`, no extra dependencies), filters services exposing `CurrentTemperature` / `CurrentRelativeHumidity` / `AirQuality`, groups them by `serviceName` so a single Dyson appears as one entry, and presents a numbered list with capability tags (`temp`, `humidity`, `air-quality`). The user picks by number; pressing `m` falls back to manual entry. Falls back automatically to manual entry on auth failure, network error, or empty list — install never wedges on a Homebridge hiccup.

---

## [2.11.0] - 2026-04-30

### Added
- **Display brightness slider** — a third entry in the Advanced settings → Display group lets the user dim the kiosk's screen via a slider (10%-100%, step 5%, default = current hardware value at first load). Implemented as `GET /api/brightness` (returns `{available, percent, max, ...}` or `{available: false}` for HDMI monitors / x86 / missing kernel overlay) and `POST /api/brightness` (localhostOnly — brightness physically affects the device's screen, no value in changing it remotely). The slider is hidden entirely when the server reports the backlight is not exposed, so the same UI works across the whole fleet (Pi 4B with 7" DSI, Pi 5 ED-HMI3010, CM5 with HDMI, Pi 5B with HDMI, macOS dev). 10% floor prevents accidental black screens. Live preview updates the screen as the user drags; the actual sysfs write is debounced 250 ms after release.
- **`install.sh` configures brightness control end-to-end** — new prompt under Phase 7 (Advanced features). When opted into: appends `dtoverlay=rpi-backlight` to `/boot/firmware/config.txt` (or `/boot/config.txt` on older layouts) with a `.bak` backup, creates `/etc/udev/rules.d/52-pi-weather-station-backlight.rules` to grant write access on `/sys/class/backlight/*/brightness` to the `video` group, ensures the user is in `video`, and reloads udev so the change takes effect immediately when a backlight is already exposed. The summary block warns about the reboot requirement when the overlay was just added. `uninstall.sh` removes the udev rule (the dtoverlay line stays — harmless and removing it would require another reboot).
- **Live radar opacity sliders for light and dark modes** — two sliders in the new Display group of Advanced settings, ranging from 5% to 100%. The map updates instantly while the slider is dragged (no save round-trip per tick). Persistence happens via a 500 ms debounce after the user stops moving the slider, so the user gets immediate visual feedback without spamming `PATCH /setting`. Defaults match the historical hard-coded values (70% light, 30% dark) — these were deliberately tuned so the radar reads well against each basemap, and the slider lets users pick a different point on the spectrum (e.g. lower opacity if the radar is overwhelming the map, higher if rain bands are too faint to see). Floor at 5% prevents the radar from disappearing entirely. Persisted under `advanced.display.radarOpacityLight` and `advanced.display.radarOpacityDark`.
- **New `<RangeSlider>` component** — reusable native-range-input wrapper with project styling (gold-accented track and thumb, scaling on hover/focus). Used by the radar opacity sliders and ready to be reused for the upcoming brightness slider. Custom `formatValue` prop lets callers control how the readout displays (e.g. `0.7` → `70%`).
- **Debug panel goes full-width on small screens** — on devices where the chart-tabs and InfoPanel-collapse features already activate (`max-height: 520px`), the debug overlay now extends across the full viewport width instead of leaving the historical 320 px gutter for the InfoPanel. On a 7" / 10" touchscreen kiosk, that's the difference between cramped two-column tables and tables that actually breathe. The built-in close button (X, top-right corner of the panel) is unchanged — it lives inside the panel itself, not on the InfoPanel, so closing the overlay still works even though the InfoPanel and its bug-icon toggle are visually covered. Same `matchMedia` breakpoint and live-detection pattern as the existing small-screen features.
- **Font-size setting now also drives the debug panel** — the existing Settings → Font Size control (S/M/L) previously only zoomed the InfoPanel. The debug overlay used a fixed `clamp()`-based scale that was readable on a dev monitor but cramped on the 7" touchscreen. Now the same setting also zooms the debug panel, with its own scale so the historical compact appearance stays available: S = 1.0× (current size, default-equivalent for users who like it dense), M = 1.15×, L = 1.30×. The mapping intentionally differs from the InfoPanel scale (0.85/1.0/1.15) because the debug panel's clamp() font sizes are already tuned tight — shrinking further would cross legibility floors. No new UI control: the Settings selector pilots both panels.
- **Dark-mode map style is now user-selectable** — companion picker to the light-mode selector, with two options: `dark-v10` (the historical default — classic Mapbox dark style) and `dark-v11` (modern variant with a slightly different palette and label rendering). No equivalent of `streets-v12` exists for dark mode in Mapbox's built-in catalogue. The dark grey InfoPanel background is unchanged across both options — only the basemap tiles differ — so no CSS custom-property plumbing was needed. Persisted under `advanced.display.darkModeStyle`. Server-side `ALLOWED_STYLES` whitelist updated to accept `dark-v11`.
- **Light-mode map style is now user-selectable** — new "Display" group at the top of Advanced settings with a 3-button picker for `light-v10` / `light-v11` / `streets-v12`. The InfoPanel, panel-toggle and radar legend backgrounds tint to match: cream (`rgb(238, 236, 232)`) for `streets-v12`'s warmer green/beige basemap, near-white (`rgb(247, 247, 247)`) for the paler `light-v10` and `light-v11`. Implemented via a single CSS custom property `--light-panel-bg-rgb` set on `:root` from a `useEffect` in `AppContext`, so all three surfaces stay synchronized with one source of truth. Persisted under `advanced.display.lightModeStyle`. Dark mode is unaffected.
- **`InlineToggle` accepts an `options` array for N-button selectors** — the previous boolean shape (`onLabel` / `offLabel`) still works for the existing AI toggles. The new shape (`options=[{label, val}, ...]`) supports 3+ choices and is what the new map-style picker uses.

### Changed
- **Light-mode basemap switched from `light-v10` to `streets-v12`** — the previous `light-v10` Mapbox style (`light-v10`) was so pale that city names and the radar's lighter precipitation cells faded into the background. `streets-v12` provides much higher contrast for labels and roads, and the saturated yellow/orange of the radar reads sharply against the green/beige basemap. Dark mode is unchanged (`dark-v10`) — the asymmetry is intentional, since each mode solves a different legibility problem and the dark map already worked well. The `streets-v12` style is added to the proxy's `ALLOWED_STYLES` whitelist in `server/proxyCtrl.js`.
- **InfoPanel light-mode background warmed from `#f7f7f7` to `#eeece8`** — the previous near-white panel looked clinical next to `streets-v12`'s warmer beige/green palette. The new neutral cream tone harmonizes with the basemap without becoming a thematic colour. The same value is applied to the small-screen panel-toggle button on the right edge of the map and to the radar legend overlay, so all three light-mode surfaces match.
- **Map `maxZoom` raised from Leaflet's default 18 to 20** — at the previous limit, even with the 512 px tile fix, neighbourhood-level features stayed cramped on the 7" touchscreen. `streets-v12` supports zoom levels up to 22 natively, so going to 20 stays well within the no-degradation zone and gives roughly 4× more zoom-in headroom without any visual loss. Applied to both `<MapContainer>` and the Mapbox `<TileLayer>` so Leaflet keeps fetching native tiles up to that level.

### Fixed
- **Advanced settings row is now an obvious tappable pill that auto-scrolls into view** — kiosk feedback: on the 7" touchscreen, the "Advanced settings" toggle row at the bottom of the Settings panel was hard to tap (small padding, no visual affordance signalling it was interactive — just a chevron next to plain text), and once expanded the user still had to scroll the panel manually to see what they had revealed. Two changes: (1) the row now has visible background and border styling with `padding: 0.7em 0.8em` for a comfortable touch target, plus hover/active states; (2) on expand, the section scrolls itself to the top of the surrounding Settings scroll container via `scrollIntoView({ behavior: "smooth", block: "start" })`, so the body is immediately visible without manual scrolling. Wrapped in `requestAnimationFrame` so the scroll happens after React has painted the expanded body.
- **Debug-panel close button is now a visible red pill instead of a corner X** — feedback from kiosk testing: the icon-only X (top-right, `right: 10px`) was hard to spot on the 7" touchscreen and even harder to tap accurately — users reported it felt like the icon was about to slip off the edge. Replaced with a 44×44 red circular button (Apple HIG / Material Design minimum touch-target size), bumped to `right: 16px` / `top: 16px` so it's safely inside the visible area regardless of how `zoom` skews coordinates, and z-indexed so nothing behind it can intercept the tap. Hover and active states for desktop testing.
- **AI weather summary now respects user unit preferences** — the prompt sent to Claude hardcoded `°C` and `km/h` regardless of what the user had selected in Settings, so a Fahrenheit user would see the right panel show "53°F" while the AI summary said "12°C" right next to it. Same problem with wind speeds (always km/h) and radar-analysis distances (always km). The client now passes `tempUnit` and `speedUnit` to `/api/weather-summary`; the server converts source values from Tomorrow.io's metric defaults using the same formulas as the existing `convertTemp`/`convertSpeed` helpers, formats them with the matching unit symbols, and adds an explicit instruction to Claude to keep the same units throughout its response. The radar analyzer's distance formatting follows the speed unit (mph → miles, kmh/ms → km). Both caches (AI summary + radar analyzer) include the unit preferences in their keys so toggling Settings never returns a stale snapshot in the wrong units.
- **Mapbox tiles now render at native 512 px resolution instead of being downscaled to 256 px** — `WeatherMap`'s `<TileLayer>` was using Leaflet's default `tileSize` of 256 px, but Mapbox's Static Tiles API serves 512×512 PNGs by default for built-in styles. The mismatch meant Leaflet displayed each 512 px image into a 256 px slot, scaling everything down by 2× — labels, roads, and icons all appeared at half their intended size, blurry on the 7" touchscreen. Add `tileSize={512}` and `zoomOffset={-1}` (the canonical pair for Mapbox 512 px tiles in Leaflet) so tiles render at native resolution with the correct geographic alignment. Effect: city names and road labels are now legible at the kiosk's typical zoom levels without any other change.
- **Radar-analysis dashed circles (45 km / 90 km) now visible on the streets-v12 basemap** — the circles used `weight: 1` and `opacity: 0.45`, which read fine on the very pale `light-v10` basemap but disappeared into the green/beige variation of `streets-v12`. Bumped to `weight: 2` and `opacity: 0.85` so the dashed outline reads clearly across forest, water, urban, and farmland tiles. Sampling-point dots are unchanged — they were already rendered at higher opacity and remained visible. Dark mode is unaffected (the same higher values still look correct on the dark basemap).

### Documentation
- **New `docs/ssl-custom-cert.md`** — full reference for replacing the auto-generated self-signed certificate with one from a real CA (Let's Encrypt, corporate CA, mkcert). Covers the file replacement procedure, three typical scenarios, the auto-regeneration caveat (`server/index.js` regenerates a self-signed cert if `cert.pem` is missing or expired — so a custom cert can be silently overwritten on restart if it's let to expire), format conversion from PKCS#12 / DER / encrypted keys, and verification commands. Linked from the readme's first-launch note and from `docs/security-hardening.md`.
- **`docs/security-hardening.md` gains a "Cost-related controls" section** — captures the rationale for keeping `advanced.ai.*` settings behind the `localhostOnly` boundary: beyond the classical security argument, these toggles directly affect Anthropic API billing (prompt size, paragraph count, sample-point density). The section spells out the per-toggle impact, the enforcement points (server route + UI), and recommends per-key quotas + per-device API keys for multi-Pi deployments. The threat model in the same doc gains a corresponding bullet. A code comment on the `PATCH /setting` route in `server/index.js` mirrors the rationale for future maintainers tempted to relax the rule for "harmless preferences".

---

## [2.10.1] - 2026-04-27

### Fixed
- **Advanced settings now visible from remote clients (read-only)** — the section was hidden entirely on remote because the toggles save via `PATCH /setting` (localhostOnly). Hiding it left users wondering "where did my advanced settings go?". Show the section everywhere; on remote, the toggles render with reduced opacity and ignore clicks, and an amber notice at the top of the section points the user toward the SSH-tunnel workflow for actual changes. The localhostOnly write boundary is preserved unchanged — this is purely a UX clarification.

---

## [2.10.0] - 2026-04-27

### Added
- **CPU temperature in the debug panel** — a new live row in the SERVER KPIs section shows the CPU temperature in degrees Celsius, refreshed every 5 s while the panel is open. Read from `/sys/class/thermal/thermal_zone0/temp`, which works on Raspberry Pi (any model), Linux x86, and most embedded boards; falls back to `—` on platforms that don't expose the file (macOS). Color-coded thresholds: green below 60 °C, orange 60–74 °C, red 75 °C and above (close to the Pi 4's ~80–85 °C throttling threshold). The value is also exported to the debug CSV alongside the other KPIs.
- **`GET /api/debug/cpu-temp`** — lightweight endpoint returning `{ cpuTempC: <number | null> }` for cheap polling without re-fetching the full `/api/debug` payload. Localhost-only.

---

## [2.9.1] - 2026-04-27

### Fixed
- **"Check for update" now refreshes an open Update modal** — when a user opened the modal, then clicked the debug panel's "Check for update" button to refresh stale data, the server-side cache was correctly cleared and re-evaluated, but only `updateAvailable`, `latestVersion`, `latestSha`, and `commits` were propagated back into AppContext. `serviceFileChanged` and `needsManualUpgrade` were left at their stale values, so an open modal could keep its amber warning and disabled Update button even after the actual condition had cleared. Centralize the fetch in a shared `refreshUpdateCheck(force)` helper that updates every relevant field, so the periodic 6-hour poll and the on-demand button stay in lockstep.

---

## [2.9.0] - 2026-04-27

### Added
- **`advanced.ai.radarAnalysisEnabled` — toggle the radar analysis on or off** — when this flag is `false`, `analyzeRadar` short-circuits to `null` server-side, the AI summary falls back to its two-paragraph form (no "Radar analysis" paragraph), and `WeatherMap` skips the 45/90 km dashed circles and the sampling-point overlay. Default `true` so existing behaviour is unchanged. The toggle now sits at the top of the AI section in Advanced settings.
- **`advanced.ai.doubleOuterPoints` — uniform point density across rings** — between 45 and 90 km, the area covered grows quadratically while the standard 8-direction sampling stays constant, so points-per-km² drops to ~⅓ of the inner ring's density. When this flag is on (and `extendedRadius` is also on), the outer ring uses 16 directions (every 22.5° — the full 16-point compass: N/NNE/NE/ENE/E/ESE/…/NNW) instead of 8, restoring uniform coverage. Total samples: 32 inner + 48 outer = 80 (vs 56 with extended only, 32 standard). Cache key includes the doubled flag so toggling never returns a stale snapshot.

### Changed
- `radarAnalyzerCtrl` was refactored to split inner and outer rings as separate configurations rather than one combined distance array. `buildSnapshot` now takes a pre-built `points` list of `{direction, distance, bearing}` tuples instead of computing them inline; `formatSnapshot` iterates the 16-point compass so both 8- and 16-direction snapshots come out in a stable N → NNE → NE → … → NNW order.
- The "no precipitation" line in the radar prompt now reports the actual sampled radius (`within 45 km` vs `within 90 km`) instead of the hard-coded 45 km.

---

## [2.8.1] - 2026-04-27

### Fixed
- **`ALLOW_REMOTE` no longer drifts the upstream service file out of sync** — `install.sh` used to enable remote access by `sed`-uncommenting `Environment=ALLOW_REMOTE=true` directly inside `~/.config/systemd/user/pi-weather-server.service`. Once that line was edited, the installed file's hash no longer matched the upstream copy on master, so the in-app updater raised the amber "service file changed" warning on every release — even when the file hadn't actually changed in the new version. Move the env var into a drop-in (`pi-weather-server.service.d/local.conf`) instead, matching what `override.conf` already does for `DEBUG`. The main service file now stays a clean mirror of upstream and the warning only fires when there's a real upstream change.
- **`toggle-remote.sh` migrates legacy installs on the fly** — the script now writes/deletes the drop-in (canonical layout from v2.8.1) and re-comments any leftover `Environment=ALLOW_REMOTE=true` line found in the main service file from a pre-v2.8.1 install. Users on either layout get a consistent toggle UX, and the next toggle normalizes their setup automatically.

---

## [2.8.0] - 2026-04-27

### Added
- **Advanced settings section in the Settings panel** — collapsible "Advanced settings" block at the bottom of the Settings overlay, closed by default, opens on click. Hosts expert toggles without cluttering the main flow. Reads/writes a new top-level `advanced` key in `settings.json`, grouped by feature area. Toggles save instantly via `PATCH /setting` (no separate Save button). Sub-keys are stripped from remote `GET /settings` responses by virtue of the localhost-only write boundary already in place; the read path returns them so the UI can hydrate consistently.
- **`advanced.ai.extendedRadius` — extend the radar analysis from 45 km to 90 km** — when enabled, the server-side radar analyzer samples 7 distance rings instead of 4 (5/15/30/45/60/75/90 km), keeping the same 8 directions and 3 timestamps. Roughly +75 % tile reads to RainViewer (no quota, no key required), parallelized so the latency impact stays within ~0.5-1 s on a cold cache miss. The cache key includes the radius mode so toggling the flag never returns a stale snapshot built with the previous distance set.
- **`advanced.ai.showSamplingPoints` — visualize the analyzer's sample positions on the map** — when enabled, `WeatherMap` draws a small dashed dot at every (direction, distance) point the analyzer reads. The geometry is computed client-side using the same great-circle formula as `radarAnalyzerCtrl`, so the dots always match the server's actual sample positions. Useful for understanding what the AI radar paragraph reasons about, and for visually validating the extended-radius mode.
- **Second 90 km circle on the map** — when `extendedRadius` is on, the existing 45 km dashed circle is joined by an outer 90 km dashed circle in the same style, marking the larger sampling area without hiding the inner zone.

---

## [2.7.0] - 2026-04-27

### Added
- **`deploy/toggle-remote.sh` — focused script for toggling remote access** — flipping `ALLOW_REMOTE` on or off after the initial install used to mean either re-running the full `install.sh` flow (and pressing Enter through every prompt) or hand-editing the systemd unit / launchd plist, regenerating the SSL cert, and restarting the service manager. The new script does only that one job: reads the current state, asks to confirm the inverse action, regenerates `server/cert.pem` with the LAN IP as a Subject Alternative Name (when enabling), edits the env var in the right config file, and reloads + restarts the service. Works on Linux (systemd) and macOS (launchd). Settings writes remain localhost-only either way.

---

## [2.6.3] - 2026-04-27

### Added
- **Update modal warns when the installed version is too old for one-click upgrade** — installations running v2.3.x and earlier have a `/api/update` that doesn't run `npm install` (the fix shipped in v2.4.1). Clicking the one-click button on those installs would `git pull` recent code that requires new dependencies, then restart into a `Cannot find module 'X'` crash loop. The update checker now runs `git merge-base --is-ancestor` against the SHA that introduced the npm-install fix; when local is older, the modal shows an amber notice, expands the displayed command to `git pull && bash deploy/install.sh`, and disables the one-click Update button so the user is forced through the install script (which handles dependencies, service file, and autostart in one go).

---

## [2.6.2] - 2026-04-27

### Fixed
- **One-click update no longer fails silently with a generic "Failed"** — three real failure modes the in-app updater couldn't recover from were surfaced during a v2.3.0 → v2.6.0 rollback test. The `POST /api/update` endpoint now runs three pre-flight checks before touching anything, and returns a structured 409 with a clear, actionable message when one fails:
  - **Detached HEAD** — happens when the working copy was checked out at a specific commit instead of a branch (`git checkout <sha>`). `git pull` had no branch to merge with.
  - **Not on `master`** — happens when the user is testing a feature branch or left a stale branch checked out. Pulling silently followed the wrong remote.
  - **Local uncommitted changes** — happens when an earlier `npm install` (or any local edit) modified `package-lock.json` or another tracked file. `git pull --ff-only` then refused to overwrite the changes.
  - The same path also surfaces `git pull` and `npm install` failures with their actual stderr instead of swallowing them.
- **Update modal now shows the failure message** — when `/api/update` returns an error, the modal renders the server's message (in a red bordered box) above the action buttons instead of just turning the button red. Users see exactly what command to run on the device to recover, without having to SSH in to grep the server log.

---

## [2.6.1] - 2026-04-26

### Fixed
- **Clock AM/PM overflow next to the indoor temperature block** — in 12-hour mode the `3:01 PM` time string was rendered at the same large font as the digits and overflowed into the indoor-temperature block on the left, overlapping the location name and other rows. The `AM`/`PM` suffix is now rendered in a smaller span (digital-clock proportions, ~0.4em of the digit size, baseline-aligned) so the time fits the available width on small panels.
- **Clock drifted to the left after upgrading on Pis without indoor temperature** — the InfoPanel header was switched to a `space-between` flex row to host both the indoor-temperature block (left) and the clock (right). On Pis where `IndoorTemperature` returns `null` (feature not configured), the clock became the only flex child and ended up at flex-start, i.e. the left edge of the panel. Anchor the clock with `margin-inline-start: auto` so it stays on the right whether or not the indoor block is present.

---

## [2.6.0] - 2026-04-26

### Added
- **Indoor temperature display, promoted out of experimental** — a Homebridge-backed indoor reading is now a first-class feature. A small block to the left of the clock shows the temperature, humidity (when the sensor exposes it), and HomeKit air quality (1=Excellent..5=Poor, with a coloured dot). Polls a single configured sensor via `homebridge-config-ui-x`'s REST API every five minutes, with auto-relogin on JWT expiry, range-based defensive filtering, and a stale-after-30-min indicator that dims the readout. The configuration moves from the previous `experimental.indoorTemperature` block in `settings.json` to a top-level `indoorTemperature` block; `install.sh` now offers an interactive prompt for it under "Advanced features" (Homebridge URL, username, password, sensor name). Available on all platforms — works as long as Homebridge is reachable from the device. Documentation: `docs/indoor-temperature.md`.

### Migration note
Users who had the experimental block on `feat/indoor-temperature`: move the contents up one level (drop the `experimental:` wrapper) and restart. `install.sh` re-run is the simplest path — its prompt writes the new top-level block for you. The old `experimental` key is no longer recognised by the server.

---

## [2.5.1] - 2026-04-26

### Fixed
- **`install.sh` no longer silently switches feature/fix branches to master** — the script auto-switched to `master` whenever it detected another branch, which is sensible for normal users but actively breaks testing of work-in-progress branches: bash loads the script into memory before running, so the running install behaved as expected, but the deploy/ files later `cp`-ed into `~/.local/bin` and `~/.config/systemd/user` came from master instead of the branch the maintainer thought they were testing. Now branches matching `feat/*` and `fix/*` are recognised as in-development and skip the auto-switch (with a one-line notice). Any other non-master branch (e.g. a leftover from an old workflow) still triggers the safety switch as before.
- **Server log prefix no longer breaks `printf`-style formatting** — `server/index.js` overrides `console.log`/`console.error` to prepend a timestamp. The previous implementation passed the timestamp as a separate first argument, which made Node treat it as the format string and skip `%s` / `%d` substitutions on the actual log message, leaving placeholders unrendered in the log. The wrapper now inlines the timestamp into the format string when the first argument is a string, so substitutions work as expected (and falls back to the previous behaviour for non-string first arguments like objects).

---

## [2.5.0] - 2026-04-26

### Added
- **Browser choice for kiosk mode** — `install.sh` now detects every supported browser installed on the machine (Chromium, Google Chrome, Microsoft Edge, Brave, Firefox / Firefox ESR), highlights the system default, and prompts the user to pick one for kiosk mode. The choice is persisted in `~/.config/pi-weather-station/browser.conf` and read by `~/.local/bin/start-server` at launch. Two browser families are handled with the right flags: Chromium-based browsers use `--kiosk --noerrdialogs ...`; Firefox uses `--kiosk --no-remote --profile <dedicated-profile>` so the self-signed-cert acceptance persists across launches.
- **GNOME and KDE Plasma autostart support** — `install.sh` now writes a freedesktop.org `~/.config/autostart/pi-weather-station.desktop` entry when it detects GNOME or KDE Plasma as the desktop environment. Existing labwc, wayfire, and X11/LXDE-Pi autostart paths are unchanged. Makes the kiosk usable on standard Ubuntu / Fedora / openSUSE desktops, not just Raspberry Pi OS.
- **Pre-flight checks for required tools** — before doing anything, `install.sh` verifies that `curl` and `git` are installed; if not, it offers to install them via `apt-get` or `zypper` (with the user's permission). Previously, `curl` missing on a minimal Ubuntu/Debian install caused the NodeSource setup to silently fall back to the distribution's old `nodejs` package without `npm`.
- **openSUSE support** — `install.sh` recognises `zypper` as the system package manager and installs Node.js v22 from the openSUSE repos when needed (Leap 16+ ships a recent enough version).

### Changed
- **`install.sh` reorganised into named phases** — the script is now structured around clearly-marked phases (pre-flight, Node.js, base configuration, kiosk + browser, dependencies, services, autostart, advanced features, summary). The flow itself is unchanged; the markers make the script easier to navigate and modify.
- **Sense HAT moved to an explicit "Advanced features" section** — the question is now asked behind an opt-in `Configure now? (y/N)` prompt, so first-time installers aren't asked about hardware they don't have. Re-running `install.sh` is the way to add advanced features later.
- **`start-server` reads the browser config** instead of hard-coding Chromium detection. Backward compatible: when no config file is present, it still auto-detects the first available Chromium-family browser as before.
- **`uninstall.sh` cleans up the new files** — removes `~/.config/pi-weather-station/` (browser config + Firefox profile) and the XDG autostart `.desktop` entry alongside the existing autostart paths.

### Upgrade note
Existing installations don't pick up `start-server` or `install.sh` changes from `git pull` automatically — re-run `bash deploy/install.sh` to refresh both. Existing Chromium kiosk users will get the same experience without any reconfiguration; users who want to switch to Firefox or Chrome can pick a different browser at the kiosk prompt.

---

## [2.4.6] - 2026-04-26

### Fixed
- **Kiosk no longer starts in non-kiosk mode after boot** — `server/index.js` was using the npm `open` package to auto-launch the default browser at server startup, a convenience for `npm start` in dev mode. On the Pi, where the systemd service starts before the user session has loaded its display compositor, the call used to fail silently — leaving `~/.local/bin/start-server` (run from the labwc autostart) free to launch `chromium --kiosk` correctly. As a side effect of v2.4.4's `ExecStartPre` waiting for DNS, the service now starts late enough that the display is already available, so `open()` succeeded and launched a non-kiosk Chromium first; `start-server`'s subsequent `chromium --kiosk` call only opened a tab in the existing instance (Chromium being single-instance, the kiosk flag was ignored). Skip the `open()` call entirely when no TTY is attached, so service environments leave the kiosk launcher to do its job.

---

## [2.4.5] - 2026-04-26

### Added
- **Update modal warns when the systemd service file changed** — the in-app updater (`POST /api/update`) safely handles `git pull`, `npm install`, and `systemctl restart`, but it can't safely overwrite `~/.config/systemd/user/pi-weather-server.service` because the installed copy may have user customizations like `ALLOW_REMOTE=true`. The update checker now hashes the upstream version of `deploy/pi-weather-server.service` and compares it with the installed file. When they differ, the modal shows an amber notice, expands the displayed command to include the manual `cp` + `daemon-reload` steps, and disables the one-click Update button so the user is forced through the manual recipe.

---

## [2.4.4] - 2026-04-26

### Fixed
- **Multiple service errors at cold boot — sunrise-sunset, Mapbox tiles, etc.** — even with the geolocation cache and the IPv4-first DNS fix, on cold boot the systemd user session would launch `pi-weather-server` before the network stack was fully usable. The first wave of outbound HTTP calls (Mapbox tile proxy, `sunrise-sunset.org`, etc.) would fail with `ENOTFOUND` / `EAI_AGAIN` for two to three seconds, and components that don't auto-retry (sunrise/sunset times, reverse geocoded location name) stayed empty in the kiosk until the next page load. Add an `ExecStartPre` step to `deploy/pi-weather-server.service` that blocks until `getent hosts` succeeds for an external domain (up to 60 s, then continues anyway). All outbound calls from Node now happen on a network that's actually ready.

### Upgrade note
Existing installations don't pick up service file changes from `git pull` automatically. After updating, copy the new service file into place and reload systemd:
```bash
cp ~/pi-weather-station/deploy/pi-weather-server.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user restart pi-weather-server
```

---

## [2.4.3] - 2026-04-26

### Fixed
- **Geolocation request failing on cold boot leaves the map empty** — at cold boot, the network stack often isn't fully ready (DNS resolver still bootstrapping, default route not yet installed) when `pi-weather-server` starts. The first call to `ipapi.co` would fail almost immediately, no fallback coordinates were resolved, and the kiosk showed "Cannot retrieve map data" until the user reloaded the page. The geolocation controller now retries with exponential backoff (5 attempts, ~31 s worst case) to absorb the early-boot race, and persists every successful response to a disk cache (`server/geolocation-cache.json`, 30 day TTL). On subsequent boots — even if the network fetch fails again — the cached coordinates are returned immediately, and the kiosk comes up with the right map.

---

## [2.4.2] - 2026-04-26

### Fixed
- **Geolocation fallback failing on networks with broken IPv6** — some home networks advertise AAAA records but can't actually route IPv6. Node.js before v23 doesn't run Happy Eyeballs by default, so axios calls to dual-stacked endpoints like `ipapi.co` (Cloudflare) tried the IPv6 address first and failed with "Network is unreachable" without falling back to IPv4 in time. The result was a `[service] ipapi.co → 500 — Geolocation failed` in the log at boot, no default coordinates resolved, and a "Cannot retrieve map data" message in the kiosk until the user reloaded the page or the browser geolocation eventually succeeded. Force `dns.setDefaultResultOrder("ipv4first")` at server startup so all outbound HTTP from the Node process tries IPv4 before IPv6 — no measurable cost on networks where IPv6 works.

---

## [2.4.1] - 2026-04-26

### Fixed
- **In-app updater now installs new dependencies before restarting** — when an update introduced a new npm package (e.g. `pngjs` for the radar analyzer), `POST /api/update` would `git pull` and restart the server without running `npm install`, leaving the freshly restarted Node process to crash-loop on `Cannot find module '<dep>'`. The endpoint now runs `npm install --omit=dev --no-audit --no-fund` between the pull and the restart, and returns 500 on `npm install` failure (so the running server stays on the previous code rather than restarting into a broken state). When `package.json` hasn't changed, the install is a fast no-op (~2-3 s) — acceptable overhead for the safety guarantee.

---

## [2.4.0] - 2026-04-26

### Added
- **Radar analysis paragraph in the AI weather summary** — the existing summary now ends with a third paragraph starting with `Analyse radar :` (in the user's language) that describes where precipitation is right now relative to the user, whether it is approaching, and an estimated arrival time when a band is moving toward them. Powered by a new server module that samples the RainViewer radar at 32 points around the location (8 directions × 4 distances of 5/15/30/45 km) at 3 timestamps (now, -15 min, -45 min). The compact textual grid is fed to Claude alongside the existing weather data, so the model reasons about movement on its own. Activated automatically when an Anthropic API key is configured; falls back gracefully to the previous two-paragraph format when RainViewer is unreachable.
- **45 km radar-analysis circle on the map** — a thin dashed circle centred on `mapGeo` shows the area covered by the analysis. Real-world radius (Leaflet `Circle`), so it scales correctly with zoom. Visible only when the AI summary feature is configured. Clicking elsewhere on the map relocates both the analysis and the circle in sync.

### Internal
- New dependency: `pngjs` (pure JS PNG decoder) — used server-side to read RainViewer tile pixels for the radar sampling.
- The `aiSummaryAvailable` flag was hoisted from `AiSummary`'s local state to `AppContext`, so other components (notably `WeatherMap`) can react to feature availability.

---

## [2.3.2] - 2026-04-26

### Fixed
- **Sense HAT — midday-sun-at-midnight after a server restart** — when `pi-weather-server` was restarted (manually or as part of an in-app update), systemd cascaded the restart to `pi-sensehat`, which raced against the HTTPS server coming up. The first `/api/sensehat` fetch failed, the Python script fell back to its default state with no `sunriseTs`/`sunsetTs`, and `_compute_sun_pos` returned the noon position (row 1, col 3) — so a midday-sun frame was rendered regardless of the real time of day. The script now retries the initial fetch with exponential backoff (8 attempts, ~120 s worst case) and keeps the display blank until at least one fetch succeeds, instead of rendering a misleading scene.

---

## [2.3.1] - 2026-04-25

### Fixed
- **Empty "update available" modal** — when the only commits between your local copy and the latest GitHub master were of types other than `feat` or `fix` (e.g. `docs:`, `chore:`, `refactor:`), the update checker still flagged an update as available, opening the update modal with an empty "What's new" section. Worse, hitting **Skip this version** in that empty modal silenced the next genuine `feat`/`fix` update too. The checker now requires at least one user-visible commit (`feat` or `fix`) in the diff before flagging the update as available, so the modal no longer appears with empty release notes.

---

## [2.3.0] - 2026-04-23

### Added
- **Animated sun arc** — the 2×2 sun block on the Sense HAT now follows a realistic path throughout the day: rises from the east (bottom-left), climbs to the zenith at solar noon (top-centre), and sets in the west (bottom-right). Vertical position follows a sine arc; horizontal position drifts linearly east→west. East/west direction is configurable via `SUN_EAST_LEFT` in the script.
- **Sun colour shift** — sun pixels interpolate from yellow (255, 200, 0) at noon to orange (~237, 130, 0) at mid-morning/afternoon to red (220, 60, 0) near the horizon, and reverse symmetrically at sunrise.
- **Dynamic horizon glow** — the 4 red sunset pixels appear only when the sun is in the lower third of the display (`sun_row ≥ 4`) and follow the sun's horizontal position; they fade away as the sun climbs higher so the glow is never visible at midday.
- **Direct framebuffer write** — `_render()` now writes raw RGB565 bytes directly to `/dev/fb0` or `/dev/fb1`, bypassing the `sense_hat` library's differential pixel cache which caused colour bleed-through between states. Falls back to `set_pixels()` if the framebuffer cannot be opened.
- **Framebuffer device detection** — `_find_sensehat_fb()` locates the Sense HAT framebuffer via sysfs name/driver before falling back to `/dev/fb1` then `/dev/fb0`.
- **Static state optimisation** — non-animated states (clear, overcast, fog, etc.) are only redrawn when state, day/night flag, or sun position changes, eliminating unnecessary I2C writes and the resulting stroboscopic effect.

### Changed
- Test mode (`--test`) now animates the full east→west sun arc over each 15-second clear/sunset state so the colour shift and movement can be verified without waiting for real conditions.
- Ice pellets visual differentiated from snow: bright cyan (80, 200, 255) 2-pixel-wide drops on a dark background, falling faster (period 8 vs 10), vs snow's single-pixel near-white flakes on a grey background.

---

## [2.2.8] - 2026-04-23

### Added
- **Sense HAT display** (`tools/sensehat_weather.py`) — Python script for Raspberry Pi with Sense HAT 8×8 RGB LED matrix. Displays animated weather states: clear day/night, partly cloudy day/night, overcast, fog, light rain, rain, snow, ice pellets, and thunderstorm. Brightness is automatically reduced at night. Polls `/api/sensehat` every 10 minutes; animates at ~8 fps between polls.
- **`GET /api/sensehat`** — new server endpoint returning a lightweight JSON payload (`weatherCode`, `precipitationType`, `cloudCover`, `temperature`, `isDay`) for the display script. Reads the configured location from `settings.json`, pulls current weather from the shared server-side cache (no extra Tomorrow.io quota), and computes day/night from sunrise-sunset.org (1-hour in-process cache).
- **`deploy/pi-sensehat.service`** — systemd user service file for the Sense HAT display script. Starts after `pi-weather-server.service`; auto-restarts on failure.

---

## [2.2.7] - 2026-04-23

### Changed
- Debug panel "SYSTEMD" row now shows **LAUNCHD** on macOS: the server detects the init manager at runtime (`INVOCATION_ID` → systemd, `darwin` platform → launchd, otherwise null for manual `npm start`) and displays the label and enabled/disabled state accordingly.
- `install.sh` updated with full macOS support: platform detection via `uname`, Node.js via Homebrew, launchd agent configured automatically via Python `plistlib` (sets `WorkingDirectory`, log paths, `NODE_ENV`, `ALLOW_REMOTE`, `DEBUG`), remote IP via `ipconfig getifaddr`, kiosk/logrotate/start-server steps skipped on macOS.

---

## [2.2.6] - 2026-04-23

### Added
- macOS launchd user agent (`deploy/com.pi-weather-station.plist`) — equivalent of the systemd service file for Linux/Pi. Supports `NODE_ENV=production`, `KeepAlive`, `RunAtLoad`, and optional `ALLOW_REMOTE`/`DEBUG` variables. Documents `launchctl bootstrap`/`bootout` (macOS 10.10+) to avoid the deprecated `load`/`unload` commands.

### Changed
- README platform table updated: macOS now listed with launchd auto-start support.
- `CLAUDE.md` updated to reflect multi-platform deployment (systemd on Linux, launchd on macOS).

---

## [2.2.5] - 2026-04-23

### Changed
- AI Summary expansion now fills the entire panel: after the forecast charts collapse, the panel scrolls down so the AI text occupies the full viewport. Closing the summary smooth-scrolls back to the top.

### Fixed
- Partial `CurrentWeather` fragment (condition label + humidity icon) was visible at the top of the panel during AI Summary expansion; `CurrentWeather` is now hidden with `display: none` while the summary is expanded.
- Scroll direction corrected: the panel now scrolls **down** (not up) to bring the AI text to the top of the viewport after charts collapse. The previous approach of resetting `scrollTop` to 0 left `LocationName` and `CurrentWeather` visible above the AI text.

---

## [2.2.4] - 2026-04-22

### Added
- **UpdateModal** — clicking the update badge in the control bar now opens a modal with release notes, commit list, and a skip-version option; replaces the previous tooltip.
- **Force update check** in the debug panel — clears the 1-hour GitHub cache and fetches the latest release immediately; also accessible via `GET /api/update-check/force` from a browser on localhost.
- **Temperature unit labels** (°F / °C / °K) displayed alongside the current temperature in `CurrentWeather`.
- **Hide radar legend** toggle in Settings.

### Fixed
- Debug panel was silently empty: `setUpdateAvailable` and `setLatestVersion` were not exported from `AppContext`, causing the debug data fetch to fail silently on state update.
- Debug panel button row overflowed on the Pi touchscreen; now wraps with `flex-wrap`.
- Settings bottom buttons overflowed on small screens; Save button is now part of the same `flex-wrap` row as the other toggles, preventing it from appearing alone on a third row.
- AI Summary expansion scrolls the info panel so `LocationName` is in view (initial fix, refined in 2.2.5).

---

## [2.2.3] - 2026-04-20

### Added
- Font size setting (S / M / L — 85% / 100% / 115% zoom) for the info panel, persisted in `localStorage`
- Chart tabs on small screens (≤ 520 px height): HourlyChart and DailyChart shown as "24 hours" / "5 days" tabs instead of stacked
- Collapsible info panel on small screens: floating toggle button on the right edge of the radar map; Leaflet resizes automatically via `MapResizer` component
- AI Summary toggle button: tapping "AI SUMMARY / RÉSUMÉ IA" collapses the forecast charts and scrolls the summary into view; tapping again restores the charts and scrolls back to top

### Changed
- Radar legend overlay restyled to match the app palette: frosted-glass background, panel-tinted border, dark/light mode variants, slightly larger color swatches
- Speed unit km/h now labelled "kph" in forecast chart axes

---

## [2.2.2] - 2026-04-19

### Added
- One-click update button in the debug panel tooltip (localhost only) — triggers `git pull --ff-only` and restarts the service without opening a terminal
- Copy-to-clipboard button for the update command in the debug tooltip
- Platform-aware update instructions: `systemctl` command shown on systemd hosts, `npm start` note on non-systemd hosts (e.g. macOS)

### Changed
- FPS measurement in the debug panel uses a 60-frame sliding window for a more stable reading

### Fixed
- Update indicator in the control bar now refreshes immediately when the debug panel is manually refreshed, without waiting for the 6-hour client-side check cycle

---

## [2.2.1] - 2026-04-18

### Fixed
- iPad / mobile browser scroll: removed non-passive `touchmove` listener from `useDragScroll` that blocked iOS Safari's native scroll; Pi touchscreen unaffected (uses pointer events)
- Controls hidden on mobile browsers: app container now uses `height: 100dvh` (dynamic viewport height) alongside the `100vh` fallback to avoid the iOS Safari toolbar overlap
- Update badge remained visible after `git pull` + restart until the next 6-hour cycle; debug panel refresh now reads `updateInfo` from `/api/debug` and updates the indicator immediately

---

## [2.2.0] - 2026-04-16

### Added
- Rate limiting: 120 req/min on weather/geocoding endpoints, 600 req/min on map tile endpoints (per client IP)
- Settings key whitelist: unknown keys stripped silently (PUT/POST) or rejected with HTTP 400 (PATCH)
- Proxy-aware IP detection: `req.ip` used for all locality checks; Express trusts one proxy hop when `ALLOW_REMOTE=true`

### Changed
- `GET /settings` now returns boolean values for API key fields to remote clients; actual values only returned to localhost
- Settings write endpoints (`POST`, `PUT`, `PATCH`, `DELETE`) are now always restricted to localhost — `REMOTE_SECURITY` environment variable removed
- `/api/is-local` response only includes `debugEnabled` when the request comes from localhost

---

## [2.1.11] - 2026-04-14

### Added
- Debug panel — Server KPIs: process uptime, heap memory (used/total), RSS, weather cache hit rate, per-endpoint response time table (count, avg, min, max) via new `responseTimerMiddleware`
- Debug panel — Client KPIs: page load time, live FPS via `requestAnimationFrame`, JS heap size (Chromium), per-endpoint `/api/*` call summary via Resource Timing API

### Changed
- Opening Settings now closes Debug, and vice versa — both panels can no longer be visible simultaneously

### Fixed
- Replaced two GPL-licensed icon packages (`@iconify/icons-gridicons`, `@iconify/icons-dashicons`) with MIT-licensed equivalents; all dependencies are now MIT/ISC/BSD/Apache-2.0/CC

---

## [2.1.10] - 2026-04-13

### Fixed
- LXDE autostart: `install.sh` now copies the system default autostart file before appending `@start-server`, preserving `lxpanel`, `pcmanfm`, and `xscreensaver` entries on Bullseye/X11

---

## [2.1.9] - 2026-04-13

### Added
- Node.js 22 via nvm on Bullseye 32-bit (`armv7l`) where NodeSource has no packages; systemd drop-in (`nvm.conf`) sources nvm at startup automatically
- Debug panel header shows active git branch when it differs from `master`

### Changed
- `install.sh` API key prompt now defaults to yes (`Y/n`)

### Fixed
- `uninstall.sh` detects stale `NVM_DIR` references in shell profiles even when `~/.nvm` has already been manually removed

---

## [2.1.8] - 2026-04-13

### Added
- Full EN / FR / ES localization via i18next; language auto-detected from browser, selectable in Settings
- Debug panel header: two-column layout (system info left, network info right), version and Git commit hash display

---

## [2.1.7] - 2026-04-12

### Changed
- Kiosk mode is now optional during `install.sh` — server still starts via systemd when declined

---

## [2.1.6] - 2026-04-12

### Added
- Debug panel — Provider status: live operational status for Tomorrow.io, Mapbox, ipapi.co, LocationIQ (cached 30 min)
- Debug panel — Internet connectivity: `ONLINE` / `OFFLINE` status and latency to `1.1.1.1` (cached 60 s)

---

## [2.1.5] - 2026-04-12

### Added
- Debug panel — network info: Pi IP address(es), server port, protocol, full access URL(s)
- sunrise-sunset.org calls proxied through Express server

---

## [2.1.4] - 2026-04-11

### Added
- Weather cache persistence: saved to `server/weather-cache.json` on shutdown and every 5 minutes; non-expired entries reloaded on restart
- Debug panel — system info: hardware model, OS version
- Debug panel install option added to `deploy/install.sh`

### Fixed
- Startup script: replaced `nc` (netcat) with bash's built-in `/dev/tcp` for server readiness detection

---

## [2.1.3] - 2026-04-11

### Added
- Server-side weather cache with TTLs: 15 min (current), 30 min (hourly), 6 h (daily); shared across all clients
- Debug panel (`DEBUG=true`): API service status, quota counters, cache state, server logs, security events, npm audit results

---

## [2.1.2] - 2026-04-11

### Changed
- Tomorrow.io weather calls (current, hourly, daily) proxied through Express server; API key no longer in client-side request URLs

---

## [2.1.1] - 2026-04-09

### Added
- Mapbox and LocationIQ API calls proxied through Express server
- Settings write protection: POST/PUT/PATCH/DELETE always restricted to localhost
- CORS middleware removed

### Fixed
- Shell injection risk in `install.sh`: uses `python3 + json.dumps` to write `settings.json`
- `settings.json` parse errors return HTTP 500 instead of crashing the server
- `axios` updated to v1.15.0 (SSRF vulnerability GHSA-3p68-rc4w-qgx5)

---

## [2.1.0] - 2026-04-03

### Changed
- Build system upgraded from webpack 4 to webpack 5
- Updated css-loader v7, style-loader v3, postcss v8, html-webpack-plugin v5
- RainViewer API updated to v2 (`weather-maps.json`)
- Geolocation service updated to ipapi.co
- axios updated to v1.x, express updated to v4.22

---

## [2.0.1] - 2024-06-12

### Changed
- Weather provider switched from ClimaCell to Tomorrow.io API

---

## [2.0.0] - 2021-01-22

### Changed
- Weather provider switched from ClimaCell API v3 to v4

---

## [1.0.0]

Initial release.
