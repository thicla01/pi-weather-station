import PropTypes from "prop-types";
import L from "leaflet";
import {
  createElementObject,
  createTileLayerComponent,
  updateGridLayer,
  withPane,
} from "@react-leaflet/core";

import { frameLoadState } from "~/ui/radarFrameStack";
import { RADAR_TILE_MAX_RETRIES, createTileCooldown } from "~/ui/radarTileCooldown";
import { createTileRevalidator } from "~/ui/radarTileRevalidation";

// One registry for every radar layer on the page: a URL refused for one
// frame layer must not be requested by another (the slot retargeted onto
// the same frame on the next loop pass).
const cooldown = createTileCooldown();

// The radar frame layers currently on the map: playback asks them how far
// the next frame's tiles are (radarFrameLoadState, below). The layers know
// it; React does not.
const layersOnMap = new Set();

// Asks the network again for a tile already on screen (ui/
// radarTileRevalidation.js). Built on first use: the browser APIs are read
// then, not when the module loads.
let loadFreshTile = null;
const freshTileLoader = () => {
  if (!loadFreshTile) {
    loadFreshTile = createTileRevalidator({
      fetch: (url, init) => window.fetch(url, init),
      createObjectURL: (blob) => URL.createObjectURL(blob),
      revokeObjectURL: (url) => URL.revokeObjectURL(url),
      createImage: () => document.createElement("img"),
      createAbortController: typeof AbortController === "function" ? () => new AbortController() : undefined,
      setTimeout: (fn, ms) => window.setTimeout(fn, ms),
      clearTimeout: (id) => window.clearTimeout(id),
    });
  }
  return loadFreshTile;
};

/**
 * Leaflet TileLayer for radar frames (RainViewer, LibreWXR) whose tiles honour the
 * shared cooldown (ui/radarTileCooldown.js): a tile URL that failed is not
 * requested again until its hold ends, and a failed tile is retried once
 * the hold ends rather than after a short fixed delay. Leaflet itself does
 * not re-request a failed tile it still holds; it re-creates one only after
 * pruning it (a pan out of the keepBuffer and back, a zoom), which this
 * layer's createTile then holds too.
 */
