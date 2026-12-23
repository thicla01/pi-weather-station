// Radar tile revalidation — asks the network again for a tile the page
// already shows, and hands back an image ready to take its place.
//
// Why: LibreWXR gives a forecast frame and, once its time is observed, the
// past frame the same tile URLs, cached 300 s by its CDN and by browsers. A
// tile loaded right after a frame turned "past" can be the forecast's copy
// (ui/radarSources.js FRAME_RECHECK_DELAYS_MS, docs/librewxr-radar.md). Once
// those copies have expired, WeatherMap has the frame's layer revalidate its
// tiles (RadarTileLayer#revalidateTiles), which goes through here.
//
// Why a fetch and not a new <img> with the same URL: a browser may hand an
// image element a copy it already holds for the document without asking the
// network, expired or not. `fetch` with `cache: "no-cache"` always asks.
// (The browser's own copy, stored for an image request, would not answer a
// cross-origin one anyway: LibreWXR answers `vary: Origin`, and its CDN
// keeps the two kinds of answer apart, so this is a full request.)
// The answer comes back as a blob, shown through an object URL that is
// revoked as soon as the image has loaded (the element keeps its picture).
//
// The URL is requested exactly as given: NO cache-busting parameter. One
// would defeat the CDN of a volunteer-run instance, and is not needed once
// the cached copies have expired. test/radarTileRevalidation.test.js pins it.
//
// MODULE FORMAT: CommonJS on purpose, like ui/radarTileCooldown.js, so the
// test runs the real module under `node --test`. Every browser API is
// injected.

/** Time allowed for one tile's revalidation request. */
const RADAR_TILE_REVALIDATE_TIMEOUT_MS = 15_000;

/**
 * Builds the function that revalidates one tile.
 *
 * @param {object} io - The browser APIs it uses.
 * @param {function(string, object): Promise<{ok: boolean, blob: function(): Promise<object>}>} io.fetch - `window.fetch`.
 * @param {function(object): string} io.createObjectURL - `URL.createObjectURL`.
 * @param {function(string): void} io.revokeObjectURL - `URL.revokeObjectURL`.
 * @param {function(): {src: string, decode: function(): Promise<void>}} io.createImage - Makes an `<img>` element (not in the document).
 * @param {function(): {signal: object, abort: function(): void}} [io.createAbortController] - Makes an AbortController; without it the request has no time limit.
 * @param {function(function(): void, number): unknown} [io.setTimeout] - Timer for the time limit.
 * @param {function(unknown): void} [io.clearTimeout] - Its cancellation.
 * @param {number} [io.timeoutMs] - The time limit.
 * @returns {function(string): Promise<?object>} `loadFreshTile(url)`: resolves with a decoded image element showing what the network now serves at `url`, or null on any failure (the caller then keeps the tile it has). Never rejects.
 */
function createTileRevalidator({
  fetch,
  createObjectURL,
  revokeObjectURL,
  createImage,
  createAbortController,
  setTimeout: startTimer,
  clearTimeout: stopTimer,
  timeoutMs = RADAR_TILE_REVALIDATE_TIMEOUT_MS,
}) {
  return function loadFreshTile(url) {
    const controller = createAbortController ? createAbortController() : null;
    const timer = controller && startTimer ? startTimer(() => controller.abort(), timeoutMs) : null;
    const done = () => {
      if (timer != null && stopTimer) stopTimer(timer);
    };
    let objectUrl = null;
    return Promise.resolve()
      .then(() => fetch(url, {
        // Always ask the network (see the header); never send cookies to
        // the tile host; a cross-origin read, which LibreWXR allows
        // (`access-control-allow-origin: *`).
        cache: "no-cache",
        credentials: "omit",
        mode: "cors",
        signal: controller ? controller.signal : undefined,
      }))
      .then((response) => {
        if (!response || !response.ok) throw new Error("tile revalidation refused");
        return response.blob();
      })
      .then((blob) => {
        objectUrl = createObjectURL(blob);
        const image = createImage();
        image.src = objectUrl;
        return image.decode().then(() => image);
      })
      .then(
        (image) => {
          done();
          revokeObjectURL(objectUrl);
          return image;
        },
        () => {
          done();
          if (objectUrl != null) revokeObjectURL(objectUrl);
          return null;
        },
      );
  };
}

module.exports = {
  RADAR_TILE_REVALIDATE_TIMEOUT_MS,
  createTileRevalidator,
};
