import axios from "axios";

// Longer than the proxy's own 10 s budget for LocationIQ, so the proxy's
// answer comes first whenever the server is alive. Without a timeout, a
// request that never settles would never fail, and a lookup is only asked
// again after a failure (ui/placeLookup.js).
const REVERSE_GEOCODE_TIMEOUT_MS = 15_000;

let prevCoords = {};
let prevResult = null;

/**
 * Reverse geocode lookup (proxied via local server to keep API key server-side)
 *
 * @param {object} params
 * @param {Number} params.lat latitude
 * @param {Number} params.lon longitude
 * @returns {Promise} API result (null when the place has no address). Only
 *   the last success is remembered, a failure never is: the promise rejects
 *   with the axios error, whose `response` carries the proxy's status and
 *   `Retry-After`, and the next call asks the server again.
 */
function reverseGeocode({ lat, lon }) {
  return new Promise((resolve, reject) => {
    if (prevCoords.lat === lat && prevCoords.lon === lon) {
      return resolve(prevResult);
    }

    axios
      .get(`/api/reverse-geocode?lat=${lat}&lon=${lon}`, { timeout: REVERSE_GEOCODE_TIMEOUT_MS })
      .then((res) => {
        // 204 No Content = the proxy succeeded but LocationIQ
        // returned "no address for this coord" (ocean, etc.).
        // Resolve to null so the caller can fall back to lat/lon.
        const data = res.status === 204 ? null : res.data;
        prevCoords = { lat, lon };
        prevResult = data;
        resolve(data);
      })
      .catch((err) => {
        reject(err);
      });
  });
}

export default reverseGeocode;