const CooldownTileLayer = L.TileLayer.extend({
  initialize(url, options) {
    L.TileLayer.prototype.initialize.call(this, url, options);
    this.on("tileerror", this._holdAndRetry, this);
  },

  onAdd(map) {
    layersOnMap.add(this);
    return L.TileLayer.prototype.onAdd.call(this, map);
  },

  onRemove(map) {
    layersOnMap.delete(this);
    return L.TileLayer.prototype.onRemove.call(this, map);
  },

  // How far this layer's tiles are, for playback (rule and wording:
  // frameLoadState in ui/radarFrameStack.js). Reads Leaflet's own records:
  // `_tileZoom` is undefined while the layer draws nothing at the map's
  // zoom, a tile is `current` while it belongs to the view, and `loaded`
  // holds the time it finished, failures included. A tile the cooldown
  // holds back has no src yet (createTile, below).
  frameLoadState(now) {
    const tiles = [];
    Object.keys(this._tiles || {}).forEach((key) => {
      const tile = this._tiles[key];
      if (!tile.current) return;
      tiles.push({ loadedAt: tile.loaded || null, requested: Boolean(tile.el.getAttribute("src")) });
    });
    return frameLoadState({
      onMap: Boolean(this._map),
      drawn: this._tileZoom !== undefined,
      tiles,
      now,
    });
  },

  // Leaflet 1.9.4's TileLayer#createTile (this layer sets no crossOrigin
  // or referrerPolicy), except that a URL still on hold gets its src only
  // when the hold ends. The timer is not tied to the layer: it does
  // nothing once the tile has left the document (layer removed, tile
  // pruned, slot retargeted) or already has a src.
  createTile(coords, done) {
    const tile = document.createElement("img");
    L.DomEvent.on(tile, "load", L.Util.bind(this._tileOnLoad, this, done, tile));
    L.DomEvent.on(tile, "error", L.Util.bind(this._tileOnError, this, done, tile));
    tile.alt = "";
    const url = this.getTileUrl(coords);
    const wait = cooldown.remaining(url);
    if (wait > 0) {
      setTimeout(() => {
        if (tile.isConnected && !tile.getAttribute("src")) tile.src = url;
      }, wait);
    } else {
      tile.src = url;
    }
    return tile;
  },

  // Puts the failed URL on hold and retries the same tile, with the exact
  // URL that failed, when the hold ends (rebuilding it with getTileUrl
  // would use the layer's current zoom). Same detached / retargeted guard
  // as above: a removed tile gets an empty-image src from Leaflet.
  _holdAndRetry({ tile }) {
    const url = tile.getAttribute("src");
    if (!url) return;
    cooldown.markFailed(url);
    const attempt = Number(tile.dataset.retries || 0);
    if (attempt >= RADAR_TILE_MAX_RETRIES) return;
    tile.dataset.retries = String(attempt + 1);
    setTimeout(() => {
      if (tile.isConnected && tile.getAttribute("src") === url) tile.src = url;
    }, cooldown.remaining(url));
  },

  // Asks the network again for every tile the layer shows and puts each
  // answer in the place of the tile it has, without a blank: the new image
  // is loaded and decoded outside the document, then swapped in with the
  // old element's class and inline style (position, size, opacity; Leaflet
  // never reads a tile's position back). The old element is replaced,
  // not given a new src: Leaflet's load handler on it would run
  // _tileReady again, which fades the tile in from 0 (a blink of the whole
  // radar) and fires `tileload` / `load`. The new element carries no
  // handler; Leaflet prunes it like any tile (it only needs `tile.el`).
  // A tile that is still loading, has failed, or left the layer while its
  // answer was on the way (pruned, zoom, another url) is left alone, and so
  // is one whose revalidation fails: the layer keeps what it shows. The
  // tile's real URL is kept in `data-radar-url`, since a swapped-in
  // element's src is a revoked object URL.
  revalidateTiles() {
    if (!this._map) return;
    const load = freshTileLoader();
    Object.keys(this._tiles).forEach((key) => {
      const { el } = this._tiles[key];
      const url = el.dataset.radarUrl || el.getAttribute("src");
      if (!url || !/^https?:/.test(url) || !el.complete || !el.naturalWidth) return;
      load(url).then((fresh) => {
        const tile = this._tiles[key];
        if (!fresh || !tile || tile.el !== el || !el.parentNode) return;
        fresh.alt = "";
        fresh.className = el.className;
        fresh.style.cssText = el.style.cssText;
        fresh.dataset.radarUrl = url;
        el.parentNode.replaceChild(fresh, el);
        tile.el = fresh;
      });
    });
  },
});

/**
 * How far the tiles of a radar frame are on the map, for playback: the
 * state of the layer whose tile URL template is `url`, and how many radar
 * frame layers the map holds. Read from the layers themselves, at the
 * moment of the call. Call it from a timer or an event handler, never
 * during render.
 *
 * @param {?string} url - Tile URL template of the frame (the layer's `url` prop).
 * @param {number} now - Current time in ms (`Date.now()`, Leaflet's clock for tile load times).
 * @returns {{nextFrame: "ready"|"loading"|"absent", layersOnMap: number}} The frame's state ("absent":
 *   no layer on the map shows it) and the number of radar frame layers on the map.
 */
export function radarFrameLoadState(url, now) {
  let nextFrame = "absent";
  layersOnMap.forEach((layer) => {
    if (nextFrame === "absent" && layer._url === url) nextFrame = layer.frameLoadState(now);
  });
  return { nextFrame, layersOnMap: layersOnMap.size };
}

