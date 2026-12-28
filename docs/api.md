# Pi Weather Station — API Reference

*Tracks `master`: every new or modified endpoint is documented here in the same change that ships it (a project rule, see `CLAUDE.md`). Release history lives in [`CHANGELOG.md`](../CHANGELOG.md).*

All endpoints are served by the Express server on port **8443 (HTTPS)**. If no TLS certificate is available, the server falls back to cleartext HTTP on **8080, bound to 127.0.0.1 only** (even with `ALLOW_REMOTE=true`), so remote access is HTTPS-only. Public `/api/` reads are rate limited (exceptions below); each endpoint's **Access** line is authoritative.

**Rate limits (per connection socket peer — `req.socket.remoteAddress`, not the X-Forwarded-For-spoofable `req.ip`):**
- Every public `GET /api/*` read except map tiles, `/api/is-local` and `/api/cert.pem`: **120 req / min**
- Map tiles: **600 req / min**
- `GET /settings` and `GET /api/cert.pem`: **120 req / min for a remote peer** (one counter for the two; a page asks for `/settings` several times while it starts); requests from the Pi itself are not counted
- Every localhost-only route (the settings writes, `/api/debug*`, `/api/update`, `/api/update-check/force` and the localhost-only POSTs): a remote request is refused whatever happens, and a limiter in front of the gate, with a counter of its own, bounds the refusals. A remote peer gets `403` for its first **60 requests / min** to these routes, then `429`. Requests from the Pi itself are not counted
- Not rate limited: `/api/is-local` and `/geolocation`

**Access levels:**
- 🌐 **Public** — accessible from any client (localhost and remote when `ALLOW_REMOTE=true`)
- 🔒 **Localhost only** — always restricted to the Pi itself (`127.0.0.1` / `::1`), regardless of `ALLOW_REMOTE`. "The Pi itself" means a loopback connection **that a browser does not mark as coming from another site**: a request carrying a `Sec-Fetch-Site` header other than `same-origin` or `none`, or (without that header) an `Origin` that does not name the `Host`, is refused like a remote one even from `127.0.0.1`. The app's own page, `curl` and local scripts are not affected (they send `same-origin`, or neither header). The same test decides the unmasked `GET /settings` and `isLocal` in `GET /api/is-local`. A remote request is answered `403`, or `429` (`Too many requests`, not JSON) once that peer is past 60 refused requests in the minute; each `403` from a route other than `/api/debug*` leaves one `[security] BLOCKED <method> <path> from <peer>` line in the server log (the path without its query string, cut at 200 characters)

**Security response headers:** every response carries `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Content-Security-Policy: frame-ancestors 'none'`; `X-Powered-By` is suppressed. No HSTS (self-signed cert + HTTP fallback) and no script/style CSP (the SPA uses runtime inline styles). See `server/securityHeaders.js`.

---

## Settings

### `GET /settings`
Returns the current settings.

- **Access:** 🌐 Public — rate limited for remote peers (120 req/min, a counter shared with `GET /api/cert.pem`); the Pi itself is not counted, since its page cannot start without this answer
- **Response (localhost):** full settings object including API key values and the entire `indoorTemperature` block
- **Response (remote):** projected through the settings whitelist first (**default-deny** — any key not on the allow-list is dropped, so an unknown/secret-bearing key can never leak verbatim), then API key fields are replaced by booleans (`true` if configured, `false` otherwise) and the `indoorTemperature` block is stripped entirely (it contains a Homebridge password). "Configured" means the server would use the key: an `anthropicApiKey` still set to the `"key"` placeholder from `settings.example.json` masks to `false`, the same rule as the AI summary's no-key 503 (`settingsCtrl.isApiKeyConfigured`). The other key fields are sent upstream as stored, placeholder included, so for them only a missing or empty value is `false`

```json
// localhost
{
  "weatherApiKey": "abc123",
  "mapApiKey": "xyz",
  "indoorTemperature": {
    "enabled": true,
    "homebridgeUrl": "http://192.168.x.y:8581",
    "username": "admin",
    "password": "...",
    "sensorName": "Purificateur bureau"
  },
  ...
}

// remote
{ "weatherApiKey": true, "mapApiKey": false, ... }
// (no indoorTemperature key)
```

---

### `POST /settings`
Creates `settings.json` from the provided body and returns HTTP 201 with the written contents. Returns HTTP 409 if the file already exists — use `PUT /settings` or `PATCH /setting` to modify an existing file.

- **Access:** 🔒 Localhost only
- **Body:** JSON object with any subset of known keys (unknown keys are stripped)
- **Errors:** HTTP 409 when the file already exists; HTTP 500 `"Could not write settings"` when it can't be written. The body of a 500 is that fixed message; the cause (the error's code, e.g. `EACCES`, or its class) goes to the server log.
- **Whitelisted top-level keys:** `weatherApiKey`, `mapApiKey`, `reverseGeoApiKey`, `anthropicApiKey`, `airNowApiKey`, `openAqApiKey`, `startingLat`, `startingLon`, `indoorTemperature`, `advanced`, `favorites` (shape-validated — see `PATCH /setting` → `favorites` below)
- **`advanced` sub-object** — opaque, grouped by feature area. A `PATCH /setting` of `advanced` replaces the whole blob, so a writer must send every sub-tree below (the client rebuilds it in full on each save); only the server-owned `advanced.sensehat` is spliced back in when omitted:
  - `advanced.ai.radarAnalysisEnabled` (boolean) — controls whether the AI summary's third paragraph (`Radar analysis: …`) is generated and the analysis circles render on the map. Defaults to `true`. When `false`, the analyzer is short-circuited server-side and no circles are drawn client-side.
  - `advanced.ai.extendedRadius` (boolean) — when `true`, the analyzer also samples the outer ring (32 directions × 10 distances every 5 km / 3 mi from 55–100 km or 33–60 mi) on top of the default inner ring (16 directions × 10 distances every 5 km / 3 mi from 5–50 km or 3–30 mi). The map shows a second outer dashed circle. Defaults to `false`. (`doubleOuterPoints` is no longer a setting — outer is always sampled at the dense 32-direction grid when extendedRadius is on.)
  - `advanced.ai.showSamplingPoints` (boolean) — purely client-side rendering flag. When `true`, `WeatherMap` overlays a small dot at every (direction, distance) the analyzer reads. Defaults to `false`.
  - `advanced.ai.calmDayFastPath` (boolean) — when `true` (default), the server short-circuits the Claude call when **all four** of: (1) current weather code is benign (no 4xxx-8000 active precipitation), (2) current precipitation probability < 20 %, (3) period forecast's max precipitation probability < 20 %, (4) the radar snapshot, if one was obtained, reports no active precipitation in the surveyed annulus (50 km / 100 km). When all four hold, the server returns a localised template (current conditions + period forecast + radar "nothing to report") rendered from the same Tomorrow.io values + radar status that would otherwise have entered the prompt. The radar paragraph needs a radar snapshot: without one (radar analysis off, RainViewer unreachable, or every tile refused) the template has two paragraphs and says nothing about the radar. Saves one full Anthropic call per cache window on calm days; Claude is still invoked the moment any of the gates trip — even if Tomorrow.io says calm but radar shows a band, we defer to Claude so the summary stays honest. Set to `false` to always invoke Claude regardless of conditions.
  - `advanced.display.lightModeStyle` (string) — Mapbox basemap style used when the app is in light mode. One of `light-v10`, `light-v11`, `streets-v12`. Defaults to `streets-v12` (better label and radar contrast than the paler `light-*` styles). **Affects the basemap only.** It used to also tint the panel backgrounds to match the chosen style, via a `--light-panel-bg-rgb` CSS custom property set on `:root`; the only consumers of that variable were v2 stylesheets, so both the variable and the effect that set it were removed along with the legacy v2 component tree (2026-07). The v3 surfaces take their background from the ambient palette instead.
  - `advanced.display.darkModeStyle` (string) — Mapbox basemap style used in dark mode. One of `dark-v10` (default — classic Mapbox dark, higher contrast) or `dark-v11` (modern variant with a flatter palette). The dark grey panel background is identical for both options.
  - `advanced.display.radarOpacityLight` (number, 0.05–1.0) — opacity of the RainViewer radar layer over the light-mode basemap. Defaults to `0.7`. Lower values let the basemap show through; higher values make rain bands stand out.
  - `advanced.display.radarOpacityDark` (number, 0.05–1.0) — same control for dark mode. Defaults to `0.3` (lower because the dark basemap makes radar colours pop naturally — too high and they look saturated).
  - `advanced.sleep.enabled` (boolean) — master toggle for the sleep-mode / screensaver feature. Defaults to `false` (existing installs see no change). When `true`, the idle hook attaches input listeners and arms the two-stage timer described below.
  - `advanced.sleep.stage1Delay` (number, minutes) — inactivity threshold before stage 1 (clock screensaver) appears. Defaults to `10`.
  - `advanced.sleep.stage1Brightness` (number, 10–100) — hardware brightness applied during stage 1. Defaults to `30`. Honoured only where a brightness backend is available (sysfs `/sys/class/backlight/*`, or a DDC/CI monitor via `ed-ddc-server`); silently ignored otherwise.
  - `advanced.sleep.stage2Enabled` (boolean) — whether to ever transition into stage 2 (black screen with anti-burn-in dot). Defaults to `true` (so the default sleep flow walks all the way to the black-screen stage).
  - `advanced.sleep.stage2Delay` (number, minutes) — additional delay after stage 1 before stage 2 kicks in. Defaults to `20` (so total time-to-black at defaults is `stage1Delay + stage2Delay = 30` min). Stage 2 hardcodes a brightness write of `{ percent: 0, allowOff: true }` so the backlight goes fully off on panels that honour 0 (and to its hardware floor on panels that don't — no user knob in between, since the floor is hardware-bound regardless of the value written).
  - `advanced.sleep.nightMode` (boolean) — when dark mode is active, switches the whole UI (the ambient `nightRed` palette, screensaver included) to red-on-near-black; toggled by the dock's moon button. Defaults to `true` (long-wavelength red has minimal impact on melatonin, friendlier for a kiosk visible from a bedroom). Also mirrored to `localStorage` per device, and a stored value there wins over the server value on load (so a remote client, whose PATCH is refused, keeps its own choice).
  - `advanced.pollen.enabled` (boolean) — opt-in for the pollen row of `ambient/AirCard`; the client only polls `GET /api/pollen` while it is `true`. Defaults to `false`.
  - `advanced.alerts.radius` (number, km) — survey radius of the Nearby-alerts map overlay, sent as `radiusKm` to `GET /api/nearby-alerts` (which clamps it to 10–100). Defaults to `50`; the Settings slider covers 50–100 in steps of 10.
  - `advanced.sensehat.*` (`mode`, `clockBrightness`, `radarBrightness`) — server-owned: written only by the Sense HAT endpoints (see `GET /api/sensehat-mode` and the two brightness endpoints under *Sense HAT Display*), never by the client's settings form. A `PATCH /setting` of `advanced` that omits `sensehat` keeps the stored block.

---

### `PUT /settings`
Merges the body into `settings.json`: whitelisted top-level keys present in the body replace their stored values, whitelisted keys absent from the body (e.g. `advanced`, `indoorTemperature`, `favorites`) are preserved, and unknown keys are stripped. To remove a key, use `DELETE /setting`. Returns HTTP 200 (201 when the file was created).

- **Access:** 🔒 Localhost only
- **Body:** JSON object with any subset of the keys whitelisted for `POST /settings`
- **Errors:** HTTP 400 without a body; HTTP 500 `"Could not write settings"` when the file can't be written (a stored file that can't be read or parsed is not an error here: the body is written alone)

---

### `PATCH /setting`
Updates a single key in `settings.json` (HTTP 200), or creates the file with that key when it does not exist yet (HTTP 201).

