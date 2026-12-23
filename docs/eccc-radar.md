# Environment Canada radar — options reference

Reference document for the Environment Canada radar layer wired in v2.13 (PR #55) as an alternative to RainViewer. Captures the concrete WMS options the kiosk could expose so a future setting expansion or Phase B port doesn't need to re-research from scratch.

**Last verified:** 2026-12-23 against `geo.weather.gc.ca/geomet` WMS GetCapabilities (GeoMet-Weather 2.40.4). First written 2026-05-08; the 2026-12-23 pass corrected the layer list and the "no nowcast" statements (see the note under "Available radar layers") and measured the coverage.

## Endpoint

| | |
|---|---|
| **Base URL** | `https://geo.weather.gc.ca/geomet` |
| **Service** | WMS 1.3.0 |
| **Authentication** | None — `<AccessConstraints>None</AccessConstraints>` |
| **Rate limits** | None published |
| **Attribution** | "Radar courtesy Environment Canada" (per ECCC terms of use) |
| **Owner** | Government of Canada, ECCC, Meteorological Service of Canada |
| **Max image dimensions** | 16384 × 16384 px (we request 256 × 256) |

OGC API Coverages parallel endpoint at `api.weather.gc.ca` exists for raw-value access — out of scope for this document, relevant for the eventual Phase B analyzer port.

## Available radar layers

GetCapabilities exposes **12 radar layers**. MSC's radar page sorts them into three products, each "North American" and at 1 km: the observed composite (with its dynamic coverage), the surface precipitation type (with its coverage), and an extrapolation of the composite, which is a radar nowcast.

| Layer | Title | Units | Time dim | Use case |
|---|---|---|---|---|
| `RADAR_1KM_RRAI` | Radar precipitation rate for rain | mm/h | rolling ~3h, 6-min step | **Default for the kiosk's ECCC mode (v2.13).** Primary visual layer year-round; conceptually equivalent to RainViewer's tile. |
| `RADAR_1KM_RSNO` | Radar precipitation rate for snow | cm/h | rolling ~3h, 6-min step | Winter alternative. The same reflectivity converted with the snow relation (reflectivity → cm/h), not a rain/snow classification: on a whole-domain image of 2026-12-23, every pixel the rain layer painted, but one, was also painted by the snow layer, which painted about 12 % more. Could be auto-selected by the `SfcPrecipType` layer. |
| `Radar_1km_SfcPrecipType` | Radar surface precipitation type | categorical (rain / snow / mixed / etc.) | rolling ~3h, 6-min step | Diagnostic layer that classifies *what kind* of precipitation each pixel represents. Useful for an auto rain-vs-snow switch (option 2 under "To switch rain → snow seasonally" below; a Phase A stretch goal in ROADMAP, not scheduled). |
| `RADAR_COVERAGE_RRAI` | Dynamic radar coverage for rain | n/a | rolling ~3h, 6-min step | Polygons showing which radar sites are currently reporting rain data. Useful as a debug overlay (a kiosk in a coverage hole would otherwise show a blank radar without explanation). |
| `RADAR_COVERAGE_RSNO` | Dynamic radar coverage for snow | n/a | rolling ~3h, 6-min step | Same as above for snow. |
| `RADAR_COVERAGE_RRAI.INV`, `RADAR_COVERAGE_RSNO.INV` | Inverted dynamic radar coverage for rain, for snow | n/a | rolling ~3h, 6-min step | The complement of the two layers above: painted where no radar reports, so the gaps can be greyed or hatched over a map. |
| `Radar-Coverage_SfcPrecipType`, `Radar-Coverage_SfcPrecipType-Inverted` | Dynamic radar coverage for surface precipitation type, and its inverse | n/a | rolling ~3h, 6-min step | Coverage of the `Radar_1km_SfcPrecipType` product. |
| `Radar_1km_RainPrecipRate-Extrapolation` | Radar extrapolation precipitation rate for rain | mm/h | latest observation to +72 min, 6-min step, plus a `reference_time` dimension | Forecast of `RADAR_1KM_RRAI`. **Not requested by the app.** See "Extrapolation layers" under "Time dimension". |
| `Radar_1km_SnowPrecipRate-Extrapolation` | Radar extrapolation precipitation rate for snow | cm/h | same | Forecast of `RADAR_1KM_RSNO`. |
| `Radar_1km_dBZ-Extrapolation` | Radar extrapolation precipitation rate [dBZ] | dBZ | same | The same forecast as reflectivity. |

*Corrected 2026-12-23.* The first version of this document (2026-05-08) counted five layers and said that no nowcast or forecast layer existed for radar. The three extrapolation layers are not a later addition: MSC's radar page already listed them on 2023-10-02 (Wayback Machine copy). The May reading missed them. Whether the four coverage layers it also left out existed then was not checked.

The mosaic uses **DPQPE (Dual-Pol Quantitative Precipitation Estimation)** for S-Band Canadian radars; for US Nexrad radars, ECCC ingests the closest equivalent NOAA product. Resolution is 1 km horizontally over a North-American composite of up to 180 contributing radars (32 Canadian + ~150 American).

## Styles per layer

WMS lets the client pick a named style via the `STYLES=` parameter. The current code passes no style → server picks the first one (`Radar-Rain_14colors`). Styles for `RADAR_1KM_RRAI` and `RADAR_1KM_RSNO` follow parallel naming.

### `RADAR_1KM_RRAI` (16 styles)

Three orthogonal axes:

- **Granularity** — `8colors` (coarse, glance-friendly) vs `14colors` (fine, more visual detail).
- **Continuity** — default (smooth gradient) vs `_Dis` suffix (discrete bands like Météo Média / Weather Channel).
- **Scale** — log (default) vs `-LINEAR` suffix.

Plus localised legends — styles ending in `_Fr` ship a French legend graphic.

| Style name | Granularity | Continuity | Scale | Legend |
|---|---|---|---|---|
| `Radar-Rain_14colors` | 14 | continuous | log | EN |
| `Radar-Rain_Dis-14colors` | 14 | discrete | log | EN |
| `Radar-Rain_Dis-14colors_Fr` | 14 | discrete | log | FR |
| `Radar-Rain_8colors` | 8 | continuous | log | EN |
| `Radar-Rain_Dis-8colors` | 8 | discrete | log | EN |
| `Radar-Rain_Dis-8colors_Fr` | 8 | discrete | log | FR |
| `Radar-Rain` | default | continuous | log | EN |
| `Radar-Rain_Dis` | default | discrete | log | EN |
| `RADARURPPRECIPR14` | 14 | continuous | log | EN (alt naming) |
| `RADARURPPRECIPR14-LINEAR` | 14 | continuous | linear | EN |
| `RADARURPPRECIPR14_Fr` | 14 | continuous | log | FR |
| `RADARURPPRECIPR8` | 8 | continuous | log | EN |
| `RADARURPPRECIPR8-LINEAR` | 8 | continuous | linear | EN |
| `RADARURPPRECIPR8_Fr` | 8 | continuous | log | FR |
| `RADARURPPRECIPR` | default | continuous | log | EN |
| `RADARURPPRECIPR-LINEAR` | default | continuous | linear | EN |

The `Radar-Rain*` and `RADARURPPRECIPR*` style families render the same underlying data but with subtly different colour ramps. Side-by-side comparison is the only way to pick a favourite — the data is identical.

### `RADAR_1KM_RSNO` (16 styles)

Same structure, with `Snow` / `RADARURPPRECIPS` substituted:

```
Radar-Snow_14colors             Radar-Snow_Dis-14colors        Radar-Snow_Dis-14colors_Fr
Radar-Snow_8colors              Radar-Snow_Dis-8colors         Radar-Snow_Dis-8colors_Fr
Radar-Snow                      Radar-Snow_Dis
RADARURPPRECIPS14               RADARURPPRECIPS14-LINEAR       RADARURPPRECIPS14_Fr
RADARURPPRECIPS8                RADARURPPRECIPS8-LINEAR        RADARURPPRECIPS8_Fr
RADARURPPRECIPS                 RADARURPPRECIPS-LINEAR
```

### `Radar_1km_SfcPrecipType` (2 styles)

| Style | Notes |
|---|---|
| `SfcPrecipType_Dis` | Categorical bands — rain / snow / mixed / etc., EN legend |
| `SfcPrecipType_Dis_Fr` | Same, FR legend |

### `RADAR_COVERAGE_RRAI` and `RADAR_COVERAGE_RSNO` (6 styles each, identical sets)

Coverage polygons rather than precipitation rates — three colour variants × outline-or-fill:

| Style | Visual |
|---|---|
| `Radar-Coverage_BlackOutline` | Black outline only |
| `Radar-Coverage_BlueOutline` | Blue outline only |
| `Radar-Coverage_BlueFill` | Blue translucent fill |
| `RADAR_COVERAGE_BLACK-OUTLINE` | (alt naming, same as above) |
| `RADAR_COVERAGE_BLUE-OUTLINE` | (alt naming) |
| `RADAR_COVERAGE_BLUE-FILL` | (alt naming) |

### `RADAR_COVERAGE_RRAI.INV` and `RADAR_COVERAGE_RSNO.INV` (11 styles each, the same set)

Greys, hatches and crosshatches for the area no radar covers. The first listed, hence the server's default, is `Radar-Coverage_Inv-LightGray`.

```
Radar-Coverage_Inv-LightGray              Radar-Coverage_Inv-DarkGray
Radar-Coverage_Inv-HatchFill              Radar-Coverage_Inv-CrosshatchFill
Radar-Coverage_Inv-CrosshatchFill-White   Radar-Coverage_Inv-CrosshatchFill-LightGray
Radar-Coverage_Inv-CrosshatchFill-DarkGray
INV_T50G185                               INV_T50G169
RADAR_COVERAGE_INV_CROSSHATCH-FILL        RADAR_COVERAGE_INV_HATCH-FILL
```

### `Radar-Coverage_SfcPrecipType` (3 styles) and `Radar-Coverage_SfcPrecipType-Inverted` (7 styles)

The first takes the three `Radar-Coverage_*` styles of the coverage table above (`BlackOutline`, `BlueOutline`, `BlueFill`), without the upper-case alternate names. The inverted one takes the seven `Radar-Coverage_Inv-*` styles.

### Extrapolation layers (8, 8 and 6 styles)

- `Radar_1km_RainPrecipRate-Extrapolation` takes the eight `Radar-Rain*` styles of `RADAR_1KM_RRAI`, in the same order, and none of the `RADARURPPRECIPR*` family. Its default style therefore has the same name as the observed layer's, `Radar-Rain_14colors`.
- `Radar_1km_SnowPrecipRate-Extrapolation` takes the eight `Radar-Snow*` styles the same way.
- `Radar_1km_dBZ-Extrapolation` has six of its own: `Radar-dBZ_14colors`, `Radar-dBZ_Dis-14colors`, `Radar-dBZ_8colors`, `Radar-dBZ_Dis-8colors`, `Radar-dBZ`, `Radar-dBZ_Dis`.

## Time dimension

Each observation and coverage layer exposes its time dimension in WMS 1.3.0 syntax:

```
<Dimension name="time" units="ISO8601" default="2026-05-08T02:54:00Z" nearestValue="0">
  2026-05-07T23:54:00Z/2026-05-08T02:54:00Z/PT6M
</Dimension>
```

Reading: rolling **3-hour window**, **6-minute step**, default = most recent frame. `nearestValue="0"` means the server snaps the user-supplied `TIME=` to the closest available frame (vs `nearestValue="1"` which would interpolate).

| | |
|---|---|
| **History depth** | 3 hours (31 time values at 6-min steps, both ends included) |
| **Step** | 6 minutes (`PT6M` ISO 8601 duration) |
| **Default** | most recent frame |
| **Forecast / nowcast** | None on these layers: the dimension's upper bound is the latest frame. The forecast is on the extrapolation layers, below |

Read the dimension from a per-layer GetCapabilities (`…&request=GetCapabilities&layer=RADAR_1KM_RRAI`), as MSC's radar page recommends. On 2026-12-23 the full document's time bounds were 12 to 18 minutes behind the per-layer ones fetched in the same minutes.

### Querying a specific frame

Pass `TIME=` in the params (Leaflet's `WMSTileLayer` accepts arbitrary keys via `params`):

```js
<WMSTileLayer
  url="https://geo.weather.gc.ca/geomet"
  params={{
    layers: "RADAR_1KM_RRAI",
    format: "image/png",
    transparent: true,
    version: "1.3.0",
    time: "2026-05-08T02:24:00Z",  // ← 30 min ago
  }}
/>
```

Phase B's WMS-time-dimension scrubber would map a frame index `i ∈ [0, 30]` to a timestamp `now - 6·(30-i) min` and re-mount the layer (or call `setUrl()` on the underlying Leaflet layer) on each scrub.

### Extrapolation layers

The three `*-Extrapolation` layers carry two dimensions (per-layer GetCapabilities of `Radar_1km_RainPrecipRate-Extrapolation`, 2026-12-23):

```
<Dimension name="time" units="ISO8601" default="2026-12-23T21:00:00Z" nearestValue="0">
  2026-12-23T21:00:00Z/2026-12-23T22:12:00Z/PT6M
</Dimension>
<Dimension name="reference_time" units="ISO8601" default="2026-12-23T21:00:00Z" multipleValues="1" nearestValue="0">
  2026-12-23T18:00:00Z/2026-12-23T21:00:00Z/PT6M
</Dimension>
```

Reading: `time` runs from the latest observation to **72 minutes** ahead in 6-minute steps (13 values, the first being the observation time itself), and its default is that first value, not the furthest forecast. `reference_time` picks the run: one per observed frame over the same rolling 3 hours, the latest by default.

Checked on 2026-12-23 on the rain layer, with images of the whole domain:

- `TIME=` answers 200 with an image at both ends of the range. At the first value the image paints the same number of pixels as `RADAR_1KM_RRAI` at that time (the two files are not byte-identical); at +72 min, about 8 % fewer.
- An older run is requested with `DIM_REFERENCE_TIME=`, the WMS spelling for a dimension other than time and elevation: for the same `TIME`, the run of 30 minutes earlier returned a different image. A bare `REFERENCE_TIME=` is ignored (the answer was byte for byte the latest run's).

What the layers' abstract says: the forecast takes only the 1 km composite as input; a modified PySTEPS computes a motion field and moves the echoes forward; the output is "only a projection of existing echoes with no account for the growth and decay that is expected in a real radar sequence", with errors expected near the edges of radar coverage.

The app does not request these layers: its ECCC source draws the current observed frame only.

## Geographic coverage

```
<EX_GeographicBoundingBox>
  <westBoundLongitude>-170.320000</westBoundLongitude>
  <eastBoundLongitude>-50.000000</eastBoundLongitude>
  <southBoundLatitude>16.930000</southBoundLatitude>
  <northBoundLatitude>67.190000</northBoundLatitude>
</EX_GeographicBoundingBox>
```

This is the box the observed composite and the extrapolation layers declare, with the same values at both readings (2026-05-08 and 2026-12-23). The coverage layers and `Radar_1km_SfcPrecipType` declare wider boxes (the whole globe, or everything north of 18.35°N for the latter), which say nothing about where there is data. Outside the composite's box the WMS returns transparent tiles.

The composite is North American, not Canadian. Its abstract counts every available Canadian and American radar, up to 180, and MSC's radar page already spoke of "North American weather radar composite layers" in September 2020 (Wayback Machine copy of 2020-09-18). The kiosk's layer is not clipped to Canada, so a zoomed-out map shows the echoes over the United States too.

Where radars were reporting, read from one `RADAR_COVERAGE_RRAI` image of the whole domain (2026-12-23, 20:48 UTC). The layer is dynamic, so this is one moment, and the figures are shares of latitude/longitude boxes, sea included:

| Box | Covered |
|---|---|
| Southern Quebec (45–48°N, 76–70°W) | 100 % |
| Florida (24.4–31°N, 87.7–79.8°W) | 95 % |
| Southern Florida (24.4–27°N, 83–79.8°W) | 100 % |
| Texas and Louisiana coast (26–31°N, 98–89°W) | 98 % |
| Southern California (32–36°N, 121–114°W) | 100 % |
| Southern Alaska (58–64°N, 160–141°W) | 100 % |
| Hawaii (18.5–22.5°N, 160.5–154.5°W) | 100 % |
| Puerto Rico (17.6–18.8°N, 67.5–65°W) | 100 % |
| Northern Mexico (25–30°N, 108–100°W) | 70 % |
| Cuba (20–23°N, 84–75°W) | 52 % |

The abstract names Canadian and American radars only, so the partial cover over northern Mexico and Cuba would be the reach of American sites. The first version of this document said that coverage "drops off sharply south of ~25°N"; in this reading Hawaii and Puerto Rico, both south of 25°N, were fully covered, and Cuba about half. **Not suitable for a kiosk outside North America**, which gets blank tiles.

## Coordinate systems supported

The capabilities lists ~120 CRSes (mostly Canadian projection variants). The two relevant for a Leaflet client:

| EPSG | Name | Use |
|---|---|---|
| **EPSG:3857** | Web Mercator | **Leaflet default** — what we currently use |
| EPSG:4326 | WGS84 lat/lon | Standard geographic; works but Leaflet would project to Mercator anyway |
| EPSG:102100 | Web Mercator (legacy ESRI) | Equivalent to 3857; some older clients prefer this |

No action needed — the WMSTileLayer in WeatherMap doesn't pass a `crs` parameter, so it defaults to the map's `crs` (EPSG:3857).

## Image formats

Supported response formats (`<Format>` entries on the GetMap operation):

- `image/png` — what we use; supports transparency
- `image/jpeg` — smaller wire size, no transparency
- `image/webp` — smaller still, supports transparency, less universally supported in older browsers

**Recommendation:** keep `image/png` for the kiosk. WebP would shave bandwidth but Chromium ≤ Bullseye era has had issues with WebP transparency in some contexts and the wire savings are negligible on a LAN-cached deployment.

## How this maps to the current code

Current implementation in [`client/src/components/WeatherMap/index.js`](../client/src/components/WeatherMap/index.js):

```js
{radarSource === "eccc" ? (
  <WMSTileLayer
    attribution='Radar courtesy <a href="...">Environment Canada</a>'
    url="https://geo.weather.gc.ca/geomet"
    params={{
      layers: "RADAR_1KM_RRAI",
      format: "image/png",
      transparent: true,
      version: "1.3.0",
    }}
    opacity={dark ? radarOpacityDark : radarOpacityLight}
    maxZoom={12}
  />
) : ...}
```

Three properties are implicit (server defaults): `STYLES` → first listed (`Radar-Rain_14colors`); `TIME` → most recent frame; `CRS` → inherits from the Leaflet `MapContainer` (EPSG:3857).

*Updated 2026-10-08:* `maxZoom={12}` was added on 2026-05-19, after this document's last verification. The radar has no useful detail past z=12 (≈ 1 km native resolution), and the cap stops Safari/iPad from upscaling the WMS PNG into a freeze. The basemap keeps zooming; only the radar overlay disappears above z=12.

### To swap the style

Add a `styles` key to `params`. Examples:

```js
// Discrete 14-color bands, French legend
params={{ ..., styles: "Radar-Rain_Dis-14colors_Fr" }}

// Coarse 8-color glance view
params={{ ..., styles: "Radar-Rain_8colors" }}

// Linear scale (less log compression)
params={{ ..., styles: "RADARURPPRECIPR14-LINEAR" }}
```

If the project ever exposes this as a setting, the natural shape is a `radarSourceEcccStyle` localStorage key with a curated list of 3-5 styles in the UI (full 16 is too many for a kiosk toggle).

### To switch rain → snow seasonally

Two paths, neither implemented today:

1. **Manual setting** — `radarSourceEcccProduct` toggle (`rain` / `snow`), persisted alongside `radarSource`.
2. **Auto-select via `Radar_1km_SfcPrecipType`** — query that layer at the kiosk's coordinates each minute, switch to RSNO when the dominant type is snow. More elegant; needs a per-pixel WMS GetFeatureInfo call (which is supported by GeoMet but adds round-trip cost).

## Comparison vs RainViewer

| Axis | RainViewer | ECCC GeoMet |
|---|---|---|
| **Cadence** | ~10 min | **6 min** |
| **History** | 13 past frames, 10 min apart (2 h); nowcast frames used to follow (3, to +30 min), none served since at least 2026-10-10 | last 3 h; a forecast to +72 min exists on separate extrapolation layers, which the app does not request |
| **Coverage** | Global | North America only (bbox above) |
| **Authority** | Commercial aggregate | Source-of-truth (Canadian government, US NOAA) |
| **Style options** | One colour scheme since (at the latest) 2026-10-10: Universal Blue (`/2/` in the URL; schemes 4, 6 and 8 now return the same tiles). The analyzer decodes pixels with its published table (`server/rainViewerPalette.js`) and the client legend shows its colours | 16 named styles (rain), 16 (snow), 2 (precip type), 3 to 11 (the coverage layers), 8 / 8 / 6 (extrapolation: rain, snow, dBZ) |
| **Snow/rain separation** | On the map (`_1` snow option) snow and mixed precipitation have their own colours; the analyzer asks for `_0` (everything in the rain colours) and doesn't use the type | **Yes**, through the `SfcPrecipType` classifier. The rain and snow layers are two conversions of the same reflectivity, not a separation |
| **Format** | Pre-rendered PNG tiles via CDN | Dynamic WMS GetMap (server-side rendered) |
| **Auth / key** | None | None |
| **Rate limits** | 500 requests per 60 s per public IP, burst 300 (response headers, 2026-10-09/10; shared by every kiosk behind a router), 512×512 tile pipeline | Unspecified, dynamic render |
| **Suitable analyzer source** | **Yes (current)** — pixel-decoded intensity | TBD — Phase B work; OGC API Coverages may expose raw values |
| **Time-dimension API for scrubbing** | RainViewer's frame URLs (`{path}/{z}/{x}/{y}`) | WMS `TIME=` parameter (plus `DIM_REFERENCE_TIME=` on the extrapolation layers) |

## Phase B implications and known gaps

Captured in `ROADMAP.md` under "🇨🇦 Environment Canada radar source" — this section makes the gap between today's Phase A and the eventual Phase B concrete:

- **Nowcast frames exist, on layers the app does not request.** ECCC serves a radar extrapolation to +72 min in 6-minute steps as three separate WMS layers (see "Extrapolation layers" under "Time dimension"): a plain projection of the existing echoes, with no growth or decay. The first version of this document said that ECCC had no radar nowcast; that was wrong. The app's ECCC source still draws the current frame only, with no timeline. RainViewer used to ship 3 short-range forecast frames driving the timeline scrubber's amber portion, but has served none since at least 2026-10-10 (`radar.nowcast: []`); since 2026-12 the LibreWXR source fills that portion with 60 minutes of forecast frames ([`docs/librewxr-radar.md`](librewxr-radar.md)). Feeding an ECCC timeline from the extrapolation layers would put a new tile layer on the map: not designed, not started, and it needs the maintainer's explicit agreement like any tile-layer change.

- **Analyzer port.** The kiosk's tier/trend/AlertBanner pipeline depends on RainViewer's PNG palette being decodable pixel-by-pixel into a 0–6 intensity scale (0 = clear, 1–6 = dBZ bands decoded from RainViewer's Universal Blue colours) ([`server/radarAnalyzerCtrl.js`](../server/radarAnalyzerCtrl.js), see [`docs/radar-classification.md`](radar-classification.md)). To port to ECCC the cleanest route is **OGC API Coverages** at `api.weather.gc.ca` for raw mm/h precipitation-rate values, sampled at the kiosk's geometry. Whether that endpoint exposes per-point queries efficiently is **not yet verified** — research and a small spike are pre-requisites before Phase B starts.

- **Auto-source switching.** Today's setting is manual per-kiosk. Phase B should auto-default to ECCC for kiosks geolocated inside Canada (bbox check against the existing `geolocationCtrl.js` location — an ipapi.co lookup of the server's own public IP, 30-day disk cache — or the kiosk's current map coordinates; not `req.ip`, which is loopback for the kiosk itself and XFF-spoofable for remote clients), RainViewer outside.

- **Coverage-hole UX.** ECCC's `RADAR_COVERAGE_RRAI` layer is the right input for a "no data here" diagnostic — a kiosk inside a coverage gap currently sees a blank ECCC layer and has no way to know it's a coverage issue rather than a clear-sky reading. Worth surfacing in the small-screen layout as a faint overlay or a banner.

## See also

- [`docs/radar-classification.md`](radar-classification.md) — how RainViewer's pixel classification works today (the system that Phase B would mirror for ECCC).
- [`ROADMAP.md`](../ROADMAP.md) → "🇨🇦 Environment Canada radar source as an alternative to RainViewer" — Phase A done, Phase B deferred.
- ECCC's official documentation: [GeoMet overview](https://eccc-msc.github.io/open-data/en/msc-geomet/), [its WMS page](https://eccc-msc.github.io/open-data/en/msc-geomet/wms/), [the radar layers on GeoMet](https://eccc-msc.github.io/open-data/en/msc-data/obs_radar/readme_radar_geomet/) and [the radar registry on GitHub](https://github.com/ECCC-MSC/geomet-data-registry). The documentation site moved under `/open-data/en/` (seen 2026-12-23): the old addresses ending in `_en/` answer a 404 "Page moved" page.