/**
 * Creates the Leaflet layer for a RadarTileLayer element (react-leaflet's
 * own TileLayer factory, with the cooldown-aware class).
 *
 * @param {object} props - Component props: `url` plus Leaflet TileLayer options.
 * @param {string} props.url - Tile URL template of the frame.
 * @param {object} context - react-leaflet context (map, pane).
 * @returns {object} The react-leaflet element object wrapping the layer.
 */
function createRadarTileLayer({ url, ...options }, context) {
  const layer = new CooldownTileLayer(url, withPane(options, context));
  return createElementObject(layer, context);
}

/**
 * Applies prop changes to the live layer, like react-leaflet's TileLayer:
 * opacity / zIndex through updateGridLayer, and a new `url` through
 * setUrl (a frame slot retargeted onto another frame). A `revalidate`
 * prop that takes a new value has the layer ask the network again for the
 * tiles it shows (CooldownTileLayer#revalidateTiles); a layer created with
 * the prop already set does nothing, its tiles have just been requested.
 *
 * @param {object} layer - The CooldownTileLayer instance.
 * @param {object} props - Current props.
 * @param {object} prevProps - Previous props.
 * @returns {void}
 */
function updateRadarTileLayer(layer, props, prevProps) {
  updateGridLayer(layer, props, prevProps);
  if (props.url != null && props.url !== prevProps.url) {
    layer.setUrl(props.url);
  }
  if (props.revalidate != null && props.revalidate !== prevProps.revalidate) {
    layer.revalidateTiles();
  }
}

/**
 * Radar frame layer (RainViewer or LibreWXR): react-leaflet's `TileLayer`
 * with the shared tile cooldown, so a refused tile is not requested again
 * while RainViewer's per-IP rate limit is still saturated. Takes the same props
 * as react-leaflet's TileLayer; the ones WeatherMap passes are declared
 * below. `eventHandlers` is handled by react-leaflet's layer hook
 * (createTileLayerComponent → createLayerHook → useEventHandlers), as on
 * its own TileLayer: it `on()`s the map of Leaflet events in an effect
 * that runs before the one adding the layer to the map, so a layer
 * mounted with handlers can't miss its first tile events, and `off()`s
 * them when the object changes or the layer unmounts (pass a memoised
 * object, or every render re-binds them).
 *
 * @param {object} props - Component props.
 * @param {string} props.url - Tile URL template of the frame.
 * @param {number} [props.opacity] - Layer opacity (0 hides a preloaded frame).
 * @param {string} [props.revalidate] - When it takes a new value, the layer
 *   asks the network again for the tiles it shows and swaps the answers in
 *   place, without a blank (LibreWXR only: WeatherMap sets it to the
 *   frame's path once the cached copies of a just-published frame have
 *   expired, see `frameRecheckDelayMs` in ui/radarSources.js).
 * @param {{[event: string]: (e: object) => void}} [props.eventHandlers] - Leaflet layer
 *   events to listen to, by name (WeatherMap's refresh hold passes
 *   `loading` / `load` / `tileload` / `tileerror` / `tileunload` /
 *   `tileabort` to the layer of the frame it is waiting for).
 * @returns {null} Renders nothing; the layer lives in the Leaflet map.
 */
const RadarTileLayer = createTileLayerComponent(createRadarTileLayer, updateRadarTileLayer);

RadarTileLayer.propTypes = {
  url: PropTypes.string.isRequired,
  opacity: PropTypes.number,
  revalidate: PropTypes.string,
  eventHandlers: PropTypes.objectOf(PropTypes.func),
  attribution: PropTypes.string,
  tileSize: PropTypes.number,
  zoomOffset: PropTypes.number,
  maxNativeZoom: PropTypes.number,
  maxZoom: PropTypes.number,
  updateWhenIdle: PropTypes.bool,
  updateWhenZooming: PropTypes.bool,
  keepBuffer: PropTypes.number,
};

export default RadarTileLayer;