- **Access:** 🔒 Localhost only
- **Body:** `{ "key": "<name>", "val": <value> }` — the field is `val`, not `value`; `false`, `0` and `""` are accepted
- **Errors:** HTTP 400 if `key` or `val` is missing or `val` is `null`, or if the key is not in the whitelist; HTTP 500 `"Could not read settings"` when the stored file can't be read or parsed (it is left as it is), `"Could not write settings"` when the write fails

#### `favorites`

Favorite locations — a bounded list of places the kiosk can jump back to.
Unlike `advanced` and `indoorTemperature`, this key is **not opaque**: its
value is shape-validated server-side on write (`POST` / `PUT` / `PATCH`) and
on the remote read path (`GET /settings` from a non-localhost client —
localhost receives the stored file verbatim).

```json
{ "key": "favorites", "val": [
  { "id": "fav_1753651200000", "label": "Chalet — Saint-Donat", "lat": 46.3172, "lon": -74.2205 }
] }
```

| Field | Rule |
|---|---|
| `id` | string, ≤ 64 chars. Synthesised (`fav_<n>`) when missing |
| `label` | string, trimmed, 1..40 chars. An entry without one is **dropped** |
| `lat` / `lon` | −90..90 / −180..180, stored **rounded to 4 decimals** |

Entries are **rebuilt**, not filtered, so any other property is dropped —
including the `zoom` field the schema briefly carried in 3.2.x (selecting a
favorite now leaves the map zoom alone). Entries stored with a zoom during
that window shed it on the next write; no migration is needed.

Numeric strings are accepted for `lat` / `lon` (settings.json stores
coordinates as strings elsewhere), but `null`, `""`, booleans and arrays are
rejected rather than coerced — `Number(null)` is `0`, a valid-looking
coordinate.

Malformed entries are **dropped individually**, not rejected wholesale, and
the list is truncated to the first **7** valid entries — the server's bound is the resource ceiling; the client applies the finer display rule (6 ordinary places, 7 when one of them is the kiosk's default, so the Places popover never renders an 8th row). Sending `[]` clears
the list. The rounding is a contract with the weather cache, not cosmetics:
see `docs/favorite-locations-design.md` §4.2 Freezing the coordinates.

`GET /settings` returns `favorites` to remote clients unmasked, matching the
existing exposure of `startingLat` / `startingLon`.

---

### `DELETE /setting`
Removes a single key from `settings.json`.

- **Access:** 🔒 Localhost only
- **Query:** `?key=<name>` — the handler reads `req.query`, **not** a request
  body (this doc said "body" until 2026-08; a JSON body returns HTTP 400)
- **Errors:** HTTP 400 without `key`, HTTP 404 when the key is not present; HTTP 500 `"Could not read settings"` or `"Could not write settings"`, as for `PATCH /setting`

---

## Geolocation

### `GET /geolocation`
Returns the device's approximate location based on its public IP address (via ipapi.co). Used as the default map center when no custom coordinates are configured.

The result is cached on disk (`server/geolocation-cache.json`, 30-day TTL). A cache older than that is still served at once, and refreshed in the background: one refresh at a time, and after a failed one none for 15 min (1 h after a 429 from ipapi.co), so a page never waits for ipapi.co while any cache exists. Both fetches use retry-with-backoff (5 attempts, 1/2/4/8 s back-off between tries plus a 10 s timeout per attempt — ~65 s worst case) on network errors, timeouts (incl. 408), 5xx and an answer without coordinates, so a background refresh may cost up to 5 calls; it does not retry a 429. Only with no cache at all does the request wait: one fetch shared by concurrent requests, which retries a 429 too, since there is nothing else to serve. Other 4xx are never retried. With no cache and a failed fetch, the response is a 500. An expired cache is served at any age: a kiosk that moved (new public IP) gets its old location once, on the first request after the move, and the refreshed one from the next request on.

- **Access:** 🌐 Public
- **Response:** `{ "latitude": 45.5, "longitude": -73.6 }`

---

## Weather

All weather endpoints proxy Tomorrow.io and share a server-side cache.

| Endpoint | Cache TTL |
|---|---|
| `/api/weather/current` | 15 minutes |
| `/api/weather/hourly` | 30 minutes |
| `/api/weather/daily` | 6 hours |

### `GET /api/weather/current`
### `GET /api/weather/hourly`
### `GET /api/weather/daily`

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Query params:**

| Parameter | Type | Required | Description |
|---|---|:---:|---|
| `lat` | float | ✅ | Latitude (-90 to 90) |
| `lon` | float | ✅ | Longitude (-180 to 180) |

- **Response:** Tomorrow.io timeline JSON, cached and forwarded as-is — **except `GET /api/weather/current`**, whose `temperature` and `temperatureApparent` are replaced with a trailing 3-fetch moving average (per location, deduped by `intervalStart`) to damp the noisy `timesteps=current` feed before caching. All other fields (`weatherCode`, wind, humidity…) are forwarded raw. See the "current-temperature smoothing" note in `CHANGELOG.md`. On upstream failure, the last good payload (up to 24 h past its expiry) is served with HTTP 200 (stale-on-error); otherwise the upstream error status is forwarded (500 when there is none, e.g. a timeout).
- **Errors:** HTTP 400 for missing/invalid `lat`/`lon`; HTTP 503 when `weatherApiKey` is not configured; HTTP 500 when settings can't be read

---

## Map tiles

### `GET /api/tiles/:style/:z/:x/:y`
Proxies Mapbox raster tiles.

- **Access:** 🌐 Public — rate limited (600 req/min)
- **Path params:**

| Parameter | Values | Description |
|---|---|---|
| `style` | `dark-v10`, `dark-v11`, `light-v10`, `light-v11`, `streets-v12`, `navigation-day-v1`, or any defined custom style | Mapbox style |
| `z` | integer | Zoom level |
| `x` | integer | Tile X coordinate |
| `y` | integer | Tile Y coordinate |

- **Errors:** HTTP 400 if `style` is not in the allowed list or `z`/`x`/`y` do not parse as integers (`z` must be 0–22); HTTP 503 when `mapApiKey` is not configured; HTTP 500 when settings can't be read or the Mapbox fetch fails

---

## Geocoding

### `GET /api/reverse-geocode`
Returns a human-readable location name for the given coordinates (via LocationIQ).

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Query params:**

| Parameter | Type | Required | Description |
|---|---|:---:|---|
| `lat` | float | ✅ | Latitude |
| `lon` | float | ✅ | Longitude |

- **Response (200):** LocationIQ reverse geocoding JSON
- **Response (204 — No Content):** LocationIQ returned no address for the coord (ocean, undeveloped area). The client's `reverseGeocode` service resolves this to `null` and the caller falls back to displaying lat/lon. Pre-v2.16.5 this was a 500 — switched to 204 so devtools no longer logs it as an error on accidental ocean-clicks.
- **Errors:** HTTP 400 for missing/invalid `lat`/`lon` (range-checked); HTTP 503 when `reverseGeoApiKey` is not configured; HTTP 500 when settings can't be read. A failed LocationIQ call is answered by its class, so that the page knows whether asking again can help (until 2026-11 every failure but a 404 was a 500):
  - **429** when LocationIQ rate-limits the key, with a `Retry-After` header (seconds) when its message names the limit that was hit: `1` for `Rate Limited Second`, `60` for `Rate Limited Minute`, `3600` for `Rate Limited Day` (LocationIQ does not publish when the daily quota resets; an hour keeps the page to 24 tries a day while it lasts). A 429 with any other message carries no `Retry-After`. The free plan allows 2 requests a second, 60 a minute and 5 000 a day for the key, shared by every station that uses it.
  - **The 4xx LocationIQ sent** for any other refusal — 400 `Invalid Request`, 401 `Invalid key` / `Key not active`, 403 `Access restricted` / `Service not enabled`: the same request would get the same answer.
  - **500** for the rest: a LocationIQ 5xx, a timeout (10 s), a network error.

  The body is the fixed string `"Reverse geocoding failed"` in each case. The proxy makes one LocationIQ call per request: it never retries by itself and keeps no cache.
- **Client retry:** the page asks once per place and, after a failure, asks again when that can help: no HTTP answer (network error, or its own 15 s timeout), a 429 (LocationIQ's or this server's rate limiter) or a 5xx — never another 4xx. Each wait is drawn at random between a base and three times that base, so stations that failed in the same second do not ask again in the same second; the bases are 3 s, 10 s, 30 s, 2 min and 5 min, then 15 min for as long as the lookup keeps failing (about 48 requests a day from a station whose lookup fails all day). A wait is never shorter than the answer's `Retry-After`, read up to one hour. A change of place or of key cancels the pending retry. While it waits, the page shows the coordinates. Rules and reasons: `client/src/ui/placeLookup.js`.

---

## Sunrise / Sunset

### `GET /api/sunrise-sunset`
Returns sunrise and sunset times for the given coordinates (via sunrise-sunset.org).

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Query params:**

| Parameter | Type | Required | Description |
|---|---|:---:|---|
| `lat` | float | ✅ | Latitude |
| `lon` | float | ✅ | Longitude |
| `date` | string `YYYY-MM-DD` | ⬜ | Optional. Forwarded to the upstream API. The client passes its LOCAL date so the returned sunrise/sunset belong to the user's day. Without it the upstream defaults to "today UTC" — and for users west of UTC during evening hours that's already the next UTC day, which skips over today's local sunset and flips auto dark-mode early. Strict regex match server-side so junk values can't reach the upstream URL. |
| `tomorrow` | any non-empty value | ⬜ | Optional. Also fetches the day after `date` (or after today UTC) in a parallel upstream call and adds its `results` as `tomorrowResults`. A failure of that call is non-fatal (the field is omitted). The client always sends `tomorrow=1`. |

- **Response:** sunrise-sunset.org JSON (`formatted=0`), plus `tomorrowResults` when `tomorrow` is set
- **Errors:** HTTP 400 for missing/invalid `lat`/`lon`; HTTP 500 when the upstream call for today fails

---

## AI Weather Summary

> See [`docs/ai-summary.md`](ai-summary.md) for the end-to-end feature reference: how the prompt is assembled locally vs what runs at Anthropic, the five-layer cache cascade, the privacy posture, and the model-upgrade procedure. The endpoint surface below is just the HTTP contract.

