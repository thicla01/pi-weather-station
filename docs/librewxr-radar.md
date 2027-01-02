# LibreWXR radar source

[LibreWXR](https://librewxr.net/) is an open-source radar tile server (AGPL-3.0,
[JoshuaKimsey/LibreWXR](https://github.com/JoshuaKimsey/LibreWXR)) that speaks RainViewer's v2
API. Its author runs a free public instance at `api.librewxr.net`. Since 2026-12 the map can draw
its radar from that instance instead of RainViewer: a third value of the per-device **Radar
source** setting, next to RainViewer (the default) and ECCC.

This is a **map-only** source, like the ECCC one (`docs/eccc-radar.md`, Phase A): the server's
radar analysis keeps reading RainViewer whatever the map shows.

Everything below that describes LibreWXR itself was read or measured on 2026-12-22 (site, terms
of use dated 2026-11-17, repository at v1.2.0, live public instance). LibreWXR was nine months old
then and moves fast: check again before building on a detail.

## Turning it on

Settings → Configuration & API keys → Location & hardware → **Radar source** → LibreWXR. The
choice is stored per device (`localStorage.radarSource = "librewxr"`), so one kiosk can try it
while the others stay on RainViewer. Localhost only, like the other controls of that section.

## What changes on the map

| | RainViewer (default) | LibreWXR |
|---|---|---|
| Frame index | `api.rainviewer.com/public/weather-maps.json` | `api.librewxr.net/public/weather-maps.json` |
| Tiles | `tilecache.rainviewer.com…/512/{z}/{x}/{y}/2/1_1.png` | `api.librewxr.net…/512/{z}/{x}/{y}/2/1_0.webp`, or `…/<n>/1_1.webp` once the instance offers the snow scheme |
| Snow | in RainViewer's snow colours | in the rain colours, or in a violet ramp with its own bar in the legend once the instance offers it (below) |
| Past frames | 13, 10 min apart | 12, 10 min apart |
| Forecast (nowcast) frames | none since at least 2026-10-10 | 6, from +10 to +60 min |
| Timeline's source chip | RainViewer | LibreWXR |
| Legend's precipitation scale | RainViewer's colours | LibreWXR's colours (below), plus a snow bar while the snow scheme is drawn |
| Map credit | RainViewer | LibreWXR (librewxr.net) |

The forecast frames are the visible gain: the timeline's forecast zone, which has had nothing to
show since RainViewer's free tier dropped its nowcast, runs to +60 min again. The timeline draws
those frames apart (hatched zone, "forecast" chip), and "now" is always the newest past frame
(with one limit, "A forecast frame and its observation share one URL" below). LibreWXR
describes its nowcast as experimental: radar extrapolated by optical flow, blended with a weather
model.

Both the index and the tiles are fetched by the browser, not proxied (no key), like RainViewer's.

## What does not change

- **The radar analysis.** `server/radarAnalyzerCtrl.js` reads RainViewer tiles: analysis rings,
  trends, the `RADAR` alert, the nowcast line, the AI summary's radar paragraph and the Sense HAT
  grid are the same in every mode. The map and the analysis can therefore disagree (two
  composites, two sets of colours), as they already can with the ECCC source, and not only at the
  margin: on 2027-01-01, around Montréal, RainViewer held for two hours a motionless echo some
  ten kilometres wide, up to 56 dBZ, about 70 km to the south-south-west, where LibreWXR had no
  pixel at all; an analysis point lit there while the LibreWXR map was empty (one point, so the
  ring stayed calm at the location measured: a ring takes its colour from its second-highest
  sample). Which source was right was not established (one night, one location, no third source
  read).
  `tools/compare-radar-sources.js` measures the gap at the analysis's own sampling points.
- **The freshness signal.** The nowcast line's "radar unavailable" fallback follows the age of
  RainViewer's newest frame, because its copy speaks for the analysis. With LibreWXR on the map,
  the page still reads RainViewer's index every 10 minutes for that signal alone
  (`ANALYZER_RADAR_SOURCE` in `client/src/ui/radarSources.js`).
- **The zoom.** The LibreWXR layer has the RainViewer layer's geometry, prop for prop: 512 px
  tiles, `zoomOffset -1`, `maxNativeZoom 8` (z7 in the URL), hidden past map zoom 12. LibreWXR
  serves tiles up to z12, but using them is a zoom change and a decision of its own (follow-ups).
  `test/radarSources.test.js` fails when the two layers' props drift apart.

## Differences worth knowing

### The colours are RainViewer's original ones, not today's

LibreWXR's migration guide says it "reproduces all 9 original Rain Viewer color schemes from the
same color lookup tables" and that "the visual output should be identical for a given scheme ID".
Checked on 2026-12-23, that is exact for the *original* tables and no longer for what RainViewer
serves:

- The nine first columns of LibreWXR's table (`src/librewxr/colors/color_table.csv` in its
  repository) are identical, row for row (256 rows each), to RainViewer's own
  `rainviewer_api_colors_table.csv` as archived by the Wayback Machine on 2024-02-07.
- RainViewer has rewritten its table since. Its file of today differs from its 2024 one in every
  scheme but Black and White: Original 142 rows of 256, Universal Blue 188, Titan 180, TWC 203,
  Meteored 134, NEXRAD 152, Rainbow 168, Dark Sky 120.
- `server/rainViewerPalette.js` is RainViewer's table of today (0 row differs, rain and snow), and
  RainViewer's tiles match it.

So scheme 2 is "Universal Blue" on both, but LibreWXR paints RainViewer's original version, in
steps of 5 dBZ, while RainViewer's current one is a gradient shifted by about one step. Of the 106
rain rows from −10 to 95 dBZ, one is identical.

| dBZ | 10 | 15 | 20 | 25 | 30 | 35 | 40 | 45 | 50 | 55 | 60 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| LibreWXR step starts | `#88ddee` | `#0099cc` | `#0077aa` | `#005588` | `#ffee00` | `#ffaa00` | `#ff7700` | `#ff4400` | `#ee0000` | `#990000` | `#ffaaff` |
| RainViewer at that dBZ | `#cec087` | `#88ddee` | `#00a3e0` | `#0077aa` | `#005588` | `#ffee00` | `#ffaa00` | `#ff4400` | `#c10000` | `#ffaaff` | `#ff77ff` |

So the same echo looks about one step hotter on LibreWXR between 15 and 40 dBZ (30 dBZ is yellow
there, dark blue on RainViewer) and stays red where RainViewer turns pink (55 dBZ).

Consequences handled in the code:

- **The legend** takes six colours of LibreWXR's table, one per analyzer level, at the same dBZ as
  the RainViewer swatches (17, 27, 37, 42, 49, 59): `data-radar-palette="librewxr"` on the map
  wrapper, `WeatherMap/styles.css`. Two levels span more than one step there: "light" (20-34 dBZ)
  ends on the yellow 30-34 step, and "extreme" turns pink from 60 dBZ.
- **The analyzer cannot read these tiles** with its RainViewer table, and does not try: with
  smoothing on, 94 % of the painted pixels of a tile are off that table; with smoothing off, the
  tile has six flat colours, one of them (`#0099cc`) absent from it. `OFF_PALETTE_REJECT_PIXELS`
  would refuse every frame. Measured on four tiles of one frame (Ottawa–Montréal sector).

### Snow: in the rain colours, until the instance offers a ramp that reads on Streets

On the public instance as it runs today (v1.2.0, read 2026-12-28) the layer draws snow in the rain
colours, for the reasons this section gives. It switches by itself to a snow ramp of its own as
soon as the instance offers one that reads on the default basemap: see "The violet ramp" at the
end of the section.

The tile options are `1_0` for LibreWXR (smoothed, snow in the rain colours), where the RainViewer
layer asks for `1_1`. LibreWXR's snow colours for scheme 2 are a ramp of very pale blues (`#bfffff`
at 10 dBZ, `#9fdfff` at 15, `#7fbfff` at 20, `#5f9fff` at 25, `#4f8fff` at 30, `#3f7fff` at 35), and
on the default light basemap (Mapbox Streets, `streets-v12`), at the radar's 70 % opacity, they all
but vanish: once composited they are colours that map already uses, its water above all. This is
about Streets, not about light basemaps in general: on the two neutral light styles the Settings
panel offers (`light-v10`, `light-v11`) the same colours read well ("It depends on the basemap"
below).

