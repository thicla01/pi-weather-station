/**
 * Response time tracking middleware.
 * Records count, avg, min, max per endpoint.
 *
 * An endpoint is a ROUTE, named by the pattern it was registered with
 * (`/api/weather/current`, `/api/tiles/:style/:z/:x/:y`), never by the path the
 * client sent. The table therefore holds at most one row per route (times the
 * listed values of a kept param, see `keepParamValues`), whatever is requested.
 *
 * Until 2026-12 the key was the request path with the tile coordinates
 * collapsed. Everything else in the path was the client's text, so the tile
 * route's `:style` segment made a new, permanent row out of every distinct
 * value (`/api/tiles/<anything>/1/2/3`), and so did each spelling Express
 * accepts for one route (`/API/Health`, `/api/health/`). The 429 of a rate
 * limiter is recorded like any other answer, so the limiters did not slow that
 * down: on an ALLOW_REMOTE install a client could grow the table until the
 * process ran out of memory.
 */

// endpoint key → { count, totalMs, minMs, maxMs }
const stats = new Map();

// Route params whose VALUE is written into the endpoint key, each with the
// only values that are: param name → Set of values. Any other param, and any
// other value of a listed one, stays as its `:name` placeholder.
const keptParamValues = new Map();

// A `:name` segment of an Express route pattern.
const ROUTE_PARAM_RE = /:([A-Za-z0-9_]+)/g;

/**
 * Give a route param one row per listed value instead of a single row for the
 * route. server/index.js lists the map styles the tile proxy serves, so the
 * table keeps `/api/tiles/dark-v11/:z/:x/:y` apart from
 * `/api/tiles/streets-v12/:z/:x/:y`; a style outside the list falls in
 * `/api/tiles/:style/:z/:x/:y`.
 *
 * Only pass a fixed, server-defined list: every value is a possible row.
 *
 * @param {String} name route param name, without the colon
 * @param {Iterable<String>} values the values that get a row of their own
 */
function keepParamValues(name, values) {
  keptParamValues.set(name, new Set(values));
}

/**
 * The endpoint key of a request: the pattern of the route that handled it,
 * with the kept params (see `keepParamValues`) filled in.
 *
 * @param {Object} req Express request, read once the response has finished
 * @returns {String|null} the key, or null when no route handled the request
 *   (an unmatched URL, or an answer given by a middleware)
 */
function endpointKey(req) {
  const pattern = req.route?.path;
  if (typeof pattern !== "string") return null;
  const params = req.params || {};
  const named = pattern.replace(ROUTE_PARAM_RE, (placeholder, name) => {
    const value = params[name];
    return keptParamValues.get(name)?.has(value) ? value : placeholder;
  });
  return `${req.baseUrl || ""}${named}`;
}

/**
 * Express middleware — measures and records response time
 */
function responseTimerMiddleware(req, res, next) {
  const start = Date.now();
  res.on("finish", () => {
    // 404s carry no KPI value for the debug panel: an unmatched URL has no
    // route (endpointKey skips it too), and a route that answers 404 has
    // nothing to time (settings.json or the certificate is not there).
    if (res.statusCode === 404) return;
    const key = endpointKey(req);
    if (key === null) return;
    const ms = Date.now() - start;
    let s = stats.get(key);
    if (!s) {
      s = { count: 0, totalMs: 0, minMs: Infinity, maxMs: 0 };
      stats.set(key, s);
    }
    s.count++;
    s.totalMs += ms;
    if (ms < s.minMs) s.minMs = ms;
    if (ms > s.maxMs) s.maxMs = ms;
  });
  next();
}

/**
 * Returns response time stats for all tracked endpoints
 *
 * @returns {Array}
 */
function getResponseTimeStats() {
  return [...stats.entries()]
    .filter(([, s]) => s.count > 0)
    .map(([endpoint, s]) => ({
      endpoint,
      count: s.count,
      avgMs: Math.round(s.totalMs / s.count),
      minMs: s.minMs === Infinity ? 0 : Math.round(s.minMs),
      maxMs: Math.round(s.maxMs),
    }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Forget every recorded row and every kept param. Unit tests only: the table
 * is module state, shared by every app that mounts the middleware.
 */
function resetForTest() {
  stats.clear();
  keptParamValues.clear();
}

module.exports = {
  responseTimerMiddleware,
  getResponseTimeStats,
  keepParamValues,
  __test: { endpointKey, resetForTest },
};
