import React, {
  useEffect,
  useLayoutEffect,
  useContext,
  useState,
  useCallback,
  useMemo,
  useRef,
} from "react";
import {
  MapContainer,
  TileLayer,
  WMSTileLayer,
  AttributionControl,
  ZoomControl,
  Marker,
  Circle,
  CircleMarker,
  Polyline,
  GeoJSON,
  Popup,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
// Bundle Leaflet's stylesheet via webpack instead of the CDN <link>
// that index.html used to carry. The CDN <link> + <script> were
// failing SRI checks after unpkg shipped a re-encoded build whose
// SHA-256 no longer matched the pinned hash; the <script> was also
// dead weight since react-leaflet pulls its Leaflet JS from the npm
// package above. Importing the CSS here ties stylesheet loading to
// the component that actually needs it.
import "leaflet/dist/leaflet.css";
// Default marker icons — bundle them via webpack and re-point
// L.Icon.Default so `<Marker>` without an explicit `icon` prop
// renders correctly. Leaflet's defaults assume the images live
// next to leaflet.js at runtime, which isn't the case when
// react-leaflet pulls leaflet from the npm bundle. Without this
// remap the marker fetches resolve to the site root and 404.
import markerIconUrl from "leaflet/dist/images/marker-icon.png";
import markerIcon2xUrl from "leaflet/dist/images/marker-icon-2x.png";
import markerShadowUrl from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIconUrl,
  iconRetinaUrl: markerIcon2xUrl,
  shadowUrl: markerShadowUrl,
});
import PropTypes from "prop-types";
import {
  AppActionsContext,
  SystemContext,
  PiLayoutContext,
  LocationContext,
  UiPrefsContext,
  AlertsContext,
  RadarStateContext,
} from "~/AppContext";
import useEligibleGovAlerts from "~/hooks/useEligibleGovAlerts";
import SourceBadge from "~/components/ambient/SourceBadge";
import SeverityChip from "~/components/ambient/SeverityChip";
import { useTimeOfDay } from "~/ui/hybrid";
import { isPiMaxView, piShellVariant } from "~/ui/piLayout";
import { overlayPresentation, popupAutoPanPadding, railOffsetFor } from "~/ui/piShellGeometry";
import {
  NO_SLOTS,
  RADAR_HOLD_DEADLINE_MS,
  RADAR_HOLD_SETTLE_MS,
  RADAR_PRELOAD_REACH,
  RADAR_STEP_POLL_MS,
  assignSlots,
  framesToMount,
  keepsRadarHold,
  onlyMountedPath,
  paceNextStep,
  playbackStepAdvances,
  shouldHoldRadarFrame,
  withHeldFrame,
} from "~/ui/radarFrameStack";
import {
  ANALYZER_RADAR_SOURCE,
  frameIndexSource,
  frameIndexUrl,
  frameRecheckDelayMs,
  frameSourceLabel,
  framesFromIndex,
  isFrameRadarSource,
  newestPastFrameMs,
  snowSchemeFromIndex,
} from "~/ui/radarSources";
import {
  afterRadarIndexFailure,
  afterRadarIndexRead,
  isRadarFallbackActive,
  radarFallbackFor,
  radarFallbackRetryMs,
  radarFallbackSourceFor,
  sameRadarFallback,
} from "~/ui/radarFallback";
import { chipProductType } from "~/ui/alertLogic";
import { alertDisplayTitle } from "~/ui/alertTitle";
import { prefersReducedMotion } from "~/ui/systemPrefs";
import { recenterAnimates } from "~/ui/mapMotion";
import { useTranslation } from "react-i18next";
import debounce from "debounce";
import axios from "axios";
import styles from "./styles.css";
import RadarLegend from "./RadarLegend";
import RadarTimeline from "./RadarTimeline";
import RiskRing from "./RiskRing";
import RingLabels from "./RingLabels";
import MapResizer from "./MapResizer";
import MapInertia from "./MapInertia";
import RadarTileLayer, { radarFrameLoadState } from "./RadarTileLayer";
import RadarFocusControl from "./RadarFocusControl";
import {
  hasVal,
  tierForIntensity,
  buildArrowPath,
  buildSamplingPoints,
  panWithRailOffset,
  KM_PER_UNIT,
  METERS_PER_UNIT,
  RADAR_GEOMETRY,
  DIR_INNER_TO_BEARING,
  DIR_OUTER_TO_BEARING,
  ARROW_COLOR,
  DOT_COLOR_BY_TIER,
  buildAlertPolygonLayers,
  buildRadiusRingOptions,
  pointInGeometry,
} from "./geometry";


/* Shared empty-list default for the alert overlay components below.
 * Module-scope so an omitted prop keeps ONE stable reference across
 * renders — a bare `= []` signature default would allocate a fresh
 * array per render and bust AlertGeometryOverlay's `[govAlerts, …]`
 * memo chain (the same reference-stability contract as the layer-prop
 * memos in the main component). Frozen so nothing can mutate the
 * shared default. */
const NO_ALERTS = Object.freeze([]);

/* Zero rail offset — frozen module constant for the same referential-
 * stability reason as NO_ALERTS above (useRailOffset derives it whenever
 * radar focus mode hides the rail, so the zero case must keep one stable
 * reference across renders). */
const ZERO_RAIL_OFFSET = Object.freeze({ x: 0, y: 0 });

/* No extra props for the survey popup outside the overlay shell: an empty
 * spread leaves Leaflet's own auto-pan padding in place (see
 * `surveyPopupPadding` in the main component). */
const NO_POPUP_PADDING = Object.freeze({});

/* Zoom threshold above which the analysis-zone dashed circles AND
 * the sampling-point dots stop rendering. At z=13 the inner 50 km
 * circle has a pixel radius of ~3700 px (≈ 2.7× the iPad viewport
 * width) so most of it is already off-screen; by z=14 it's ~7460 px
 * (entirely off-screen). Beyond that the SVG element is dead
 * weight in the DOM — invisible but still maintained by the
 * renderer, contributing to the pan-jank observed on macOS Firefox
 * and Safari iPad at high zoom. Hiding them frees the SVG layer
 * and restores smooth panning. */
const RING_HIDE_ZOOM = 13;

// Visual nudge for the nearby-alerts radius ring when it would land exactly
// on a drawn radar analysis ring. This only happens in KM mode at 50 / 100 km
// (the radar rings are 50 / 100 km): the alert radius is always stored in km,
// so its drawn circle coincides pixel-for-pixel with the radar circle and the
// dotted ring hides under it, reading as invisible. In MI mode the radar rings
// are 30 / 60 mi (48.3 / 96.6 km) while the alert ring is still drawn from km
// (50 / 100 km), so they're already ~1.7 / 3.4 km apart and visible — no nudge.
// Display-only: the survey *query* radius (alertRadiusKm) is unchanged; only
// the drawn circle is pushed a few km outward (matching the mi-mode offset) so
// it stays legible. The ring is a round proxy for the radius, never a precise
// instrument, so a ~3 km visual offset on a 50 km circle is immaterial.
const ALERT_RING_OVERLAP_EPS_M = 500;   // treat as "on top of" a radar ring within 0.5 km
const ALERT_RING_NUDGE_M = 3000;        // push 3 km outward, just past the radar ring

// Paint order for the nearby-alerts survey polygons, keyed by display tier.
// Leaflet paints later-inserted vector layers ON TOP, and the survey routinely
// contains overlapping — or identical — NWS geometries (a Flood Warning nested
// in a Flood Watch + Advisory; or two zone-based alerts sharing one county
// polygon). The incoming list is sorted worst-first, so a naive map() inserts
// the most severe FIRST (bottom) and the least severe LAST (top) — the yellow
// Advisory then buries the red Warning, and a shared zone reads yellow even
// though a Warning covers it. Rendering in ASCENDING severity puts the worst
// tier last so it paints on top. See issue #252.
const TIER_PAINT_ORDER = { yellow: 0, orange: 1, red: 2 };

// Framing of the alert the user picked (AlertGeometryOverlay's fitBounds):
// the margin kept around the polygon on every side, in CSS pixels, and the
// deepest zoom the framing may reach.
const ALERT_FIT_PADDING = Object.freeze([40, 40]);
const ALERT_FIT_MAX_ZOOM = 11;

/**
 * Build the custom DivIcon used for the user's location marker. v2.14.64
 * replaces Leaflet's default blue teardrop pin — that bright blue
 * stood out against every palette (especially nightRed where it
 * looked alien) and was hard to see on the 7" kiosk at glance
 * distance. The target-style marker (outer ring + filled centre dot)
 * picks up `--c-accent` from the active palette via CSS variables, so
 * it auto-tints with day / dusk / night / nightRed without per-palette
 * overrides. Sized at 22 × 22 with the anchor centred so the dot sits
 * exactly on the selected coordinates.
 *
 * @returns {import("leaflet").DivIcon} Leaflet DivIcon ready for `<Marker icon={…}>`
 */