### `GET /api/weather-summary`
Returns an AI-generated weather summary powered by Claude Haiku (Anthropic). Returns HTTP 503 with `reason: "no-key"` if no Anthropic API key is configured — the client silently hides the feature in that case. The client usually knows before calling: it reads key availability from its startup `GET /settings` (same rule — a missing or empty `anthropicApiKey`, or the `"key"` placeholder, counts as not configured; a remote client's masked boolean already applies it), so this 503 is the fallback for what that read can't see (a `settings.json` edited after boot, or a failed read). Every other error, including the 502 `reason: "no-weather-data"` when there is nothing to summarise, leaves the feature visible and the next poll retries; see **Errors** below.

The response can be 1, 2, or 3 paragraphs depending on what data is available:

1. **Current conditions** (always)
2. **Period preview** when timestamp params are present and the matching cache (hourly/daily) is hot — evening preview (18h–21h) in the morning/afternoon, overnight preview (21h–5h) in the evening, next-day preview at night; when the evening/overnight window can't be built (missing timestamp params or a cold hourly cache), it falls back to the next-day preview from the daily cache at any hour (that fallback needs no timestamp params)
3. **Radar analysis** (since v2.4.0) when the radar analyzer can sample tiles successfully — starts with the localised label `Analyse radar : ...` and describes where precipitation is, whether it is approaching, and an estimated arrival time. Sampling geometry depends on `distanceUnit` and `advanced.ai.extendedRadius`:
   - **Default (inner ring only):** 161 points = 1 centre point on the user's exact location (labelled `C` in the prompt grid) + 16 directions (every 22.5°: N, NNE, NE, ENE, …, NNW) × 10 distances. Distances are `5/10/15/.../50 km` when `distanceUnit=km` (inner circle 50 km) and `3/6/9/.../30 mi` when `distanceUnit=mi` (inner circle 30 mi). The centre sample catches small cells sitting right on the marker — too narrow to extend out to the closest 5 km / 3 mi probes.
   - **`extendedRadius: true`:** adds an outer ring of 32 directions (every 11.25°) × 10 distances every 5 km / 3 mi from 55–100 km / 33–60 mi → 481 points total. The map shows a second dashed circle (100 km or 60 mi) in addition to the inner one. Where outer bearings match the 16 inner cardinals, both ring's samples merge into one direction block in the prompt — denser radial profile per direction makes movement easier for Claude to reason about. The 16 in-between outer bearings are labelled by their value (e.g. `11.25`, `33.75`).
   Each point is read at 3 timestamps (now, -15 min, -45 min) on RainViewer raster tiles, decoded server-side via `pngjs` (3×3 max-pooled per probe to absorb anti-aliasing edges), and fed to Claude as a compact textual grid. Set `advanced.ai.radarAnalysisEnabled: false` to skip this paragraph entirely (and the matching circles on the map).

Summaries are cached 15 minutes server-side, keyed by `lat:lon:lang:period:tempUnit:speedUnit:distanceUnit` (lat/lon quantised to ~1.1 km) so toggling user-facing units never returns a stale snapshot in the wrong unit system. A summary Claude cut at its token cap or the context window (`stop_reason` `max_tokens` or `model_context_window_exceeded`) is still served with HTTP 200 but cached only 5 minutes (`TRUNCATED_SUMMARY_TTL`), so a later request (another client or the next poll) regenerates it instead of every client getting the mid-sentence summary for the full window. Error responses are never cached. `lang`, `tempUnit`, and `speedUnit` are validated against their enums and snapped to the metric/English defaults if invalid, so junk values can't expand the cache-key space. A per-process ceiling caps **remote**-induced **billed** Claude calls at 10/min regardless of distinct cache keys, with a **per-peer sub-ceiling of 4/min** layered under it so one remote client can't consume the whole global budget; once either is saturated, further **remote** cache-miss requests return HTTP 429 until the sliding window clears (the client keeps displaying its last cached summary on a 429 — unlike the no-key 503, which hides the feature). The **local kiosk is exempt** from this throttle, so a remote flood can't starve the on-device refresh. All target the `ALLOW_REMOTE=true` denial-of-wallet case.

- **Access:** 🌐 Public — rate limited (120 req/min, keyed on the connection's socket peer)
- **Query params:**

| Parameter | Type | Required | Description |
|---|---|:---:|---|
| `lat` | float | ✅ | Latitude |
| `lon` | float | ✅ | Longitude |
| `lang` | string | | Language: `en` (default), `fr`, `es` |
| `localHour` | integer | | Client's current hour (0–23), used to select forecast window |
| `ts18` | integer | | Unix timestamp (ms) for 18:00 local time today |
| `ts21` | integer | | Unix timestamp (ms) for 21:00 local time today |
| `ts05tomorrow` | integer | | Unix timestamp (ms) for 05:00 local time tomorrow |
| `tempUnit` | string | | `c` (default), `f`, or `k`. The summary's temperatures and the matching unit symbol follow this preference — passing `f` produces "53°F" instead of the default "12°C". |
| `speedUnit` | string | | `kmh` (default), `ms`, or `mph`. Drives wind-speed unit. |
| `distanceUnit` | string | | `km` (default) or `mi`. Drives the radar-analysis distance unit, the sampled distances, and the dashed circle radii on the map. Older clients that omit this param fall back to inferring from `speedUnit` (`mph` → mi, otherwise km). |

- **Response:** `{ "summary": "...", "period": "evening" }` — `summary` is the paragraphs separated by blank lines; `period` is the forecast paragraph's period kind (`"evening"` / `"overnight"` / `"tomorrow"`, or `null` when no forecast paragraph was produced), derived server-side from the local hour + data availability so the client can label the "next period" section with its real name (e.g. "Ce soir", "Demain") instead of a generic title
- **Errors:** each error body the handler sends is a JSON string, except the two that tell "no key" from "nothing to summarise" (the 503 `no-key` and the 502 `no-weather-data` below), which are `{ "error": "<message>", "reason": "<machine-readable reason>" }`. Only 503 hides the feature; on every other error the client keeps the summary it already shows and retries at the next poll. The status alone carries that meaning, so a client that predates `reason` behaves correctly; the current client additionally treats a 503 whose `reason` is present but is not `"no-key"` as transient (a 503 with no `reason` keeps the no-key meaning of older servers).
  - **400** `"Invalid coordinates"` — `lat` / `lon` missing, non-numeric, or out of range. This is the only 400: an invalid `lang`, `tempUnit` or `speedUnit` is snapped to its default and an invalid `distanceUnit` is inferred from `speedUnit`, never rejected.
  - **429** `"AI summary temporarily rate-limited"` — remote caller while the global (10/min) or per-peer (4/min) billed-call ceiling is saturated (local kiosk exempt). The generic 120 req/min limiter also answers 429, with a non-JSON `Too many requests` body.
  - **500** `"Could not read settings"` when the settings can't be loaded; `"AI summary failed"` when the Claude call throws (timeout, network error, or an Anthropic API error of any status). The upstream status and the API's own reason go to the Debug panel's service status, not into the response. Coalesced requests also get this 500 if the request building their shared summary disconnects before it finishes.
  - **502** `"AI summary failed"` — Claude answered, but the reply can't be used: a safety refusal (`stop_reason: "refusal"`, which the API returns with HTTP 200) or a reply with no text (e.g. the token cap was reached during thinking). The call is billed and counted in the Anthropic quota counter, but the reply is never cached, so the next poll retries. Service status records it as 422 (refusal, with its category) or 502 (no text). Deliberately not 503, which would hide the feature.
  - **502** `{ "error": "No weather data available", "reason": "no-weather-data" }` — there are no current conditions, no forecast period and no radar block to summarise (typically Tomorrow.io failing while the shared caches are cold and radar analysis is off or RainViewer is down). Nothing is sent to Claude. A transient data gap, not a missing feature: the client keeps what it shows and retries at the next poll. It was a 503 until 2026-10, which hid the AI summary on a keyed install until a reload.
  - **503** `{ "error": "Anthropic API key not configured", "reason": "no-key" }` — `anthropicApiKey` is missing, empty or the `"key"` placeholder. Answered before any other work, so it costs nothing. The client hides the feature (IA button, slab, full-contrast radar rings) until a Settings save or a reload.

### `GET /api/radar-risk`
Returns the current "right now" radar-risk level for the inner and (optionally) outer dashed circles around the user. Drives the colour of those circles in the WeatherMap component, on top of the underlying RainViewer tile layer. Hysteretic approach: each ring's level comes from the 2nd-highest sample intensity on that ring (`TIER_HYSTERESIS_N = 2`, so a single rogue pixel can't escalate the ring). Samples in a direction trending `leaving` first count one intensity step lower (e.g. 4 → 3). That tier-deciding intensity is mapped via the table below, then raised one level when the ring is approaching (see `inner.level`). `maxIntensity` stays the raw worst-case sample, kept for diagnostics.

| RainViewer intensity | Reflectivity | Level | Hex |
|---:|---:|---|---|
| 0 (no echoes)            | < 10 dBZ  | `calm`   | (theme-default neutral) |
| 1–3 (very light → moderate) | 10–39 dBZ | `yellow` | `#f0e600` |
| 4 (heavy)                | 40–44 dBZ | `orange` | `#f08200` |
| 5–6 (very heavy / extreme)| ≥ 45 dBZ | `red`    | `#e60000` |

Intensities 0–6 are dBZ bands decoded from the tiles' Universal Blue colours (RainViewer colour scheme 2; band table and rationale in [`radar-classification.md`](radar-classification.md)). A tile RainViewer sends that isn't readable radar (its "Zoom Level Not Supported" image, or a tile drawn in unknown colours) makes its frame unavailable rather than clear.

The outer ring is sampled only when `advanced.ai.extendedRadius` is `true` (server-side gate, matches the AI summary). Result is cached server-side for 5 minutes per location, so polling at the 5-minute interval the client uses costs at most one full sample per location per cycle. Past the 5-minute soft TTL the server revalidates against the RainViewer frame index (a full recompute happens only when the frames the run would sample actually changed — RainViewer publishes every ~10 min). The underlying tile cache (60 minutes per decoded RainViewer tile; content is immutable per frame, the 48-entry LRU cap bounds memory) is shared with the AI summary's analyzer, so most polls only hit cache.

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Query params:**

| Parameter | Type | Required | Description |
|---|---|:---:|---|
| `lat` | float | ✅ | Latitude |
| `lon` | float | ✅ | Longitude |
| `distanceUnit` | string | | `km` (default) or `mi` — selects which sampling geometry to use, so the rings the client draws and the points the server samples stay aligned. |

- **Response:**

```json
{
  "inner": { "level": "yellow", "maxIntensity": 2 },
  "outer": { "level": "red",    "maxIntensity": 5 },
  "timestamp": 1777110561
}
```

| Field | Type | Description |
|---|---|---|
| `inner.level` | string | `calm` \| `yellow` \| `orange` \| `red` — already includes the trend bump: one level up (yellow→orange→red; red stays red) from the level of the tier-deciding intensity (2nd-highest leaving-adjusted sample), applied when `trend === "approaching"` and that intensity is ≥ 2 |
| `inner.bumped` | boolean | `true` when `level` was raised one notch by the approaching-trend bump (the client uses it to pick the softer "approaching" wording) |
| `inner.maxIntensity` | integer | Worst-case RainViewer intensity (0–6) sampled on the inner ring |
| `inner.trend` | string | `approaching` \| `drifting` \| `leaving` \| `stable` — ring-level trend computed by intensity-weighted summarization of per-direction trends: the direction with the highest peak intensity in the latest frame dictates the ring's trend (the band that defines the tier also defines the trend). Per-direction `approaching` requires a band shifted inward by ≥5 km / ≥3 mi (inner) or ≥8 km / ≥5 mi (outer) over the 45-min window AND projected arrival under 60 min (widened from 30 in May 2026 after a live false-leaving case). `drifting` is the same inward shift without the ETA gate clearing — added in May 2026 after a live case where a moving system around an in-precipitation user collapsed back to "stable" with 0 % confidence (see CHANGELOG). |
| `inner.trendConfidence` | integer | 0–100 score of how strongly the data supports the trend label. For `approaching`/`leaving`: built from inward-shift magnitude (up to 60 pts at 2× threshold), monotonicity across the mid frame (up to 25 pts), and intensity persistence (up to 15 pts when both endpoints are ≥ light precip). For `stable`: inverse of evidence-for-movement (`(1 − min(1, \|shift\|/threshold)) × 100`), so a direction sitting well below threshold reads as "definitely stable" and a direction blocked only by the ETA gate reads as "barely stable". |
| `inner.samples` | array | Per-point intensities: `[{ direction, distance, intensity }, ...]` — for the inner ring, direction is `C` for the centre + the 16 cardinals (`N`/`NNE`/`NE`/`ENE`/.../`NNW`); for the outer ring (when present), the same 16 cardinal names where bearings match plus 16 in-between bearings labelled by their value (`11.25`, `33.75`, …, `348.75`). Distance is in the user's unit. Always from the latest frame (trend uses older frames internally but doesn't expose them). Used by the WeatherMap to colour individual sampling-point dots when that overlay is on. |
| `inner.directionVectors` | array | Per-direction vectors for the optional arrow overlay: `[{ direction, peakDistance, peakIntensity, magnitude, trend, confidence }, ...]`. Stable directions are filtered out server-side — drawing an arrow on a band that isn't moving would be visual noise. `peakDistance` (user's unit) anchors the arrow on the map; `magnitude` is the absolute inward shift over the trend window; `trend` is `approaching`, `drifting` or `leaving`; `confidence` 0–100 drives arrow opacity. The client computes the lat/lon position via the same `offsetLatLon` helper the dot overlay uses. |
| `outer` | object \| null | Same shape as `inner` (level + maxIntensity + trend + trendConfidence + bumped + samples + directionVectors), or `null` when `extendedRadius` is off |
| `timestamp` | integer | Unix timestamp (seconds) of the latest RainViewer frame the result is computed from |

