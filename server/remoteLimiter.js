// Rate limit for REMOTE peers on the routes the read limiters never covered.
//
// `apiLimiter` and `tileLimiter` (server/index.js) sit in front of the read
// `/api/*` endpoints. Two groups of routes had no limiter at all:
//
//   • `GET /settings` and `GET /api/cert.pem`, which answer remote clients
//     and read a file on every request;
//   • every route behind a locality gate (`localhostOnly`,
//     `debugLocalhostOnly`). A remote request never reaches their handlers,
//     but `localhostOnly` writes a `server.log` line for each one it refuses,
//     so nothing bounded what a remote client could make the Pi log.
//
// server/index.js builds two limiters from the options below, one per group,
// and puts the second BEFORE the gate in each route's argument list (behind
// the gate it would never see a remote request).
//
// Two instances, so two counters: a remote page posts its map position to the
// localhost-only `/api/kiosk-location` after every move and swallows the 403.
// With one shared counter, a minute of panning would have used up what the
// page's next `GET /settings` needs to start.
//
// A local request is never counted. The kiosk's page needs `GET /settings` to
// start, and its own writes (brightness, map position, settings) must not
// compete with anything: on the Pi every local process shares one socket
// peer, `127.0.0.1`. "Local" is the server's locality test, `isLocalRequest`
// (server/localGate.js): since 2026-12 a request that a browser marks as
// coming from another site is not local even from that peer, so it is counted
// here like a remote one — its refusals at the gates are log lines too.

const { socketPeerKeyGenerator } = require("./rateLimitKey");

const REMOTE_LIMIT_WINDOW_MS = 60 * 1000;
// The two reads: as many as apiLimiter allows on the other reads. A page asks
// for GET /settings several times while it starts (the starting coordinates,
// then each API key through its own getter), so this is some twenty page
// loads a minute from one address.
const REMOTE_READ_LIMIT_MAX = 120;
// The gates: every request counted here is refused, and each refusal is a log
// line, so the lower figure.
const GATE_LIMIT_MAX = 60;

/**
 * Options for an express-rate-limit instance that counts remote peers only:
 * `max` requests a minute per socket peer, local requests passed through
 * uncounted.
 *
 * Returns options, not a limiter, so that server/index.js makes the
 * `rateLimit(...)` call itself, next to `apiLimiter` and `tileLimiter`, and
 * so that a test can build the same limiter around a locality test of its own
 * (every request of a test arrives from loopback).
 *
 * @param {Function} isLocal (req) => boolean, the server's locality test:
 *   `isLocalRequest` of server/localGate.js. It must read the socket peer,
 *   never `req.ip` (see `socketIsLocal` in server/index.js), and it is the
 *   test the gates themselves ask, so the limiter counts what they refuse.
 * @param {Number} max requests a remote peer may make in a minute:
 *   REMOTE_READ_LIMIT_MAX or GATE_LIMIT_MAX
 * @returns {Object} options for `rateLimit()`
 */
function remoteLimiterOptions(isLocal, max) {
  if (typeof isLocal !== "function") {
    throw new TypeError("remoteLimiterOptions needs the server's locality test");
  }
  if (!Number.isInteger(max) || max < 1) {
    throw new TypeError("remoteLimiterOptions needs the limit as a positive integer");
  }
  return {
    windowMs: REMOTE_LIMIT_WINDOW_MS,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: socketPeerKeyGenerator,
    // Exempt only on a plain `true`: any other answer of the locality test
    // leaves the request counted.
    skip: (req) => isLocal(req) === true,
    message: "Too many requests",
  };
}

module.exports = { remoteLimiterOptions, REMOTE_LIMIT_WINDOW_MS, REMOTE_READ_LIMIT_MAX, GATE_LIMIT_MAX };
