// Place-name lookup (the reverse geocode of the map's position): which
// failures are asked again, and when.
//
// AppContext asks `/api/reverse-geocode` once per place: at boot, then on a
// change of position or of API key. Until 2026-11 a failed request ended
// there. The hero fell back to raw coordinates and stayed on them until the
// next change of place or the next page load. Seen on the fleet on
// 2026-11-29: ten kiosks relaunched within 5 s, several of them on the same
// LocationIQ key (on the free plan a key gets 2 requests a second, however
// many kiosks use it). Two were answered 429 `Rate Limited Second` and
// showed `45.50884, -73.58781` instead of their city until they were
// relaunched again.
//
// The rules:
//
//   1. A failure that asking again can fix is asked again: no answer at all
//      (network error, timeout), a 429, a 5xx. Any other 4xx is not: the
//      request or the key was refused, and the same request would get the
//      same answer.
//
//   2. Every wait is drawn at random between its base and three times its
//      base (PLACE_RETRY_JITTER). The draw matters more than the length:
//      kiosks that fail in the same second must not ask again in the same
//      second. The first window, 3 to 9 s, is 6 s wide: even ten kiosks on
//      one key, spread over it, stay under 2 requests a second on average.
//
//   3. The bases grow: 3 s, 10 s, 30 s, 2 min, 5 min, then
//      PLACE_STEADY_RETRY_BASE_MS (15 min) for as long as the lookup keeps
//      failing. It never gives up, on purpose: nothing else asks for the
//      name again (no poller behind it, unlike the sun times), so a failure
//      that outlasted a fixed number of tries would leave the coordinates on
//      screen until someone relaunched the kiosk, which is the fault this
//      module fixes. The cost: about 48 requests a day from a kiosk whose
//      lookup fails all day.
//
//   4. A `Retry-After` from the server can only lengthen a wait. The proxy
//      sends one with LocationIQ's 429 (1 s, 60 s or 1 h, by the limit that
//      was hit), and so does the server's own rate limiter.
//
// `startPlaceLookup` holds that state machine with its I/O injected (the
// request, the two callbacks, the random draw, the timers), so
// test/placeLookup.test.js runs every path without React or a network.
// AppContext's reverse-geo effect is the thin React side.
//
// MODULE FORMAT: CommonJS on purpose, like ui/sunTimes.js, so the test runs
// the real code. Webpack imports it into the ESM client.

/** Base waits before the 1st to the 5th retry of a failed lookup. */
const PLACE_RETRY_BASE_DELAYS_MS = Object.freeze([3_000, 10_000, 30_000, 2 * 60_000, 5 * 60_000]);

/**
 * Base wait before every retry after those, for as long as the lookup keeps
 * failing (rule 3). The one constant to change to slow that tail down.
 */
const PLACE_STEADY_RETRY_BASE_MS = 15 * 60_000;

/**
 * Width of the random part of a wait, in bases: a wait is drawn in
 * [base, base × (1 + PLACE_RETRY_JITTER)).
 */
const PLACE_RETRY_JITTER = 2;

/** Longest wait a `Retry-After` header can ask for; a longer one is cut to it. */
const MAX_RETRY_AFTER_MS = 60 * 60_000;

/**
 * Whether asking again can fix a failed lookup (rule 1).
 *
 * @param {unknown} err - What the request rejected with (an axios error in the app).
 * @returns {boolean} True for a failure without an HTTP status (network
 *   error, timeout), a 429 or a 5xx; false for any other status.
 */
function isRetryableLookupError(err) {
  const status = err && err.response ? err.response.status : undefined;
  if (typeof status !== "number") return true;
  return status === 429 || (status >= 500 && status <= 599);
}

/**
 * The wait a failed answer's `Retry-After` header asks for (rule 4).
 *
 * @param {unknown} err - What the request rejected with.
 * @returns {?number} Milliseconds, at most MAX_RETRY_AFTER_MS; null when the
 *   answer has no such header or it is not a whole number of seconds (the
 *   HTTP-date form is not read).
 */
