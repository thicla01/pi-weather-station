// OpenAQ source — global air-quality fallback covering ~150
// countries. Slots in last among the parallel sources because:
// (a) the upstream is a single cached fetch like the others; (b)
// the closest-wins picker correctly prefers MELCC / AirNow inside
// their respective countries since OpenAQ stations there typically
// sit further from the marker than the dedicated networks do.
// Outside North America OpenAQ is the only source with anything to
// say, so it lights up the badge for kiosks in Mexico, Europe,
// Asia, Africa, etc.
//
// OpenAQ v3 requires a free per-install API key (sign up at
// `explore.openaq.org/register`). The source silently no-ops to
// null when the key isn't configured — same pattern as AirNow.
//
// OpenAQ doesn't pre-compute AQI; it returns raw pollutant
// concentrations. We compute the EPA AQI sub-index per supported
// pollutant via `epaAqiFromConcentration` and take the worst-case
// across what the station reports, mirroring EPA's own "current
// AQI" methodology. Two HTTP calls per cache miss (locations
// search → location's latest measurements); both responses cached
// together for 30 min so subsequent polls in the same area are
// free.

const axios = require("axios").default;
const { recordServiceCall } = require("../serviceStatus");
const { increment } = require("../requestCounter");
const {
  TIMEOUT_MS,
  haversineKm,
  categoryForEpaAqi,
  epaAqiFromConcentration,
} = require("./_shared");
const { BoundedMap, sweepExpired } = require("../boundedCache");

const SERVICE_NAME = "OpenAQ";
const BASE_URL = "https://api.openaq.org/v3";
const SEARCH_RADIUS_M = 25_000;     // 25 km — comparable to the other sources' caps; OpenAQ v3's hard maximum
const NEAREST_PROBE_LIMIT = 25;     // pull this many candidates and rank locally — see findNearestLocation
const TTL_MS = 30 * 60 * 1000;       // 30 min — most stations publish hourly; cache aligns with other sources
// Bounded + swept like govAlertSources/nws.js: the key derives from
// client-supplied coordinates, so an unbounded Map is remotely growable
// on an ALLOW_REMOTE install (~173k entries/day at the 120 req/min cap).
const CACHE_MAX = 256;
const cache = new BoundedMap(CACHE_MAX); // cacheKey → { payload, expiresAt }
setInterval(() => sweepExpired(cache), TTL_MS).unref();
// Status a refused redirect is recorded under (see failureRecord).
const REDIRECT_REFUSED_STATUS = 502;

// EPA-canonical units per pollutant. OpenAQ returns concentrations
// in either canonical units or μg/m³ depending on the station; we
// convert to canonical at standard conditions (25 °C, 1 atm) before
// running the AQI formula. Conversion factors are concentration in
// µg/m³ that equals 1 ppb (or 1 ppm), so canonical = µg/m³ ÷ factor.
const UGM3_TO_CANONICAL = {
  o3:  { unit: "ppm", factor: 1962.5 }, // 1 ppm O3 ≈ 1962.5 µg/m³
  no2: { unit: "ppb", factor: 1.88 },   // 1 ppb NO2 ≈ 1.88 µg/m³
  so2: { unit: "ppb", factor: 2.62 },   // 1 ppb SO2 ≈ 2.62 µg/m³
  co:  { unit: "ppm", factor: 1145 },   // 1 ppm CO ≈ 1145 µg/m³
};

/**
 * Convert an OpenAQ raw measurement to the EPA-canonical unit if
 * needed. Particulates are already canonical (μg/m³) so they pass
 * through unchanged. For gaseous pollutants, prefer the upstream's
 * native unit when it matches EPA's; otherwise convert from μg/m³
 * at standard conditions. Returns null if the unit is one we don't
 * know how to convert.
 *
 * @param {String} parameter OpenAQ parameter name ("pm25", "o3", ...)
 * @param {Number} value
 * @param {String} units Upstream-reported unit ("µg/m³", "ppm", "ppb", ...)
 * @returns {Number|null} value in EPA-canonical unit, or null if unknown
 */
function toCanonical(parameter, value, units) {
  if (parameter === "pm25" || parameter === "pm10") {
    // Particulates are always μg/m³ in EPA's spec. OpenAQ matches.
    if (units === "µg/m³" || units === "ug/m3" || units === "μg/m³") return value;
    return null;
  }
  const conv = UGM3_TO_CANONICAL[parameter];
  if (!conv) return null;
  if (units === conv.unit) return value;
  if (units === "µg/m³" || units === "ug/m3" || units === "μg/m³") return value / conv.factor;
  return null;
}