Seen on 2026-12-23 around 00:10 local time, −2 °C in Montréal, on `streets-v12`, with `1_1`: the
LibreWXR map looked nearly empty while the `RADAR` alert (RainViewer) read "heavy precipitation
nearby", and the RainViewer and ECCC layers both showed a wide band south-west of Montréal. On one
LibreWXR tile of that band, 42,509 of 42,603 painted pixels were snow colours; the same tile in raw
mode held echoes from 10 to above 40 dBZ (18,481 pixels at 10-14 dBZ, 1,584 at 30 and more). With
`1_0` the band reads like on the other two sources, in the colours the legend shows.

The snow colours themselves are not the difference: from 10 dBZ up, LibreWXR's are RainViewer's,
value for value at every 5 dBZ step.

| dBZ | −10 | −5 | 0 | 5 | 10 | 15 | 20 | 25 | 30 | 35 | 40 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| RainViewer snow | `#cfffff` 0 % | `#cbffff` 25 % | `#c7ffff` 50 % | `#c3ffff` 75 % | `#bfffff` | `#9fdfff` | `#7fbfff` | `#5f9fff` | `#4f8fff` | `#3f7fff` | `#2f6fff` |
| LibreWXR snow | `#cfffff` | `#bfffff` | `#afffff` | `#9fffff` | `#bfffff` | `#9fdfff` | `#7fbfff` | `#5f9fff` | `#4f8fff` | `#3f7fff` | `#2f6fff` |