function retryAfterMs(err) {
  const headers = err && err.response ? err.response.headers : null;
  if (!headers) return null;
  // axios hands headers over as an AxiosHeaders object (case-insensitive
  // `get`); a plain object with lower-case names works too.
  const raw = typeof headers.get === "function" ? headers.get("retry-after") : headers["retry-after"];
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const text = String(raw).trim();
  if (!/^\d{1,9}$/.test(text)) return null;
  return Math.min(Number(text) * 1000, MAX_RETRY_AFTER_MS);
}

/**
 * Base wait before the next retry (rule 3).
 *
 * @param {number} failedTries - Failed tries so far in this lookup, the one
 *   that just failed not counted (0 after the first failure).
 * @returns {number} Milliseconds.
 */
function placeRetryBaseMs(failedTries) {
  return failedTries < PLACE_RETRY_BASE_DELAYS_MS.length
    ? PLACE_RETRY_BASE_DELAYS_MS[failedTries]
    : PLACE_STEADY_RETRY_BASE_MS;
}

/**
 * Wait before the next retry: the base, or the server's `Retry-After` when
 * that is longer, plus a random part of up to PLACE_RETRY_JITTER bases
 * (rules 2 and 4). Never shorter than the base.
 *
 * @param {number} failedTries - Failed tries so far, the one that just
 *   failed not counted.
 * @param {number} draw - A random number in [0, 1).
 * @param {?number} [retryAfter] - The server's `Retry-After` in milliseconds.
 * @returns {number} Milliseconds, a whole number.
 */
function placeRetryDelayMs(failedTries, draw, retryAfter = null) {
  const base = placeRetryBaseMs(failedTries);
  const floor = Math.max(base, retryAfter || 0);
  return Math.round(floor + PLACE_RETRY_JITTER * base * draw);
}

/**
 * Look a place's name up, and keep asking after a failure worth retrying
 * until an answer arrives or the lookup is stopped.
 *
 * @param {object} io - Injected I/O.
 * @param {() => Promise<unknown>} io.lookup - The request; called once per try.
 *   Resolves with the answer, rejects with the failure (an axios error in
 *   the app, whose `response` carries the status and the headers).
 * @param {(result: unknown) => void} io.onResult - Called once, with the answer of
 *   the first try that succeeds. The lookup is then over.
 * @param {(err: unknown) => void} io.onFailure - Called with each failure, a
 *   retried one included, so the caller can show its fallback while waiting.
 * @param {() => number} [io.random] - Random draw in [0, 1) (`Math.random`).
 * @param {(fn: () => void, ms: number) => unknown} [io.setTimer] - `setTimeout`.
 * @param {(id: unknown) => void} [io.clearTimer] - `clearTimeout`.
 * @returns {() => void} Stops the lookup: cancels the pending retry and makes
 *   a late answer, good or bad, harmless. An effect returns it as its cleanup.
 */
function startPlaceLookup({
  lookup,
  onResult,
  onFailure,
  random = Math.random,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}) {
  let stopped = false;
  let retry = null;     // pending retry timer
  let failedTries = 0;  // failures so far in this lookup

  const ask = () => {
    retry = null;
    lookup().then(
      (result) => {
        if (!stopped) onResult(result);
      },
      (err) => {
        if (stopped) return;
        onFailure(err);
        if (!isRetryableLookupError(err)) return;
        const delay = placeRetryDelayMs(failedTries, random(), retryAfterMs(err));
        failedTries += 1;
        retry = setTimer(ask, delay);
      },
    );
  };

  ask();
  return () => {
    stopped = true;
    clearTimer(retry);
    retry = null;
  };
}

module.exports = {
  PLACE_RETRY_BASE_DELAYS_MS,
  PLACE_STEADY_RETRY_BASE_MS,
  PLACE_RETRY_JITTER,
  MAX_RETRY_AFTER_MS,
  isRetryableLookupError,
  retryAfterMs,
  placeRetryBaseMs,
  placeRetryDelayMs,
  startPlaceLookup,
};
