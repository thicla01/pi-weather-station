// Locality gates: what counts as "a request from the Pi itself".
//
// Two tests, both needed:
//
//   1. The socket peer is loopback (`socketIsLocal`, built in server/index.js
//      on `req.socket.remoteAddress`, never `req.ip`: see the X-Forwarded-For
//      note there).
//   2. The request does not come from ANOTHER SITE open in a browser on this
//      machine. Until 2026-12 only the first test existed, and it cannot tell
//      the kiosk's own page from any other page in a local browser: both
//      connect from 127.0.0.1. Such a page cannot read our answers (no CORS
//      header is ever sent) and its JSON writes die at the preflight, but a
//      request it can send without one — a GET, or a POST with no body —
//      passed every gate: `POST /api/update`, `POST /api/relaunch-kiosk`,
//      `/api/update-check/force`. It also applies to a desktop that reaches a
//      Pi through an SSH tunnel on `localhost`.
//
// How a browser says where a request comes from, and what we do with it:
//
//   - `Sec-Fetch-Site`, sent by Chromium, Firefox and Safari 16.4+ to any
//     `https:` or `localhost` URL. When present it decides alone:
//     `same-origin` (our own page) and `none` (the address bar, a bookmark)
//     pass; `cross-site` and `same-site` (another port of this machine is
//     "same site") are refused, and so is any other value.
//   - Without it, `Origin`, which browsers send on every non-GET request:
//     it must name the host and port of the `Host` header. `null` and an
//     unparsable value are refused.
//   - Neither header: the request passes. That is curl, the Sense HAT
//     daemons, the deploy scripts — and a GET from a browser too old to send
//     `Sec-Fetch-Site`.
//
// Measured on the app's own page (Chromium 156, 2026-12-26): its GETs carry
// `Sec-Fetch-Site: same-origin`, its POSTs that and an `Origin` equal to the
// `Host`; a page load carries `none`. A refusal therefore needs positive
// evidence from the browser; nothing is refused for a header it lacks.
//
// NOT covered: DNS rebinding. A page whose host name is re-pointed at
// 127.0.0.1 is same-origin for the browser, and its `Origin` equals its
// `Host`. Only a list of accepted `Host` names stops that (ROADMAP ›
// Technical debt).
//
// The headers are read from `req.headers`, never from `req.hostname` or
// `req.protocol`, which `trust proxy` makes depend on forwarded headers.
//
// The cross-origin test comes from Aryeh95/Sweep (`82c9a0b`); its rule
// differs (there, `Origin: null` is refused even when `Sec-Fetch-Site` says
// same-origin).

// `Sec-Fetch-Site` values of a request that does not come from another site.
const OWN_FETCH_SITES = new Set(["same-origin", "none"]);

/**
 * An `Origin` header value split into what a `Host` header can be compared
 * with.
 *
 * @param {String} origin an `Origin` header value (`https://localhost:8443`)
 * @returns {Object|null} `{ protocol, host }` — the scheme (`https:`) and the
 *   host and port, lower-cased, default port removed — or null when it is not
 *   an http(s) origin (`null`, garbage, another scheme)
 */
function parseOrigin(origin) {
  let url;
  try {
    url = new URL(origin);
  } catch {
    return null;
  }
  const { protocol, host } = url;
  if (protocol !== "http:" && protocol !== "https:") return null;
  return { protocol, host: host.toLowerCase() };
}

/**
 * The `Host` header in the form `parseOrigin` gives for the same scheme:
 * lower-cased, default port removed.
 *
 * @param {String} host a `Host` header value (`localhost:8443`)
 * @param {String} protocol the scheme of the origin it is compared with (`https:`)
 * @returns {String|null} the normalised host and port, or null when unusable
 */
function normaliseHost(host, protocol) {
  if (typeof host !== "string" || host === "" || /[\s/@\\?#]/.test(host)) return null;
  try {
    return new URL(`${protocol}//${host}`).host.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Whether the browser itself marks this request as coming from another
 * origin than the one it is sent to. Pure: reads `req.headers` only.
 *
 * @param {Object} req Express request (or anything with a `headers` object)
 * @returns {Boolean} true only on positive evidence: a `Sec-Fetch-Site` that
 *   is neither `same-origin` nor `none`, or — when that header is absent — an
 *   `Origin` that does not name the `Host`
 */
function isCrossOriginBrowserRequest(req) {
  const headers = (req && req.headers) || {};
  const fetchSite = headers["sec-fetch-site"];
  if (fetchSite !== undefined) {
    return !(typeof fetchSite === "string" && OWN_FETCH_SITES.has(fetchSite.trim().toLowerCase()));
  }
  const { origin } = headers;
  if (origin === undefined) return false;
  const parsed = typeof origin === "string" ? parseOrigin(origin.trim()) : null;
  if (parsed === null) return true;
  return normaliseHost(headers.host, parsed.protocol) !== parsed.host;
}

/**
 * Build the server's locality test and its two gates.
 *
 * @param {Object} deps
 * @param {Function} deps.socketIsLocal (req) => boolean, true when the socket
 *   peer is loopback
 * @param {Function} deps.logSecurityEvent (peer, method, url) => void, called
 *   for each request `localhostOnly` refuses
 * @returns {Object} `{ isLocalRequest, localhostOnly, debugLocalhostOnly }`:
 *   the locality test (loopback peer AND not from another origin) and the two
 *   Express middlewares that answer 403 when it fails
 */
function createLocalGates({ socketIsLocal, logSecurityEvent }) {
  if (typeof socketIsLocal !== "function" || typeof logSecurityEvent !== "function") {
    throw new TypeError("createLocalGates needs socketIsLocal and logSecurityEvent");
  }

  const isLocalRequest = (req) => socketIsLocal(req) === true && !isCrossOriginBrowserRequest(req);

  const localhostOnly = (req, res, next) => {
    if (!isLocalRequest(req)) {
      // The peer, the method and the path only: an `Origin` value is text the
      // other page chose, and it does not belong in server.log.
      logSecurityEvent(req.socket?.remoteAddress || req.ip, req.method, req.originalUrl);
      return res.status(403).json("Settings can only be modified from the Pi itself.").end();
    }
    return next();
  };

  const debugLocalhostOnly = (req, res, next) => {
    if (!isLocalRequest(req)) {
      return res.status(403).json("Debug endpoint is only accessible from the Pi itself.").end();
    }
    return next();
  };

  return { isLocalRequest, localhostOnly, debugLocalhostOnly };
}

module.exports = { isCrossOriginBrowserRequest, createLocalGates };