(Percentages are opacity; no figure means opaque.) What differs:

- **How much each source calls snow.** Same frame, same tile, 2026-12-23: LibreWXR drew 99.8 % of
  its painted pixels as snow; RainViewer 46 % as snow, 24 % as rain and 29 % in its pink
  mixed-precipitation ramp, which LibreWXR does not have. That is why RainViewer's map kept a band
  one could read (its rain and mixed parts) and LibreWXR's did not. Which of the two is right about
  the precipitation type was not checked.
- **Below 10 dBZ**, RainViewer's snow fades in (transparent at −10 dBZ, opaque at 10), LibreWXR's is
  opaque from −20 dBZ.
- **Between the steps**, RainViewer interpolates dBZ by dBZ, LibreWXR holds each colour for 5 dBZ.

So the pale snow is not peculiar to LibreWXR: wherever RainViewer calls snow, its map shows the
same pale blues, and the RainViewer layer keeps `1_1`. The cost of `1_0` here: the map does not
tell snow from rain with this source. Getting that back would take snow colours that read on
Streets (the public instance serves none) and a snow scale in the legend, which the RainViewer
layer does not have either.

**It depends on the basemap, and on Streets the radar opacity settings do not change it.** Measured
on 2026-12-23 on one tile of that band (34,330 snow pixels, 10 to above 45 dBZ; 68 % of them at
10-19 dBZ): each snow pixel is composited over the basemap pixel under it at the layer's opacity,
then compared (CIEDE2000) with the colours the basemap itself uses, i.e. every colour covering at
least 0.5 % of the basemap tile. A snow pixel within 10 of one of them looks like map.

| Basemap, radar opacity | Snow pixels that look like map |
|---|---|
| `streets-v12`, 70 % (default light style, default opacity) | 70 % |
| `streets-v12`, 100 % | 68 % |
| `light-v10`, 70 % | 0 % |
| `light-v11`, 70 % | 0 % |
| `dark-v10` and `dark-v11`, 30 % (default opacity) | 0 % |
| `dark-v10` and `dark-v11`, 80 % | 0 % |

Median distance to the nearest basemap colour, by snow step:

| dBZ | 10 | 15 | 20 | 25 | 30 | 35 | 40 |
|---|---|---|---|---|---|---|---|
| `streets-v12`, 70 % | 9.5 | 1.1 | 4.4 | 11.6 | 15.2 | 18.4 | 21.4 |
| `light-v10`, 70 % | 12.7 | 12.2 | 14.7 | 18.6 | 20.4 | 22.2 | 24.4 |
| `dark-v10`, 30 % | 20.7 | 18.8 | 17.7 | 17.4 | 17.7 | 18.2 | 18.8 |