/**
 * EPA AQI sub-index for one OpenAQ measurement, after unit
 * conversion. Ozone is special: EPA defines separate 8h and 1h
 * bands. We don't know whether the OpenAQ reading is averaged over
 * 8h or 1h (it depends on the station and is rarely surfaced
 * explicitly), so we try the 8h table first and fall back to the
 * 1h table only when the value is in the 1h-only range (≥ 0.125 ppm)
 * — picking the worse of the two when both apply. This is a
 * documented approximation; for stations that publish 1h ozone the
 * AQI may overshoot the strictly-correct 8h value, but never
 * undershoot a real concern.
 *
 * @param {String} parameter OpenAQ parameter
 * @param {Number} canonical Concentration in EPA-canonical unit
 * @returns {Number|null} AQI sub-index (0-500), or null if unmappable
 */
function aqiForParameter(parameter, canonical) {
  if (parameter === "o3") {
    const aqi8h = epaAqiFromConcentration("o3_8h", canonical);
    if (canonical < 0.125) return aqi8h;
    const aqi1h = epaAqiFromConcentration("o3_1h", canonical);
    if (aqi8h == null) return aqi1h;
    if (aqi1h == null) return aqi8h;
    return Math.max(aqi8h, aqi1h);
  }
  return epaAqiFromConcentration(parameter, canonical);
}

/**
 * Round (lat, lon) to a 0.1° grid (~11 km cells) for cache keying.
 *
 * @param {Number} lat
 * @param {Number} lon
 * @returns {String}
 */
function cacheKey(lat, lon) {
  return `${lat.toFixed(1)},${lon.toFixed(1)}`;
}

/**
 * Short, English, log-friendly age formatter for the Debug panel
 * service-status line. Client-side rendering uses the localised
 * `formatAge` helper instead (see client/src/ui/formatAge.js).
 *
 * @param {String} observedAtIso ISO 8601 timestamp
 * @returns {String} e.g. "5m", "1h 20m", "3d"
 */
function formatAgeShort(observedAtIso) {
  const ms = Date.now() - new Date(observedAtIso).getTime();
  if (!isFinite(ms) || ms < 0) return "?";
  const mins = Math.round(ms / 60_000);
  if (mins < 60) return `${mins}m`;
  if (mins < 1440) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m ? `${h}h ${m}m` : `${h}h`;
  }
  const days = Math.floor(mins / 1440);
  return `${days}d`;
}

/**
 * Fetch every location within SEARCH_RADIUS_M of the given point
 * and return the geographically nearest one. v3 only supports
 * `order_by=id` for the locations endpoint (sending `distance`
 * returns HTTP 422), so we paginate up to NEAREST_PROBE_LIMIT
 * candidates and rank by haversine ourselves. The radius filter
 * has already constrained the candidate set tightly enough that
 * scoring 25 entries is trivial.
 *
 * @param {Number} lat
 * @param {Number} lon
 * @param {String} apiKey
 * @returns {Promise<Object|null>}
 */
async function findNearestLocation(lat, lon, apiKey) {
  const url = `${BASE_URL}/locations?coordinates=${lat.toFixed(4)},${lon.toFixed(4)}&radius=${SEARCH_RADIUS_M}&limit=${NEAREST_PROBE_LIMIT}`;
  const resp = await axios.get(url, {
    timeout: TIMEOUT_MS,
    headers: { "X-API-Key": apiKey },
    // Don't follow redirects: when a redirect leaves the host, axios drops
    // `Authorization` but forwards a custom header such as `X-API-Key`, so
    // a 3xx answer would hand the key to whatever its Location names. A
    // 3xx is a failed call instead (see failureRecord).
    maxRedirects: 0,
  });
  const results = resp.data?.results || [];
  let best = null;
  let bestKm = Infinity;
  for (const loc of results) {
    const lat2 = loc.coordinates?.latitude;
    const lon2 = loc.coordinates?.longitude;
    if (typeof lat2 !== "number" || typeof lon2 !== "number") continue;
    const km = haversineKm(lat, lon, lat2, lon2);
    if (km < bestKm) { bestKm = km; best = loc; }
  }
  return best;
}

/**
 * Fetch the latest measurement per sensor at the given location.
 *
 * @param {Number} locationId
 * @param {String} apiKey
 * @returns {Promise<Array<Object>>}
 */
async function getLatestMeasurements(locationId, apiKey) {
  const url = `${BASE_URL}/locations/${locationId}/latest`;
  const resp = await axios.get(url, {
    timeout: TIMEOUT_MS,
    headers: { "X-API-Key": apiKey },
    // Same as findNearestLocation: the key must not follow a redirect.
    maxRedirects: 0,
  });
  return resp.data?.results || [];
}

/**
 * Status and comment to record for a failed OpenAQ call. With
 * `maxRedirects: 0` a 3xx answer rejects with its own status, and
 * `recordServiceCall` (like the health classifier after it) counts any
 * status from 200 to 399 as a success: recorded as it is, a refused
 * redirect would refresh the service's last success. It is recorded as a
 * 502, with the real status kept in the comment.
 *
 * @param {Object} err Error thrown by the axios call
 * @param {String} comment What failed
 * @returns {Array} `[status, comment]` for `recordServiceCall`
 */