function buildLocationMarkerIcon() {
  return L.divIcon({
    className: "weather-station-target",
    html:
      '<div class="weather-station-target__ring">' +
      '<div class="weather-station-target__dot"></div>' +
      '</div>',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}
const LOCATION_MARKER_ICON = buildLocationMarkerIcon();


// Mapbox basemaps served via the server proxy (keeps the API key off the client).
// Every style the Settings panel offers (streets-v12, light-v10/11,
// dark-v10/11), like the proxy's other allowed styles (navigation-day-v1, the
// custom-light Studio style), draws on the Mapbox Streets tileset, i.e.
// OpenStreetMap data, and Mapbox's attribution terms require "© OpenStreetMap"
// next to "© Mapbox"
// (docs.mapbox.com/help/dive-deeper/attribution). Plain text on purpose: a new
// link would be one more one-way trap on the chrome-less kiosk (QR-only rule,
// test/kioskExternalLinks.test.js); test/mapAttribution.test.js locks the
// credits in.
const MAPBOX_ATTRIBUTION = '© <a href="https://www.mapbox.com/feedback/">Mapbox</a>, © OpenStreetMap';

/**
 * Tile URL template of one RainViewer frame: 512 px tiles, colour scheme
 * 2 ("Universal Blue", the only one RainViewer serves since 2026-10),
 * smoothed, with snow (and mixed precipitation) in its own colours. The
 * server's radar analyzer requests the same scheme with snow in the rain
 * colours (`1_0`) and decodes the pixels with that palette;
 * test/rainViewerTiles.test.js keeps the two in step.
 *
 * @param {string} path - Frame path from the RainViewer index (e.g. "/v2/radar/<id>").
 * @returns {string} Leaflet tile URL template.
 */
const rainViewerTileUrl = (path) => `https://tilecache.rainviewer.com${path}/512/{z}/{x}/{y}/2/1_1.png`;

/**
 * Tile URL template of one LibreWXR frame (librewxr.net: an open-source
 * server that speaks RainViewer's v2 tile contract; its public instance).
 * Same path shape and size as the RainViewer template above, as WebP
 * (smaller than PNG; RainViewer's free tier is PNG only). Two forms:
 *
 *  - `2/1_0`, when the instance does not offer the snow scheme: scheme 2,
 *    smoothed, with snow in the RAIN colours. Scheme 2 is also named
 *    "Universal Blue" there, but its colours are RainViewer's original
 *    table, in 5 dBZ steps, not the one RainViewer serves today
 *    (rewritten since 2024): the legend takes its swatches from it
 *    (`data-radar-palette`, styles.css), and the server's radar analyzer
 *    never reads these tiles (docs/librewxr-radar.md). Snow is not drawn
 *    in scheme 2's own snow colours: they are a ramp of very pale blues
 *    (`#bfffff` at 10 dBZ to `#3f7fff` at 35) that all but vanish on the
 *    default light basemap (streets-v12) at the radar's 70 % opacity:
 *    once composited they are that map's own water colour. They are the
 *    same on both sources (same value every 5 dBZ from 10 dBZ up); what
 *    differs is how much each one calls snow. On 2026-12-23, with snow
 *    over Montréal, same frame and tile: LibreWXR drew 99.8 % of its
 *    pixels as snow, RainViewer 46 % (24 % as rain, 29 % in its pink
 *    mixed ramp). So LibreWXR's map looked nearly empty, for echoes up
 *    to 40 dBZ.
 *  - `<n>/1_1`, when the instance's index offers "Universal Blue:
 *    Enhanced Snow" as scheme n (`snowSchemeFromIndex`,
 *    ui/radarSources.js): the same rain colours (the two tables are
 *    equal on every rain row), smoothed, with snow in that scheme's
 *    violet ramp, which reads on Streets. The legend then shows a snow
 *    scale (RadarLegend `snowScale`). The maintainer's rule: one
 *    treatment for every basemap (2026-12-23), and the violet ramp as
 *    soon as the instance serves it (2026-12-27).
 *
 * The number is the index's, never a constant: an instance answers a
 * number it does not know with another scheme's colours, no error.
 * The host is fixed: the index's `host` field is not followed.
 * test/radarSources.test.js pins both forms and the layer's geometry.
 *
 * @param {string} path - Frame path from the LibreWXR index (e.g. "/v2/radar/<unix time>").
 * @param {?number} snowScheme - Number of the snow scheme the index offers, or null.
 * @returns {string} Leaflet tile URL template.
 */
const libreWxrTileUrl = (path, snowScheme) => (snowScheme == null
  ? `https://api.librewxr.net${path}/512/{z}/{x}/{y}/2/1_0.webp`
  : `https://api.librewxr.net${path}/512/{z}/{x}/{y}/${snowScheme}/1_1.webp`);

// LibreWXR's credit (its terms of use ask for one, librewxr.net/terms,
// section 3): the name and, since it can't be a link, the address. Plain
// text on purpose, like the OpenStreetMap credit above: a link would be
// one more one-way trap on the chrome-less kiosk
// (test/kioskExternalLinks.test.js). Kept short: on the 7" panel the
// strip shares 490 px with the legend chip, and the terms' own example
// wording ("Weather data via LibreWXR (librewxr.net)") reached it. The
// agencies behind the composite are credited in the Settings panel,
// under the radar source.
const LIBREWXR_ATTRIBUTION = "LibreWXR (librewxr.net)";

/**
 * Handles map click events from inside the MapContainer context
 *
 * @param {object} props
 * @param {(event: import("leaflet").LeafletMouseEvent) => void} props.onClick
 *   fired on every click/tap on the map; receives the Leaflet mouse event
 *   whose `latlng` carries the tapped WGS84 coordinates in decimal degrees
 * @returns {null} renders nothing
 */
const MapClickHandler = ({ onClick }) => {
  useMapEvents({ click: onClick });
  return null;
};

MapClickHandler.propTypes = {
  onClick: PropTypes.func.isRequired,
};


/**
 * Measure how much of the map the overlaying rail (x) and HeroBand (y)
 * cover, on mount, whenever the radar focus-mode flags toggle, and on
 * every window resize. Queries the DOM directly: it reads the rendered
 * `getBoundingClientRect()` of the rail (`.ambientRoot aside`) and of
 * the `[data-ambient-hero]` slot, rather than any CSS variable (the
 * rail width differs between layouts and is bumped to 360 px on wide
 * displays via a media query, so only the rendered rect is reliable).
 * Returns `{x: 0, y: 0}` when nothing overlays the map (radar focus
 * mode, a layout where the rail sits in its own grid column, no
 * ambientRoot).
 *
 * The 1-frame timeout is load-bearing for the initial measurement:
 * WeatherMap mounts inside the rail-bearing layout, so the rail's
 * geometry isn't yet laid out when this effect's first synchronous
 * pass runs. Deferring by a frame lets the browser commit the
 * stylesheet before we measure.
 *
 * Under LayoutPi's overlay shell (LayoutPi passes `shellState`, the state
 * its map follows) nothing above runs: the offset comes from that state
 * alone, `railOffsetFor` in ui/piShellGeometry.js — MID `{x: 310, y: -58}`
 * (rail at the right, the 58 px dock band at the bottom, hence the negative
 * y), MIN zero (MID's in the unreachable fallback form `d1-still`), the
 * four views MID's too (Leaflet stays at its MID pose under a view; the
 * panes move by a CSS `translate`, WeatherMap/styles.css,
 * ui/piShellGeometry.js viewPaneShift).
 * Never measured: the MID x includes the rail's 10 px right gap, which no
 * box's width carries, and a rect read mid-slide is shifted by the
 * transform. The values are frozen and identity-stable per state. The
 * shell decides WHEN the state changes (LayoutPi/useShellTiming.js):
 * opening a view, only once the sheet has slid in.
 *
 * @param {?string} [shellState] Overlay shell only: its map state
 *   (WeatherMap's `shellMapState`); undefined on every other layout
 * @returns {{x: Number, y: Number}} pixels of the map covered by the
 *   rail (x) and the HeroBand (y; a negative y is a band covering the
 *   BOTTOM, the overlay shell's dock) — measured and non-zero on
 *   LayoutDesktop, state-derived under the overlay shell, zero on every
 *   other layout; the
 *   frozen ZERO_RAIL_OFFSET in focus mode
 */
function useRailOffset(shellState) {
  const { desktopRadarMaximized } = useContext(SystemContext);
  const { piRadarMaximized } = useContext(PiLayoutContext);
  const focusActive = desktopRadarMaximized || piRadarMaximized;
  // Overlay shell: null unless LayoutPi passed its map state (LayoutDesktop
  // and LayoutMobile pass nothing, and `piShellVariant()` is the same
  // constant for them).
  const shellOffset = railOffsetFor(shellState, piShellVariant());
  const shellActive = shellOffset !== null;
  const [measured, setMeasured] = useState(ZERO_RAIL_OFFSET);
  useEffect(() => {
    // Overlay shell: the offset is state-derived (returned below); nothing to
    // measure, and no state write that would re-render the map one frame
    // into each recentring pan.
    if (shellActive) {
      return undefined;
    }
    // Focus mode hides HeroBand + rail via display:none — the hook's
    // return value DERIVES to zero below (no state write here:
    // react-hooks/set-state-in-effect), so there is nothing to measure.
    // The flag is in the dep array so leaving focus re-measures.
    if (focusActive) {
      return undefined;
    }
    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      const rail = document.querySelector(".ambientRoot aside");
      const hero = document.querySelector(".ambientRoot [data-ambient-hero]");
      // `data-ambient-hero` is only set in LayoutDesktop, where the map
      // is full-bleed and BOTH the HeroBand (top) and the rail (right
      // edge) OVERLAY the map. On LayoutPi the map sits in its own
      // grid column with the rail in a separate column, so the visible
      // map area is already the full map — no shift needed at all.
      // (LayoutPi's overlay shell, where the rail does overlay the map,
      // never gets here: see the early return above.)
      // Pre-v2.14.68 the horizontal offset was applied on every
      // layout, which pushed the marker to the far left on LayoutPi
      // (rail offset shifted the map centre right when the marker was
      // already in the clear). Gating BOTH axes on `hero` keeps the
      // overlay correction limited to LayoutDesktop where it belongs.
      const railOverlaysMap = !!hero;
      const x = (rail && railOverlaysMap) ? Math.round(rail.getBoundingClientRect().width) : 0;
      const y = hero ? Math.round(hero.getBoundingClientRect().height) : 0;
      setMeasured({ x, y });
    };
    const handle = requestAnimationFrame(measure);
    // Re-measure on viewport size changes — LayoutDesktop bumps rail
    // width from 320 → 360 px at ≥ 1600 px wide via a media query,
    // and the HeroBand's height can shift if its content reflows.
    window.addEventListener("resize", measure);
    return () => {
      cancelled = true;
      cancelAnimationFrame(handle);
      window.removeEventListener("resize", measure);
    };
  }, [focusActive, shellActive]);
  if (shellActive) return shellOffset;
  // Focus mode → a stable zero offset by derivation (frozen module
  // constant). On exit, the last pre-focus measurement is re-exposed for
  // the ~1 frame until the re-measure lands — the rail geometry is
  // unchanged across a focus round-trip in practice.
  return focusActive ? ZERO_RAIL_OFFSET : measured;
}

/**
 * Pans the map to `panToCoords` whenever that prop turns non-null, applying
 * the rail / HeroBand pixel offset so the target ends up at the visual centre
 * of the UNCOVERED map area rather than at the true viewport centre. The pan
 * is animated (`panWithRailOffset` default), except under the OS reduced-motion
 * preference, read when the pan is issued: then it is one step. Immediately calls
 * `setPanToCoords(null)` afterwards, so the prop behaves as a one-shot command
 * rather than as state and the same coordinates can be re-requested later.
 *
 * @param {object} props
 * @param {?{latitude: Number, longitude: Number}} props.panToCoords target
 *   coordinates in decimal degrees (WGS84); null when no pan is pending
 * @param {(coords: ?{latitude: Number, longitude: Number}) => void} props.setPanToCoords
 *   AppContext setter, called with null once the pan has been issued
 * @param {{x: Number, y: Number}} props.railOffset CSS pixels of the map hidden
 *   by the rail (x) and by the HeroBand (y; negative = a band at the bottom,
 *   the overlay shell's dock); `{x: 0, y: 0}` when nothing overlays it
 * @returns {null} renders nothing
 */
const PanHandler = ({ panToCoords, setPanToCoords, railOffset }) => {
  const map = useMap();
  useEffect(() => {
    if (panToCoords) {
      panWithRailOffset(map, [panToCoords.latitude, panToCoords.longitude], railOffset, {
        reducedMotion: prefersReducedMotion(),
      });
      setPanToCoords(null);
    }
  }, [panToCoords, map, setPanToCoords, railOffset]);
  return null;
};

PanHandler.propTypes = {
  panToCoords: PropTypes.object,
  setPanToCoords: PropTypes.func.isRequired,
  railOffset: PropTypes.shape({ x: PropTypes.number, y: PropTypes.number }),
};

/**
 * Re-centres the map whenever `railOffset` changes — collapsing or
 * expanding the rail, or switching layouts, would otherwise leave
 * the marker in the wrong visual position. Pulls the current marker
 * latLng from context and re-applies the offset trick, animated except
 * under the OS reduced-motion preference. Skipped when
 * `markerPosition` isn't yet set (initial load before mapGeo lands).
 *
 * Under LayoutPi's overlay shell the offset changes on every MIN ↔ MID and
 * MID ↔ view switch (state-derived, see useRailOffset), so this is what
 * snaps the marker back to the anchor of the visible map each time (the
 * user's own pan is not kept). The animated pan is Leaflet's default 250 ms
 * on its 1 − (1 − t)² curve; the shell's CSS slides take the same 250 ms on
 * cubic-bezier(0, 0, .5, 1), which approximates that curve to within 3 % of
 * the travel (ui/piShellGeometry.js SHELL_MOTION). For a tap, React 19.3
 * flushes passive effects synchronously at the end of the discrete-event
 * commit, so the pan starts in the frame the shell's classes change.
 * `instant` (reduced motion, and every switch to or from a view) instead
 * pans with `animate: false` from a LAYOUT effect, which runs before paint
 * on every update, so the map moves in the very frame its offset changes
 * (with the attribution and the radar loop: LayoutPi/useShellTiming.js
 * decides that frame); it records the offset first, so the passive effect
 * below then sees no change.
 *
 * @param {object} props
 * @param {{x: Number, y: Number}} props.railOffset CSS pixels of the map hidden
 *   by the rail (x) and by the HeroBand (y; negative = a band at the bottom,
 *   the overlay shell's dock); compared by value, not identity, because
 *   `useRailOffset` returns a fresh object on every measurement
 * @param {?Array<Number>} props.markerPosition current marker position as
 *   `[lat, lon]` in decimal degrees, or null before `mapGeo` has resolved —
 *   in which case no re-centring happens
 * @param {boolean} [props.instant] Overlay shell only: re-centre without
 *   animation, from a layout effect (prefers-reduced-motion, view opens /
 *   closes, and the unreachable fallback form 2); false everywhere else,
 *   which leaves only the animated passive effect. No destructuring
 *   default: `if (!instant)` treats undefined as false
 * @returns {null} renders nothing
 */
const RailOffsetTracker = ({ railOffset, markerPosition, instant }) => {
  const map = useMap();
  const lastOffsetRef = useRef(railOffset);
  // The overlay shell's one-frame path (see JSDoc). Inert unless `instant`.
  useLayoutEffect(() => {
    if (!instant) return;
    const prev = lastOffsetRef.current;
    if (prev && prev.x === railOffset.x && prev.y === railOffset.y) return;
    lastOffsetRef.current = railOffset;
    if (!markerPosition) return;
    panWithRailOffset(map, markerPosition, railOffset, { animate: false });
  }, [instant, railOffset, markerPosition, map]);
  useEffect(() => {
    // useRailOffset returns a fresh object every render even when
    // values haven't changed, so compare by x/y rather than identity.
    // Skip the first run so the initial mount doesn't double-pan —
    // InitialOffsetCentering handles the boot case explicitly.
    const prev = lastOffsetRef.current;
    if (prev && prev.x === railOffset.x && prev.y === railOffset.y) return;
    lastOffsetRef.current = railOffset;
    if (!markerPosition) return;
    panWithRailOffset(map, markerPosition, railOffset, {
      animate: true,
      reducedMotion: prefersReducedMotion(),
    });
  }, [railOffset, markerPosition, map]);
  return null;
};

RailOffsetTracker.propTypes = {
  railOffset: PropTypes.shape({ x: PropTypes.number, y: PropTypes.number }),
  markerPosition: PropTypes.array,
  instant: PropTypes.bool,
};

/**
 * Applies the rail offset on initial mount — MapContainer's `center`
 * prop is read once and never re-applied, so without this effect the
 * marker would stay at viewport-centre (behind the rail) until the
 * user clicks somewhere. Runs once when both map and marker are ready.
 * (Under LayoutPi's overlay shell the MID offset is non-zero, so this
 * runs at boot there too.)
 *
 * @param {object} props
 * @param {{x: Number, y: Number}} props.railOffset CSS pixels of the map hidden
 *   by the rail (x) and by the HeroBand (y; negative = a band at the bottom,
 *   the overlay shell's dock); a zero offset on both axes means there is
 *   nothing to correct and the one-shot pan is skipped entirely
 * @param {?Array<Number>} props.markerPosition marker position as `[lat, lon]`
 *   in decimal degrees; null until `mapGeo` resolves, which defers the pan
 * @returns {null} renders nothing
 */
const InitialOffsetCentering = ({ railOffset, markerPosition }) => {
  const map = useMap();
  const appliedRef = useRef(false);
  useEffect(() => {
    if (appliedRef.current) return;
    if (!markerPosition || !railOffset) return;
    if (!railOffset.x && !railOffset.y) return;
    appliedRef.current = true;
    panWithRailOffset(map, markerPosition, railOffset, { animate: false });
  }, [map, markerPosition, railOffset]);
  return null;
};

InitialOffsetCentering.propTypes = {
  railOffset: PropTypes.shape({ x: PropTypes.number, y: PropTypes.number }),
  markerPosition: PropTypes.array,
};

/**
 * Overlay shell only: the zoom bar stays mounted while a view is open,
 * hidden and inert (`inert` here, `visibility: hidden` from the overlay
 * shell's rule in styles.css keyed on it), so closing the view shows it
 * again in that frame with nothing to mount. Leaflet builds the bar's DOM
 * itself, so the attribute is set by hand, in the commit that changes the
 * chrome: by a subscription to the shell registry's chrome presentation,
 * which LayoutPi's shell timing updates in that commit (ui/shellElements.js;
 * a `hidden` prop would render this component, and the MapContainer around
 * it, at every view switch). The bar is looked up once (a view switch's
 * commit walks no DOM): after the mount, once ZoomControl, an earlier
 * sibling, has added it in its own passive effect, and again only when the
 * bar found is gone. A language change remounts ZoomControl (its key), so
 * the lookup runs again after one (`lang`), and a bar found takes the
 * chrome's `inert` at once: one rebuilt while a view is open stays hidden
 * instead of showing until the view closes. Unmounted (the shell turning
 * off under a mounted LayoutPi, which the compiled LayoutPi never does; or
 * the map going), it gives the bar back without the `inert` it set, as the
 * shell registry does for the chrome React renders (ui/shellElements.js).
 *
 * @param {object} props
 * @param {{viewHidden: function(): boolean, subscribe: function(function(): void): function(): void}} props.shell - LayoutPi's shell registry: whether a view hides the chrome, and the change signal.
 * @param {string} [props.lang] - The UI language, ZoomControl's key: a change rebuilds the bar.
 * @returns {null} renders nothing
 */
const ShellZoomInert = ({ shell, lang }) => {
  const map = useMap();
  const barRef = useRef(null);
  const zoomBar = useCallback(() => {
    if (!barRef.current || !barRef.current.isConnected) {
      barRef.current = map.getContainer().querySelector(".leaflet-control-zoom");
      if (barRef.current) barRef.current.toggleAttribute("inert", shell.viewHidden());
    }
    return barRef.current;
  }, [map, shell]);
  useEffect(() => {
    zoomBar();
  }, [zoomBar, lang]);
  useLayoutEffect(() => {
    const unsubscribe = shell.subscribe(() => {
      const bar = zoomBar();
      if (bar) bar.toggleAttribute("inert", shell.viewHidden());
    });
    return () => {
      unsubscribe();
      if (barRef.current) barRef.current.removeAttribute("inert");
    };
  }, [shell, zoomBar]);
  return null;
};

ShellZoomInert.propTypes = {
  shell: PropTypes.shape({
    viewHidden: PropTypes.func.isRequired,
    subscribe: PropTypes.func.isRequired,
  }).isRequired,
  lang: PropTypes.string,
};

/**
 * Overlay shell only: registers this Leaflet map's
 * bottom-right control corner (the attribution, which slides with the
 * shell) with LayoutPi's shell registry (ui/shellElements.js), once per
 * map, so the shell's timing never looks it up with a DOM query in a
 * switch's commit. Found here, when the map mounts: Leaflet builds its
 * four corners with the map, and the tiles, added in a later passive
 * effect, aren't there yet.
 *
 * @param {object} props
 * @param {function(?Element): (function(): void|undefined)} props.register - The registry's `attributionRef`.
 * @returns {null} renders nothing
 */
const ShellAttributionCorner = ({ register }) => {
  const map = useMap();
  useLayoutEffect(() => register(map.getContainer().querySelector(".leaflet-bottom.leaflet-right")), [map, register]);
  return null;
};

ShellAttributionCorner.propTypes = {
  register: PropTypes.func.isRequired,
};

/**
 * Pushes the current Leaflet zoom up to AppContext on every zoomend event,
 * plus once on mount so the Debug panel doesn't read a stale fallback. The
 * Debug panel reads currentMapZoom from context instead of poking into the
 * Leaflet instance.
 *
 * @param {object} props
 * @param {(zoom: Number) => void} props.onZoomChange receives the Leaflet zoom
 *   level (this MapContainer is capped at `maxZoom` 18) on every `zoomend`
 *   event, plus once on mount
 * @returns {null} renders nothing
 */
const MapZoomTracker = ({ onZoomChange }) => {
  const map = useMapEvents({
    zoomend: () => onZoomChange(map.getZoom()),
  });
  useEffect(() => {
    onZoomChange(map.getZoom());
  }, [map, onZoomChange]);
  return null;
};

MapZoomTracker.propTypes = {
  onZoomChange: PropTypes.func.isRequired,
};

/**
 * Live preview for the Settings → Default Map Zoom slider. When the user
 * moves the slider, AppContext sets zoomToLevel; this handler picks it up
 * and calls map.setZoom, then resets zoomToLevel to null. Without this,
 * the slider would only take effect on next page load — confusing UX.
 *
 * @param {object} props
 * @param {?Number} props.zoomToLevel target Leaflet zoom level (this
 *   MapContainer is capped at `maxZoom` 18), or null when idle — `undefined`
 *   is treated as idle too
 * @param {(level: ?Number) => void} props.setZoomToLevel AppContext setter,
 *   called with null right after the zoom has been applied
 * @returns {null} renders nothing
 */
const ZoomLevelHandler = ({ zoomToLevel, setZoomToLevel }) => {
  const map = useMap();
  useEffect(() => {
    if (zoomToLevel !== null && zoomToLevel !== undefined) {
      map.setZoom(zoomToLevel);
      setZoomToLevel(null);
    }
  }, [zoomToLevel, map, setZoomToLevel]);
  return null;
};

ZoomLevelHandler.propTypes = {
  zoomToLevel: PropTypes.number,
  setZoomToLevel: PropTypes.func.isRequired,
};

/**
 * Monkey-patches `zoomIn` / `zoomOut` on a Leaflet map instance so they
 * `setZoomAround` the non-rail visual centre while `offsetRef.current` holds a
 * non-zero offset, and fall through to Leaflet's own methods otherwise.
 * Writing to the imperative Leaflet handle (an external system, not React
 * state) is the whole point, so it lives here, outside any component: the
 * React Compiler (and react-hooks/immutability) reject a write to a value a
 * hook returned, and this keeps ZoomAnchorOffset compiled.
 *
 * @param {L.Map} map the map to patch
 * @param {{current: ?{x: Number, y: Number}}} offsetRef ref to the latest rail
 *   / HeroBand offset, read at each zoom step
 * @returns {() => void} restores the original methods
 */
function installZoomAnchor(map, offsetRef) {
  const origZoomIn = map.zoomIn;
  const origZoomOut = map.zoomOut;
  const zoomAroundNonRailCentre = (delta) => {
    const offset = offsetRef.current;
    const offsetX = (offset && offset.x) || 0;
    const offsetY = (offset && offset.y) || 0;
    const size = map.getSize();
    const anchor = L.point(size.x / 2 - offsetX / 2, size.y / 2 + offsetY / 2);
    map.setZoomAround(map.containerPointToLatLng(anchor), map.getZoom() + delta);
  };
  // ZoomControl always passes an explicit delta; default to zoomDelta
  // for any caller that omits it (mirrors Leaflet's own fallback).
  const resolveDelta = (delta) => (delta == null ? map.options.zoomDelta : delta);
  map.zoomIn = function patchedZoomIn(delta, options) {
    const offset = offsetRef.current;
    if (!offset || (!offset.x && !offset.y)) return origZoomIn.call(map, delta, options);
    zoomAroundNonRailCentre(resolveDelta(delta));
    return map;
  };
  map.zoomOut = function patchedZoomOut(delta, options) {
    const offset = offsetRef.current;
    if (!offset || (!offset.x && !offset.y)) return origZoomOut.call(map, delta, options);
    zoomAroundNonRailCentre(-resolveDelta(delta));
    return map;
  };
  return () => {
    map.zoomIn = origZoomIn;
    map.zoomOut = origZoomOut;
  };
}

/**
 * Anchors the +/- zoom buttons on the visual centre
 * of the NON-RAIL map area instead of Leaflet's default true-viewport
 * centre — so the location marker no longer drifts when zooming.
 *
 * On LayoutDesktop the rail (right) + HeroBand (top) OVERLAY the map, so
 * `panWithRailOffset` deliberately pushes the map's true centre to the
 * north-east of the marker to keep the marker at the visual centre of the
 * uncovered area. Leaflet's stock `zoomIn`/`zoomOut` zoom around that true
 * centre, which sits up-and-right of the marker — so each zoom step slid
 * the marker toward the lower-left (zoom in) or upper-right (zoom out).
 *
 * Fix: override `zoomIn`/`zoomOut` on the map instance to `setZoomAround`
 * the non-rail visual centre — the exact inverse of the panWithRailOffset
 * placement `(W/2 - offsetX/2, H/2 + offsetY/2)`, the container point where
 * a centred marker sits — so that point stays pinned across zoom steps
 * (`installZoomAnchor`). The original methods are restored on unmount.
 *
 * No-op when `railOffset` is zero (LayoutPi / LayoutMobile / focus
 * mode): the override falls straight through to Leaflet's centre-anchored
 * default, so center-anchored zoom is preserved everywhere the rail does
 * not overlay the map. Scroll-wheel / double-click / box zoom are
 * untouched — they already anchor on the cursor via their own handlers.
 * Leaflet's keyboard + / − keys aren't anchored either: its Keyboard
 * handler calls `setZoom`, which the patch leaves alone.
 * Under LayoutPi's overlay shell the offset is non-zero in MID
 * (`{310, −58}`: a negative y puts the anchor in the band ABOVE a bottom
 * dock), so +/- zoom around the marker at (245, 211) on 800 × 480; MIN is
 * zero again (centre), except in the unreachable fallback form `d1-still`,
 * which keeps MID's anchor.
 *
 * @param {object} props
 * @param {{x: Number, y: Number}} props.railOffset pixels covered by rail / HeroBand
 *   (negative y = a band at the bottom, the overlay shell's dock)
 * @returns {null} renders nothing
 */
const ZoomAnchorOffset = ({ railOffset }) => {
  const map = useMap();
  // Latest offset without re-running the patch effect on every change —
  // useRailOffset can return a fresh object per measurement. Mirrored via
  // an effect (same idiom as AppContext's govAlertsRef): writing the ref
  // during render violates react-hooks/refs.
  const offsetRef = useRef(railOffset);
  useEffect(() => {
    offsetRef.current = railOffset;
  }, [railOffset]);
  // Patch the map's zoom buttons for as long as this map is mounted; the
  // cleanup restores Leaflet's own methods.
  useEffect(() => installZoomAnchor(map, offsetRef), [map]);
  return null;
};

ZoomAnchorOffset.propTypes = {
  railOffset: PropTypes.shape({ x: PropTypes.number, y: PropTypes.number }),
};

/**
 * Phase 4d (2026-05-28): GeoJSON overlay for the alert zone the user
 * picked via AlertDetailInline's "Voir sur la carte" button. Renders a
 * tier-coloured polygon (red / orange / yellow) and zoom-to-fits when
 * `highlightedAlertId` changes. Clears entirely when the id is null
 * or when no matching alert with geometry is found.
 *
 * The fitBounds runs INSIDE the `MapContainer` context — that's why
 * this is a child component using `useMap` rather than a prop on
 * the parent. The `key` on the `<GeoJSON>` element is the alert id so
 * Leaflet re-creates the layer when the user switches between alerts
 * (Leaflet's internal cache wouldn't re-render the path on a plain
 * data prop change).
 *
 * @param {object} props
 * @param {?string} props.highlightedAlertId — id of the alert whose
 *   polygon is currently shown; null = no overlay
 * @param {Array} props.govAlerts — list of active alerts
 * @param {boolean} props.nightRed — night-vision palette active (alert
 *   chrome collapses to the red family, Phase 3 rule A1)
 * @param {boolean} props.dark — dark-mode flag (light mode adds the dark
 *   casing beneath the coloured stroke; dark/nightRed skip it)
 * @returns {JSX.Element|null} a fragment of stacked `<GeoJSON>` layers (dark
 *   casing under the tier-coloured stroke in light mode), or null when no id is
 *   highlighted or no matching alert carries geometry. There is no third case:
 *   `buildAlertPolygonLayers` always returns a non-empty array for any tier
 */
const AlertGeometryOverlay = ({ highlightedAlertId = null, govAlerts = NO_ALERTS, nightRed, dark = false }) => {
  const map = useMap();
  // Find the matching alert. Memo because govAlerts changes on every
  // poll cycle but we only care about the active highlight.
  const alert = useMemo(() => {
    if (!highlightedAlertId || !Array.isArray(govAlerts)) return null;
    return govAlerts.find((a) => a && a.id === highlightedAlertId && a.geometry) || null;
  }, [govAlerts, highlightedAlertId]);
  // Tier → stacked path layers via the shared builder (geometry.js) so the
  // overlay and the nearby-alerts polygons agree — including the nightRed
  // collapse-to-red rule (Phase 3, A1) and the light-mode dark casing that
  // lifts the warm hues off the light basemap (2 px solid border + 15 %
  // fill on top, distinct from the dashed radar circles).
  const layers = useMemo(
    () => (alert ? buildAlertPolygonLayers(alert.tier, nightRed, dark) : null),
    [alert, nightRed, dark]
  );
  // fitBounds when the alert (or its geometry) changes. Generous
  // padding (ALERT_FIT_PADDING) so the polygon doesn't sit
  // edge-to-edge against the map viewport — gives the user context
  // (surrounding towns, radar tiles outside the zone). ALERT_FIT_MAX_ZOOM
  // prevents an over-zoom on tiny polygons (a single-county polygon
  // would otherwise pin to z 13-14, losing the radar context).
  //
  // Under the OS reduced-motion preference (read when the framing is
  // issued), a framing that lands on the current zoom is a plain pan, so
  // it is made in one step (`animate: false`). A zoom change keeps
  // Leaflet's animated path, a CSS zoom that styles/main.css ends at once:
  // `animate: false` would send it through `_resetView`, which can leave
  // the map without tiles until the new ones arrive. The landing zoom is
  // Leaflet's own fitBounds arithmetic: getBoundsZoom with both paddings,
  // capped at the maxZoom.
  useEffect(() => {
    if (!alert || !alert.geometry || !map) return;
    try {
      const tmp = L.geoJSON(alert.geometry);
      const bounds = tmp.getBounds();
      if (bounds.isValid()) {
        const options = { padding: ALERT_FIT_PADDING, maxZoom: ALERT_FIT_MAX_ZOOM };
        if (prefersReducedMotion()) {
          const toZoom = Math.min(
            map.getBoundsZoom(bounds, false, L.point(ALERT_FIT_PADDING).multiplyBy(2)),
            ALERT_FIT_MAX_ZOOM,
          );
          if (!recenterAnimates({ fromZoom: map.getZoom(), toZoom, reducedMotion: true })) {
            options.animate = false;
          }
        }
        map.fitBounds(bounds, options);
      }
    } catch {
      // GeoJSON parsing failed — silently skip the fitBounds. The
      // <GeoJSON> render below will also bail out gracefully if
      // Leaflet can't parse the geometry.
    }
  }, [alert, map]);
  if (!alert || !layers) return null;
  // One <GeoJSON> per layer (casing under, coloured over) — mirrors how
  // RiskRing stacks buildRingLayers. Keyed per layer so the alert change
  // re-mounts both.
  return (
    <>
      {layers.map((ly, i) => (
        <GeoJSON key={`${alert.id}-${i}`} data={alert.geometry} style={() => ly} />
      ))}
    </>
  );
};

AlertGeometryOverlay.propTypes = {
  highlightedAlertId: PropTypes.string,
  govAlerts: PropTypes.array,
  nightRed: PropTypes.bool,
  dark: PropTypes.bool,
};

/**
 * Display-only overlay painting every active alert within the user's
 * radius (the "Nearby alerts" survey) as a tier-coloured GeoJSON
 * polygon. Unlike `AlertGeometryOverlay` — which renders the single
 * alert the user picked and auto-fitBounds-zooms to it — this renders N
 * polygons and never moves the map: it surveys what is already around
 * the user. Phase 2 of the nearby-alerts feature; the tap popup + count
 * badge land in Phase 3. Renders nothing when the list is empty (e.g.
 * the layer toggle is off or no alert falls in the radius).
 *
 * @param {object} props
 * @param {Array<object>} props.alerts nearby alerts (each carries `geometry`)
 * @param {boolean} props.nightRed night-vision palette active (tiers collapse to the red family)
 * @param {boolean} props.dark dark-mode flag (light mode adds the dark casing; dark/nightRed skip it)
 * @returns {JSX.Element|null} the polygon layers, or null when the list is empty
 */
const NearbyAlertsOverlay = ({ alerts = NO_ALERTS, nightRed, dark = false }) => {
  if (!Array.isArray(alerts) || alerts.length === 0) return null;
  // Sort ascending by severity tier so the most severe polygon is inserted
  // last and Leaflet paints it on top of any lower-tier polygon it overlaps
  // (see TIER_PAINT_ORDER). Without this the worst-first input would bury the
  // red Warning under a yellow Advisory drawn over it. A stable sort keeps the
  // server's worst-first order within a single tier. Copy first — never mutate
  // the prop.
  const painted = [...alerts]
    .filter((a) => a && a.geometry && a.id)
    .sort((a, b) => (TIER_PAINT_ORDER[a.tier] || 0) - (TIER_PAINT_ORDER[b.tier] || 0));
  return (
    <>
      {painted.map((a) => {
        // Same stacked layers as the single-alert overlay (light-mode dark
        // casing under, coloured stroke + 15 % fill over) so radar reads
        // through and the solid border stays distinct from the dashed
        // radar/risk circles. Ascending-severity sort keeps the worst
        // alert's coloured stroke painting last.
        const layers = buildAlertPolygonLayers(a.tier, nightRed, dark);
        return layers.map((ly, i) => (
          <GeoJSON key={`${a.id}-${i}`} data={a.geometry} style={() => ly} />
        ));
      })}
    </>
  );
};

NearbyAlertsOverlay.propTypes = {
  alerts: PropTypes.array,
  nightRed: PropTypes.bool,
  dark: PropTypes.bool,
};

/**
 * Content of the nearby-alerts tap popup (Phase 3b). Shows the subject of
 * each alert the tap landed in — source badge + severity chip + title
 * (without the product word the chip prints: a French ECCC prefix, an
 * English trailing word) — and a
 * single "Re-center here" action. A test/exercise NWS alert (the nearby
 * fetch carries `showTest=1` when the localhost-only "Show test alerts"
 * toggle is on) adds the neutral `TEST` qualifier beside its source badge
 * and a « TEST · » title prefix, as on the alert banner. Overlapping alerts are listed
 * worst-first (already server-sorted) under a count header. Deliberately
 * lightweight: the full description comes from re-centring, which moves
 * the location to the tapped point and re-activates the point-based
 * banner + GovAlertDetail.
 *
 * @param {object} props
 * @param {Array<object>} props.alerts the alerts under the tapped point
 * @param {() => void} props.onRecenter called when "Re-center here" is tapped
 * @returns {JSX.Element} popup content
 */
const SurveyAlertContent = ({ alerts = NO_ALERTS, onRecenter }) => {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language || "en").slice(0, 2);
  const testLabel = t("alert.testTag", { defaultValue: "TEST" });
  return (
    <div className={styles.surveyPopup}>
      {alerts.length > 1 ? (
        <div className={styles.surveyHead}>{t("radar.nearbyHere", { count: alerts.length })}</div>
      ) : null}
      <div className={styles.surveyList}>
        {alerts.map((a) => {
          // The chip prints its word, so the title drops the one it
          // repeats (a French ECCC prefix, an English trailing word); a
          // test alert's « TEST · » goes on after that (ui/alertTitle.js).
          const title = alertDisplayTitle(
            (lang === "fr" ? a.title_fr : a.title_en) || a.eventType,
            {
              lang,
              productType: chipProductType(a.title_en, a.severity),
              isTest: a.isTest,
              testLabel,
            },
          );
          return (
            <div key={a.id} className={styles.surveyRow}>
              <SourceBadge source={a.source} />
              {a.isTest ? <SourceBadge source={testLabel} variant="test" /> : null}
              {/* eventName gives the chip the alert's real product word, as on
                * every other SeverityChip; without it the word fell back to
                * one derived from severity, so a moderate frost advisory
                * read "Veille" (watch). The colour stays the severity tier. */}
              <SeverityChip severity={a.severity} eventName={a.title_en} />
              <span className={styles.surveyTitle}>{title}</span>
            </div>
          );
        })}
      </div>
      <button type="button" className={styles.surveyRecenter} onClick={onRecenter}>
        {t("controls.recenterHere")}
      </button>
    </div>
  );
};