On Streets, weak snow comes out as the map's own water colour (1.1 at 15 dBZ), and full opacity
does not help. On the neutral light styles nothing in the map has those blues, and the band reads
at the default 70 % (seen in the app on both). On the dark styles the same colours read from 30 %
up, weak snow better than in the rain colours, with the scale inverted to the eye (weak snow is
the brightest). One tile, one evening; the threshold of 10 is a choice.

This section first said "the light basemap" for all of it. Only `streets-v12` and `dark-v10` had
been looked at then, with a luminance contrast against one approximate map colour, which does not
see a colour that matches another part of the map. Corrected on 2026-12-23 after the maintainer
asked about `light-v10`.

**Decision (maintainer, 2026-12-23): rain colours in every palette.** The same band keeps the same
colours day and night, and they are the legend's. Considered and not taken: the snow colours in
the dark palettes only (they read there, but the band would change colours at each day/night
switch, with a reload of its tiles, and the legend has no snow scale), and the snow colours
everywhere (on the default light basemap a winter band reads badly by day, whatever the opacity).
Kept as it is after the correction above: one rule for every basemap, so an install on `light-v10`
or `light-v11` gives up a distinction its basemap could have shown. To revisit if the source comes
to serve a snow ramp that reads on Streets: the layer would then ask for snow in its own colours
again.

**The violet ramp (2026-12-27): the layer takes it by itself once the instance serves it.** A
scheme with such a ramp was proposed to LibreWXR from this project and merged there on 2026-12-27
(its PR 78): **"Universal Blue: Enhanced Snow"**. Its rain colours are scheme 2's, row for row;
its snow is a violet ramp, a hue Streets does not use:

| dBZ | 10 | 15 | 20 | 25 | 30 | 35 | 40 | 45 |
|---|---|---|---|---|---|---|---|---|
| Enhanced Snow | `#c9b8ff` | `#b39dff` | `#9d82fb` | `#8a69f0` | `#7a50e0` | `#6b3acd` | `#5c27b5` | `#4d1899` |

How the map uses it:

- **Offered or not: the index says.** A LibreWXR index lists the schemes its instance serves, as
  `radar.colorSchemes: [{ id, name }]`. At each read of the index (page load, then every 10
  minutes) the page looks for that exact name. Listed: the tiles are asked as `<id>/1_1` (the
  scheme, snow in its own colours). Not listed: `2/1_0`, as before. The maintainer's rule stays
  one treatment for every basemap; this is the revisit the decision above announced, approved on
  2026-12-27 for the day the instance serves the scheme.