function failureRecord(err, comment) {
  const status = err?.response?.status;
  if (status >= 300 && status < 400) {
    return [REDIRECT_REFUSED_STATUS, `${comment} (redirect ${status} refused)`];
  }
  return [status || 500, comment];
}

/**
 * Map one OpenAQ sensor (from the location's `sensors` array,
 * which is what attaches the parameter id+name to its sensorId) to
 * its parameter name. The /latest endpoint returns measurements
 * keyed by sensorId, so we need this lookup table to know which
 * pollutant a measurement belongs to.
 *
 * @param {Object} location Location object from /locations
 * @returns {Map<Number, {name: String, units: String}>}
 */
function buildSensorIndex(location) {
  const index = new Map();
  for (const s of location.sensors || []) {
    if (!s.id) continue;
    index.set(s.id, {
      name: s.parameter?.name || null,
      units: s.parameter?.units || null,
    });
  }
  return index;
}

/**
 * Try to resolve an AQI value at (lat, lon) via OpenAQ. Returns the
 * normalised orchestrator-shape payload, or null when no key is
 * configured / no station within SEARCH_RADIUS_M / upstream returned
 * no usable measurement.
 *
 * @param {Number} lat
 * @param {Number} lon
 * @param {Object} [options]
 * @param {String} [options.openAqApiKey] User's OpenAQ API key
 * @returns {Promise<Object|null>}
 */
async function tryAqi(lat, lon, options = {}) {
  const apiKey = options.openAqApiKey;
  if (!apiKey) return null;

  const key = cacheKey(lat, lon);
  const cached = cache.get(key);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.payload;
  }

  let location;
  try {
    location = await findNearestLocation(lat, lon, apiKey);
  } catch (err) {
    recordServiceCall(SERVICE_NAME, ...failureRecord(err, "locations search failed"));
    return null;
  }
  if (!location) {
    cache.set(key, { payload: null, expiresAt: Date.now() + TTL_MS });
    recordServiceCall(SERVICE_NAME, 200, `no station within ${SEARCH_RADIUS_M / 1000} km`);
    return null;
  }

  let measurements;
  try {
    measurements = await getLatestMeasurements(location.id, apiKey);
  } catch (err) {
    recordServiceCall(SERVICE_NAME, ...failureRecord(err, `latest measurements failed for location ${location.id}`));
    return null;
  }

  const sensorIndex = buildSensorIndex(location);
  let worstAqi = null;
  let worstParameter = null;
  let worstObservedAt = null;

  for (const m of measurements) {
    const sensorMeta = sensorIndex.get(m.sensorsId);
    if (!sensorMeta) continue;
    const value = Number(m.value);
    const canonical = toCanonical(sensorMeta.name, value, sensorMeta.units);
    if (canonical == null) continue;
    const aqi = aqiForParameter(sensorMeta.name, canonical);
    if (aqi == null) continue;
    if (worstAqi == null || aqi > worstAqi) {
      worstAqi = aqi;
      worstParameter = sensorMeta.name;
      // OpenAQ v3 typically returns `datetime: { utc, local }` per
      // measurement, but some legacy stations expose the timestamp
      // under `period.datetimeTo` (averaging window end). Defensive:
      // try both shapes so a schema variant doesn't silently null us.
      worstObservedAt = m.datetime?.utc || m.period?.datetimeTo?.utc || null;
    }
  }

  if (worstAqi == null) {
    cache.set(key, { payload: null, expiresAt: Date.now() + TTL_MS });
    recordServiceCall(SERVICE_NAME, 200, `location ${location.id} had no convertible pollutants`);
    return null;
  }

  const stationLat = location.coordinates?.latitude;
  const stationLon = location.coordinates?.longitude;
  const stationDistanceKm = (typeof stationLat === "number" && typeof stationLon === "number")
    ? Math.round(haversineKm(lat, lon, stationLat, stationLon))
    : null;

  const payload = {
    value: worstAqi,
    category: categoryForEpaAqi(worstAqi),
    source: "OpenAQ",
    scale: "epa",
    kind: "observation",
    stationName: location.name || `OpenAQ #${location.id}`,
    stationDistanceKm,
    pollutant: worstParameter,
    observedAt: worstObservedAt,
  };
  cache.set(key, { payload, expiresAt: Date.now() + TTL_MS });
  const ageSuffix = worstObservedAt ? `, ${formatAgeShort(worstObservedAt)} old` : "";
  recordServiceCall(SERVICE_NAME, 200, `${location.name || location.id} aqi=${worstAqi} (${worstParameter}, ${stationDistanceKm} km${ageSuffix})`);
  increment("openaq", "latest");
  return payload;
}

module.exports = { tryAqi, SERVICE_NAME };