SurveyAlertContent.propTypes = {
  alerts: PropTypes.array,
  onRecenter: PropTypes.func.isRequired,
};

/**
 * Weather map
 *
 * @param {object} props
 * @param {Number} props.zoom zoom level
 * @param {Boolean} [props.dark] dark mode
 * @param {string} [props.shellChromeState] LayoutPi's overlay shell
 *   only: the layout state the map's chrome shows (zoom, focus
 *   button, and which map overlays are live: legend chip, card or raised
 *   chip, scrubber), which follows `piLayoutState` in the switch's own
 *   commit (LayoutPi/useShellTiming.js).
 *   Undefined everywhere else: `piLayoutState` itself.
 * @param {string} [props.shellMapState] Overlay shell only: the layout state
 *   the map itself follows (recentring offset, radar loop); held on the
 *   previous state while a view's sheet slides in. Undefined everywhere
 *   else.
 * @param {boolean} [props.shellInstantRecentre] Overlay shell only: this
 *   switch recentres without animation (RailOffsetTracker `instant`).
 *   Undefined everywhere else.
 * @param {boolean} [props.shellTimelineEngaged] Overlay shell only: whether
 *   the radar scrubber's work runs (playhead snap, RainViewer frame
 *   window); it turns on once a switch to MIN has settled, or at the
 *   scrubber's first input before that (useShellTiming). Undefined
 *   everywhere else.
 * @param {function(): void} [props.shellEngageTimeline] Overlay shell
 *   only: engages the scrubber's work at once, in one synchronous commit
 *   (useShellTiming `engageTimeline`, one function for the shell's
 *   lifetime); handed to RadarTimeline for its first input before the
 *   settle. Undefined everywhere else.
 * @param {{overlayRef: function(?Element): (function(): void|undefined), attributionRef: function(?Element): (function(): void|undefined), viewChromeRef: function(?Element): (function(): void|undefined), presentation: function(): object, viewHidden: function(): boolean, subscribe: function(function(): void): function(): void}} [props.shellElements]
 *   Overlay shell only: LayoutPi's shell registry (ui/shellElements.js).
 *   Its `overlayRef` goes on the overlay shell's map overlays
 *   (RadarLegend's three elements, RadarTimeline) and
 *   ShellAttributionCorner registers the attribution corner, so the
 *   shell's timing reads them without walking the DOM; RadarLegend,
 *   RadarFocusControl and ShellZoomInert take the whole registry, whose
 *   chrome presentation sets their `inert` in each chrome change's commit,
 *   by hand, so a switch renders none of them. Undefined everywhere else.
 * @returns {JSX.Element} Weather map
 */