- **Errors:** HTTP 400 `"Invalid coordinates"` for missing/invalid `lat`/`lon`; HTTP 503 `"Radar risk unavailable"` when RainViewer is unreachable or returns no recent frames; HTTP 500 `"Radar risk failed"` on an unexpected analyzer error

---

## Air Quality

### `GET /api/air-quality`
Returns the geographically closest air-quality reading the upstream sources can produce, or `{ available: false }` when every source comes up empty. Free, no per-install API key required for the Canadian sources; AirNow and OpenAQ each need a free per-install key (`airNowApiKey` and `openAqApiKey` in `settings.json`) — without one configured, the corresponding source silently no-ops, so a Canadian-only install pays nothing for either. The client renders whatever the orchestrator returns in `ambient/AirCard` (inline reading + pollen row); when the normalized `category` reaches `high` / `veryHigh` the reading is promoted to `ambient/AirAlertCard` on the Pi rail instead, with `AirCard`'s AQ row suppressed so it isn't shown twice.

> **Client-side `epaIndex` fallback: gone since 2026-07.** The v2 `<UvAqiBadges>` component fell back to Tomorrow.io's `epaIndex` when every government source came up empty. That component was deleted with the legacy v2 tree and `AirCard` never implemented the fallback, so the client now shows nothing when the orchestrator returns `{ available: false }` — even on an install whose Tomorrow.io plan includes the paid Air Quality layer. The server still requests `epaIndex` in `proxyCtrl.js`'s current-weather field list, so the value is available in the `/api/weather/current` payload if the fallback is ever reinstated.

Sources:

- **MELCC RSQA Montréal** — Ville de Montréal real-time IQA CSV (`donnees.montreal.ca`, hourly ~50 min after the hour). Covers the island of Montreal. Source label `MELCC-Mtl`.
- **MELCC RSQAQ provincial** — Quebec MELCC ArcGIS FeatureServer (`services3.arcgis.com`, hourly real-time, `rsqaq-indice-de-la-qualite-de-l-air` on Données Québec). Covers all of Quebec except the island of Montreal (excluded by intergovernmental agreement; Montreal's network is published by the Mtl source above). Source label `MELCC-RSQAQ`.
- **EPA AirNow** — `airnowapi.org/aq/data/` (raw station endpoint, not the reporting-area endpoint). Covers the United States (continental + AK + HI + PR/VI). Free with a per-install API key, rate-limited at 500 calls/hour. Queried with a ~80 km bbox and a 3-hour lookback window; the response contains one record per station per pollutant per hour. The source groups records by station, keeps the latest reading per pollutant, picks the geographically closest station to the query point, then takes the worst-case AQI across that station's pollutants — EPA's official "current AQI" methodology. The raw-station endpoint is used instead of `/aq/observation/latLong/current/` because the reporting-area endpoint silently excludes plenty of valid stations whose "reporting area" is offline (e.g. Decatur, AL where the EPA reporting area returns empty but the DECATUR station 8 km away publishes hourly readings). Reported `kind` is `nowcast` — AirNow uses the NowCast 12-hour weighted average for PM2.5/PM10 and 1-hour averages for ozone, both of which are EPA's current-observation methodology rather than instantaneous spot values. Source label `AirNow`.
- **OpenAQ** — `api.openaq.org/v3/locations` + `/locations/{id}/latest`. Global coverage (~150 countries) — primarily fills the gap outside the US + Canada footprint. Free with a per-install API key. OpenAQ lists government reference monitors and also low-cost/community sensor networks; the source applies no monitor/sensor filter and takes the nearest of the (up to 25) locations OpenAQ returns within 25 km. CC-BY-4.0 licence. Returns raw pollutant concentrations (no pre-computed AQI), so the source converts to EPA-canonical units and applies the official EPA AQI breakpoint formula per supported pollutant (PM2.5, PM10, O3, NO2, SO2, CO), then takes the worst-case sub-index across what the station reports. Reported `kind` is `observation`. Source label `OpenAQ`.
- **Environment Canada AQHI** — `api.weather.gc.ca` OGC Features API. Covers all of Canada. Prefers `aqhi-observations-realtime`; when empty (Quebec stations sometimes publish forecasts but no observations), falls back to `aqhi-forecasts-realtime` and picks the forecast row whose `forecast_datetime` is the latest hour ≤ now (or, when the bulletin has no past hour, the earliest upcoming hour). The forecast value is official Health Canada AQHI for the hour in question — predicted rather than measured but still authoritative — and the response's `kind` field distinguishes the two. Source label `ECCC`.

Selection rule:

1. MELCC Montréal, MELCC RSQAQ, AirNow, and OpenAQ run in parallel (each is a single cached upstream fetch — OpenAQ is two but they're cached together). The hit with the smallest `stationDistanceKm` wins; ties broken by declaration order (MELCC-Mtl, MELCC-RSQAQ, AirNow, OpenAQ).
2. ECCC is sequenced **after**, only when none of the parallel sources returned a hit. ECCC's per-station walk for defunct stations (up to six) makes it expensive to run speculatively.

This "closest wins" rule replaces the earlier strict priority chain because the chain produced an effect-edge bug: a kiosk off the island sat right at the 50 km cap of the Montreal source and got tagged with a station 50 km away while the RSQAQ network had a station 8 km away. Distance is the real measure of relevance, so the orchestrator now compares it across every cheap source. The same rule handles every border zone naturally — Plattsburgh NY picks AirNow at 5 km over MELCC at 30 km, Lacolle QC picks MELCC over AirNow, a kiosk just inside Mexico picks OpenAQ at 10 km over AirNow at 80 km across the border, and so on — without any explicit country gate.

For each ECCC candidate, defunct stations are skipped automatically: the controller walks the six nearest stations within 300 km and uses the first one that has either a recent observation or a forecast value.

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Caching:** ECCC station list cached 24 h; ECCC per-station observations cached 20 min; MELCC RSQAQ dataset cached 20 min (whole province in one fetch); MELCC Montreal CSV cached 20 min (whole island in one fetch); AirNow per-coordinate response cached 30 min (AirNow updates hourly); OpenAQ per-coordinate location + measurements bundle cached 30 min. Every upstream publishes hourly so 20–30 min smooths repeats without serving stale data.
- **Query params:**

| Parameter | Type | Required | Description |
|---|---|:---:|---|
| `lat` | float | ✅ | Latitude |
| `lon` | float | ✅ | Longitude |

- **Response (when any source returns a reading):**

```json
{
  "available": true,
  "value": 28,
  "category": "moderate",
  "source": "MELCC-Mtl",
  "scale": "iqa",
  "kind": "observation",
  "stationName": "75 Ontario Est",
  "stationDistanceKm": 1
}
```

| Field | Type | Description |
|---|---|---|
| `value` | number | Value in the source's native scale (AQHI 1–10+, IQA 1–100+, EPA AQI 0–500). The AQHI is the whole number ECCC publishes: the observation feed carries two decimals (`1.22`), the ECCC source rounds to the nearest integer with a floor of 1 (`roundAqhi`) before computing `category`; values above 10 stay numbers (e.g. `13`) and the client prints them "10+" |
| `category` | string | `low` \| `moderate` \| `high` \| `veryHigh` — pre-normalised by the source so the client's tier-colour mapping (`ambient/AirCard` / `ambient/AirAlertCard`) is scale-agnostic |
| `source` | string | `MELCC-Mtl` \| `MELCC-RSQAQ` \| `AirNow` \| `OpenAQ` \| `ECCC` — drives the source label in the `AirCard` / `AirAlertCard` detail popover |
| `scale` | string | `aqhi` (Health Canada AQHI) \| `iqa` (Quebec MELCC IQA) \| `epa` (US EPA AQI, also used by OpenAQ since the source applies the EPA AQI formula to OpenAQ's raw concentrations) — drives the index label shown by `ambient/AirCard` / `ambient/AirAlertCard` (locale keys `metrics.aqScale.*`: "AQHI", "CAS" in French, "IQA", "AQI"); the value is displayed as returned, except an AQHI above 10, shown "10+" (`client/src/ui/airQualityDisplay.js`) |
| `kind` | string | `observation` (live measurement, used by MELCC + OpenAQ + ECCC observation path) \| `nowcast` (AirNow's 12 h weighted average / 1 h ozone) \| `forecast` (ECCC, used when the observation pipeline is empty) |
| `stationName` | string | Human-readable station name (or municipal address for the Montreal source, the AirNow `SiteName` for AirNow, the OpenAQ-published name for OpenAQ) |
| `stationDistanceKm` | integer | Great-circle distance from the requested point, rounded to the nearest km |
| `pollutant` | string | (AirNow + OpenAQ only) The pollutant that drove the worst-case AQI. OpenAQ: its parameter name (`pm25`, `pm10`, `o3`, `no2`, `so2`, `co`). AirNow: its raw upstream `Parameter` string, passed through unchanged (only ozone, PM2.5 and PM10 are queried). Shown, uppercased, in the `AirCard` / `AirAlertCard` detail popover, and in the source's Debug-panel service-status line. |
| `observedAt` | string\|null | (AirNow + OpenAQ) ISO 8601 UTC timestamp of the measurement that won the worst-case AQI. Surfaced in the `AirCard` / `AirAlertCard` detail popover and the Debug panel as a human-readable "X ago" so the user can tell live readings from stale ones — AirNow's raw-station endpoint surfaces hourly station snapshots that can be 1-2 hours old (vs. the older reporting-area endpoint which silently dropped non-fresh stations), and OpenAQ's `/latest` doesn't enforce a freshness window at all, so a station may return its last reading from hours or days ago. Other sources will populate this field as the data becomes available upstream; clients should `&&`-guard the field rather than assume it's always present. |

Category cut-points per scale:

- AQHI (`scale: "aqhi"`): `low` 1-3, `moderate` 4-6, `high` 7-10, `veryHigh` >10 ("10+"), applied to the rounded value, since Health Canada defines the bands on the published whole number (a raw 3.6 is published "4", moderate).
- IQA (`scale: "iqa"`): `low` 1-25 (Bon), `moderate` 26-50 (Acceptable), `high` 51-100, `veryHigh` >100. The official MELCC categorisation is three tiers (Bon/Acceptable/Mauvais); the badge splits Mauvais at 100 to keep the four-tier vocabulary it shares with AQHI.
- EPA AQI (`scale: "epa"`): `low` 0-50 (Good), `moderate` 51-100 (Moderate), `high` 101-150 (Unhealthy for Sensitive Groups), `veryHigh` >150. EPA officially defines six tiers (USG / Unhealthy / Very Unhealthy / Hazardous past 150); we collapse the top three into `veryHigh` so the four-tier colour vocabulary stays consistent across sources. The 150 split is the same point at which EPA's own palette transitions from orange to red.

- **Response (no source had a reading):** `{ "available": false, "reason": "no-data" }`. Each source soft-fails internally and returns null; the orchestrator only emits `available: false` when every source has fallen through.
- **Errors:** HTTP 400 `"Invalid coordinates"` on missing, non-numeric or out-of-range coordinates.

---

## Pollen

### `GET /api/pollen`
Returns the current pollen readings for the six standard allergens — alder, birch, grass, mugwort, olive, and ragweed — via the [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) (free, no key required). Feeds the optional pollen row of `ambient/AirCard` (opt-in `advanced.pollen.enabled`): the worst-case category colours the row, the per-allergen breakdown fills its detail popover.

Coverage is **effectively Europe-only**: Open-Meteo's pollen variables come from the CAMS *European* air-quality model, and queries outside its domain (verified live: Montréal and New York return `null` for all six allergens, mid grass season) yield no data. Out-of-coverage regions and upstream failures both return HTTP 200 with `{ "available": false }` so the client hides the pollen row silently without a devtools error. No server-side cache — each request is one upstream fetch.

**Category bucketing** — pollen has no universal scale, so a single approximate threshold set (in grains/m³) maps every allergen onto the same 4-tier vocabulary the UV cell and the air-quality reading already use:

| Value (grains/m³) | Category |
|---:|---|
| < 5 | `low` |
| 5 – 19 | `moderate` |
| 20 – 49 | `high` |
| ≥ 50 | `veryHigh` |

The aggregate `category` is the worst case across the six allergens; allergens absent from the upstream payload (`value: null` — common where the CAMS model lacks data for a specific pollen) are skipped.

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Query params:**

| Parameter | Type | Required | Description |
|---|---|:---:|---|
| `lat` | float | ✅ | Latitude (-90 to 90) |
| `lon` | float | ✅ | Longitude (-180 to 180) |

- **Response (data available):**

```json
{
  "available": true,
  "worstAllergen": "ragweed_pollen",
  "worstValue": 42.5,
  "category": "high",
  "allergens": [
    { "name": "alder_pollen",   "value": 0,    "category": "low" },
    { "name": "birch_pollen",   "value": 1.2,  "category": "low" },
    { "name": "grass_pollen",   "value": 12,   "category": "moderate" },
    { "name": "mugwort_pollen", "value": null, "category": null },
    { "name": "olive_pollen",   "value": 0,    "category": "low" },
    { "name": "ragweed_pollen", "value": 42.5, "category": "high" }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| `worstAllergen` | string \| null | The allergen that drove the worst-case category |
| `worstValue` | number \| null | Its current value in grains/m³ |
| `category` | string | `low` \| `moderate` \| `high` \| `veryHigh` — worst case across allergens |
| `allergens` | array | All six allergens, in fixed order; `value`/`category` are `null` for allergens absent from the upstream payload |

- **Response (out of coverage / upstream failure / no allergen data):** HTTP 200 `{ "available": false }`
- **Errors:** HTTP 400 `{ "available": false, "error": "Invalid coordinates" }` on out-of-range or non-numeric coordinates

---

## Severe Weather Alerts

### `GET /api/weather-alerts`
Returns the active government severe-weather alerts at the requested point, merged from every regional source whose bounding box covers it. Alerts come straight from authoritative national feeds (NWS for the US, ECCC for Canada) — no curation or rewording on our side. The client `<AlertBanner>` uses these to outrank the radar-derived tier: a tornado warning beats "radar shows red".

Sources:

- **NWS (United States)** — `api.weather.gov/alerts/active?point=lat,lon`. Free, no API key, descriptive User-Agent required by policy. NWS does the spatial matching internally (zone- or polygon-based depending on the alert), so this endpoint normalises the response and enriches any zone-only alert (no inline polygon) with its real geometry, fetched from the alert's `affectedZones` (cached 24 h) — see `nwsZones.js`. Out-of-bounds coordinates return HTTP 400 from NWS, which is treated as "no coverage" rather than an error. A message that only announces the end of its event is dropped: `/alerts/active` keeps serving cancellations, expirations and "has been replaced" notices for a while, and their P-VTEC action (`CAN`, `EXP`, `UPG`) is the only field that tells them from a live alert. A message is dropped when it carries at least one P-VTEC string and every one of them has such an action; a message without P-VTEC (a Special Weather Statement) is always kept.
- **ECCC (Canada)** — `api.weather.gc.ca/collections/weather-alerts/items` (the same pygeoapi instance that serves AQHI), queried with the OGC `bbox=` spatial filter around the request point. The bbox snaps to a 1° grid cell sized to cover the 100 km max nearby radius, so the banner point-query and the nearby-alerts radius-query share one cached upstream fetch per cell (5 min TTL, `BoundedMap` of 8 cells); point-in-polygon still runs locally on what comes back, over any GeoJSON geometry that has an area — a `GeometryCollection` is flattened to its polygonal members (points and lines ignored) and served as a `MultiPolygon`, the same normalisation NWS zones get. (Historical note: the module long fetched the entire national feed on the belief the bbox filter was non-functional — re-validated 2026-07-09, it works; the old symptom is reproduced exactly by passing the box in `lat,lon` order, and the national feed had meanwhile grown to ~840 features / ~10 MB per refresh.) Bilingual EN/FR is built into every property (`alert_name_en` / `alert_name_fr`, etc.) and preserved through to the client.

The two sources run in parallel — each is cached, so the cost is negligible even at the US/Canada border where both fire. Failures are isolated: one source erroring out doesn't blank the other. For valid coordinates the endpoint always returns 200 with an `alerts` array (possibly empty); the client never has to handle "out of coverage" specially.

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Caching:** Per-source server cache 5 min. Response sets `Cache-Control: public, max-age=300` so a remote client polling at the recommended 10 min cadence sees consistent results. When `showTest=1` is honored the response is `Cache-Control: private, max-age=0, no-store` instead, since the body then varies on locality and must not be shared by a cache or a same-host proxy.
- **Test/exercise alerts:** NWS disseminates Test/Exercise/System/Draft messages on the live feed (CAP `status` ≠ `Actual`); they are tagged `isTest` and **hidden by default**. Pass `showTest=1` to include them — but it is honored **only for localhost requests** (`req.isLocal`, the socket peer; never `req.ip`/XFF). A remote client passing `showTest=1` gets it ignored. Used by the maintainer's localhost-only "Show test alerts" toggle.
- **Query params:**

| Parameter | Type | Required | Description |
|---|---|:---:|---|
| `lat` | float | ✅ | Latitude |
| `lon` | float | ✅ | Longitude |
| `showTest` | `"1"` | | Include test/exercise alerts (`isTest`). **Localhost only** — ignored for remote requests. |

- **Errors:** HTTP 400 `"Invalid coordinates"` on missing, non-numeric or out-of-range `lat`/`lon`
- **Response:**

```json
{
  "alerts": [
    {
      "source": "ECCC",
      "id": "1809563531455007548202605030504_fea1-1052",
      "severity": "moderate",
      "tier": "orange",
      "eventType": "RFW",
      "title_en": "Rainfall warning",
      "title_fr": "Avertissement de pluie",
      "description_en": "What: an additional 5 to 10 millimetres of rain ...",
      "description_fr": "Quoi : pluie supplémentaire de 5 à 10 millimètres ...",
      "expiresAt": "2026-05-05T00:41:04.346Z",
      "areaDesc": "QC"
    }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| `source` | string | `NWS` \| `ECCC` — drives the badge label on the banner |
| `isTest` | boolean | NWS only (always present on NWS entries). `true` when CAP `status` ≠ `Actual` (Test/Exercise/System/Draft); such entries are included only when `showTest=1` was honored (localhost), so a normal response carries only `isTest: false`. The client renders a neutral `TEST` badge + "TEST ·" title prefix for these. |
| `id` | string\|null | Upstream alert identifier; useful for de-duplication if more sources are added later |
| `severity` | string | `minor` \| `moderate` \| `severe` \| `extreme` — normalised from the source's CAP severity (or ECCC's `impact_*` field). **Watches are capped at `moderate`** (a CAP-`Severe` Flood/Tornado Watch is downgraded) so a watch never paints red like a warning; non-watch alerts pass through unchanged. |
| `tier` | string | `yellow` \| `orange` \| `red` — pre-mapped colour tier matching the radar-derived banner so the client doesn't need to know severity vocabulary |
| `eventType` | string | Raw upstream event code (`RFW`, `Tornado Warning`, etc.) |
| `title_en` | string | Short, banner-sized event title in English (capitalised; `event` for NWS, `alert_name_en` for ECCC) |
| `title_fr` | string | Same for French — for NWS this mirrors `title_en` since NWS is English-only |
| `description_en` | string | Longer body text (NWS `headline` + `description`, ECCC `alert_text_en`). Rendered in the expanded alert detail (`ambient/AlertDetailInline`, Pi `ambient/AlertView`) |
| `description_fr` | string | Same for French |
| `sentAt` | string\|null | Issue time (NWS `sent` or `effective`; ECCC `publication_datetime`) — feeds the alert meta chips |
| `senderName` | string\|null | Issuing office — NWS `senderName` (nullable); ECCC → `ECCC <province>`, or plain `ECCC` when no province |
| `expiresAt` | string\|null | ISO 8601 timestamp of the moment the alert stops being in effect. NWS: `ends` (end of the event), else `expires` — `expires` alone is the end of the message's validity, which passes while a long event goes on. ECCC: `expiration_datetime`, else `event_end_datetime` |
| `areaDesc` | string\|null | Human-readable area name (NWS `areaDesc`, ECCC `feature_name_en` or `province`) |
| `geometry` | object\|null | GeoJSON `Polygon` / `MultiPolygon` (NWS inline, or resolved from `affectedZones`; an ECCC `GeometryCollection` is flattened to a `MultiPolygon`) — drives the map overlay |

The `alerts` array is sorted server-side by descending severity, ties broken by descending expiry time so the freshest critical alert lands first. The client banner stack shows every non-dismissed orange/red entry (counter + mini-cards, presented in this sort order); minor/yellow alerts stay in the payload and are shown only when the per-device `showAdvisoryAlerts` opt-in is enabled (small craft advisories, frost watches, etc. fire often enough that surfacing them by default would devalue the louder ones).

Coverage gaps:

- **Outside US and Canada** — both sources skip the call (their bbox check fails) and the orchestrator returns `{ "alerts": [] }`. Europe (MeteoAlarm) and other regions are roadmap items, not yet implemented.

### `GET /api/nearby-alerts`
**Display-only** radius survey: the active government alert polygons whose area comes within `radiusKm` of the point. Where `/api/weather-alerts` answers "what is active *at* this exact spot?" (point-in-polygon), this answers "what is active *around* me?" so the client can paint every nearby alert on the map. It feeds the "Nearby alerts" map overlay only — never the banner, the SenseHat pulse, or alert eligibility.

How it differs from `/api/weather-alerts`:

- **US** — the NWS alerts API has no radius parameter, so the endpoint fetches by the **state(s) the radius circle spans** (`api.weather.gov/alerts/active?area=XX`), resolved from the circle's bounding-box corners via `api.weather.gov/points/{lat,lon}` (1 state typically, 2 at a border corner; the point→state lookup is cached 24 h). Each state's alerts are normalised + geometry-enriched (zone-only alerts resolved through `affectedZones`, same as the point feed), then culled to the circle.
- **Canada** — reuses the same per-grid-cell ECCC feed as `/api/weather-alerts` (OGC `bbox=` sized to cover the 100 km max radius, cached 5 min per 1° cell; skipped when the cell can't intersect Canada) and culls it to the circle, so a US point near the border naturally picks up Canadian alerts without extra coverage logic.
- **Circle test** — `_shared.circleIntersectsPolygon` (hand-rolled, **no turf.js dependency**): true when the centre is inside the polygon, the polygon is inside the circle, or any polygon edge passes within `radiusKm`. The edge test is what catches a large multi-county alert whose near edge clips the circle even though its centroid sits far outside.
- **Unmappable alerts** — a rare alert with no resolvable polygon can't be circle-tested or drawn, so it is omitted from `alerts` and only counted in `residualCount` (the client's "+N not mapped" note).

- **Access:** 🌐 Public — rate limited (120 req/min), plus a **per-peer concurrency cap of 3 in-flight requests** (remote clients only; local kiosk exempt). One request fans out up to ~5 outbound NWS `/points` calls, so the cap bounds the instantaneous outbound amplification one remote client can drive; a remote peer exceeding it gets HTTP 429 (`reason: "nearby-alerts-busy"`).
- **Caching:** Per-state NWS cache 5 min, ECCC feed cache 5 min, point→state cache 24 h. Response sets `Cache-Control: public, max-age=300` (or `private, max-age=0, no-store` when `showTest=1` is honored).
- **Test/exercise alerts:** same gate as `/api/weather-alerts` — `isTest` polygons are hidden by default and revealed only when `showTest=1` is passed **from localhost** (`req.isLocal`). This is what prevents a test alert's coast-wide polygon from painting on the map overlay for a remote viewer.
- **Query params:**

| Parameter | Type | Required | Description |
|---|---|:---:|---|
| `lat` | float | ✅ | Latitude |
| `lon` | float | ✅ | Longitude |
| `radiusKm` | float | — | Survey radius. Defaults to 50; clamped to the supported 10–100 km range. |
| `showTest` | `"1"` | | Include test/exercise alert polygons (`isTest`). **Localhost only** — ignored for remote requests. |

- **Errors:** HTTP 400 `"Invalid coordinates"` on missing, non-numeric or out-of-range `lat`/`lon`; HTTP 429 when the per-peer concurrency cap is exceeded (see **Access**)
- **Response:**

```json
{
  "alerts": [
    {
      "source": "NWS",
      "id": "urn:oid:2.49.0.1.840.0.…",
      "severity": "moderate",
      "tier": "orange",
      "eventType": "Heat Advisory",
      "title_en": "Heat Advisory",
      "title_fr": "Heat Advisory",
      "description_en": "…",
      "description_fr": "…",
      "sentAt": "2026-06-08T13:00:00Z",
      "senderName": "NWS Tulsa OK",
      "expiresAt": "2026-06-08T24:00:00Z",
      "areaDesc": "Eastern Oklahoma; …",
      "geometry": { "type": "Polygon", "coordinates": [[[ -97.06, 35.4 ], "…" ]] }
    }
  ],
  "residualCount": 0,
  "radiusKm": 100
}
```

Every entry carries the same fields as `/api/weather-alerts` (see the table above) and is guaranteed to have a non-null `geometry` (it was selected *by* that geometry). The array is sorted by descending severity, ties broken by descending expiry. `residualCount` is the number of active alerts in the queried area(s) that had no polygon and so could not be placed on the map. `radiusKm` echoes the clamped radius actually applied.

---

## Sense HAT Display

### `GET /api/sensehat`
Lightweight aggregated weather state intended for the Sense HAT 8×8 LED matrix display script (`tools/sensehat_weather.py`). Pulls current weather from the shared server-side cache; a cold cache falls back to an internal `GET /api/weather/current` call, which populates the shared cache. A weather failure is non-fatal: the weather fields default to null/0 and the alert is still served. Computes day/night and sun position from sunrise/sunset.org (1-hour in-process cache).

When no location is configured in `settings.json` (`startingLat` / `startingLon`), falls back to `ipapi.co` for IP-based geolocation (cached 1 hour).

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Query params:** none (location read from `settings.json` or ipapi fallback)
- **Response:**

```json
{
  "weatherCode":       1101,
  "precipitationType": 0,
  "cloudCover":        45,
  "temperature":       14.2,
  "isDay":             true,
  "sunriseTs":         1777110561000,
  "sunsetTs":          1777161287000,
  "mode":              "auto",
  "radarBrightness":   60,
  "radar": {
    "grid":     [0, 0, 0, 2, 3, 0, 0, 0, "… 64 ints total"],
    "litCells": 7,
    "radiusKm": 100
  },
  "alert": {
    "tier":     "red",
    "severity": "extreme",
    "source":   "ECCC",
    "event":    "Tornado warning"
  }
}
```

The optional `alert` field is included when an ECCC or NWS alert of tier `red` (extreme/severe) or `orange` (moderate) is active for the resolved coordinates. Yellow-tier minor advisories are filtered out — they're routine and would just spam the LED matrix. The Sense HAT script renders a tier-coloured breathing-pulse override over the full 8×8 matrix when this field is present; the absence of the field means "no override, show weather as normal".

The `mode` field echoes the persisted Sense HAT display mode (`weather` / `clock` / `radar` / `auto`) so the script can pick its render personality from the same poll. The optional `radar` field is included **only when `mode` is `radar` or `auto`** (the other modes never light the radar, so the cost is skipped). It carries a coarse top-down reprojection of precipitation around the user, built by `buildRadarGrid()` in `radarAnalyzerCtrl.js` from the same cached risk-sample pipeline as `GET /api/radar-risk`. The `grid` is a row-major 8×8 array of intensities 0–6 (north up, east right) — the analyzer's levels, decoded from RainViewer's Universal Blue tiles. The script maps them to its own LED tier colours (`RADAR_TIER_RGB` in `tools/sensehat_weather.py`, tuned for legibility on the matrix, not the screen tiles' colours); `litCells` ≥ 1 means echoes are present.

| Field | Type | Description |
|---|---|---|
| `weatherCode` | integer \| null | Tomorrow.io weather code (1000 = clear, 4001 = rain, 5000 = snow, 8000 = storm, …) |
| `precipitationType` | integer | 0 = none, 1 = rain, 2 = snow, 3 = freezing rain, 4 = ice pellets |
| `cloudCover` | integer | 0–100 % |
| `temperature` | float \| null | °C |
| `isDay` | boolean | `true` between sunrise and sunset (hour-based fallback if sunrise-sunset.org unavailable) |
| `sunriseTs` | integer \| null | Unix timestamp (ms) for today's sunrise — used by the Python script to position the sun on its arc |
| `sunsetTs` | integer \| null | Unix timestamp (ms) for today's sunset |
| `mode` | string | Persisted display mode: `weather` \| `clock` \| `radar` \| `auto` |
| `radarBrightness` | integer | Brightness percent (0–100) for the radar grid, applied in both day and night (like the clock). Set via `POST /api/sensehat-radar-brightness` (persists only — the daemon re-reads it from settings.json live, no service restart). The client slider is pinned to a 20 % minimum (below ~15 % the matrix reads black on both v1 and v2). |
| `radar` | object \| absent | Present only in `radar`/`auto` mode: `{ grid: number[64] (0–6, row-major, N up), litCells: integer, radiusKm: number }` — coarse 8×8 precipitation reprojection |
| `alert` | object \| absent | Optional: top active gov alert (tier ≥ orange). Object shape: `{ tier: "red"\|"orange", severity: "extreme"\|"severe"\|"moderate", source: "ECCC"\|"NWS", event: string }`. `event` is the alert's short English title — the normalised `title_en` the banner shows in English: the CAP `event` for NWS (`"Tornado Warning"`), the capitalised `alert_name_en` for ECCC (`"Tornado warning"`) rather than its terse `alert_code` (`RFW`, `SFW`); falls back to `eventType` if a title is ever missing. Always English whatever the UI language; the LED daemons only log it |

- **Errors:** `500` `{ "error": "..." }` — settings unreadable; `503` `{ "error": "..." }` — no location configured (no kiosk location, no `startingLat` / `startingLon`) and the ipapi.co lookup failed

**Location resolution order** (the coordinates fed into the weather + alert lookups):

1. **Kiosk in-memory cache** — set by `POST /api/kiosk-location` whenever the user pans the map in the browser. Takes priority so the Sense HAT alert override tracks what the user is currently looking at on the kiosk.
2. **`settings.json` `startingLat` / `startingLon`** — user-chosen persistent default (Settings → Configuration & API keys → Location & hardware → Latitude / Longitude, or Places → Edit → `⌂` on a saved place).
3. **ipapi.co** — IP-based geolocation fallback when neither of the above is set. Cached server-side for 1 hour.

### `POST /api/kiosk-location`
Push the kiosk's currently-viewed map coordinates into a server-side in-memory cache. Consumed by `GET /api/sensehat` (see resolution order above) so background daemons that don't share React state with the client — `tools/sensehat_weather.py` and the clock daemon `tools/horloge.py` (for its alert pulse) — can follow what the user is looking at.

- **Access:** 🏠 Local only (kiosk runs on the same Pi as the server)
- **Body:** `{ "lat": <number>, "lon": <number> }` — must be a finite number, `lat ∈ [-90, 90]`, `lon ∈ [-180, 180]`
- **Response:** `204 No Content` on success, `400` with `{ "error": "..." }` on validation failure
- **Cache lifetime:** no TTL — last write wins, cleared on server restart. The kiosk client posts (debounced 1 s) every time `mapGeo` changes; restart of `pi-weather-server` reverts the Sense HAT location source to `settings.json` → ipapi.

### `GET /api/sensehat-available`
Reports whether a Sense HAT is physically attached to the host. Used by the v3 SettingsPanel to hide the Sense HAT block entirely on the Pis in the fleet that don't have the HAT.

Detection scans sysfs (`/sys/class/graphics/fb*`) for the HAT's LED-matrix framebuffer (a `name` or backing driver mentioning "sense") — a **hardware** check, deliberately not `python3 -c "import sense_hat"`, which succeeds on any host where the apt package is installed even with no HAT attached. The result is cached for the process lifetime (physical attachment doesn't change at runtime). On hosts with no sysfs (e.g. macOS dev box) the probe returns `false`.

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Query params:** none
- **Response:** `{ "available": <boolean> }`

---

### `GET /api/sensehat-mode`
Returns the persisted Sense HAT display mode (`advanced.sensehat.mode` in `settings.json`).

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Query params:** none
- **Response:** `{ "mode": "weather" | "clock" | "radar" | "auto" }` — defaults to `weather` when the setting is missing or invalid

The four modes:

| Mode | Daemon | Behaviour |
|---|---|---|
| `weather` | `pi-sensehat.service` | Weather glyphs only, radar never lit |
| `clock` | `pi-sensehat-clock.service` | LED clock (`tools/horloge.py`) |
| `radar` | `pi-sensehat.service` | Radar grid whenever echoes are present, centre dot when clear |
| `auto` | `pi-sensehat.service` | alert > precip-on-me (glyph) > radar "incoming" > sky |

---

### `POST /api/sensehat-mode`
Persists a new display mode and switches the systemd user services to match: the clock daemon for `clock`, the weather daemon for `weather`/`radar`/`auto` (those three share one service and only differ in the script's per-poll personality, read back from `GET /api/sensehat`). The switch stops the inactive service before starting the target one (so the LED matrix is released cleanly), and concurrent invocations are serialised server-side so a double-tap on the toggle can't leave both daemons driving the matrix. Idempotent — re-posting the active mode just refreshes the systemctl state.

- **Access:** 🔒 Localhost only — `systemctl --user` starts a process on the kiosk; a remote client must not be able to flip the Sense HAT display
- **Body:** `{ "mode": "weather" | "clock" | "radar" | "auto" }`
- **Response:** `{ "mode": "<applied mode>" }`
- **Errors:**
  - `400` — `mode` not in the whitelist
  - `503` — no Sense HAT detected on this host
  - `500` — the settings write failed or the target service failed to start (`{ "error": "..." }`)

The persisted mode is re-applied at every server boot (`applySenseHatModeOnBoot`), so a Pi reboot doesn't silently revert to the weather daemon that `WantedBy=default.target` would otherwise enable.

---

### `GET /api/sensehat-clock-brightness`
Returns the persisted LED-clock brightness (`advanced.sensehat.clockBrightness`).

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Query params:** none
- **Response:** `{ "brightness": <integer 0-100> }` — defaults to `50` when the setting is missing or invalid

---

### `POST /api/sensehat-clock-brightness`
Persists a new clock brightness. The clock script reads the value **at start**, so when `pi-sensehat-clock.service` is currently active the endpoint restarts it to make the change take effect immediately; when the clock isn't running (weather mode), the restart is skipped and the value is picked up the next time the user flips to clock mode.

- **Access:** 🔒 Localhost only
- **Body:** `{ "brightness": <number 0-100> }` — rounded to the nearest integer before persisting
- **Response:**
  - `{ "brightness": <int>, "restarted": true }` — persisted, clock service restarted
  - `{ "brightness": <int>, "restarted": false }` — persisted, clock service not active (no restart needed)
  - `{ "brightness": <int>, "restarted": false, "warning": "..." }` — persisted but the restart failed; the next service start picks up the value (partial success, still HTTP 200)
- **Errors:**
  - `400` — `brightness` not a finite number in 0–100
  - `503` — no Sense HAT detected on this host
  - `500` — settings write failed

---

### `GET /api/sensehat-radar-brightness`
Returns the persisted radar-grid brightness (`advanced.sensehat.radarBrightness`), applied in both day and night (like the clock).

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Query params:** none
- **Response:** `{ "brightness": <integer 0-100> }` — defaults to `60` when the setting is missing or invalid

---

### `POST /api/sensehat-radar-brightness`
Persists a new radar brightness — and deliberately does **not** restart any service. Unlike the clock, the weather/radar daemon re-reads `radarBrightness` from `settings.json` live on a ~1 s cadence (`read_radar_brightness` in `tools/sensehat_weather.py`), so the slider takes effect without a restart. (The earlier restart-on-change behaviour left a stuck black frame when restarts overlapped on fast slider moves, most visible on the v1 HAT.) The client slider is pinned to a 20 % minimum — below ~15 % the matrix reads black on both HAT revisions — but the endpoint itself accepts the full 0–100 range.

- **Access:** 🔒 Localhost only
- **Body:** `{ "brightness": <number 0-100> }` — rounded to the nearest integer before persisting
- **Response:** `{ "brightness": <int> }`
- **Errors:**
  - `400` — `brightness` not a finite number in 0–100
  - `503` — no Sense HAT detected on this host
  - `500` — settings write failed

---

## Indoor Temperature

### `GET /api/indoor-temperature`
Returns the latest indoor temperature reading (and optionally humidity and HomeKit air-quality) for the configured Homebridge sensor. Polled server-side every 5 minutes; this endpoint just returns the cached result.

The feature is opt-in: it is activated only when `settings.json` contains an `indoorTemperature` block with `enabled: true`. Otherwise this endpoint returns `200` with `{ "enabled": false }` and the client component renders nothing. (Pre-v2.16.5 returned `404` for the "not configured" case; switched to `200 + enabled:false` so browser devtools no longer paints it red on every poll for users without Homebridge.)

See `docs/indoor-temperature.md` for setup details.

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Query params:** none
- **Response (configured & data available):**

```json
{
  "enabled":     true,
  "value":       21.4,
  "humidity":    35,
  "airQuality":  1,
  "sensorName":  "Purificateur bureau",
  "lastUpdated": "2026-04-26T18:32:11.000Z",
  "isStale":     false
}
```

| Field | Type | Description |
|---|---|---|
| `enabled` | boolean | `true` whenever the `indoorTemperature` block is enabled (before the first successful poll the reading fields are `null` and `isStale` is `true`); `false` when the block is absent or its `enabled` flag is false |
| `value` | float \| null | Temperature in °C; `null` until the first successful poll |
| `humidity` | float \| null | Relative humidity in %, when the sensor exposes it (Dyson does, Hue doesn't) |
| `airQuality` | integer \| null | HomeKit AirQuality 1..5 (1=Excellent..5=Poor); `null` when not exposed |
| `sensorName` | string | Echo of the configured `indoorTemperature.sensorName` (matched against the Homebridge accessory's `serviceName`) |
| `lastUpdated` | string \| null | ISO 8601 of the last successful poll |
| `isStale` | boolean | `true` when the cached reading is older than 30 min |

- **Response (not configured):** HTTP 200 `{ "enabled": false }`

---

## Update

### `GET /api/update-check`
Checks GitHub for a newer release. Cached 1 hour to stay within GitHub's unauthenticated rate limit (60 req/h).

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Response:**

```json
{
  "updateAvailable":     true,
  "latestVersion":       "2.6.3",
  "latestSha":           "34fc363",
  "localSha":            "94b35e4",
  "checkedAt":           "2026-04-27T10:15:00.000Z",
  "commits": [
    { "type": "feat", "message": "promote indoor temperature out of experimental" },
    { "type": "fix",  "message": "render AM/PM suffix at digital-clock proportions" }
  ],
  "changedDeployFiles":  [],
  "needsManualUpgrade":  false,
  "platform":            "linux",
  "isSystemd":           true
}
```

| Field | Type | Description |
|---|---|---|
| `updateAvailable` | boolean | True only when remote head differs from local AND at least one user-facing commit (`feat` / `fix` / `perf` / `style` / `polish` / `ux` / `release` / `chore(deps)`) is in the diff (silent for docs / test / refactor / plain `chore` pushes) |
| `latestVersion` | string \| null | Semver from `package.json` on master |
| `latestSha` / `localSha` | string \| null | Short SHAs |
| `commits` | array | User-facing commits in the diff (same vocabulary; `type` is the prefix, `deps` for `chore(deps)`), most recent first |
| `changedDeployFiles` | string[] \| null | Names of installed deploy artefacts whose content differs from upstream master (`pi-weather-server.service` and `start-server` on Linux, `com.pi-weather-station.plist` on macOS). When non-empty, the modal lists them, disables one-click and shows the `git pull && bash deploy/install.sh` recipe. `[]` when nothing diverges or no update is available; `null` when none of this platform's artefacts is installed locally or every comparison failed |
| `needsManualUpgrade` | boolean \| null | True when the local SHA is older than the v2.4.1 commit that added `npm install` to `/api/update` — the modal disables one-click and points the user at `bash deploy/install.sh` |
| `platform` | string | `process.platform` |
| `isSystemd` | boolean | `true` when the server is running under systemd (presence of `INVOCATION_ID`) |

---

### `GET /api/update-check/force`
### `POST /api/update-check/force`
Same response shape as `GET /api/update-check`, but clears the 1-hour cache first so the next answer comes from a fresh GitHub round-trip. Available on any HTTP method (`app.all`).

- **Access:** 🔒 Localhost only

---

### `POST /api/update`
Pulls the latest code, installs new dependencies, and restarts the service.

- **Access:** 🔒 Localhost only
- **Pre-flight checks** — return HTTP 409 with `{ error, reason, message, ...details }` when any precondition fails. The modal renders `message` directly to the user:

| `reason` | When |
|---|---|
| `detached-head` | `git symbolic-ref --short HEAD` failed (working copy at a specific SHA, not on a branch) |
| `wrong-branch` | Current branch isn't `master` (`currentBranch` field returned for context) |
| `local-changes` | After silently reverting the auto-generated lockfiles and `client/dist` (`git checkout HEAD -- package-lock.json client/package-lock.json client/dist`), `git status --porcelain --untracked-files=no` still reported uncommitted changes to tracked files — untracked files never block (`dirtyFiles` field, first 5 entries, returned for context) |
| `git-status-failed` | git itself errored unexpectedly |
| `update-in-progress` | another `/api/update` is already running — overlapping invocations are rejected so two `git pull` + `npm ci` runs can't corrupt the working tree. The lock is held until the running update ends its response, that is until its pull and its install have finished, failed or timed out, and stays held if the client that started it disconnects (closed tab, reload, kiosk relaunch): a disconnect does not stop them. |

- **Successful flow** — when pre-flight passes, runs `git pull --ff-only` (90 s timeout), then `npm ci --omit=dev --no-audit --no-fund` (180 s timeout; installs exactly what the lockfile pins), then schedules a service restart. Errors during the pull or install are raised after pre-flight has passed (they are not preconditions) and use the shape `{ error: true, reason, message }`:
  - `504` — `reason: "pull-timeout"` (`git pull` ran past 90 s and was aborted; it may have completed in the background)
  - `409` — `reason: "permission-denied"` (`git pull` hit root-owned files left by an earlier `sudo` pull/install; `message` carries a `sudo chown -R` recipe)
  - `500` — `reason: "pull-failed"` (any other pull error) or `"npm-install-failed"` (the `npm ci` step failed — the reason string predates the switch from `npm install`)

- **Success response:** `{ "ok": true, "isSystemd": true }`

---

## Diagnostics

### `GET /api/is-local`
Indicates whether the request originates from localhost. Used by the client to decide which UI features to show (settings writes, debug button).

- **Access:** 🌐 Public
- **Response (remote):** `{ "isLocal": false, "securityEnabled": true }`
- **Response (localhost):** `{ "isLocal": true, "securityEnabled": true, "debugEnabled": false }`

---

### `GET /api/debug`
Returns full server diagnostics for the debug panel.

- **Access:** 🔒 Localhost only — also requires `DEBUG=true` server-side for the button to appear in the UI (the endpoint itself is always restricted regardless)
- **Response:** large JSON object containing system info, KPIs, provider status, cache state, quota counters, service call history, security events, recent log lines, and a `radarSnapshots` array with the last 10 AI-summary radar payloads (each entry: `{ ts, lat, lon, lang, source: "fast-path"|"claude"|"claude-refusal"|"claude-empty", radarText, summary, stopReason?, usage? }` — useful for diagnosing cases where the summary's narrative disagrees with the radar map). `claude-refusal` / `claude-empty` record a billed call whose reply was unusable (the endpoint's 502), with `summary: ""`. Every `claude*` entry also carries `stopReason` (the API's `stop_reason`, or `null`) and `usage`, a one-line token note `in=… out=… think=…` (`?` for a field the API omitted; thinking tokens are already counted in `out`); `fast-path` entries have neither. The `serverKpis.cpuTempC` field holds the CPU temperature in degrees Celsius (read from `/sys/class/thermal/thermal_zone0/temp`); `null` on platforms that don't expose the file. The `serverKpis.fanRpm` field holds the fan speed in raw RPM (read from the first `/sys/class/hwmon/*/fan*_input` found — covers Pi 5 with the official Active Cooler, Pi 4 with PWM-fan overlays, and laptop x86 fans on Linux); `null` on hosts with no fan sensor exposed.

---

### `GET /api/debug/cpu-temp`
Lightweight endpoint polled by the debug panel every 5 s while open, for live CPU-temperature updates without re-fetching the full debug payload.

- **Access:** 🔒 Localhost only
- **Response:** `{ "cpuTempC": <number | null> }`

---

### `GET /api/debug/fan-speed`
Lightweight endpoint polled by the debug panel every 5 s while open, alongside `cpu-temp`. Auto-detects the first `/sys/class/hwmon/*/fan*_input` exposed on the host (path cached after first scan — sysfs paths don't move at runtime). The client uses `available` to decide whether to render the FAN SPEED row at all (hidden on macOS, x86 without an exposed fan, and Pis without an Active Cooler).

- **Access:** 🔒 Localhost only
- **Response:** `{ "available": false }` when no fan sensor is exposed, otherwise `{ "available": true, "rpm": <number | null> }` (a value of `0` is valid — CPU cool, fan stopped — and is distinct from `null`, which means the file existed at detection time but became unreadable since).

---

---

### `GET /api/brightness`
Reports the current screen-brightness state. The client uses this on mount to decide whether to render the brightness slider in Settings → *Configuration & API keys* → *Location & hardware* (hidden when `available: false`; the *Soft sleep · brightness* slider under *Advanced* falls back to a read-only value) and to initialize the slider value.

- **Access:** 🌐 Public — rate limited (120 req/min). Read is harmless and the client needs it before rendering even on remote (where the slider is shown disabled anyway); the limiter is there because on the ed-ddc backend each read forks `ed-ddc-server` (~150 ms `execSync`), so an unrated GET could be spammed to block the event loop.
- **Response when supported:** `{ "available": true, "percent": <0-100>, "raw": <int>, "max": <int>, "devicePath": "/sys/class/backlight/...", "minPercent": 10 }` — two backends, detected once per process: `ed-ddc-server` (a DDC/CI HDMI monitor, probed first) and the sysfs kernel backlight. On the ed-ddc backend `raw` equals `percent`, `max` is `100` and `devicePath` is `"ed-ddc-server"`.
- **Response when not supported** (neither backend answered: no DDC/CI monitor via `ed-ddc-server` and no kernel backlight, e.g. plain HDMI monitor, missing dtoverlay, macOS): `{ "available": false }`

---

### `POST /api/brightness`
Sets the screen brightness in percent (0–100). Floors at `minPercent` (10%) by default to prevent accidental black screens. The sleep-mode stage-2 path bypasses this floor by passing `allowOff: true` — it explicitly turns the backlight off as the cleanest mitigation for LCD backlight bleed.

- **Access:** 🔒 Localhost only — brightness physically affects the device's screen, no value changing it from a remote client
- **Body:** `{ "percent": <number>, "allowOff"?: <boolean> }` — `allowOff: true` lowers the floor from `minPercent` to 0 for this single write. The slider in Settings does not pass it; only the sleep-mode stage-2 transition does.
- **Response on success:** `{ "ok": true, "percent": <clamped>, "raw": <int>, "max": <int> }`
- **Errors:**
  - `400` — `{ error: "Body must be { percent: <number> }" }` or `invalid-percent`
  - `403` — `{ error: "no-write-permission" }` (udev rule missing — install.sh adds it under `/etc/udev/rules.d/52-pi-weather-station-backlight.rules`)
  - `503` — `{ error: "no-device" }` (no backend detected: no DDC/CI monitor answering `ed-ddc-server` and no `/sys/class/backlight/*` exposed; on a DSI panel this usually means the kernel `dtoverlay=rpi-backlight` line is missing from `/boot/firmware/config.txt`)
  - `504` — `{ error: "write-timeout" }` (ed-ddc backend: the DDC/CI write timed out)
  - `500` — `{ error: "max-unreadable" }` or `write-failed`

---

### `GET /api/display-scale`
Reports the kiosk display-scale override and what auto-detection currently resolves to. The client uses this on mount to decide whether to render the "Display scale" picker in Settings → *Configuration & API keys* → *Location & hardware* (hidden when `available: false`) and to show the detected percent in the hint under it ("Auto detects N % on this screen" — the **Auto** chip itself is a plain label since PR 270). The scale corrects the auto-detected device-scale-factor for panels whose EDID misreports their physical size (so `detect-display-scale.sh` lands on the wrong factor, usually `1.0`).

- **Access:** 🌐 Public — rate limited (120 req/min). Read is harmless and the client needs it before rendering even on remote (where the picker stays disabled anyway); the limiter is there because the read shells out to `detect-display-scale.sh` to learn the auto value.
- **Response when this is a kiosk install** (`~/.config/pi-weather-station/browser.conf` present): `{ "available": true, "override": "auto"|"off"|"<number>", "autoDetected": "<number>"|null, "applied": "<number>"|"1"|null, "ppi": <number>|null, "raw": <number>|null, "choices": ["auto","off","1.25","1.5","1.75","2"], "appliesOnRestart": true }` — `autoDetected: null` means auto resolves to no scaling (effective `1.0`); `applied` is the scale on the **running** kiosk, read via `ps` from the main process of the `--kiosk` browser. That covers any Chromium-family kiosk `start-server` launches (Chromium, Chrome, Brave, Edge); crashpad/zygote/renderer helpers and non-kiosk windows are ignored. The value is that process's `--force-device-scale-factor` (the last one if repeated), or `"1"` when the flag is absent or not a number Chromium accepts (no forced factor; the browser follows the compositor scale). `null` means unknown. It is always `null` for a **Firefox** kiosk, whose scale is the `layout.css.devicePixelRatio` pref that `start-server` writes to the kiosk profile's `user.js` and that the process list can't show. It is also `null` when no kiosk is running, or when two kiosk processes report different scales (old and new browser overlapping during a relaunch). The client compares `applied` to the selected scale to decide whether a relaunch would change anything. `null` keeps the relaunch button available.
- **Response otherwise** (no `browser.conf`, e.g. macOS launchd dev box, headless): `{ "available": false }`

---

### `POST /api/display-scale`
Sets the kiosk display-scale override by managing the `DISPLAY_SCALE=` line in `browser.conf` (the value `start-server` sources and `detect-display-scale.sh` honours). **Takes effect on the next kiosk relaunch** — it is a browser launch flag (`--force-device-scale-factor` / Firefox `layout.css.devicePixelRatio`), not a runtime change. Like brightness, it tunes the Pi's physical kiosk screen, so it is localhost-only.

- **Access:** 🔒 Localhost only — a remote client has no business rescaling a screen it isn't looking at.
- **Body:** `{ "scale": "auto" | "off" | "1.25" | "1.5" | "1.75" | "2" }` — `auto` removes the line (fall back to auto-detect); `off` forces no scaling (`1.0`); numbers are clean quarters in `(1, 2]`.
- **Response on success:** `{ "available": true, "override": "<normalized>", "appliesOnRestart": true }`
- **Errors:**
  - `400` — `{ error: "invalid-scale", choices: [...] }` (not `auto`/`off`/a clean quarter ≤ 2)
  - `503` — `{ error: "no-browser-conf" }` (not a kiosk install)
  - `500` — `{ error: "read-failed" }` or `write-failed`

---

### `POST /api/relaunch-kiosk`
Relaunches the kiosk browser so a changed display scale takes effect (the scale is a browser **launch** flag and can't change on a live page). **NOT a server restart** — the kiosk browser is a separate process from `pi-weather-server`; `systemctl restart pi-weather-server` would not change the scale. Spawns `deploy/relaunch-kiosk.sh` **detached** (it must outlive the browser it kills) and returns immediately; the script stops the autostart launcher, kills the `--kiosk` browser (TERM→KILL), clears the stale Chromium-family singleton lock (`Singleton{Lock,Cookie,Socket}`) of the browser named in `browser.conf` (every known Chromium-family profile when the name is missing or unrecognised; a lock still held by a live process on this host is left in place; nothing for Firefox), and re-launches `~/.local/bin/start-server` in a transient `systemd-run --user --scope` (detached with `setsid`) so the kiosk lives outside the server's cgroup and survives a later `systemctl --user restart pi-weather-server` (plain `setsid nohup` is the fallback when `systemd-run` is unavailable). The script's own timestamped notes (browser resolved, lock cleared or left) and the launcher output are appended to `~/.local/state/pi-weather-station/kiosk.log`. The screen blanks for ~15 s.

- **Access:** 🔒 Localhost only — it cycles the Pi's physical kiosk.
- **Body:** none.
- **Response on success:** `{ "ok": true }` (returned at once; the relaunch happens ~1 s later in the detached script).
- **Errors:**
  - `503` — `{ error: "no-browser-conf" }` (not a kiosk install) or `{ error: "no-relaunch-script" }` (script missing)
  - `500` — `{ error: "spawn-failed" }`

---

## Health

### `GET /api/health`
Aggregates the in-memory `serviceStatus` map into a three-tier health verdict for the client-side `HealthIndicator` dot in the BottomDock. Drives the green / yellow / red signal users see at the bottom-right of every layout.

- **Access:** 🌐 Public — rate limited (120 req/min). Remote callers get an **address-redacted** payload: any internal host / IP:port embedded in an `issues[].comment` (e.g. a Homebridge connection error) is replaced with `[redacted]`. Local callers (kiosk, SSH tunnel, RPi Connect — all loopback) receive the full comment for diagnostics.
- **Query params:** none
- **Response:**

```json
{
  "status": "green" | "yellow" | "red",
  "issues": [
    { "service": "Tomorrow.io (daily)", "status": 429, "comment": "rate limited", "critical": true }
  ],
  "providerStatus": { "github": { "name": "GitHub", "indicator": "none", "description": "…" } } | null,
  "lastChecked": "2026-05-18T12:00:00.000Z"
}
```

`providerStatus` surfaces the GitHub statuspage (30-min cache) for the in-app update flow and is rendered in the `HealthIndicator` popover. It is informational only and never affects `status`; it is `null` when no GitHub entry could be obtained.

Classification logic:
- **green**: every critical service is responding and no non-critical service is in a sustained-failure window.
- **yellow**: at least one non-critical service is failing (Anthropic, RainViewer, Homebridge, ipapi.co, sunrise-sunset.org, AQ sources, gov alert sources).
- **red**: at least one critical service is down (Tomorrow.io current/hourly/daily, Mapbox, LocationIQ).

Four suppression layers prevent false-positive red dots:
1. **`lastSuccess` window (35 min)**: a failure is suppressed if the same service had a successful call within the last 35 minutes. Protects against transient flakes and duplicate call paths (e.g. AI-summary re-fetching Tomorrow.io and failing while the main weather poll just succeeded).
2. **Consecutive-failure threshold (2)**: a service must fail on two consecutive calls (`MIN_CONSECUTIVE_FAILURES`) before it is reported, so one transient 5xx/429 on the hourly/daily poll — whose last success always predates the window — never paints the dot. Trade-off: a real outage needs two failed polls to surface.
3. **Never-succeeded alternatives**: a member of an alternative group (below) that has never had a successful call (e.g. EPA AirNow with no valid key, or outside its region) is ignored until it succeeds once.
4. **`ALTERNATIVE_GROUPS` cross-suppression**: services orchestrated as alternative chains (NWS+ECCC alerts; MELCC-Mtl / MELCC-RSQAQ / ECCC AQHI / EPA AirNow / OpenAQ for air quality) — a failure on one member is suppressed if any sibling in the group has a success within the same 35-min window. Prevents "wrong region for this user" failures from polluting the dot.

If the client itself cannot reach the server (network failure), the dot paints red with `Server unreachable` synthesized client-side.

---

## Cert

### `GET /api/cert.pem`
Serves the Pi's self-signed root CA certificate (`server/ca-cert.pem`) as a downloadable `.pem` file for the Settings panel's "Trust this Pi on this device" affordance. Lets users install + trust the cert in iOS / macOS / Android / Windows for a clean PWA experience without a security warning every visit.

- **Access:** 🌐 Public — rate limited for remote peers (120 req/min, a counter shared with `GET /settings`); the Pi itself is not counted
- **Query params:** none
- **Response headers:** `Content-Type: application/x-x509-ca-cert` (triggers the iOS "install profile" flow when opened from Safari), `Content-Disposition: attachment; filename="pi-weather-cert.pem"`
- **Response body:** the PEM-encoded root CA from `server/ca-cert.pem` (the artefact to trust); falls back to the leaf `server/cert.pem` on legacy installs without a CA. Returns `404` when no cert file exists.

See [`docs/pwa-trust-cert_en.md`](pwa-trust-cert_en.md) for the per-platform trust-install walkthrough.

---

## Open-Meteo (Plan B)

### `GET /api/weather/openmeteo`
Proof-of-concept adapter that fetches the [Open-Meteo](https://open-meteo.com/) forecast API and normalises the response into the same envelope shape as the three Tomorrow.io proxy endpoints. Used for side-by-side comparison via `tools/compare-weather.js` — **not** wired into the kiosk UI. See [`docs/open-meteo-plan-b.md`](open-meteo-plan-b.md) for the full Plan B rationale and longitudinal observations.

- **Access:** 🌐 Public — rate limited (120 req/min)
- **Query params:**

| Parameter | Type | Required | Description |
|---|---|:---:|---|
| `lat` | float | ✅ | Latitude |
| `lon` | float | ✅ | Longitude |
| `tz` | string | ⬜ | IANA timezone (e.g. `America/Toronto`). Defaults to `auto`. Strict regex match so junk values can't reach the upstream URL. |

- **Response:** `{ current, hourly, daily, _raw }` — each of `current`/`hourly`/`daily` is a Tomorrow.io-shaped `data.timelines[0].intervals[]` envelope, in the Tomorrow.io proxy's metric units (°C, wind m/s, precipitation intensity mm/h, accumulations mm, pressure hPa). The adapter requests `temperature_unit=celsius&wind_speed_unit=ms&precipitation_unit=mm` from Open-Meteo, whose default wind unit is km/h. It also scales `current.precipitation`, an amount over the preceding `current.interval` seconds (900 s = 15 min), to mm/h. Before 2026-10, `windSpeed` came back in km/h (3.6× too high) and the current `precipitationIntensity` was the 15-min amount (about 4× too low). `_raw` is the unaltered Open-Meteo response for debugging; `_raw.current_units`, `_raw.hourly_units` and `_raw.daily_units` name its units, and `_raw.current.precipitation` stays the per-15-min amount.