- **By name, never by number.** An instance numbers its schemes itself (15 on LibreWXR's `main`),
  and a number it does not know is not refused: it draws scheme 7's colours with no error, which
  the legend would not match. The number is taken from the index, and only a whole number from 0
  to 254 is accepted (it goes into a URL; 255 is the raw mode).
- **The legend gains a snow bar** while the tiles are in that scheme: the precipitation section
  names its bar "Rain" and adds a "Snow" bar under it, the ramp's six steps from 10 to 35 dBZ
  (where most snow echoes are), under the same "Light … Extreme" labels. Not at the rain bar's six
  levels: at 49 and 59 dBZ the ramp's colours are ones snow hardly reaches, and they all but
  vanish on the night cards (contrast 1.6 and 1.1 with the card). So the two bars share their
  labels, not their dBZ: the snow bar ends at 35 dBZ, the rain bar at 59, and snow stronger than
  35 dBZ is drawn darker than the last swatch. A choice, put to the maintainer with the change.
  The chip and the mobile strip keep the one bar.
- **No deployment in between.** The day the public instance is updated, every map set to LibreWXR
  switches at its next read of the index, 10 minutes later at most, kiosks included. If an index
  stops listing the scheme (a rollback), the map goes back to the rain colours the same way. At
  the switch the layers on screen reload once (their tile URLs change): about a second without
  radar, seen in the test below.

State on 2026-12-28: the public instance came back from its outage on v1.2.0, with 15 schemes
(ids 0 to 14); the new one is merged on `main` and not deployed. Checked against the real index
with one entry added (the name, under number 6, a scheme the instance serves today, so the tiles
were real and the number provably the index's):

- the switch in the middle of a session, with a new frame arriving in the same read: the layer on
  screen and the new frame's layer both take the new URL, the refresh hold ends, and no layer is
  left on the old URL. The layer on screen reloads too: about a second without radar the first
  time (tiles not in the browser's cache), not visible when they were;
- the way back when the entry is removed: tiles on `2/1_0` again, one unnamed bar in the legend;
- the legend's card at 1280×800 (day), at 1024×600 on the stacked rail (dusk) and at 800×480 under
  the overlay shell (day), and its detail sheet at 800×480 (dusk).

**Not checked: the scheme's real colours in the app** (no instance serves them yet; the violet
ramp was seen on a kiosk on 2026-12-23 through a preview that recoloured tiles on the device), the
nightRed palette (the bar's colours are the same in every palette; judged there by contrast
figures), Firefox, a Pi.

### Not every pixel is radar

RainViewer's free composite is radar. LibreWXR fills what its radar composites do not cover:
inside the 60°S-70°N band with a satellite-derived rain estimate (NOAA RRQPE), elsewhere with
model output (regional models, then ECMWF IFS). The forecast frames are extrapolation blended with
a model everywhere. Over Canada and the United States the past frames are real radar: the MSC
composite (`RADAR_1KM_RRAI`, the layer of our ECCC source, decoded back to dBZ) with MRMS filling
gaps, and NOAA MRMS.

### A forecast frame and its observation share one URL

LibreWXR names a frame after its time (`/v2/radar/<unix time>`): the forecast frame for 04:50 and,
once 04:50 has been observed, the past frame for 04:50 have the same path and the same tile URLs
(on the live index, five of six nowcast frames were past frames 40 minutes later, paths
unchanged). RainViewer's nowcast frames had ids of their own. Tiles are served
`cache-control: public, max-age=300` through a CDN (Cloudflare).

**In the code.** The frame slots are keyed by path, so a mounted layer would have kept the
forecast's tiles once its frame had become an observation. The LibreWXR layer's key carries the
kind (`forecastPaths` in `WeatherMap/index.js`): at the refresh that sees the change, the layer is
rebuilt and asks for its tiles again.

**The caches.** Measured on one tile on 2026-12-22 (times in UTC):

| When | CDN copy | What the URL returned |
|---|---|---|
| 04:46:43 to 04:50:33, frame still a forecast | cached at 04:46:43 | the forecast image |
| 04:50:58, frame now "past" in the index | `HIT`, age 254 s | **still the forecast image**, byte for byte |
| 04:50:58, same tile asked past the CDN (one diagnostic request with a query string) | `MISS` | the observation, another image |
| 04:51:59 | `EXPIRED` | the observation |

So for up to 300 s after a frame turns from forecast to observation, a tile that somebody loaded
as a forecast shortly before (through the same CDN location, with the same size, scheme, options
and format) is still served as the observation; a browser's own cache does the same with its own
copies. In an earlier run, where the forecast copy was more than 300 s old at the switch, the URL
returned the observation at once.

Left alone, that matters most at rest: the page loads a new frame's tiles once, when its
10-minute refresh sees the frame, and keeps them until the next refresh, so a forecast copy caught
then would stay on screen as "now" for the whole cycle.

**The recheck.** Each time the frame list brings a new newest past frame, the page waits 320 s
(`frameRecheckDelayMs` in `ui/radarSources.js`), then that frame's layer, if it is still mounted,
asks the network again for the tiles it shows and swaps the answers in place
(`RadarTileLayer`'s `revalidate` prop, `ui/radarTileRevalidation.js`). Why 320 s: a forecast copy
was cached before the frame turned past, hence before the page saw it as past, so 300 s later none
can be left; 20 s of margin. How:

- A `fetch` with `cache: "no-cache"`, at the tile's exact URL. A new `<img>` with the same URL
  would not do: a browser may reuse the copy the document already holds without asking the
  network. No cache-busting parameter: it would defeat the CDN of a volunteer-run instance.
- The new image is decoded outside the document, then replaces the old element with the same
  class and inline style. No blank, no new layer, and Leaflet's load handler does not run again
  (it would fade the whole radar in from 0).
- A failed or refused recheck leaves the tile as it is.

It costs one more request per visible tile and per cycle (six on the 7" panel at the default
zoom), and they are full requests, not conditional ones: the instance answers `vary: Origin`, and
its CDN keeps the answers to cross-origin requests apart from those to image requests (checked
2026-12-23: with an image-like request cached, the same URL asked with an `Origin` header was a
`MISS` that came back with `access-control-allow-origin: *`; a second one was a `HIT`). So the
first kiosk to recheck a tile has the instance render it once more, and the kiosks behind the same
CDN location that recheck it while that answer is cached are served by the CDN.

The recheck depends on that cross-origin answer. If the CDN ever answered a cross-origin request
from an entry stored without the CORS header, the fetch would fail and the tile would stay as it
is: no worse than without the recheck, and no longer corrected.

Checked at the HTTP level in the stale case (2026-12-23, 05:21:01 UTC): with the frame just turned
"past" and a forecast copy 25 s old in the CDN, an image-like request got that forecast copy
(`HIT`), while the request the recheck makes (same URL, with an `Origin` header) got another
image, the observation (`MISS`, `access-control-allow-origin: *`).

Seen in a browser (Chromium, with the 320 s timer shortened for the test): six `img` requests at
load, six `fetch` requests at the recheck, six tiles swapped with the same class and inline style.
Not seen there: a forecast copy actually replaced by its observation. Not run at all: Firefox, a
supported kiosk browser (to check on a canary: the tiles are still displayed after the first
recheck, about five and a half minutes after a new frame).

**What is left.**

- For the first 320 s after a new frame, the "now" image can be the 10-minute forecast for a tile
  somebody had loaded as a forecast shortly before. A kiosk alone on its tiles is not exposed:
  nobody has cached a forecast copy of them.
- With the timeline in use, the frames this kiosk loaded as forecasts can show their forecast
  image for a few minutes after they become observations: the recheck covers the newest frame
  only, and only while its layer is mounted.
- The radar analysis is not affected: it reads RainViewer.

### The public instance is a favour, not a service

From its [terms of use](https://librewxr.net/terms.html) (2026-11-17): free, best-effort, no
uptime guarantee; it may be rate-limited, throttled or taken offline without notice; it is "not
for safety-critical use"; it is meant for ordinary interactive use, not sustained automated
traffic; high-volume or commercial use is to be arranged with the author. Output is CC-BY-4.0
and must be credited. It sits behind Cloudflare and publishes no rate limit (no
`x-ratelimit-*` header on a tile; `cache-control: max-age=300` on the newest frame).

That is why the source is opt-in per device and RainViewer stays the default, why nothing on
the server depends on it, and why the map falls back to RainViewer while it is out (below). A kiosk on LibreWXR asks it, at rest, for one index every 10 minutes and
the tiles of each new frame, twice (the recheck above); during playback, the frame window keeps at most five frames mounted
(`ui/radarFrameStack.js`), and a refused tile is held 65 s before it is asked for again
(`ui/radarTileCooldown.js`). A playback started on a kiosk at rest asks for
every tile again: the forecast frames are served with `max-age=300`, and the kiosk's copies of the
past frames were stored while each was the newest, with that same 5-minute validity (read in a
kiosk's cache on 2026-12-29: the instance then answers 304 without the image, but each tile waits
for that answer). A playback stores the past frames anew with the 2 hours the instance gives an
older frame; a later one asks again only for the forecast frames and the frames published since. Playback therefore waits for each frame's tiles before it steps onto it, 2.5 s
at most, and its first pass runs at the instance's pace (`playbackStepAdvances`). Before putting a whole fleet behind one public IP on it, read the
terms again.

### When the instance is out, the map draws RainViewer

On 2026-12-27 the instance's rack was down for maintenance and every request answered 530 for
hours. A map set to LibreWXR then kept its last frames under a warning chip, or drew no radar at
all when the page had loaded during the outage. Since then the map draws RainViewer for as long as
that lasts, says so, and goes back by itself. The setting is not changed: it still reads LibreWXR.

**When.** The page reads LibreWXR's frame index every 10 minutes. The map stands in when:

- that read fails twice in a row (no answer within 10 s, an error, or an answer without one
  observed frame). The second read is a retry one minute after the first, so a single lost request
  changes nothing;
- or once, for a page that has not read that index since it loaded: it has no radar on screen;
- or the index answers but its newest observed frame is more than 30 minutes older than
  RainViewer's (frozen data). The two newest frames are compared with each other, never with the
  clock.

Only if RainViewer's own index was read at that refresh: with both out, nothing changes.

**What you see.** RainViewer's frames, colours, legend and credit, and no forecast zone on the
timeline. The timeline's source chip turns to its warn tone and reads "RainViewer · LibreWXR
unavailable" on the wide layout (1280 px and up), "RainViewer (fallback)" on the others: the 7"
and 10.1" kiosks' bar has no room for both names (the chip takes its natural width and the time
gets what is left; at 800×600 the full text pushed the time out of the bar). Settings → Radar
source keeps LibreWXR selected and says, above the option's description, that the map shows
RainViewer for now. Nothing else says it: with the timeline closed, the credit under the map
("RainViewer") and the legend are the only signs.

**Going back.** While it stands in, the page asks LibreWXR for its index every 10 minutes. The
first answer that is fresh (its newest frame at most 20 minutes behind RainViewer's) brings the
LibreWXR frames back. After a return, two failed reads in a row are needed again.

**What it does not cover.** The index is the only signal. An instance whose index answers with
fresh times while its tiles fail (errors, or empty images) is not detected: the refused tiles are
held 65 s and asked for again, as before. A page that changes source, in either direction, has no
frame list for the moment it takes the other index to arrive; LibreWXR's list also waits for
RainViewer's index at each refresh (the rule needs both), 10 s at most. And an instance that
comes back and fails again at once leaves the map without radar for the minute before the retry:
the page has read its index by then, so two failures are needed.

**LibreWXR's newest frame against RainViewer's, measured once the instance was back.** The
30-minute and 20-minute limits were chosen from the 10-minute frame spacing, with the instance
down. On 2026-12-28, from 05:52 to 06:12 UTC, 26 reads of the two live indexes. Both name their frames
on the same 10-minute marks. In 19 reads the two newest observed frames carried the same time. In
the 7 others, all within about a minute, LibreWXR was one frame (10 minutes) behind: RainViewer
published its 06:10 frame around 06:10:40, LibreWXR around 06:11:45. (For the 06:00 frame, both
had it at 06:01:25 and neither at 06:00:30.) So the lag is zero, or one frame for about a minute
after a publication, against limits of 30 and 20 minutes. Twenty minutes, right after the
instance restarted (15 minutes of uptime at the first read): not a long-run figure. A page set to
LibreWXR, loaded then, drew LibreWXR with no stand-in.

**How it was checked.** On the outage of 2026-12-27, in Chromium on a Mac: the switch to
RainViewer at page load and the Settings note; the chip at 1280×800, 1024×600, 800×600 and
800×480, in Spanish (the longest text); ECCC and RainViewer modes still load. To the page that
outage was a network error, not a status: Cloudflare's 530 page carries no CORS header. Against a
simulated index (RainViewer's frame times handed to the page in place of LibreWXR's): the return;
the two failures with their retry, seen 60 s after the first at the real cadence; a frozen index
(40 minutes behind), which also showed a defect fixed before release — a tap on the LibreWXR
option already selected left the frozen frames on screen with no warning. Not checked: a page
standing in at the moment the instance came back (it returned between two sessions), Firefox, a
Pi.

### Credits

The map's attribution strip credits LibreWXR by name and address, as plain text (a link would trap
the chrome-less kiosk, `test/kioskExternalLinks.test.js`). It is shorter than the wording the terms
give as an example ("Weather data via LibreWXR (librewxr.net)"): on the 7" panel that one stretched
the strip under the legend chip. The terms also ask to carry the underlying agencies' credits
through to users: the Settings panel shows them
under the radar source while LibreWXR is selected (NOAA, Environment Canada, EUMETNET, ECMWF and
other national services), and the full list with each agency's terms is on
[librewxr.net](https://librewxr.net/#data-sources).

## In the code

- `client/src/ui/radarSources.js` — the setting's values, which of them are frame sources, each
  one's index URL and name, and the parsing of an index (`framesFromIndex` drops an entry whose
  path does not start with `/`: the path is appended to a fixed host, and such a path could move
  the tile URL to another host; `snowSchemeFromIndex` gives the number under which the index
  offers the snow scheme, by its name, or null). The index's own `host` field is not followed.
- `WeatherMap/index.js` — `libreWxrTileUrl` (two forms, on the snow scheme's number) and
  `LIBREWXR_ATTRIBUTION` next to RainViewer's, and a second `<RadarTileLayer>` element with its
  own key. The snow scheme's number is stored with the frame list it came with (`getFrameIndex`,
  `radarSnowScheme`), so it is gone with the list at a switch of source or a stand-in; the
  legend's snow bar follows it (`RadarLegend` `snowScale`, the `--rc-snow-*` tokens). The frame list is kept with the source it
  came from: after a switch between RainViewer and LibreWXR the map has no frame list until the
  new index arrives, so no layer asks one host for the other's frame paths, a refresh hold cannot
  span two sources, and the playhead goes back to "now" (the two lists have different lengths).
- `client/src/ui/radarFallback.js` — the stand-in rule, with no I/O: when to stand in, when to go
  back, when to retry. `WeatherMap/index.js` reads the two indexes and feeds it; the state is
  published through `AppContext` (`radarFallback`) for the Settings note; a choice of source in
  Settings clears it. The map derives one `drawnSource` (the setting, or RainViewer while the rule
  stands in) and everything that draws frames follows it: the index followed, the tile layer, the
  palette, the legend, the credit, the recheck. The change of source goes through the same gap as
  a change of setting (no frame list until the other index arrives), so no layer, hold or recheck
  ever spans two hosts.
- `RadarTimeline` (`sourceName`, `standsInFor`), `ControlButtons` (timeline and legend buttons for both frame
  sources), `SettingsPanel` (the option and its helper), `ui/radarFrameStack.js` (the refresh hold
  applies to both frame sources).
- `RadarTileLayer` (`revalidate`, `revalidateTiles`) and `ui/radarTileRevalidation.js` — the
  recheck of a just-published frame's tiles (above).
- Tests: `test/radarSources.test.js`, `test/radarTileRevalidation.test.js`,
  `test/radarFallback.test.js` (the rule, and where the map applies it), plus the LibreWXR credit
  in `test/mapAttribution.test.js`.

At page load the stored choice is applied a moment after the first render, so a kiosk on LibreWXR
starts one RainViewer index request that it then ignores.

## Follow-ups (none decided)

Each is a separate decision; none is started.

- **Native zoom past z7.** LibreWXR serves real tiles to z12 (checked at z9 and z11). Raising
  `maxNativeZoom` for this source only changes the map's zoom behaviour and needs the maintainer's
  explicit agreement, like any zoom change.
- **Overlays drawn into the tiles**: `?arrows=` (motion arrows), `?cells=` (storm cells of 40 dBZ
  and more, with speed and heading), `?lightning=` (GOES GLM flashes). No client animation, so
  compatible with the kiosk-performance rules; arrows and cells always show the latest state, even
  on a past frame.
- **Satellite layer** (`/v2/satellite/…`, hourly global mosaic), for the days without
  precipitation.
- **Radar analysis on LibreWXR.** Its raw mode (scheme 255) encodes the value directly: read in
  `src/librewxr/colors/schemes.py`, dBZ = ⌊grey / 2⌋ − 32, which matched the measured tile (greys
  84-96 for 10-16 dBZ). It carries no rain/snow distinction. A port would also have to decide what
  to do with pixels that are not radar. The first, risk-free step exists:
  `tools/compare-radar-sources.js` reads the same frame from both sources at the analysis's
  sampling points and logs where the levels disagree (`--out`, then `--report`). One frame under
  rain (south-eastern California, 2027-01-02 04:40 UTC) says the raw decoding separates echo from
  no echo as RainViewer does, and that the levels are close, not equal: the 99 inner points
  RainViewer lit were all lit on LibreWXR, 66 of them at the same level; LibreWXR lit 31 more, and
  from that frame alone the inner ring came out yellow on RainViewer, orange on LibreWXR.
- **Lightning near the location** from `/v2/lightning` (point and radius, GeoJSON), as an alert
  source of its own with its own badge. Cannot be field-tested in winter.
- **Snow told from rain** on the map (snow colours that read on the default Streets basemap, and a
  snow scale in the legend).
- **Provider status** in the Debug panel (`/health`), if the source gets used.