const WeatherMap = ({ zoom, dark, shellChromeState, shellMapState, shellInstantRecentre, shellTimelineEngaged, shellEngageTimeline, shellElements }) => {
  const MAP_CLICK_DEBOUNCE_TIME = 200; //ms
  // `nightRed` is the long-wavelength sleep-stage-1 mode. Used here
  // to red-tint the dashed radar circles so they match the rest of
  // the UI when the night-red palette is active. WeatherMap is mounted
  // by all three ambient layouts, so reading from useTimeOfDay keeps
  // the logic palette-aware without coupling to any one layout.
  const nightRed = useTimeOfDay() === "nightRed";
  // `i18n` feeds the ZoomControl remount key: react-leaflet only
  // forwards `position` updates to an existing control, so the +/-
  // titles would otherwise stay frozen in the mount-time language.
  const { t, i18n } = useTranslation();
  // Pixel width of the v3 right rail when visible. Drives the
  // off-centre projection trick that keeps the marker at the visual
  // centre of the non-rail area; see panWithRailOffset for the math.
  // Returns 0 when the rail doesn't overlay the map (LayoutPi /
  // LayoutMobile) or in full-screen radar focus mode. Under LayoutPi's
  // overlay shell the rail and the dock band do overlay the map, and the
  // offset is derived from the layout state instead (see useRailOffset).
  const railOffset = useRailOffset(shellMapState);
  const {
    setMapPosition,
    setPanToCoords,
    getMapApiKey,
    setCurrentMapZoom,
    setZoomToLevel,
    setInnerRisk,
    setOuterRisk,
    setInnerTrend,
    setOuterTrend,
    setInnerBumped,
    setOuterBumped,
    setInnerTrendConfidence,
    setOuterTrendConfidence,
    setInnerDirectionVectors,
    setOuterDirectionVectors,
    setRadarFrameTs,
    setRadarFallback,
    setDesktopRadarMaximized,
    setPiRadarMaximized,
    setHighlightedAlertId,
  } = useContext(AppActionsContext);
  const {
    mapApiKey,
    mobileRadarMaximized,
    desktopRadarMaximized,
  } = useContext(SystemContext);
  const {
    piRadarMaximized,
    piLayoutState,
    piScrubberOpen,
  } = useContext(PiLayoutContext);
  // LayoutPi's overlay shell (every LayoutPi, ui/piLayout.js
  // piShellVariant) passes the states its chrome and its map
  // follow (LayoutPi/useShellTiming.js): the map's state can trail the
  // real piLayoutState until a view's sheet has slid in; the chrome's
  // follows it in the switch's own commit. Without the shell both are
  // piLayoutState. Same gate as useRailOffset's overlay-shell branch.
  const chromeLayoutState = shellChromeState ?? piLayoutState;
  const mapLayoutState = shellMapState ?? piLayoutState;
  const shellActive = shellMapState != null;
  const instantRecentre = shellActive && Boolean(shellInstantRecentre);
  // The focus button lights with the chrome (MIN shown), not the store.
  const piFocusShown = shellChromeState != null ? shellChromeState === "min" : piRadarMaximized;
  // Overlay shell: the map overlays that differ between MID and MIN (legend
  // chip, card, raised chip, scrubber) are all mounted, and the chrome's
  // state says which are live — in the switch's own commit, so they fade out
  // or in from that style change (ui/piShellGeometry.js
  // overlayPresentation). The scrubber takes its own from here; the legend's
  // three, like the focus button and the zoom bar below, follow the shell
  // registry instead, which LayoutPi's shell timing updates in that commit,
  // by hand (ui/shellElements.js present), so a switch hands none of them a
  // new prop. null everywhere else.
  const shellOverlays = shellActive ? overlayPresentation(chromeLayoutState, piScrubberOpen) : null;
  // Overlay shell: the timeline, the legend (chip, raised chip, card), the
  // zoom bar and the focus button stay mounted while a view is open, hidden
  // by `visibility` and inert (never by opacity alone), and come back at
  // once when it closes. The grid shell unmounts them in the views
  // (`chromeMounted` false there).
  const chromeMounted = shellActive || !isPiMaxView(chromeLayoutState);
  const {
    browserGeo,
    mapGeo,
    mapTimezone,
    panToCoords,
  } = useContext(LocationContext);
  const {
    markerIsVisible,
    animateWeatherMap,
    radarSpeed,
    radarTimelineVisible,
    radarSource,
    hideRadarLegend,
    aiSummaryAvailable,
    radarAnalysisEnabled,
    extendedRadarRadius,
    showSamplingPoints,
    lightModeStyle,
    darkModeStyle,
    radarOpacityLight,
    radarOpacityDark,
    distanceUnit,
    showDirectionArrows,
  } = useContext(UiPrefsContext);
  const {
    // Phase 4d (2026-05-28): id of the alert whose `geometry` is
    // overlaid on the map + the full govAlerts list for the lookup.
    // Consumed by the `<AlertGeometryOverlay>` child inside the
    // MapContainer below.
    highlightedAlertId,
    govAlerts,
    // Nearby-alerts overlay (Phase 2): the radius survey layer + its
    // user-set radius. Display-only — gated on showWeatherAlerts, OFF by
    // default until the Phase 3 dock toggle wires it up.
    showWeatherAlerts,
    showAlertRing,
    nearbyAlerts,
    alertRadiusKm,
  } = useContext(AlertsContext);
  const {
    currentMapZoom,
    zoomToLevel,
    innerRisk,
    outerRisk,
    innerDirectionVectors,
    outerDirectionVectors,
    radarFallback,
  } = useContext(RadarStateContext);

  // Clear the map-zone highlight when the alert it points at is no
  // longer displayable — turned off via the "Show advisory alerts"
  // opt-in, dismissed, or expired off the feed. Without this the
  // polygon strands on the map with no way to remove it: the only
  // "Hide zone" control lives in the alert detail, which is gone once
  // the alert stops showing. AlertDetailInline's own clear-on-collapse/
  // unmount cleanup (commit 8bf5cc6) misses this case because the
  // detail renders null internally instead of unmounting. Matching the
  // *eligible* set (not raw govAlerts) also covers dismissal + expiry
  // in one place.
  const { eligibleGovAlerts } = useEligibleGovAlerts();
  useEffect(() => {
    if (highlightedAlertId && !eligibleGovAlerts.some((a) => a.id === highlightedAlertId)) {
      setHighlightedAlertId(null);
    }
  }, [highlightedAlertId, eligibleGovAlerts, setHighlightedAlertId]);

  // Largest sample in each ring drives the circle radius. Multiplied by
  // METERS_PER_UNIT because Leaflet's Circle takes meters.
  const innerRadiusMeters =
    RADAR_GEOMETRY[distanceUnit].inner[RADAR_GEOMETRY[distanceUnit].inner.length - 1] *
    METERS_PER_UNIT[distanceUnit];
  const outerRadiusMeters =
    RADAR_GEOMETRY[distanceUnit].outer[RADAR_GEOMETRY[distanceUnit].outer.length - 1] *
    METERS_PER_UNIT[distanceUnit];

  // Drawn radius for the alert ring. If it coincides with a currently-drawn
  // radar ring (inner whenever radar analysis is on; outer only when the
  // extended radius is enabled), nudge it outward so it doesn't hide under
  // the radar ring — see ALERT_RING_* above for the km-vs-mi rationale.
  const alertRingBaseMeters = alertRadiusKm * 1000;
  const alertRingCollides =
    (radarAnalysisEnabled &&
      Math.abs(alertRingBaseMeters - innerRadiusMeters) < ALERT_RING_OVERLAP_EPS_M) ||
    (radarAnalysisEnabled && extendedRadarRadius &&
      Math.abs(alertRingBaseMeters - outerRadiusMeters) < ALERT_RING_OVERLAP_EPS_M);
  const alertRingMeters = alertRingCollides
    ? alertRingBaseMeters + ALERT_RING_NUDGE_M
    : alertRingBaseMeters;

  // Nearby-alerts tap popup (Phase 3b): { latlng: [lat, lon], alerts: [...] }
  // when the user tapped inside one or more survey polygons; null otherwise.
  const [surveyPopup, setSurveyPopup] = useState(null);
  // Holds the deferred-close timer id for the survey popup, so the
  // "Re-center here" close can be cancelled if the map unmounts first
  // (see handleSurveyRecenter for why the close is deferred).
  const recenterCloseTimerRef = useRef(null);

  const handleMapClick = useCallback((e) => {
    const { lat: latitude, lng: longitude } = e.latlng;
    // Nearby-alerts survey: if the layer is on and the tap landed inside
    // one or more alert polygons, open the survey popup there instead of
    // moving the location marker. nearbyAlerts is server-sorted worst-first.
    if (showWeatherAlerts && Array.isArray(nearbyAlerts) && nearbyAlerts.length) {
      const hit = nearbyAlerts.filter(
        (a) => a && a.geometry && pointInGeometry(latitude, longitude, a.geometry),
      );
      if (hit.length) {
        setSurveyPopup({ latlng: [latitude, longitude], alerts: hit });
        return;
      }
    }
    setSurveyPopup(null);
    setMapPosition({ latitude, longitude });
  }, [showWeatherAlerts, nearbyAlerts, setMapPosition]);

  // "Re-center here" — move the location to the tapped point (guaranteed
  // inside the tapped polygon(s)) so the existing point-based banner +
  // GovAlertDetail surface the full alert(s); then close the popup.
  //
  // The close is deferred to the next tick on purpose. Clearing the
  // popup synchronously here removes it from the DOM in the middle of
  // the originating click's propagation. Leaflet suppresses clicks that
  // land on a popup via a `_leaflet_disable_click` flag on the popup
  // container; once that container is gone, the same click reaches the
  // map, Leaflet fires a map `click`, and the debounced `handleMapClick`
  // re-opens a survey popup at the click point — so the popup appears to
  // "stick" after re-centering. Keeping it mounted until the click has
  // finished propagating lets Leaflet's own guard swallow the click
  // (this is exactly what Leaflet's built-in popup close button does via
  // DomEvent.stop). See incident_survey_popup_recenter_click_leak.md.
  const handleSurveyRecenter = useCallback(() => {
    if (surveyPopup) {
      setMapPosition({ latitude: surveyPopup.latlng[0], longitude: surveyPopup.latlng[1] });
      recenterCloseTimerRef.current = setTimeout(() => setSurveyPopup(null), 0);
    }
  }, [surveyPopup, setMapPosition]);

  // Cancel a pending deferred close if the map unmounts before it fires.
  useEffect(() => () => clearTimeout(recenterCloseTimerRef.current), []);

  const mapClickHandler = useMemo(
    () => debounce(handleMapClick, MAP_CLICK_DEBOUNCE_TIME),
    [handleMapClick]
  );

  // The frame list on the map, with the frame source it came from
  // (ui/radarSources.js). `mapTimestamps` is that list only while it is
  // the list of the source the map now follows: after a switch between
  // RainViewer and LibreWXR it is null until the new source's index has
  // arrived, so no layer ever asks one host for the other's frame paths,
  // the slots empty and a refresh hold can't span two sources.
  //
  // The source the map DRAWS is not always the setting: while LibreWXR is
  // out, RainViewer stands in for it (rule: ui/radarFallback.js; the
  // reading that feeds it: the frame-index effect below). Whatever draws
  // frames follows `drawnSource`, never the setting: the index the map
  // follows, the layers, the legend's palette, the tile recheck and the
  // timeline's source chip. A stand-in therefore goes through the SAME gap
  // as a switch of the setting, in both directions.
  //
  // The stand-in is always the analyzer's source (RainViewer), the one
  // index the page reads in every mode; test/radarFallback.test.js pins
  // that the rule's table says the same. `drawnSource` is a ternary over
  // two plain values on purpose, not a call into the rule: the React
  // Compiler takes a call's result for a value that may be changed later,
  // and with one here it could no longer keep the manual memoization of
  // `radarHoldHandlers` (the build fails: "Existing memoization could not
  // be preserved").
  const radarFallbackActive = isRadarFallbackActive(radarFallback, radarSource);
  const drawnSource = radarFallbackActive ? ANALYZER_RADAR_SOURCE : radarSource;
  const radarIndexSource = frameIndexSource(drawnSource);
  const [radarFrameIndex, setRadarFrameIndex] = useState(null);
  // For the frame-index effect and the return probe, whose callbacks run
  // long after the render that created them: the stand-in state as last
  // written (they are its only writers), and the time of RainViewer's
  // newest observed frame, null while its index is not usable.
  const radarFallbackRef = useRef(null);
  const analyzerNewestMsRef = useRef(null);
  // The map draws the setting's own source and that source has a stand-in:
  // its reads feed the stand-in rule.
  const radarWatched = !radarFallbackActive && radarFallbackSourceFor(radarSource) !== null;
  const commitRadarFallback = useCallback((next) => {
    radarFallbackRef.current = next;
    // Most reads change nothing: the published state is then handed back
    // as it is, and nothing re-renders. Compared with what is PUBLISHED,
    // not with the ref: a tap on the option already selected in Settings
    // clears the published state alone (saveRadarSource), and a read that
    // leaves the ref as it was must still publish it. Compared with the
    // ref, a frozen LibreWXR stayed on screen with no warning after such
    // a tap (2026-12-27).
    setRadarFallback((published) => (sameRadarFallback(published, next) ? published : next));
  }, [setRadarFallback]);
  const mapTimestamps = radarFrameIndex && radarFrameIndex.source === radarIndexSource
    ? radarFrameIndex.frames
    : null;
  // Number of the snow scheme the drawn source's index offered with that
  // list (LibreWXR's "Universal Blue: Enhanced Snow"), or null: the tile
  // URL and the legend's snow scale follow it. A plain read on purpose,
  // not a helper call (see `drawnSource` above).
  const radarSnowScheme = radarFrameIndex && radarFrameIndex.source === radarIndexSource
    ? radarFrameIndex.snowScheme
    : null;
  // True when the most recent frame-list refresh failed —
  // drives the timeline's source chip into its degraded (warn) state
  // so a stale frame window is never a silent failure (Phase 3 design:
  // "no silent failure" on the freshness chip).
  const [timestampsStale, setTimestampsStale] = useState(false);
  // Current playback position in the timeline. -1 = "use the most recent
  // past frame" (initial mount). Kept as local state — earlier we tried
  // hoisting it to AppContext for theoretical centralisation, but every
  // animation tick (1× per second at 1× speed) then re-rendered all of
  // AppContext's ~50 consumers, which queued button-click handlers
  // behind a flood of re-renders and made the play/pause button take
  // 1-2 s to react. RadarTimeline is rendered by us and receives the
  // index via props, so context buys nothing.
  const [radarFrameIdx, setRadarFrameIdx] = useState(-1);
  // Radar layer slots: the RainViewer frame each mounted TileLayer shows
  // (ui/radarFrameStack.js assignSlots), adjusted during render below,
  // next to `timelineShown`.
  const [radarSlots, setRadarSlots] = useState(NO_SLOTS);
  // Refresh hold (ui/radarFrameStack.js, "Refresh hold"): the RainViewer
  // frame kept on screen while the frame a refresh made the displayed one
  // loads in a layer of its own (null: no hold), and the frame list the
  // hold decision last saw. Both adjusted during render below, with the
  // slots.
  const [heldRadarPath, setHeldRadarPath] = useState(null);
  const [radarFramesSeen, setRadarFramesSeen] = useState(null);
  // Tile URL template of the frame the next playback step lands on, for
  // the playback timer (below): written by an effect, read by the timer.
  const radarNextUrlRef = useRef(null);

  // Short-screen detection (the 7" kiosk, height ≤ 520 px): collapses
  // the radar legend card to its "(i)" chip wherever the map can't
  // spare the room (see the RadarLegend render below) and switches the
  // timeline to its compact copy. Same media query (max-height: 520px)
  // used by the ambient SettingsPanel / DebugPanel for their compact
  // modes. NOTE: `ui/piLayout.js` gates the v3.3 priority-views model
  // (`priorityViewsEnabled`; the MIN/MID/MAX states run on every
  // LayoutPi regardless) on (max-height: 540px) — a deliberately
  // separate threshold; don't unify the two.
  const SMALL_SCREEN_MQ = "(max-height: 520px)";
  const [isSmallScreen, setIsSmallScreen] = useState(
    () => typeof window !== "undefined" && window.matchMedia(SMALL_SCREEN_MQ).matches
  );
  useEffect(() => {
    const mq = window.matchMedia(SMALL_SCREEN_MQ);
    const handler = (e) => setIsSmallScreen(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Narrow (phone-width) detection — mirrors AmbientLayers' mobile
  // breakpoint (< 800 px). Drives the timeline's compact copy (short
  // chips / frame counts): the height-based query above doesn't match
  // portrait phones, which are short on WIDTH instead.
  const NARROW_SCREEN_MQ = "(max-width: 799px)";
  const [isNarrow, setIsNarrow] = useState(
    () => typeof window !== "undefined" && window.matchMedia(NARROW_SCREEN_MQ).matches
  );
  useEffect(() => {
    const mq = window.matchMedia(NARROW_SCREEN_MQ);
    const handler = (e) => setIsNarrow(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Risk levels for the dashed circles live in AppContext (see InfoPanel's
  // AlertBanner, which reads the same state to surface the alert text). We
  // only keep the polling logic here because it's gated by the same
  // conditions as the circles themselves.
  // Per-point intensities for colouring sampling-point dots stay local —
  // only the renderer below cares about them. Map keyed by `${dir}:${dist}`
  // so the dot lookup is O(1) regardless of how many points are visible.
  const [riskSamples, setRiskSamples] = useState(() => new Map());
  const riskIntervalRef = useRef(null);

  const MAP_TIMESTAMP_REFRESH_FREQUENCY = 1000 * 60 * 10; //update every 10 minutes
  const MAP_CYCLE_RATE = 1000; //ms
  const RISK_REFRESH_INTERVAL = 5 * 60 * 1000; // RainViewer cycles every 10 min; 5 min keeps us close to fresh

  const getMapApiKeyCallback = useCallback(() => getMapApiKey(), [
    getMapApiKey,
  ]);

  useEffect(() => {
    getMapApiKeyCallback().catch((err) => {
      console.log("err!", err);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- initialization, runs once on mount

  // Frame index: loaded on mount, every 10 minutes, and again at once when
  // the map starts following another frame source (RainViewer ↔ LibreWXR,
  // by the setting or by a stand-in; ECCC mode follows RainViewer's, as it
  // always did). A response of the source the map has left is dropped
  // (`cancelled`).
  //
  // While the map draws a source that has a stand-in (LibreWXR), each read
  // also feeds the stand-in rule (ui/radarFallback.js): a read that gives
  // nothing usable is retried once, a minute later, and a second one makes
  // the map draw RainViewer. RainViewer's index is read at each refresh in
  // that mode anyway, for the freshness signal; its result is awaited
  // first, so the rule knows whether a stand-in is at hand and how far
  // behind it the watched source's newest frame is. Both reads have a
  // timeout, so one index that never answers cannot hold the other.
  useEffect(() => {
    let cancelled = false;
    let retryTimer = null;
    // What an earlier setting left behind counts for nothing: the user's
    // choice clears the published state (saveRadarSource), this its copy.
    if (radarFallbackRef.current !== null && radarFallbackRef.current.forSource !== radarSource) {
      radarFallbackRef.current = null;
    }
    // Surface the newest *actual* (past) frame of the ANALYZER's source so
    // NowcastLine can gate its radar-anchored calm copy on data freshness
    // (see NowcastLine RADAR_STALE_MS): that copy speaks for the server's
    // analysis, which reads RainViewer whatever the map shows. Forecast
    // (nowcast) frames are future and are NOT the freshness signal.
    const noteAnalyzerFrames = (frames) => {
      const newestMs = newestPastFrameMs(frames);
      analyzerNewestMsRef.current = newestMs;
      if (frames.length > 0) setRadarFrameTs(newestMs);
    };
    const updateTimeStamps = () => {
      // The map follows another source than the analyzer's (LibreWXR):
      // RainViewer's index is still read (one small JSON per refresh). A
      // failure leaves the last freshness value in place (the gate trips
      // on its own once that timestamp ages past RADAR_STALE_MS) and
      // means there is no stand-in at hand for this read.
      const analyzerRead = radarIndexSource === ANALYZER_RADAR_SOURCE
        ? null
        : getMapTimestamps(ANALYZER_RADAR_SOURCE).then(
          (frames) => {
            if (!cancelled) noteAnalyzerFrames(frames);
          },
          (err) => {
            console.log("err", err);
            if (!cancelled) analyzerNewestMsRef.current = null;
          },
        );
      getFrameIndex(radarIndexSource)
        .then((index) => index, (err) => ({ err }))
        .then((own) => (analyzerRead ? analyzerRead.then(() => own) : own))
        .then(({ frames, snowScheme, err }) => {
          if (cancelled) return;
          const newestMs = frames ? newestPastFrameMs(frames) : null;
          // A watched source's answer without one observed frame is a
          // failed read; any other source keeps the list it sent, as before.
          const usable = Boolean(frames) && (!radarWatched || newestMs != null);
          if (usable) {
            // The snow scheme travels with the list it came with: it is
            // gone with it at a switch of source or a stand-in, and a
            // refresh whose index no longer offers it puts the layer back
            // on the rain colours.
            setRadarFrameIndex({ source: radarIndexSource, frames, snowScheme });
            setTimestampsStale(false);
            if (radarIndexSource === ANALYZER_RADAR_SOURCE) noteAnalyzerFrames(frames);
          } else {
            if (err) console.log("err", err);
            // Keep the last good frame list on screen but flag it stale —
            // the timeline's source chip flips to the warn tone. Leave the
            // last-good radarFrameTs in place: the freshness gate will trip
            // on its own once that timestamp ages past RADAR_STALE_MS.
            setTimestampsStale(true);
          }
          if (!radarWatched) return;
          const before = radarFallbackFor(radarFallbackRef.current, radarSource);
          const standInNewestMs = analyzerNewestMsRef.current;
          const next = usable
            ? afterRadarIndexRead(before, { newestMs, standInNewestMs })
            : afterRadarIndexFailure(before, { standInNewestMs });
          commitRadarFallback(next);
          const retryMs = radarFallbackRetryMs(next);
          if (retryMs != null) {
            clearTimeout(retryTimer);
            retryTimer = setTimeout(updateTimeStamps, retryMs);
          }
        });
    };

    const mapTimestampsInterval = setInterval(
      updateTimeStamps,
      MAP_TIMESTAMP_REFRESH_FREQUENCY
    );
    updateTimeStamps(); //initial update
    return () => {
      cancelled = true;
      clearInterval(mapTimestampsInterval);
      clearTimeout(retryTimer);
    };
  }, [radarIndexSource, radarSource, radarWatched, MAP_TIMESTAMP_REFRESH_FREQUENCY, setRadarFrameTs, commitRadarFallback]);

  // Return probe. While RainViewer stands in, the effect above follows
  // RainViewer's index; this reads the watched source's at the same rate.
  // Its first read that is fresh ends the stand-in (the rule decides; a
  // read that fails or still lags keeps it), and the effect above then
  // asks that source for its list at once.
  useEffect(() => {
    if (!radarFallbackActive) return undefined;
    let cancelled = false;
    const probe = () => {
      getMapTimestamps(radarSource)
        .then((frames) => newestPastFrameMs(frames), () => null)
        .then((newestMs) => {
          if (cancelled) return;
          const before = radarFallbackFor(radarFallbackRef.current, radarSource);
          commitRadarFallback(afterRadarIndexRead(before, {
            newestMs,
            standInNewestMs: analyzerNewestMsRef.current,
          }));
        });
    };
    const probeInterval = setInterval(probe, MAP_TIMESTAMP_REFRESH_FREQUENCY);
    return () => {
      cancelled = true;
      clearInterval(probeInterval);
    };
  }, [radarFallbackActive, radarSource, MAP_TIMESTAMP_REFRESH_FREQUENCY, commitRadarFallback]);

  const { latitude, longitude } = browserGeo || {};

  // Resolve the radarFrameIdx (which may be -1 = "default to latest past
  // frame") into a concrete index of the loaded `mapTimestamps` array.
  // Centralised so both the tile renderer and the animation effect read
  // the same value. The "latest past frame" default is the index of the
  // last `kind: "past"` entry — putting playhead there means the user
  // initially sees current radar (not the first past frame, which is 90
  // minutes old).
  const lastPastIdx = useMemo(() => {
    if (!mapTimestamps || mapTimestamps.length === 0) return 0;
    let idx = -1;
    mapTimestamps.forEach((f, i) => { if (f.kind === "past") idx = i; });
    return idx >= 0 ? idx : mapTimestamps.length - 1;
  }, [mapTimestamps]);
  // Paths of the list's forecast (nowcast) frames. LibreWXR names a frame
  // after its time ("/v2/radar/<unix time>"), so a forecast frame keeps
  // its path once that time has been observed (seen 2026-12-22: five of
  // six nowcast frames were past frames 40 min later, same paths), and the
  // same tile URL then serves another image. The LibreWXR layer's key
  // carries the kind: a mounted layer whose frame turned from forecast to
  // observation at a refresh is rebuilt and asks for its tiles again,
  // instead of keeping the forecast's under an "observed" label. The
  // HTTP caches are the other half, below.
  const forecastPaths = useMemo(() => {
    const paths = new Set();
    (mapTimestamps || []).forEach((f) => { if (f.kind === "nowcast") paths.add(f.path); });
    return paths;
  }, [mapTimestamps]);
  // The caches are handled here. LibreWXR's tiles are cached 300 s by its
  // CDN and by browsers, so the tiles of a frame that has just turned
  // "past" can still be the forecast's copy (measured: ui/radarSources.js
  // FRAME_RECHECK_DELAYS_MS). At rest the page loads a new frame once and
  // keeps it for 10 minutes, so such a copy would stay on screen as "now"
  // for the whole cycle. Each time the list brings a new newest past
  // frame, one timer waits until no cached forecast copy can be left
  // (frameRecheckDelayMs: 320 s, null for RainViewer, which needs none),
  // then names that frame: its layer, if still mounted, asks the network
  // again for the tiles it shows and swaps the answers in place
  // (RadarTileLayer `revalidate`), with no blank and no new layer. One
  // more request per visible tile and per cycle; no cache-busting
  // parameter.
  const newestPastPath = useMemo(() => {
    let newest = null;
    (mapTimestamps || []).forEach((f) => { if (f.kind === "past") newest = f; });
    return newest ? newest.path : null;
  }, [mapTimestamps]);
  const radarRecheckDelayMs = frameRecheckDelayMs(radarIndexSource);
  const [radarRecheckPath, setRadarRecheckPath] = useState(null);
  useEffect(() => {
    if (radarRecheckDelayMs == null || newestPastPath == null) return undefined;
    const timer = setTimeout(() => setRadarRecheckPath(newestPastPath), radarRecheckDelayMs);
    return () => clearTimeout(timer);
  }, [radarRecheckDelayMs, newestPastPath]);
  // "Is the playhead a live user control right now?" — the boolean that
  // gates the pin-to-now derivation below AND the transition snap further
  // down. In the v3.3 priority model the scrubber's ephemeral
  // `piScrubberOpen` flag replaces the persisted pref as the visibility
  // control (the dock button never touches the pref), so pinning on the
  // raw pref alone would freeze the priority-MIN scrubber whenever the
  // pref happens to be persisted false.
  // (Overlay shell: the shell's latched value, which only follows MIN and
  // the `piScrubberOpen` flag once a switch has settled, so the playhead
  // snap and the frame window below never land inside a slide; see
  // useShellTiming.)
  // The overlay shell decides, so every LayoutPi: the stacked rail of the
  // taller panels too, since it runs under that shell (ui/piLayout.js
  // piShellVariant). There the saved `radarTimelineVisible` preference no
  // longer shows the timeline beside the rail.
  const priorityActive = piShellVariant() !== null && piLayoutState != null;
  const piScrubberEngaged = shellActive ? Boolean(shellTimelineEngaged) : (piLayoutState === "min" && piScrubberOpen);
  const timelineEngaged = priorityActive
    ? piScrubberEngaged
    : radarTimelineVisible;

  const currentMapTimestampIdx = useMemo(() => {
    if (!mapTimestamps || mapTimestamps.length === 0) return 0;
    // Timeline not engaged ⇒ resolve to the newest past frame, whatever
    // radarFrameIdx holds. This is what keeps a hidden radar tracking
    // "now" across the 10-min frame refreshes (the pre-v7 snap effect
    // re-ran on every refresh via its mapTimestamps/lastPastIdx deps and
    // re-pinned the state; this derivation does the same job with no
    // state write), and it also neutralises a stray animation tick that
    // lands between the hide and the interval cleanup — the display
    // ignores the drifted index.
    if (!timelineEngaged) return lastPastIdx;
    if (radarFrameIdx < 0 || radarFrameIdx >= mapTimestamps.length) return lastPastIdx;
    return radarFrameIdx;
  }, [radarFrameIdx, mapTimestamps, lastPastIdx, timelineEngaged]);

  // The displayed frame is a pure derivation of the resolved index —
  // formerly `mapTimestamp` state kept in sync by an effect
  // (react-hooks/set-state-in-effect); its only consumer is the radar
  // frame window below (which mounted layer is visible).
  const mapTimestamp = mapTimestamps ? mapTimestamps[currentMapTimestampIdx] : null;

  // Poll /api/radar-risk every 5 min (and on mapGeo / config changes) to
  // colour the dashed circles by intensity. Gated by the same conditions
  // as the circles themselves — fetching when the rings aren't visible
  // would be wasted work.
  // The risk fetch is intentionally NOT gated on aiSummaryAvailable. The
  // /api/radar-risk endpoint is purely deterministic — RainViewer tile
  // sampling + tier classification, no LLM call — so the AlertBanner and
  // dashed circles it feeds are useful even without an Anthropic key. The
  // AI summary's third paragraph is the only Claude-dependent surface,
  // and that's gated server-side in aiSummaryCtrl.js.
  const riskFetchEnabled = radarAnalysisEnabled && Boolean(mapGeo);
  useEffect(() => {
    if (!riskFetchEnabled) {
      // Clear the rings/samples ONE TICK later: these setters are context
      // actions (AppContext state), so neither a synchronous effect-body
      // write (react-hooks/set-state-in-effect) nor a render-phase write
      // (cross-component) is allowed. The cleanup cancels a pending clear
      // if the flag flips back before it fires.
      const clearId = setTimeout(() => {
        setInnerRisk(null);
        setOuterRisk(null);
        setInnerTrend("stable");
        setOuterTrend("stable");
        setInnerBumped(false);
        setOuterBumped(false);
        setInnerTrendConfidence(0);
        setOuterTrendConfidence(0);
        setInnerDirectionVectors([]);
        setOuterDirectionVectors([]);
        setRiskSamples(new Map());
      }, 0);
      return () => clearTimeout(clearId);
    }
    // Cancellation flag (same pattern as AppContext's AQI / pollen
    // effects): a slow response keyed to the previous position must not
    // land after a pan and paint the rings/samples of the wrong place.
    let cancelled = false;
    const fetchRisk = () => {
      const params = new URLSearchParams({
        lat: mapGeo.latitude,
        lon: mapGeo.longitude,
        distanceUnit,
      });
      axios
        .get(`/api/radar-risk?${params}`)
        .then((res) => {
          if (cancelled) return;
          setInnerRisk(res.data?.inner?.level || "calm");
          setOuterRisk(res.data?.outer?.level || null);
          setInnerTrend(res.data?.inner?.trend || "stable");
          setOuterTrend(res.data?.outer?.trend || "stable");
          setInnerBumped(Boolean(res.data?.inner?.bumped));
          setOuterBumped(Boolean(res.data?.outer?.bumped));
          setInnerTrendConfidence(Number(res.data?.inner?.trendConfidence) || 0);
          setOuterTrendConfidence(Number(res.data?.outer?.trendConfidence) || 0);
          setInnerDirectionVectors(Array.isArray(res.data?.inner?.directionVectors) ? res.data.inner.directionVectors : []);
          setOuterDirectionVectors(Array.isArray(res.data?.outer?.directionVectors) ? res.data.outer.directionVectors : []);
          // Build the lookup map from inner + outer samples. Same
          // direction:distance keying as buildSamplingPoints, so the
          // renderer can colour each dot in O(1).
          const map = new Map();
          for (const s of res.data?.inner?.samples || []) {
            map.set(`${s.direction}:${s.distance}`, s.intensity);
          }
          for (const s of res.data?.outer?.samples || []) {
            map.set(`${s.direction}:${s.distance}`, s.intensity);
          }
          setRiskSamples(map);
        })
        .catch(() => {
          // Non-fatal — leave the previous colour in place. The endpoint
          // returns 503 when RainViewer is unreachable; clearing here would
          // make the ring flash neutral on every transient failure.
        });
    };
    fetchRisk();
    riskIntervalRef.current = setInterval(fetchRisk, RISK_REFRESH_INTERVAL);
    return () => {
      cancelled = true;
      clearInterval(riskIntervalRef.current);
      riskIntervalRef.current = null;
    };
  }, [riskFetchEnabled, mapGeo, distanceUnit, RISK_REFRESH_INTERVAL, setInnerRisk, setOuterRisk, setInnerTrend, setOuterTrend, setInnerBumped, setOuterBumped, setInnerTrendConfidence, setOuterTrendConfidence, setInnerDirectionVectors, setOuterDirectionVectors]);

  // The frame the next playback step lands on, as the tile URL template
  // its layer has (the same call as the layer's `url` prop, below), kept
  // in a ref for the playback timer: the timer asks the layers about it
  // (radarFrameLoadState) without being rebuilt at every step.
  const radarNextFrame = mapTimestamps && mapTimestamps.length > 0
    ? mapTimestamps[(currentMapTimestampIdx + 1) % mapTimestamps.length]
    : null;
  const radarNextPath = radarNextFrame ? radarNextFrame.path : null;
  useEffect(() => {
    if (radarNextPath == null) {
      radarNextUrlRef.current = null;
    } else {
      radarNextUrlRef.current = drawnSource === "librewxr"
        ? libreWxrTileUrl(radarNextPath, radarSnowScheme)
        : rainViewerTileUrl(radarNextPath);
    }
  }, [radarNextPath, drawnSource, radarSnowScheme]);

  // Radar animation: a timer that runs while animateWeatherMap is on. A
  // step comes due MAP_CYCLE_RATE / radarSpeed after the one before (1× /
  // 2× / 4× from the timeline's speed selector), and is taken only once
  // the next frame's tiles are in: the timer then asks again every
  // RADAR_STEP_POLL_MS, up to the limit in playbackStepAdvances (rule and
  // reasons: "Playback waits for the frame it steps onto" in
  // ui/radarFrameStack.js). With the tiles in the browser's cache every
  // step is taken when due, as with the fixed interval this replaces.
  useEffect(() => {
    let timer = null;

    // Freeze the radar animation in the v3.2 MAX state: there the map is a
    // decorative ~190 px thumbnail, so cycling RainViewer frames just burns
    // the Pi GPU. This doesn't touch the user's `animateWeatherMap`
    // preference — leaving MAX resumes it. (Overlay shell: with the map's
    // state, so a view stops the loop once its sheet has slid in.)
    if (mapTimestamps && animateWeatherMap && !isPiMaxView(mapLayoutState)) {
      const stepMs = MAP_CYCLE_RATE / radarSpeed;
      const startedAt = performance.now();
      let due = startedAt + stepMs;
      // Time between two steps: the chosen speed's, or slower while the
      // frames come from the network (paceNextStep).
      let pace = stepMs;
      // When the last steps were taken, oldest first: the frame a step
      // shows entered the window RADAR_PRELOAD_REACH steps before it.
      const stepTimes = Array(RADAR_PRELOAD_REACH).fill(startedAt);
      const tick = () => {
        const now = performance.now();
        const probe = radarFrameLoadState(radarNextUrlRef.current, Date.now());
        if (!playbackStepAdvances({ ...probe, lateMs: now - due })) {
          timer = setTimeout(tick, RADAR_STEP_POLL_MS);
          return;
        }
        setRadarFrameIdx((prev) => {
          // Advance from the resolved current index — which collapses
          // -1 (uninitialised) and out-of-range values into a valid one
          // — so a fresh play after a scrub or a frame-list reload
          // always picks up at the right position.
          const start = prev < 0 || prev >= mapTimestamps.length ? lastPastIdx : prev;
          return start + 1 >= mapTimestamps.length ? 0 : start + 1;
        });
        ({ due, pace } = paceNextStep({ due, now, stepMs, requestedAt: stepTimes.shift(), pace }));
        stepTimes.push(now);
        timer = setTimeout(tick, Math.max(0, due - now));
      };
      timer = setTimeout(tick, stepMs);
    }

    return () => clearTimeout(timer);
    // radarFrameIdx is intentionally NOT in the deps — the function
    // updater reads the latest value via React's `prev`, and the next
    // frame's URL comes from `radarNextUrlRef`, so the timer is not
    // rebuilt on every frame tick. Rebuilding it every step previously
    // starved button clicks.
  }, [animateWeatherMap, mapTimestamps, radarSpeed, lastPastIdx, mapLayoutState]);

  // Another frame source means another frame list: RainViewer sends 13
  // past frames, LibreWXR 12 past and 6 nowcast, so an index kept across
  // the switch would point at another moment (RainViewer's "now", index
  // 12, is LibreWXR's first forecast frame). The playhead goes back to
  // "not placed yet", and the block below anchors it on "now" when the
  // new list arrives (prev-compare adjust-on-change, local state).
  const [playheadIndexSource, setPlayheadIndexSource] = useState(radarIndexSource);
  if (radarIndexSource !== playheadIndexSource) {
    setPlayheadIndexSource(radarIndexSource);
    setRadarFrameIdx(-1);
  }

  // Initial mount: anchor the playhead at the most recent past frame
  // once the timestamps load, so the first paint shows current radar
  // (not the 90-min-old first historical frame). One-shot — once the
  // user scrubs or starts animation, radarFrameIdx is no longer < 0.
  // Applied DURING RENDER (adjust-on-change; radarFrameIdx is local
  // state, and the set converges immediately) rather than in an effect
  // (react-hooks/set-state-in-effect).
  if (mapTimestamps && radarFrameIdx < 0) {
    setRadarFrameIdx(lastPastIdx);
  }

  // When the timeline is not engaged the user must "see current radar"
  // (the toggleRadarTimelineVisible callback in AppContext also pauses
  // any running animation) — that guarantee lives in the
  // currentMapTimestampIdx derivation above, which pins the DISPLAYED
  // frame to the newest past frame for as long as the timeline is not
  // engaged, following every 10-min frame refresh. This block only
  // normalises the CONCRETE playhead state on each engagement
  // transition (prev-compare adjust-on-change, local state) so the
  // timeline (re)opens at "now" and any index drift a stray animation
  // tick left behind is cleaned up.
  const [prevTimelineEngaged, setPrevTimelineEngaged] = useState(timelineEngaged);
  if (timelineEngaged !== prevTimelineEngaged) {
    setPrevTimelineEngaged(timelineEngaged);
    if (mapTimestamps) {
      setRadarFrameIdx(lastPastIdx);
    }
  }

  // ── Refresh hold: load tracking and deadline ────────────────────────
  // The hold itself is decided during render with the slots, after the
  // early return below (see the radar frame window comment there, and
  // "Refresh hold" in ui/radarFrameStack.js); its hooks sit here, above
  // that return. While a frame is held, the layer of the frame the
  // playhead resolves to (the "pending" frame) gets these Leaflet
  // handlers, and the hold ends RADAR_HOLD_SETTLE_MS after that layer
  // fires `load` with no failed tile outstanding. Leaflet fires `load`
  // even when tiles failed (a failed tile counts as loaded), so
  // `tileerror` records the tile, and `tileload` (a cooldown retry that
  // succeeded), `tileunload` (the tile pruned) or `tileabort` (a zoom
  // change dropped the tile while its retry was in flight) forgets it.
  // A new batch
  // of tiles (`loading`: a pan or zoom) or a new failure cancels a flip
  // already scheduled. react-leaflet attaches the handlers before it adds
  // the layer to the map, so the first `load` can't be missed. The failed
  // tiles and the flip timer live in refs, touched only by the handlers
  // and the cleanups, never during render; the set is keyed on the
  // pending frame, so it survives a new handlers object.
  const pendingRadarPath = heldRadarPath != null && mapTimestamp && mapTimestamp.path !== heldRadarPath
    ? mapTimestamp.path
    : null;
  const radarHoldFailedTilesRef = useRef(null);
  const radarHoldFlipTimerRef = useRef(null);
  const radarHoldHandlers = useMemo(() => {
    if (pendingRadarPath == null) return undefined;
    const failedTiles = () => {
      const entry = radarHoldFailedTilesRef.current;
      if (entry && entry.path === pendingRadarPath) return entry.tiles;
      const tiles = new Set();
      radarHoldFailedTilesRef.current = { path: pendingRadarPath, tiles };
      return tiles;
    };
    const cancelFlip = () => {
      clearTimeout(radarHoldFlipTimerRef.current);
      radarHoldFlipTimerRef.current = null;
    };
    return {
      loading: cancelFlip,
      tileerror: ({ tile }) => {
        failedTiles().add(tile);
        cancelFlip();
      },
      tileload: ({ tile }) => {
        failedTiles().delete(tile);
      },
      tileunload: ({ tile }) => {
        failedTiles().delete(tile);
      },
      tileabort: ({ tile }) => {
        failedTiles().delete(tile);
      },
      load: () => {
        if (failedTiles().size > 0) return;
        cancelFlip();
        radarHoldFlipTimerRef.current = setTimeout(() => {
          radarHoldFlipTimerRef.current = null;
          // Ends only the hold these handlers were made for.
          setHeldRadarPath((held) => (held === heldRadarPath ? null : held));
        }, RADAR_HOLD_SETTLE_MS);
      },
    };
  }, [pendingRadarPath, heldRadarPath]);
  // A new pending frame, the end of the hold or an unmount drops the
  // scheduled flip and the failed tiles of the previous pending frame.
  useEffect(() => () => {
    clearTimeout(radarHoldFlipTimerRef.current);
    radarHoldFlipTimerRef.current = null;
    radarHoldFailedTilesRef.current = null;
  }, [pendingRadarPath, heldRadarPath]);
  // Deadline: the pending frame is shown RADAR_HOLD_DEADLINE_MS into the
  // hold whatever its state (a refused tile still waiting for its retry,
  // or no `load` at all: the zoom left the radar's range, the map has no
  // size, or a zoom out and back in before the other level's tiles
  // loaded, which Leaflet aborts without a `load` when the tiles of the
  // level returned to are already there).
  useEffect(() => {
    if (heldRadarPath == null) return undefined;
    const timer = setTimeout(() => {
      setHeldRadarPath((held) => (held === heldRadarPath ? null : held));
    }, RADAR_HOLD_DEADLINE_MS);
    return () => clearTimeout(timer);
  }, [heldRadarPath]);

  // ── Referentially-stable props for the react-leaflet layers ─────────
  // react-leaflet v4 compares props by reference: a fresh array/object
  // every render triggers setLatLng/setStyle on the underlying Leaflet
  // layers even when the values are identical — at 1-4 Hz during radar
  // animation that's constant no-op SVG work on Pi hardware. These memos
  // pin the identities to the actual inputs. (Declared before the
  // early-return below — hooks must run unconditionally.)
  // Keyed on the coordinates, not the mapGeo object identity — pollers
  // may hand back fresh-but-equal objects.
  const markerLat = mapGeo ? mapGeo.latitude : null;
  const markerLon = mapGeo ? mapGeo.longitude : null;
  const markerPosition = useMemo(
    () => (markerLat != null && markerLon != null ? [markerLat, markerLon] : null),
    [markerLat, markerLon]
  );
  const radiusRingOptions = useMemo(
    () => buildRadiusRingOptions(dark, nightRed),
    [dark, nightRed]
  );
  // Under the overlay shell the rail and the dock lie over the map, so the
  // survey popup's auto-pan keeps clear of them (padding derived from the
  // state's offset; Leaflet reads it when the popup opens). Outside it
  // nothing is added: Leaflet's default padding.
  const surveyPopupPadding = useMemo(
    () => (shellActive ? popupAutoPanPadding(railOffset) : NO_POPUP_PADDING),
    [shellActive, railOffset]
  );
  // The sampling grid is pure geodesic math over (centre, radius, unit) —
  // 161 points (481 extended) of offsetLatLon per call. Rebuilding it in
  // the render body recomputed the whole grid on every WeatherMap render.
  // Gated on the layer's visibility toggles too, so the grid isn't even
  // computed while the dots layer is hidden (the zoom gate stays in the
  // JSX — zoom changes often and the markers behind it are memoized).
  const samplingPoints = useMemo(
    () => (markerPosition && radarAnalysisEnabled && showSamplingPoints
      ? buildSamplingPoints(markerPosition, extendedRadarRadius, distanceUnit)
      : []),
    [markerPosition, radarAnalysisEnabled, showSamplingPoints, extendedRadarRadius, distanceUnit]
  );
  // Rendered markers memoized as a block: the per-dot pathOptions
  // literals get stable identities tied to the inputs that actually
  // change their colour (sample intensities, palette).
  const samplingPointMarkers = useMemo(() => samplingPoints.map(
    ({ position, key }, idx) => {
      // Each dot picks its colour from the sample's own intensity.
      // Clear (intensity 0 or unknown) keeps the neutral default
      // — same colour the dots had before this change. Coloured
      // tiers reuse RING_RISK_STYLE so the dots and the dashed
      // circle they belong to speak the same visual language.
      const intensity = riskSamples.get(key);
      const tier = tierForIntensity(intensity);
      const fillColor = tier
        ? DOT_COLOR_BY_TIER[dark ? "dark" : "light"][tier]
        : (dark ? "#f6f6f4" : "#3a3938");
      // Light-mode dots get a slightly larger radius and a solid
      // fill — the cream basemap eats thin strokes and low-opacity
      // fills. For coloured tiers in light mode, also wrap a
      // darker outline around the fill so an orange dot sitting on
      // an orange radar tile (same hue!) still reads as a marker
      // and not as part of the underlying band. Dark mode keeps
      // the original subtler look — the dark basemap provides
      // enough contrast that no separate outline is needed.
      const outlineNeeded = !dark && tier;
      return (
        <CircleMarker
          key={`sp-${idx}`}
          center={position}
          radius={dark ? 3 : 4}
          pathOptions={{
            color: outlineNeeded ? "#3a3938" : fillColor,
            fillColor,
            weight: outlineNeeded ? 1.5 : 1,
            opacity: 0.85,
            fillOpacity: dark ? 0.5 : 1,
          }}
        />
      );
    }
  ), [samplingPoints, riskSamples, dark]);

  if (!hasVal(latitude) || !hasVal(longitude) || !zoom || !mapApiKey) {
    return (
      <div className={`${styles.noMap} ${dark ? styles.dark : styles.light}`}>
        <div>Cannot retrieve map data.</div>
        <div>Did you enter an API key?</div>
      </div>
    );
  }

  // `withTimeline` re-anchors the legend/chip and the attribution strip
  // above the full-width timeline bar; without the bar they drop back
  // to the bottom edge (legend-without-timeline state). `withLegend`
  // does the mirror job for the MOBILE timeline: the design pins it at
  // 78px to clear the compact legend strip below, but with the legend
  // toggled off the strip isn't rendered and the bar must drop to the
  // bottom edge instead of floating over a hole (maintainer-reported;
  // the mock always showed the strip, so this combo wasn't specced).
  // v3.3 priority: the scrubber is a fullscreen-radar (MIN) tool, opened via the
  // ephemeral `piScrubberOpen` flag (the dock timeline button sets it + maximizes
  // to MIN) — never the shared persisted `radarTimelineVisible` pref, and never on
  // the cramped MID half-pane. Outside the priority model (desktop / mobile —
  // piLayoutState null or flag off) it falls back to the persisted pref exactly as
  // before. ONE boolean drives BOTH the wrapper padding AND the actual render
  // below, so they can't desync (no half-pane flash on a MIN→MID exit).
  // `priorityActive` + the engagement branch are hoisted above the
  // currentMapTimestampIdx memo (they also gate the pin-to-now
  // derivation); `timelineShown` adds the render-only conditions.
  // Under the overlay shell the scrubber is mounted wherever the legend is
  // (`scrubberMounted`), live only in MIN with the `piScrubberOpen` flag
  // (shellOverlays, from the switch's commit) and hidden, inert and stopped
  // otherwise; `timelineShown` then means its work runs, which the shell
  // only turns on once the switch to MIN has settled. `withTimeline` is
  // never set there: each of the shell's overlays keeps one place
  // (styles.css).
  const radarFrameSource = isFrameRadarSource(drawnSource);
  const timelineAvailable = Boolean(mapTimestamps && mapTimestamps.length > 0)
    && radarFrameSource;
  const timelineShown = timelineAvailable
    && (priorityActive
      ? timelineEngaged
      : (radarTimelineVisible && !isPiMaxView(chromeLayoutState)));
  const scrubberMounted = shellActive ? timelineAvailable : timelineShown;
  const legendShown = Boolean(mapTimestamps) && radarFrameSource && !hideRadarLegend;
  // The legend's snow bar: only while the tiles are drawn in a scheme that
  // has a snow ramp of its own (`radarSnowScheme`). A value of its own for
  // the same reason as the props below; it changes with a frame list,
  // never with a view switch.
  const legendSnowScale = radarSnowScheme != null;
  // The legend's and the scrubber's props, each a value of its own here (for
  // the overlay shell): the React Compiler memoizes an element on what its
  // JSX reads, so these expressions inline would make both elements depend
  // on the chrome's state (and on the presentation object), and a view
  // switch would hand RadarLegend and RadarTimeline a new element with
  // equal props: a render each. Under the overlay shell the legend ignores
  // `chipMode` (false there); the scrubber's props change with its own
  // presentation (MIN with the scrubber), its engagement, or never.
  const legendChipMode = !shellActive && isSmallScreen && (timelineShown || chromeLayoutState === "mid");
  const scrubberLive = shellOverlays ? shellOverlays.scrubber : undefined;
  const scrubberEngaged = shellOverlays ? timelineEngaged : undefined;
  const scrubberEngage = shellOverlays ? shellEngageTimeline : undefined;
  const scrubberOverlayRef = shellOverlays && shellElements ? shellElements.overlayRef : undefined;

  // Radar frame window (frame sources only, RainViewer and LibreWXR — the
  // ECCC WMS layer has no timeline). Each timeline step used to swap the single radar
  // TileLayer's `url`, so Leaflet dropped and re-created every visible
  // tile: the map blanked between frames, worst on wide viewports. Now
  // the mounted frames live in fixed layer slots: a step flips `opacity`
  // onto an already-loaded layer and retargets one hidden layer's url.
  // While the timeline is on screen and either
  // playing or parked off "now" (the newest past frame, lastPastIdx), the
  // displayed frame and two frames on each side are mounted (displayed
  // first), so in playback and step-by-step scrubbing the frame a step
  // lands on has loaded a couple of steps earlier; the first step off
  // "now" and a jump land on a cold frame, as before. Otherwise (bar
  // closed, open but paused on "now", Pi MAX) only the displayed frame is
  // mounted, as before, except while a frame-list refresh brings in a
  // new frame: the frame on screen is then held in its slot until the
  // new one has loaded in another (the refresh hold, below). Why a window
  // and not every frame (per-IP rate limit, view-change cost, Leaflet's
  // no-retry tiles, Pi 3B memory): ui/radarFrameStack.js. Technique
  // adapted from the Sweep fork (github.com/Aryeh95, commits 7e27e15 and
  // 2b0d0d1). The window is a pure derivation of the resolved playhead;
  // its frames are then placed in fixed layer slots (assignSlots), so a
  // step retargets a hidden layer instead of destroying one and creating
  // another. The slots are local state, adjusted during render like the
  // playhead above: assignSlots returns the same array when nothing
  // changed, so this converges in one extra render. Not in a pass that
  // has just queued a playhead snap (timeline engaged / disengaged, first
  // frame list): that pass still resolves the old playhead and is re-run
  // with the snapped one, and assignSlots depends on what it was given
  // before, so writing the stale window could move the loaded "now" layer
  // to another slot.
  const radarWindowActive = timelineShown
    && (animateWeatherMap || currentMapTimestampIdx !== lastPastIdx);
  const radarFrames = framesToMount(mapTimestamps, currentMapTimestampIdx, radarWindowActive);
  // Refresh hold: keep the frame on screen while a frame a refresh made
  // the displayed one loads (rule and sequence: "Refresh hold" in
  // ui/radarFrameStack.js; load tracking and deadline: the hooks above).
  // An ongoing hold ends here when the window turns active, the source
  // turns ECCC or the zoom leaves the radar's range. A new hold starts
  // only on a pass that sees a new frame list. The held frame is appended
  // to the window so it keeps its slot, and the new frame takes a free
  // slot as a new layer at opacity 0 instead of a url change on the
  // visible layer. The frame shown (opacity, in the layer map below) is
  // the held one while it lasts. Stored with the slots, and like them not
  // in a playhead-snap pass; the frame list seen is updated in ECCC mode
  // too, so switching back to a frame source can't start a hold on a
  // stale comparison.
  const targetRadarPath = mapTimestamp ? mapTimestamp.path : null;
  const radarHoldState = {
    targetPath: targetRadarPath,
    windowActive: radarWindowActive,
    source: drawnSource,
    zoom: currentMapZoom,
  };
  const radarShownBefore = heldRadarPath ?? onlyMountedPath(radarSlots);
  let radarHold = keepsRadarHold({ ...radarHoldState, held: heldRadarPath }) ? heldRadarPath : null;
  if (shouldHoldRadarFrame({
    ...radarHoldState,
    framesChanged: mapTimestamps !== radarFramesSeen,
    shownPath: radarShownBefore,
    mountedPaths: radarSlots,
  })) {
    radarHold = radarShownBefore;
  }
  const nextRadarSlots = assignSlots(radarSlots, withHeldFrame(radarFrames.map((f) => f.path), radarHold));
  const playheadSnapPending = timelineEngaged !== prevTimelineEngaged
    || (Boolean(mapTimestamps) && radarFrameIdx < 0);
  if (!playheadSnapPending) {
    if (nextRadarSlots !== radarSlots) setRadarSlots(nextRadarSlots);
    if (radarHold !== heldRadarPath) setHeldRadarPath(radarHold);
    if (mapTimestamps !== radarFramesSeen) setRadarFramesSeen(mapTimestamps);
  }

  return (
    <div
      className={`${styles.mapWrapper} ${timelineShown && !shellActive ? styles.withTimeline : ""} ${legendShown ? styles.withLegend : ""}`}
      /* LibreWXR's tiles have their own colours: the legend's scale
       * takes its swatches from them (styles.css). */
      data-radar-palette={drawnSource === "librewxr" ? "librewxr" : undefined}
    >
      <MapContainer
        center={[latitude, longitude]}
        zoom={zoom}
        /* Raised 16 → 18 (2026-06) after the AppContext slice split:
         * the May-2026 step-function degradation (slowdown at z=11,
         * 1 s at z=13, 5-7 s at z=15, frozen white-screen at z=17 on
         * an M4 iPad Pro) turned out to be largely REACT-RENDER churn
         * — every zoom step re-rendered the whole app through the
         * monolithic context — which the split fixed (zoom now only
         * re-renders radar-slice consumers; field-confirmed smooth at
         * max zoom on the kiosk). The OTHER half of that incident was
         * Safari's tile-cache memory pressure, which is mitigated by
         * `keepBuffer: 2` + `updateWhenIdle` below (kept) — but NOT
         * eliminated: re-test a sustained z=9→18 zoom/pan on the
         * original iPad before any further raise toward 20. streets-
         * v12 has genuine building-level detail at 17-18. The radar
         * overlays keep their own tighter caps (z=12 — that one is a
         * DATA-resolution bound, not a perf cap; see below). */
        maxZoom={18}
        style={{ width: "100%", height: "100%" }}
        attributionControl={false}
        /* Default zoom control replaced by an explicit <ZoomControl>
         * below so the +/- titles go through i18n (v3.1 Phase 3 —
         * the 40 px restyle itself lives in ui/reset.css). */
        zoomControl={false}
        touchZoom={true}
        dragging={true}
        fadeAnimation={false}
      >
        {chromeMounted && (
          <ZoomControl
            key={`zoom-${i18n.language}`}
            position="topleft"
            zoomInTitle={t("radar.zoomIn", { defaultValue: "Zoom in" })}
            zoomOutTitle={t("radar.zoomOut", { defaultValue: "Zoom out" })}
          />
        )}
        {shellElements && <ShellZoomInert shell={shellElements} lang={i18n.language} />}
        {shellElements && <ShellAttributionCorner register={shellElements.attributionRef} />}
        <MapClickHandler onClick={mapClickHandler} />
        <PanHandler panToCoords={panToCoords} setPanToCoords={setPanToCoords} railOffset={railOffset} />
        <InitialOffsetCentering railOffset={railOffset} markerPosition={markerPosition} />
        <RailOffsetTracker railOffset={railOffset} markerPosition={markerPosition} instant={instantRecentre} />
        <MapZoomTracker onZoomChange={setCurrentMapZoom} />
        <ZoomLevelHandler zoomToLevel={zoomToLevel} setZoomToLevel={setZoomToLevel} />
        <ZoomAnchorOffset railOffset={railOffset} />
        <MapResizer
          mobileRadarMaximized={mobileRadarMaximized}
          latitude={latitude}
          longitude={longitude}
          zoom={zoom}
        />
        {/* Drag inertia off under the OS reduced-motion preference, live. */}
        <MapInertia />
        {/* RadarFocusControl moved OUT of the MapContainer with v3.1
         * Phase 3 — it's now a standalone overlay button (rendered
         * after the map alongside RadarLegend/RadarTimeline), no
         * longer a Leaflet bar control. */}
        {/* ArrowToggleControl lived here pre-2.14.15 as an imperative
         * Leaflet control at the topleft. Moved to BottomDock so the
         * top-left of the map stays uncluttered (and the dock has
         * plenty of room for related radar toggles now that v3 gives
         * it a dedicated slab). See ControlButtons for the new entry,
         * gated on the same `radarAnalysisEnabled` flag. */}
        {/* v2.14.66: the Ukrainian flag (added by Leaflet v1.9.3 as a
         * humanitarian gesture) stays visible in every palette except
         * nightRed — its yellow stripe disrupts the dark-red basemap.
         * Earlier (v2.14.65) we toggled the `prefix` prop with a
         * `key`, which forced a remount and duplicated the tile-
         * layer attribution strings on every palette switch. Replaced
         * the React-side toggle with a pure CSS rule that hides
         * `.leaflet-attribution-flag` only when `data-palette` on
         * `.ambientRoot` resolves to `nightRed`. See ui/reset.css.
         * No remount, no duplicated attributions. */}
        {/* bottomright since v3.1 Phase 3: the timeline is now a
         * full-width bottom bar, so the strip docks above its right
         * end (offset in styles.css, rail-aware). The legal Mapbox +
         * OpenStreetMap + RainViewer attribution stays visible in every
         * state — including the mobile mini-card. */}
        <AttributionControl position="bottomright" />
        <TileLayer
          attribution={MAPBOX_ATTRIBUTION}
          url={`/api/tiles/${dark ? darkModeStyle : lightModeStyle}/{z}/{x}/{y}`}
          tileSize={512}
          zoomOffset={-1}
          maxZoom={18}
          /* `keepBuffer: 2` (Leaflet default, was 4 in v2.15.4) —
           * the wider buffer made zoom-out seamless on desktop but
           * doubled the resident tile count, which combined with
           * the 512px @2x tiles to balloon Safari iPad's tile-cache
           * memory at high zoom (the freeze trigger in May 2026
           * reports). 2 trades a brief white flash on rapid zoom-
           * out for ~half the memory footprint — acceptable since
           * the Mapbox tile proxy caches server-side and re-fetches
           * are essentially free. */
          keepBuffer={2}
          /* `updateWhenIdle: true` defers tile re-rendering until
           * the user finishes panning / zooming. Safari iOS's
           * default redraw-on-every-move was the dominant cost
           * during a sustained pan at z=14+: every touchmove
           * fired tile checks, transforms, and decode. Idle-mode
           * defers all that until the gesture ends. Lower CPU
           * on Pi kiosk too. */
          updateWhenIdle={true}
        />
        {drawnSource === "eccc" ? (
          // Environment Canada radar (RADAR_1KM_RRAI = rain precipitation rate
          // at 1 km, NA composite). 6-min update cadence vs RainViewer's ~10
          // min, dedicated authority for the Canadian fleet. No time-dimension
          // here — Phase A surfaces only the current frame; the timeline
          // scrubber and animation are hidden when this source is active.
          // Attribution per ECCC terms of use: "Canadian radar data was
          // provided courtesy of Environment Canada".
          <WMSTileLayer
            attribution='Radar courtesy <a href="https://www.canada.ca/en/environment-climate-change.html">Environment Canada</a>'
            url="https://geo.weather.gc.ca/geomet"
            params={{
              layers: "RADAR_1KM_RRAI",
              format: "image/png",
              transparent: true,
              version: "1.3.0",
            }}
            opacity={dark ? radarOpacityDark : radarOpacityLight}
            /* Radar has no useful resolution beyond z=12 (~1 km
             * per pixel native). Capping here also stops Safari
             * from upscaling the WMS PNG response via CSS transform
             * past ~z=15, which is the iPad freeze trigger. The
             * basemap keeps zooming up to z=18; only radar disappears. */
            maxZoom={12}
          />
        ) : nextRadarSlots.map((path, slot) => (path ? (drawnSource !== "librewxr" ? (
          /* One layer per slot (see `nextRadarSlots` above). The slot
           * key keeps each Leaflet layer alive across steps: a frame
           * keeps its slot while it stays in the window, a slot whose
           * frame left gets the entering frame's url, and only the
           * displayed frame is opaque. A url change goes through
           * Leaflet's setUrl → redraw, which during a pinch uses the
           * fractional zoom until the gesture ends — the old url swap
           * did the same on the visible layer. */
          <RadarTileLayer
            key={`rainviewer-slot-${slot}`}
            /* Same string on every frame layer: Leaflet's attribution
             * control counts duplicates and shows it once. */
            attribution='<a href="https://www.rainviewer.com/">RainViewer</a>'
            url={rainViewerTileUrl(path)}
            /* The frame shown: the held one during a refresh hold,
             * else the displayed one. `mapTimestamp.path` is read here,
             * in the map callback, on purpose: the React Compiler then
             * keys this whole JSX block, the ECCC layer included, on
             * `mapTimestamp`, a new object on every 10-min refresh, as
             * before the hold. Hoisting the path to a string would stop
             * the ECCC layer's accidental per-refresh redraw on a refresh
             * without a new RainViewer frame (ROADMAP technical debt:
             * that redraw is a separate decision). */
            opacity={path === (radarHold ?? mapTimestamp.path)
              ? (dark ? radarOpacityDark : radarOpacityLight)
              : 0}
            /* Refresh hold: the pending frame's layer reports its
             * tile loads and failures (radarHoldHandlers, memoised;
             * undefined on every other layer and without a hold). */
            eventHandlers={path === pendingRadarPath ? radarHoldHandlers : undefined}
            tileSize={512}
            zoomOffset={-1}
            /* Leaflet zoom 8 = z7 in the URL (zoomOffset -1), which
             * is RainViewer's max: z8+ answers HTTP 200 with a grey
             * "Zoom Level Not Supported" image that no tileerror
             * catches. test/rainViewerTiles.test.js pins these four
             * props. */
            maxNativeZoom={8}
            /* Radar tiles disappear at z=13+. Without a cap the
             * layer took TileLayer's default maxZoom (18), so
             * Leaflet stretched the z7 tiles by up to 1024× via CSS
             * transform — which crashed Safari on an iPad Pro M4 on
             * extended street-level zoom. Capping at 12 keeps the
             * radar useful (still showing 1 km resolution at city
             * blocks) without the extreme upscale that iOS's tile
             * compositor can't keep up with. The basemap below
             * keeps zooming up to 18; only the radar overlay
             * disappears past z=12. */
            maxZoom={12}
            /* `updateWhenIdle: true` defers tile loading until the
             * user finishes panning (no load on every move event) —
             * easier on Safari iOS's GPU than the default continuous
             * redraw. Side benefit: lower CPU on the Pi kiosk too. */
            updateWhenIdle={true}
            /* `updateWhenZooming: false`: a pinch (or flyTo) fetches
             * only the zoom level it ends on, not every integer level
             * it crosses — a cost paid once per mounted frame. */
            updateWhenZooming={false}
            /* keepBuffer matched to the basemap (2, default) so the
             * cache footprint stays bounded — per layer, so it also
             * caps what each hidden frame keeps off-screen. */
            keepBuffer={2}
          />
        ) : (
          /* The same layer for a LibreWXR frame: another host, format
           * and credit, a key of its own (a switch of source builds new
           * Leaflet layers instead of retargeting RainViewer's, and the
           * attribution strip follows; the key also tells a forecast
           * frame from an observed one, see `forecastPaths`), and the
           * SAME opacity, hold handlers and tile geometry as the
           * RainViewer layer above — every comment there applies.
           * LibreWXR serves tiles past z7, but the layer keeps
           * `maxNativeZoom` 8 all the same: a deeper native zoom is a
           * zoom change, not part of this source.
           * test/radarSources.test.js fails when the two layers' props
           * drift apart. */
          <RadarTileLayer
            key={`librewxr-slot-${slot}${forecastPaths.has(path) ? "-forecast" : ""}`}
            attribution={LIBREWXR_ATTRIBUTION}
            url={libreWxrTileUrl(path, radarSnowScheme)}
            opacity={path === (radarHold ?? mapTimestamp.path)
              ? (dark ? radarOpacityDark : radarOpacityLight)
              : 0}
            eventHandlers={path === pendingRadarPath ? radarHoldHandlers : undefined}
            /* Set to this frame's path once its cached copies have
             * expired: the layer then revalidates its tiles in place
             * (see `radarRecheckPath` above). */
            revalidate={path === radarRecheckPath ? path : undefined}
            tileSize={512}
            zoomOffset={-1}
            maxNativeZoom={8}
            maxZoom={12}
            updateWhenIdle={true}
            updateWhenZooming={false}
            keepBuffer={2}
          />
        )) : null))}
        {markerIsVisible && markerPosition ? (
          /* v2.14.65: custom target icon only in nightRed mode. In every
           * other palette the default Leaflet blue teardrop pin stays —
           * it's a familiar map idiom and reads cleanly on the day /
           * dusk / night basemaps. nightRed is the one palette where
           * a bright blue clashes hard with the deep-red background,
           * so we swap to the palette-aware target marker there. The
           * `key` forces the marker DOM to be recreated when nightRed
           * flips so Leaflet picks up the new icon. */
          nightRed ? (
            <Marker
              key="target"
              position={markerPosition}
              icon={LOCATION_MARKER_ICON}
              opacity={1}
            />
          ) : (
            <Marker
              key="default"
              position={markerPosition}
              opacity={0.65}
            />
          )
        ) : null}
        {/* Radar-analysis overlays — only visible when the AI summary feature
            is configured AND the radar analysis is enabled in advanced
            settings. Inner circle marks the default analysis zone (50 km or
            30 mi depending on distanceUnit); when extendedRadius is on, a
            second outer circle (100 km or 60 mi) joins it with the same
            dashed style. Sampling-point dots opt-in via a separate toggle
            so curious users can see exactly what the analyzer reads. Inner
            ring is always 16 directions × 10 distances; outer ring is 32
            directions × 10 distances when extendedRadius is on. */}
        {radarAnalysisEnabled && markerPosition && currentMapZoom < RING_HIDE_ZOOM ? (
          <RiskRing center={markerPosition} radius={innerRadiusMeters} risk={innerRisk} dark={dark} aiOff={!aiSummaryAvailable} nightRed={nightRed} />
        ) : null}
        {radarAnalysisEnabled && markerPosition && extendedRadarRadius && currentMapZoom < RING_HIDE_ZOOM ? (
          <RiskRing center={markerPosition} radius={outerRadiusMeters} risk={outerRisk} dark={dark} aiOff={!aiSummaryAvailable} nightRed={nightRed} />
        ) : null}
        {/* On-map radius chips ("50 km" / "100 km") at the rings' SE
            intersection (v3.1 Phase 3 — audit F7/F20). Same gates as
            the rings so the labels never outlive their circles; the
            mobile layout hides them in CSS. */}
        {radarAnalysisEnabled && markerPosition && currentMapZoom < RING_HIDE_ZOOM ? (
          <RingLabels
            center={markerPosition}
            distanceUnit={distanceUnit}
            extendedRadarRadius={extendedRadarRadius}
          />
        ) : null}
        {/* Nearby-alerts radius ring (Phase 2) — the user's survey extent,
            persistent while the layer is on. A cool-blue dotted circle
            (red dash-dot in nightRed) kept distinct from the radar risk
            rings. Hidden when zoomed in past the radar rings' threshold,
            same as them, since a 50-100 km circle is off-screen there.
            Independently gated on showAlertRing: a user can keep the alert
            polygons while hiding the ring (the ring is a round proxy for the
            survey radius; the polygon is the alert's real geometry). */}
        {showWeatherAlerts && showAlertRing && markerPosition && currentMapZoom < RING_HIDE_ZOOM ? (
          <Circle
            center={markerPosition}
            radius={alertRingMeters}
            pathOptions={radiusRingOptions}
          />
        ) : null}
        {radarAnalysisEnabled && markerPosition && showSamplingPoints && currentMapZoom < RING_HIDE_ZOOM
          ? samplingPointMarkers
          : null}
        {radarAnalysisEnabled && markerPosition && showDirectionArrows
          ? [
              ...innerDirectionVectors.map((v) => ({ ...v, _ring: "inner" })),
              ...outerDirectionVectors.map((v) => ({ ...v, _ring: "outer" })),
            ].map((v, idx) => {
              const bearingMap = v._ring === "inner" ? DIR_INNER_TO_BEARING : DIR_OUTER_TO_BEARING;
              const bearing = bearingMap[v.direction];
              if (bearing == null) return null;
              const path = buildArrowPath(
                markerPosition, bearing, v.peakDistance, v.magnitude, v.trend,
                KM_PER_UNIT[distanceUnit],
              );
              const baseColor = (ARROW_COLOR[v.trend] || ARROW_COLOR.approaching)[dark ? "dark" : "light"];
              // Opacity reflects confidence — the user sees at a glance which
              // arrows are well-supported by the data and which are tentative.
              // Floor at 0.25 so even low-confidence arrows stay visible
              // (they're already filtered to non-stable directions, so we
              // want to surface them; we just want them visually "softer").
              const opacity = Math.max(0.25, Math.min(1, (v.confidence || 0) / 100));
              // Stroke weight scales gently with peak intensity so heavier
              // bands read as thicker arrows. Cap at 4 px to avoid clutter.
              const weight = Math.min(4, 1.5 + (v.peakIntensity || 0) * 0.4);
              return (
                <Polyline
                  key={`arrow-${v._ring}-${v.direction}-${idx}`}
                  positions={path}
                  pathOptions={{
                    color: baseColor,
                    weight,
                    opacity,
                    lineCap: "round",
                    lineJoin: "round",
                  }}
                />
              );
            })
          : null}
        {/* Phase 4d (2026-05-28): polygon overlay of the alert zone
          * the user picked via AlertDetailInline's "Voir sur la carte"
          * button. Renders nothing when highlightedAlertId is null
          * or the matching alert has no geometry. The component
          * fitBounds-zooms on mount via useMap so the polygon is
          * actually visible after the user taps. */}
        <AlertGeometryOverlay
          highlightedAlertId={highlightedAlertId}
          govAlerts={govAlerts}
          nightRed={nightRed}
          dark={dark}
        />
        {/* Nearby-alerts survey polygons (Phase 2) — every active alert
            within the radius, painted tier-coloured. Display-only; gated
            on the layer toggle (OFF by default until the Phase 3 dock
            button). Never moves the map. */}
        {showWeatherAlerts ? <NearbyAlertsOverlay alerts={nearbyAlerts} nightRed={nightRed} dark={dark} /> : null}
        {/* Survey tap popup (Phase 3b): opens at the tapped point when it
            landed inside one or more alert polygons. Lightweight subject +
            a single "Re-center here" that re-activates the point-based path. */}
        {showWeatherAlerts && surveyPopup ? (
          <Popup
            {...surveyPopupPadding}
            position={surveyPopup.latlng}
            className={styles.surveyPopupWrapper}
            eventHandlers={{ remove: () => setSurveyPopup(null) }}
          >
            <SurveyAlertContent alerts={surveyPopup.alerts} onRecenter={handleSurveyRecenter} />
          </Popup>
        ) : null}
      </MapContainer>
      {/* Radar-focus toggle — standalone overlay button under the zoom
          stack (v3.1 Phase 3; formerly a Leaflet bar control inside the
          MapContainer). Rendered when LayoutDesktop OR LayoutPi is the
          active layout (one of the two sentinels is non-null); tapping
          it hides HeroBand + rail so the radar fills the viewport, and
          a short toast confirms the toggle. LayoutMobile has its own
          maximize button on the inset card (same icon pair). */}
      {chromeMounted
        && ((desktopRadarMaximized !== null && desktopRadarMaximized !== undefined)
        || (piRadarMaximized !== null && piRadarMaximized !== undefined)) && (
        <RadarFocusControl
          active={Boolean(piRadarMaximized != null ? piFocusShown : desktopRadarMaximized)}
          onToggle={() => {
            if (piRadarMaximized != null) {
              setPiRadarMaximized(!piRadarMaximized);
            } else {
              setDesktopRadarMaximized(!desktopRadarMaximized);
            }
          }}
          titleOn={t("controls.restorePanels", { defaultValue: "Restore panels" })}
          titleOff={t("controls.focusRadar", { defaultValue: "Focus radar" })}
          shell={shellElements}
        />
      )}
      {/* Legend + timeline are RainViewer-specific (the legend's colour
          scale matches RainViewer's intensity-encoded palette, and the
          timeline drives RainViewer's frame URLs). Hidden entirely when
          radarSource is ECCC — Phase A doesn't bring scrubbing across.

          Short screens (≤ 520 px height) get the legend as a compact
          "(i)" chip instead of the card wherever the map can't spare the
          room — the Q5 mutual-exclusion rule from the Phase 3 design:
          the legend stays one tap away instead of vanishing.
          - Timeline bar on screen: keyed on `timelineShown`, the boolean
            that also re-anchors the legend above the bar (`withTimeline`),
            never on the persisted `radarTimelineVisible` pref. In the
            v3.3 priority model the MIN scrubber follows the ephemeral
            `piScrubberOpen` flag instead, so keying on the pref put the
            full card over the open scrubber whenever it was saved false.
          - LayoutPi's MID pane: the 7" glance map is ~470 × 390 px, and
            the card (~190 px tall with the nearby-alerts section, ~215 px
            at font size L) would cover half its height and part of the
            analysis rings. (Under the overlay shell the map stays
            800 × 480, but the area the rail and dock leave clear is
            490 × 422, so the same reasoning holds; the chip then sits
            above the dock band, styles.css.)
          The fullscreen MIN radar without the scrubber has the room and
          keeps the card. Under the overlay shell RadarLegend renders the
          chip, the card and the raised chip together and the shell
          registry's presentation names the live one (the others hidden and
          inert; the registry sets that `inert` by hand in the switch's
          commit, so a switch hands the legend no new prop), and the scrubber
          stays mounted with `shellLive` saying whether it is live
          (ui/piShellGeometry.js overlayPresentation) and `shellEngaged`
          whether its work runs yet: live from the switch's commit and
          visible from 150 ms, it takes every tap (bar the second tap of a
          double tap on the dock's timeline button, which the dock band's
          double-tap guard over that click, LayoutPi, and the event guard
          that button arms, ui/tapGuard.js, swallow); the first one before
          the switch to MIN has settled engages its work at once
          (`onShellEngage`, one synchronous commit) and then acts normally,
          so no scrub is pinned back to "now" and lost. */}
      {mapTimestamps && radarFrameSource && !hideRadarLegend && chromeMounted && (
        <RadarLegend
          dark={dark}
          chipMode={legendChipMode}
          shell={shellElements}
          snowScale={legendSnowScale}
        />
      )}
      {scrubberMounted && (
        <RadarTimeline
          frames={mapTimestamps}
          currentIdx={currentMapTimestampIdx}
          onScrub={setRadarFrameIdx}
          timezone={mapTimezone}
          dark={dark}
          compact={isSmallScreen || isNarrow}
          sourceStale={timestampsStale}
          sourceName={frameSourceLabel(radarIndexSource)}
          standsInFor={radarFallbackActive ? frameSourceLabel(radarSource) : undefined}
          shellLive={scrubberLive}
          shellEngaged={scrubberEngaged}
          onShellEngage={scrubberEngage}
          overlayRef={scrubberOverlayRef}
        />
      )}
    </div>
  );
};

WeatherMap.propTypes = {
  zoom: PropTypes.number.isRequired,
  dark: PropTypes.bool,
  shellChromeState: PropTypes.string,
  shellMapState: PropTypes.string,
  shellInstantRecentre: PropTypes.bool,
  shellTimelineEngaged: PropTypes.bool,
  shellEngageTimeline: PropTypes.func,
  shellElements: PropTypes.shape({
    overlayRef: PropTypes.func.isRequired,
    attributionRef: PropTypes.func.isRequired,
    viewChromeRef: PropTypes.func.isRequired,
    presentation: PropTypes.func.isRequired,
    viewHidden: PropTypes.func.isRequired,
    subscribe: PropTypes.func.isRequired,
  }),
};


// A frame index is one small JSON: past this, the read has failed. Without
// a limit, an index that never answers would also hold back the stand-in
// rule, which waits for RainViewer's read (see the frame-index effect).
const FRAME_INDEX_TIMEOUT_MS = 10_000;

/**
 * Fetches a frame source's index (ui/radarSources.js) and returns its past
 * + nowcast frames as a single time-ordered array, each frame tagged
 * `kind: "past" | "nowcast"`. Past frames come every 10 min over the last
 * 2 h (RainViewer: 13 frames; LibreWXR: 12). Nowcast frames are the
 * source's short-range precipitation forecast; surfacing them in the
 * timeline lets the user scrub past the present moment. LibreWXR sends 6
 * (10 to 60 min ahead). RainViewer used to send 3 and has sent none since
 * at least 2026-10-10 (`radar.nowcast: []`): its timeline then ends at
 * "now".
 *
 * @param {string} source - Frame source ("rainviewer" or "librewxr").
 * @returns {Promise<Array<{time: number, path: string, kind: "past"|"nowcast"}>>} Combined past + nowcast frames in time order.
 */
function getMapTimestamps(source) {
  return getFrameIndex(source).then((index) => index.frames);
}

/**
 * Fetches a frame source's index and returns what the map draws from it:
 * the frames (as `getMapTimestamps`) and the number of the source's snow
 * scheme when the index offers it (LibreWXR; ui/radarSources.js
 * `snowSchemeFromIndex`).
 *
 * @param {string} source - Frame source ("rainviewer" or "librewxr").
 * @returns {Promise<{frames: Array<{time: number, path: string, kind: "past"|"nowcast"}>, snowScheme: ?number}>} The frames and the snow scheme number (null: none offered).
 */
function getFrameIndex(source) {
  return axios.get(frameIndexUrl(source), { timeout: FRAME_INDEX_TIMEOUT_MS }).then((res) => ({
    frames: framesFromIndex(res.data),
    snowScheme: snowSchemeFromIndex(source, res.data),
  }));
}

export default WeatherMap;
