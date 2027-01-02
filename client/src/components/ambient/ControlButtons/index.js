import React, { useContext, useState, useRef, useEffect, useLayoutEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  AppActionsContext,
  SystemContext,
  PiLayoutContext,
  UiPrefsContext,
  AlertsContext,
} from "~/AppContext";
import { piShellVariant } from "~/ui/piLayout";
import { isFrameRadarSource } from "~/ui/radarSources";
import PlacesPopover from "~/components/ambient/PlacesPopover";
import DockOverflowMenu from "~/components/ambient/DockOverflowMenu";
import useTapGuard from "~/hooks/useTapGuard";
import styles from "./styles.css";
import { InlineIcon } from "@iconify/react";

/* All icons unified to the IBM Carbon family (v2.14.71) — pre-v2.14.71
 * the dock mixed 5 different icon sets (carbon / ic / material-symbols
 * / map) with inconsistent stroke weights and corner radii. Carbon
 * gives a single 24×24 grid with a 2-px stroke across every glyph for
 * a coherent visual rhythm in the dock. */
import centerCircleIcon from "@iconify/icons-carbon/center-circle";
import locationFilledIcon from "@iconify/icons-carbon/location-filled";
import locationOutlineIcon from "@iconify/icons-carbon/location";
import timePlotIcon from "@iconify/icons-carbon/time-plot";
import windGustsIcon from "@iconify/icons-carbon/wind-gusts";
import legendIcon from "@iconify/icons-carbon/legend";
import warningAltIcon from "@iconify/icons-carbon/warning-alt";
import contrastIcon from "@iconify/icons-carbon/contrast";
import automaticIcon from "@iconify/icons-carbon/automatic";
import moonIcon from "@iconify/icons-carbon/moon";
import settingsIcon from "@iconify/icons-carbon/settings";
import bugIcon from "@iconify/icons-carbon/debug";
import upgradeIcon from "@iconify/icons-carbon/upgrade";
import circleDashIcon from "@iconify/icons-carbon/circle-dash";
/* Places (favorites) opener. `bookmark` rather than the semantically
 * closer `location-star`: that one draws a map pin, and `location` /
 * `location-filled` are already the marker-visibility toggle one button
 * away in this same group — two pin glyphs side by side would read as one
 * control with two states. */
import bookmarkIcon from "@iconify/icons-carbon/bookmark";
/* Per the v3.1 synthesis design (Claude Design), the AI summary
 * toggle uses the universal 4-point-sparkle "auto-awesome" glyph
 * — the de-facto AI icon across modern UIs (Gemini, Copilot, ChatGPT).
 * Carbon's family doesn't ship a clean 4-point star equivalent
 * (`asterisk` is 6-point, `magic-wand` is a wand + sparkles, `bot`
 * was a robot face that read as "automated chatbot" rather than
 * "Claude-generated summary"). Breaking the Carbon-only convention
 * for this single icon is the right trade — the visual semantics
 * matter more than the family purity. */
import sparkleIcon from "@iconify/icons-material-symbols/auto-awesome-outline";
/* Forecast view-open (rail-affordance redesign 2026-06-24). A vertical
 * column-chart Carbon glyph — deliberately NOT a weather glyph and NOT a
 * generic expand/⤢ (that would re-introduce the maximize ambiguity the
 * redesign removed from NowcastLine). Visually distinct from `timePlotIcon`
 * (the timeline button), so no collision in the dock set. */
import chartColumnIcon from "@iconify/icons-carbon/chart-column";
import renewIcon from "@iconify/icons-carbon/renew";

// Inline color for the moon icon — the "blood moon" / lunar-eclipse
// red that's also the nightRed palette's accent. Applied as a literal
// because we want the same red regardless of the active palette so
// the icon reads as a constant "this button is about the red palette"
// signal. See ControlButtons styles + state-rendering notes below.
const MOON_COLOR = "#c44040";

// Worst-tier colour for the nearby-alerts count badge. Dark ink on the
// yellow tier (the gold is too light for white text); white otherwise.
const NEARBY_TIER_BADGE = {
  red: { bg: "#e60000", fg: "#fff" },
  orange: { bg: "#ee7710", fg: "#fff" },
  yellow: { bg: "#f0c000", fg: "#2a2008" },
};

// Toast auto-dismiss window. 2500 ms is long enough to read a short
// localized phrase ("Mode auto activé") on a 7" kiosk without dragging
// past the user's next intended tap.
const TOAST_TIMEOUT = 2500;

// The two view buttons' glyphs (AI, forecast), one element each for the
// module's lifetime (the remedy LocationName's pin got too): their buttons'
// down state follows `piLayoutState`, so the React Compiler rebuilt each
// button, glyph included, at every LayoutPi switch, and Iconify's
// InlineIcon then rewrote its SVG's innerHTML (two SVG rewrites in the
// dock's group per switch). An equal element is skipped; the DOM is the
// same.
const AI_VIEW_ICON = <InlineIcon icon={sparkleIcon} />;
const FORECAST_VIEW_ICON = <InlineIcon icon={chartColumnIcon} />;

/**
 * Buttons group component.
 *
 * Rendered by the v3 `BottomDock`: the buttons are split into
 * labelled categories — Map (radar view controls), Views (full-rail
 * content views), Display (palette / mode), System (app-level
 * actions) — with hairline separators between groups. Matches the
 * Phase 1 toolbar of the v3.1 synthesis design. Group labels are
 * CSS-hidden on the 7" Pi kiosk and on mobile to save horizontal
 * room.
 *
 * Every button is wrapped in its own `<div onClick>` so the toast
 * positioning logic (which measures the tapped button's bounding
 * rect via `e.currentTarget`) works uniformly.
 *
 * On LayoutPi's overlay shell (`piShellVariant()`: every LayoutPi, the
 * taller panels' stacked rail included), the buttons are 44 px targets (`--ctrl-btn-size`, set on the
 * overlay shell's dock by BottomDock/styles.css) and four of them leave the
 * row for a "···" overflow menu (`DockOverflowMenu`) after the System group:
 * marker, legend (frame radar sources only), and the localhost + DEBUG analysis-rings
 * and debug-panel toggles. The update button stays in the row. The menu rows
 * run the same actions as the buttons they replace. Every dock toast there,
 * a menu row's included, is centred over the map area the rail and dock
 * leave clear, 8 px above the legend chip, instead of anchored on its button
 * (styles.css), and is dropped once the layout leaves MID, so it can't
 * replay when the dock comes back. Off the overlay shell none of this
 * renders.
 *
 * @returns {JSX.Element} Control buttons
 */
const ControlButtons = () => {
  const { t } = useTranslation();
  const {
    setDarkMode,
    saveDarkModeAuto,
    saveAdvancedSleepFlag,
    saveAdvancedAiFlag,
    saveAiSummaryUserVisible,
    resetMapPosition,
    toggleMarker,
    toggleRadarTimelineVisible,
    toggleDirectionArrows,
    toggleWeatherAlerts,
    saveHideRadarLegend,
    toggleSettingsMenuOpen,
    toggleDebugMenuOpen,
    setUpdateModalOpen,
    setPiLayoutState,
    setPiScrubberOpen,
  } = useContext(AppActionsContext);
  // The dock's view buttons (AI, forecast) arm the double-tap guard first
  // (ui/tapGuard.js — a keyboard activation does not arm it), on the
  // overlay shell's dock only, so on every LayoutPi (guardViewTap below).
  // So does the timeline button there (`dockOverflow`), whose switch to
  // MIN brings the radar scrubber's track under the finger.
  const guardTap = useTapGuard();
  const {
    sleepNightMode,
    isLocal,
    debugEnabled,
    settingsMenuOpen,
    debugMenuOpen,
    updateAvailable,
    updateModalOpen,
    mobileRadarMaximized,
  } = useContext(SystemContext);
  const { piLayoutState } = useContext(PiLayoutContext);
  const {
    darkMode,
    darkModeAuto,
    radarAnalysisEnabled,
    aiSummaryAvailable,
    aiSummaryUserVisible,
    markerIsVisible,
    radarTimelineVisible,
    radarSource,
    showDirectionArrows,
    hideRadarLegend,
    mouseHide,
  } = useContext(UiPrefsContext);
  const {
    showWeatherAlerts,
    nearbyAlerts,
  } = useContext(AlertsContext);

  // Any LayoutPi dock, v3.2 stacked rail or v3.3 priority views alike:
  // LayoutPi sets piLayoutState ("mid") on mount in both. Drives the
  // view-open buttons that must work on every Pi panel (IA, forecast).
  const inPiDock = piLayoutState != null;
  // LayoutPi's overlay shell. piShellVariant() is the same constant on
  // every layout, and a non-null piLayoutState means LayoutPi (not
  // LayoutDesktop or LayoutMobile) is mounted, bar the commit of a layout
  // switch (LayoutPi sets and clears it in a passive effect) — the same
  // pair LayoutPi uses to stamp `data-pi-shell`, which sizes these buttons
  // to 44 px. Under it the marker, legend, rings and debug buttons move to
  // the "···" menu. So, since every LayoutPi takes that shell: every
  // LayoutPi dock.
  const dockOverflow = inPiDock && piShellVariant() !== null;
  // The overlay shell's dock also decides where the radar timeline lives
  // (the button maximizes to MIN so the scrubber gets the full radar
  // width, never the strip beside the rail) and whether the view buttons
  // guard a double tap. The name dates from when the priority views and
  // the overlay shell were one gate (`priorityViewsEnabled() &&
  // piLayoutState != null`); both follow the shell, so the stacked rail
  // of the taller panels gets them too.
  const inPriorityDock = dockOverflow;
  // The view buttons' double-tap guard (AI, forecast), armed under the
  // overlay shell (ui/tapGuard.js): the view's sheet slides in while the
  // dock slides away under the finger, on the stacked rail's panels as on
  // the 7".
  const guardViewTap = (e) => {
    if (inPriorityDock) guardTap(e);
  };
  // Gates of the conditional buttons, shared by the row buttons and their
  // overflow-menu rows.
  const hasLegend = isFrameRadarSource(radarSource);
  const hasDebugTools = isLocal && debugEnabled;

  // Places popover — local open state, anchored to its dock button. Kept
  // here rather than in AppContext: no other component needs to know
  // whether this popover is open (the "local state first" rule).
  const placesRef = useRef(null);
  const [placesOpen, setPlacesOpen] = useState(false);

  // When LayoutMobile is active and the radar card is in mini mode,
  // the timeline scrubber and the precipitation legend are CSS-hidden
  // (the 220 px mini card doesn't have readable room for either —
  // see `LayoutMobile/styles.css`). Tapping the timeline / legend dock
  // buttons in that state would flip state without any visible effect,
  // confusing the user. Grey both buttons out and surface a short
  // toast hint when tapped — same disabled-button pattern the
  // direction-arrows button uses when `radarAnalysisEnabled` is off.
  //
  // The check uses strict `=== false` because the tri-state value is
  // `null` on Pi / Desktop layouts (where the timeline + legend are
  // always visible over the full-bleed map) — we only want to disable
  // when actively on mobile mini.
  const radarOverlaysDisabled = mobileRadarMaximized === false;

  // Nearby-alerts count badge — number in the radius, coloured to the
  // worst tier present. nearbyAlerts is server-sorted severity-desc, so
  // entry 0 is the worst. Feeds the badge only; never the trigger path.
  const nearbyAlertCount = Array.isArray(nearbyAlerts) ? nearbyAlerts.length : 0;
  const nearbyWorst = NEARBY_TIER_BADGE[nearbyAlerts && nearbyAlerts[0] && nearbyAlerts[0].tier] || { bg: "#888888", fg: "#fff" };

  // Toast state — short transient label shown just above the dock to
  // confirm "what just happened" when the user taps a toggle. Each
  // tap bumps `toastId` so a fresh CSS animation re-fires even if the
  // text content happens to be identical to the previous toast. The
  // timeout ref lets us cancel a pending dismissal when a new toast
  // supersedes the current one.
  const [toast, setToast] = useState({ id: 0, message: "", x: null, bottom: null, fullWidth: false });
  const toastTimeoutRef = useRef(null);
  const toastIdRef = useRef(0);
  const containerRef = useRef(null);
  const toastRef = useRef(null);

  useEffect(() => () => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
  }, []);

  // The overlay shell's dock slides away once it is out of MID. In the
  // views it stays laid out and goes `visibility: hidden`, while a pending
  // toast's `toast-pop` keeps running unseen; back in MID within
  // TOAST_TIMEOUT, the still-mounted toast would reappear mid-animation,
  // out of context, and then vanish, unfaded, when its timer clears it. In
  // MIN, behind an `@supports (transition-behavior: allow-discrete)` gate
  // (LayoutPi/styles.css), it leaves the render (`display: none`) once its
  // slide is over, cancelling the animation instead: back in MID the toast
  // would replay from 0 %, out of context too. So on that dock a toast
  // is dropped as soon as piLayoutState leaves MID, adjusted during render
  // (no render of its own), the timeline button's own "Timeline shown"
  // included: it went with the exiting dock within 250 ms anyway. Only
  // while a toast is pending: the state alone tells the departure, so a
  // switch with no toast up — nearly all of them — pays this render no
  // second pass (tracking the last state seen in a state of its own, set at
  // every switch, would). A toast up outside MID is dropped too, whenever
  // it came: the dock's taps raise theirs in MID (the dock is inert
  // elsewhere, and the timeline button's comes with its own switch to MIN),
  // but Places' "set as default" raises its own when the request resolves
  // (PlacesPopover `onNotify`), maybe after the dock has gone; kept, that
  // one would show out of context if the dock came back within its 2.5 s,
  // the very case this drop is for. Off the overlay shell the tracked value
  // stays null, so nothing here ever runs.
  const toastShellState = dockOverflow ? piLayoutState : null;
  if (toast.message && toastShellState !== null && toastShellState !== "mid") {
    setToast((prev) => ({ ...prev, message: "" }));
  }

  // After the toast renders, clamp its horizontal position so the box
  // stays fully inside the viewport even when the tapped button is at
  // a screen edge. Without this, the leftmost button's toast bleeds
  // off the left edge and the rightmost button's toast bleeds off the
  // right edge — first / last characters get clipped. We measure the
  // rendered width here (vs. estimating from max-width) so short toasts
  // stay tightly anchored on the button while long ones get nudged
  // inward only as much as needed.
  //
  // Implementation: shift the toast's `translateX(-50%)` by an extra
  // delta via the `--toast-tx` custom property so the keyframes inherit
  // the same offset for free (their `translate(var(--toast-tx), …)`
  // pulls from the same variable). 12 px viewport margin matches the
  // `padding: 12px` on `.dock`.
  useLayoutEffect(() => {
    if (!toast.message || !toastRef.current || toast.x === null) return;
    // Runs in both modes — viewport-centred (`fullWidth`) and
    // button-anchored. In viewport-centred mode the clamp is a
    // safety net: `max-width: min(360px, calc(100vw - 24px))` keeps
    // the box inside the viewport so `shift` resolves to 0, but
    // leaving the check active defends against future content that
    // overflows via padding / border math.
    const el = toastRef.current;
    el.style.setProperty("--toast-tx", "-50%");
    const rect = el.getBoundingClientRect();
    const margin = 12;
    let shift = 0;
    if (rect.left < margin) shift = margin - rect.left;
    else if (rect.right > window.innerWidth - margin) {
      shift = (window.innerWidth - margin) - rect.right;
    }
    if (shift !== 0) {
      el.style.setProperty("--toast-tx", `calc(-50% + ${shift}px)`);
    }
  }, [toast.id, toast.message, toast.x, toast.fullWidth]);

  // Notify is called from each toggle's onClick. The optional event lets
  // us anchor the toast horizontally above the actual button that was
  // tapped (rather than always centred on the dock) — important on the
  // 7" kiosk where the leftmost button's toast appearing in the middle
  // of the screen reads as "nothing happened, that button is broken".
  //
  // v2.14.75: coordinates are now viewport-relative (used with
  // `position: fixed` in CSS) because the LayoutPi root has
  // `overflow: hidden` on `.layout`, which clipped the previous
  // container-relative `position: absolute` toast — on the 7" screen
  // and on any browser window resized below ~1280 px, the toast bled
  // upward out of the dock cell into the clipped region and only a
  // tiny sliver of its border was visible. Switching to fixed makes
  // the toast escape every ancestor's overflow clip.
  //
  // `x` is the centre X of the tapped button in viewport coordinates;
  // `bottom` is the distance from the viewport bottom to the top of
  // the tapped button (plus an 8 px gap), so the toast sits just above
  // the button regardless of where the dock lives in the layout.
  // Falls back to centred when no event is provided.
  // On the overlay shell's dock (`dockOverflow`) no toast is anchored:
  // every one takes the CSS fallback path, which the overlay-shell rule in
  // styles.css places centred over the cleared map zone, 8 px above the
  // legend chip.
  const notify = (key, e) => {
    let x = null;
    let bottom = null;
    let fullWidth = false;
    if (e && e.currentTarget && !dockOverflow) {
      const buttonRect = e.currentTarget.getBoundingClientRect();
      x = buttonRect.left + buttonRect.width / 2;
      bottom = window.innerHeight - buttonRect.top + 8;
      // On narrow viewports (≤ 600 px) the per-button anchoring
      // is dropped in favour of viewport centring. Two reasons,
      // resolved together by the same mode flip:
      //
      // (1) Per-button `left + transform: translateX(-50%)` lets
      //     the toast clip off-screen when the tapped button sits
      //     near the dock's right edge — the clamp `useLayoutEffect`
      //     shifts it back, but the rendered box is already
      //     narrow because the browser's shrink-to-fit width =
      //     `viewport - left` was tiny to start with. Symptom: a
      //     70-char French toast wrapping to 6+ lines that should
      //     fit on 2.
      //
      // (2) An earlier "fix" set both `left: 12px` and `right: 12px`
      //     to force the box wide enough to fit long toasts. That
      //     solved (1) but flipped to the opposite problem: short
      //     toasts ("Marqueur affiché", "Mode jour activé") stretched
      //     full-screen-width on phones with masses of empty
      //     horizontal space — read as "this is a bigger banner
      //     than it should be".
      //
      // Current mode: `left: 50%; --toast-tx: -50%` centres the
      // toast on the VIEWPORT (not the button). Width is intrinsic,
      // capped by the CSS `max-width: min(360px, calc(100vw - 24px))`
      // so long toasts get 360 px (~ 2 lines on Geist 13) and short
      // toasts stay as wide as their text. We lose the per-button
      // visual anchor on phones — accepted trade-off: on phones the
      // dock is small, the user's finger is right there, and
      // honest sizing wins over precise pointing.
      fullWidth = window.innerWidth <= 600;
    }
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToast({ id, message: t(key), x, bottom, fullWidth });
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setToast((prev) => (prev.id === id ? { ...prev, message: "" } : prev));
    }, TOAST_TIMEOUT);
  };

  // Each button JSX is built once and assigned to a named key, so
  // toast positioning (anchored on
  // `e.currentTarget.getBoundingClientRect()`) behaves identically
  // for every button.
  // Conditional buttons collapse to `null` when their gate is off,
  // and React skips rendering them without disturbing siblings.
  const btnRecenter = (
    <div
      key="recenter"
      onClick={(e) => { resetMapPosition(); notify("toasts.mapRecentered", e); }}
      title={t("controls.resetMapPosition")}
      aria-label={t("controls.resetMapPosition")}
    >
      <InlineIcon icon={centerCircleIcon} />
    </div>
  );
  // Favorite locations. Sits next to Recenter because it is the same
  // family — "where are we looking?" — rather than in the Views group,
  // which is Pi-only and means "open a full-rail content view".
  // Deliberately NOT flagged `data-dock-priority="secondary"`: it must stay
  // reachable on a narrow portrait phone, exactly like its Recenter sibling.
  const btnPlaces = (
    <div
      key="places"
      ref={placesRef}
      onClick={() => setPlacesOpen((prev) => !prev)}
      title={t(placesOpen ? "controls.closePlaces" : "controls.openPlaces")}
      aria-label={t(placesOpen ? "controls.closePlaces" : "controls.openPlaces")}
      aria-haspopup="dialog"
      aria-expanded={placesOpen}
    >
      <InlineIcon icon={bookmarkIcon} />
    </div>
  );
  // Location marker visibility toggle. State-based icon: filled
  // pin when the marker is visible, outline pin when hidden. The
  // filled-vs-outline pair reads as "this is the current state"
  // (rather than the older "show the action" convention, which
  // had a slash-through icon when the marker was ON — confusing
  // because the slash visually said "off" while the marker was
  // actually showing).
  // Action, label and icon are named so the overflow-menu row (below)
  // runs and shows exactly what this button does.
  const markerAction = (e) => { toggleMarker(); notify(markerIsVisible ? "toasts.markerHidden" : "toasts.markerShown", e); };
  const markerLabel = t(markerIsVisible ? "controls.hideMarker" : "controls.showMarker");
  const markerIcon = markerIsVisible ? locationFilledIcon : locationOutlineIcon;
  const btnMarker = (
    <div
      key="marker"
      onClick={markerAction}
      title={markerLabel}
      aria-label={markerLabel}
    >
      <InlineIcon
        icon={markerIcon}
      />
    </div>
  );
  // Toggles visibility of the radar timeline overlay over the
  // map. The icon (time-plot) signals "this opens time / chrono
  // controls" — the previous play-triangle was misleading because
  // tapping doesn't start playback, it just shows the scrubber UI
  // which has its own play button inside. Hidden when radarSource
  // is ECCC (the timeline scrubber drives a frame source's URLs,
  // RainViewer's or LibreWXR's, and has no equivalent on the WMS
  // layer).
  const btnTimeline = isFrameRadarSource(radarSource) ? (
    <div
      key="timeline"
      /* `data-dock-priority="secondary"` flags this button for
       * the dock's narrow-portrait collapse rule (see
       * BottomDock/styles.css). On phones in portrait the dock
       * hides secondary buttons to keep room for the essentials
       * (recenter, marker, contrast, refresh, settings, health
       * dot); rotating to landscape brings them back.
       *
       * Phase 3 follow-up: when the MOBILE RADAR IS MAXIMIZED the
       * flag is dropped — the timeline/legend are exactly the
       * controls that matter in that mode, and portrait had no way
       * to reach them (maintainer-reported; the only workaround was
       * toggling from a wide window/landscape). Mini mode keeps the
       * lean dock. */
      data-dock-priority={mobileRadarMaximized === true ? undefined : "secondary"}
      onClick={(e) => {
        if (radarOverlaysDisabled) {
          // Mobile mini mode — scrubber is hidden, tapping the
          // button would have no visible effect. Surface a hint
          // pointing the user to the radar's maximize button.
          notify("toasts.radarOverlaysNeedMaximize", e);
          return;
        }
        if (inPriorityDock) {
          // Overlay shell (every LayoutPi): the scrubber belongs on the fullscreen radar. Open it
          // on MIN via the EPHEMERAL piScrubberOpen flag — never the shared,
          // persisted radarTimelineVisible (a layout transition must not mutate
          // that v2/desktop/mobile pref). The dock is hidden in MIN, so this only
          // ever fires from the MID glance.
          // Under the overlay shell (`dockOverflow`), the switch slides the
          // dock away and brings the scrubber's track over the band, under
          // the finger: the double-tap guard first, as the view buttons
          // (ui/tapGuard.js) — for 300 ms a second tap inside the 60 × 58 px
          // box centred on this click is swallowed whole, its compatibility
          // mousedown and click included, so it can't seek the radar. This
          // first tap still opens the timeline at once, and the bar takes
          // every tap outside the box once it shows (the dock band shield's
          // cut-out, LayoutPi). It comes on top of the dock band's local
          // guard (LayoutPi `[data-pi-dock-guard]`, the band's height over
          // this click until the dock's slide has ended), which stays. An
          // overlay-shell measure only: off that shell this button arms
          // nothing.
          if (dockOverflow) guardTap(e);
          setPiScrubberOpen(true);
          setPiLayoutState("min");
          notify("toasts.timelineShown", e);
        } else {
          toggleRadarTimelineVisible();
          notify(radarTimelineVisible ? "toasts.timelineHidden" : "toasts.timelineShown", e);
        }
      }}
      className={`${radarOverlaysDisabled ? styles.buttonDisabled : ""} ${!inPriorityDock && radarTimelineVisible && !radarOverlaysDisabled ? styles.buttonDown : ""}`}
      title={radarOverlaysDisabled
        ? t("controls.radarOverlaysNeedMaximize")
        : t(!inPriorityDock && radarTimelineVisible ? "controls.hideTimeline" : "controls.showTimeline")}
      aria-label={radarOverlaysDisabled
        ? t("controls.radarOverlaysNeedMaximize")
        : t(!inPriorityDock && radarTimelineVisible ? "controls.hideTimeline" : "controls.showTimeline")}
      aria-disabled={radarOverlaysDisabled || undefined}
    >
      <InlineIcon icon={timePlotIcon} />
    </div>
  ) : null;
  // Direction-arrows toggle. The wind-gusts glyph reads as
  // "directional weather phenomenon" — more specific than a
  // generic arrow and lit the feature better than the previous
  // near-me arrow which read as a generic "external link".
  //
  // v2.14.74: when `radarAnalysisEnabled` is false the button stays
  // in the DOM but renders with `.buttonDisabled` (reduced opacity
  // + `pointer-events: none`) instead of being removed. This
  // preserves its slot in the flex row so toggling the debug
  // "radar rings" button doesn't make the remaining buttons slide
  // left/right to fill the gap, and the dimmed glyph still tells
  // the user "this control exists but needs the analysis rings to
  // be on". The title is rewritten to a hint ("Enable radar rings
  // first…") so a tooltip / aria-label still communicates why the
  // control is inactive.
  const btnArrows = (
    <div
      key="arrows"
      data-dock-priority="secondary"
      onClick={(e) => {
        if (!radarAnalysisEnabled) {
          // Tap on the disabled (dimmed) button surfaces a short
          // explanation toast instead of silently doing nothing —
          // the user sees the icon and tries it; without feedback
          // they would conclude the button is broken.
          notify("toasts.directionArrowsNeedRings", e);
          return;
        }
        toggleDirectionArrows();
        notify(showDirectionArrows ? "toasts.directionArrowsOff" : "toasts.directionArrowsOn", e);
      }}
      className={`${!radarAnalysisEnabled ? styles.buttonDisabled : ""} ${showDirectionArrows ? styles.buttonDown : ""}`}
      title={radarAnalysisEnabled
        ? t(showDirectionArrows ? "radar.hideDirectionArrows" : "radar.showDirectionArrows")
        : t("radar.directionArrowsNeedRings")}
      aria-label={radarAnalysisEnabled
        ? t(showDirectionArrows ? "radar.hideDirectionArrows" : "radar.showDirectionArrows")
        : t("radar.directionArrowsNeedRings")}
      aria-disabled={!radarAnalysisEnabled || undefined}
    >
      <InlineIcon icon={windGustsIcon} />
    </div>
  );
  // Legend visibility toggle. v2.14.72: dropped the `mapTimestamps`
  // part of the gate — that state lives in WeatherMap, not in
  // AppContext, so the check was always falsy and the button
  // never rendered (latent bug since the original v2 wiring).
  // The button now shows whenever the radar source is a frame source
  // (RainViewer or LibreWXR);
  // clicking it just flips `hideRadarLegend` regardless of whether
  // a legend is currently painted. When timestamps eventually
  // load, the legend follows the preference.
  // Action, label and ON state named for the overflow-menu row.
  const legendAction = (e) => {
    if (radarOverlaysDisabled) {
      notify("toasts.radarOverlaysNeedMaximize", e);
      return;
    }
    saveHideRadarLegend(!hideRadarLegend);
    notify(hideRadarLegend ? "toasts.legendShown" : "toasts.legendHidden", e);
  };
  const legendLabel = radarOverlaysDisabled
    ? t("controls.radarOverlaysNeedMaximize")
    : t(hideRadarLegend ? "controls.showRadarLegend" : "controls.hideRadarLegend");
  const legendOn = !hideRadarLegend && !radarOverlaysDisabled;
  const btnLegend = hasLegend ? (
    <div
      key="legend"
      /* Same maximized-mobile promotion as the timeline button above. */
      data-dock-priority={mobileRadarMaximized === true ? undefined : "secondary"}
      onClick={legendAction}
      className={`${radarOverlaysDisabled ? styles.buttonDisabled : ""} ${legendOn ? styles.buttonDown : ""}`}
      title={legendLabel}
      aria-label={legendLabel}
      aria-disabled={radarOverlaysDisabled || undefined}
    >
      <InlineIcon icon={legendIcon} />
    </div>
  ) : null;
  // Nearby-alerts overlay toggle (Phase 3). Warning-triangle glyph; same
  // localStorage-instant idiom + radarOverlaysDisabled gate as the legend
  // button. When ON and alerts are in range, a count badge coloured to
  // the worst tier present sits on the corner. Display-only — toggling
  // never touches the banner / SenseHat / eligibility path.
  const btnWeatherAlerts = (
    <div
      key="weatherAlerts"
      data-dock-priority="secondary"
      onClick={(e) => {
        if (radarOverlaysDisabled) {
          notify("toasts.radarOverlaysNeedMaximize", e);
          return;
        }
        toggleWeatherAlerts();
        notify(showWeatherAlerts ? "toasts.nearbyAlertsOff" : "toasts.nearbyAlertsOn", e);
      }}
      className={`${styles.alertToggle} ${radarOverlaysDisabled ? styles.buttonDisabled : ""} ${showWeatherAlerts && !radarOverlaysDisabled ? styles.buttonDown : ""}`}
      title={radarOverlaysDisabled
        ? t("controls.radarOverlaysNeedMaximize")
        : t(showWeatherAlerts ? "controls.hideNearbyAlerts" : "controls.showNearbyAlerts")}
      aria-label={radarOverlaysDisabled
        ? t("controls.radarOverlaysNeedMaximize")
        : t(showWeatherAlerts ? "controls.hideNearbyAlerts" : "controls.showNearbyAlerts")}
      aria-disabled={radarOverlaysDisabled || undefined}
    >
      <InlineIcon icon={warningAltIcon} />
      {showWeatherAlerts && nearbyAlertCount > 0 ? (
        <span
          className={styles.alertCountBadge}
          style={{ backgroundColor: nearbyWorst.bg, color: nearbyWorst.fg }}
        >
          {nearbyAlertCount}
        </span>
      ) : null}
    </div>
  );
  const btnContrast = (
    <div
      key="contrast"
      onClick={(e) => { setDarkMode(!darkMode); notify(darkMode ? "toasts.lightModeOn" : "toasts.darkModeOn", e); }}
      title={t(darkMode ? "controls.lightMode" : "controls.darkMode")}
      aria-label={t(darkMode ? "controls.lightMode" : "controls.darkMode")}
    >
      <InlineIcon icon={contrastIcon} />
    </div>
  );
  // Auto dark/light toggle (v2.14.71). Flips darkMode at the
  // local sunrise / sunset times pulled from sunrise-sunset.org.
  // `.buttonDown` active state mirrors the timeline + legend
  // toggles: when ON, the button reads as "pressed in" via the
  // palette's accent-soft fill.
  const btnAuto = (
    <div
      key="auto"
      data-dock-priority="secondary"
      onClick={(e) => { saveDarkModeAuto(!darkModeAuto); notify(darkModeAuto ? "toasts.autoModeOff" : "toasts.autoModeOn", e); }}
      className={`${darkModeAuto ? styles.buttonDown : ""}`}
      title={t(darkModeAuto ? "controls.disableAutoMode" : "controls.enableAutoMode")}
      aria-label={t(darkModeAuto ? "controls.disableAutoMode" : "controls.enableAutoMode")}
    >
      <InlineIcon icon={automaticIcon} />
    </div>
  );
  // Night-red (sleep-stage-1) palette toggle (v2.14.71). The
  // moon icon is rendered in MOON_COLOR (#c44040 — same as the
  // nightRed accent and matches "blood moon" / lunar eclipse
  // iconography) regardless of palette. When the mode is OFF
  // (day / dusk / night palettes) the red moon on the standard
  // dock surface reads as "dormant, ready to activate". When ON
  // (nightRed palette) the `.buttonDown` accent-soft fill behind
  // the moon signals "currently active, tap to deactivate" —
  // same toggle affordance as the timeline button.
  const btnNightRed = (
    <div
      key="nightRed"
      data-dock-priority="secondary"
      onClick={(e) => { saveAdvancedSleepFlag("nightMode", !sleepNightMode); notify(sleepNightMode ? "toasts.nightRedOff" : "toasts.nightRedOn", e); }}
      className={`${sleepNightMode ? styles.buttonDown : ""}`}
      title={t(sleepNightMode ? "controls.disableNightRed" : "controls.enableNightRed")}
      aria-label={t(sleepNightMode ? "controls.disableNightRed" : "controls.enableNightRed")}
    >
      <InlineIcon icon={moonIcon} style={{ color: MOON_COLOR }} />
    </div>
  );
  // App refresh — primarily for PWA standalone mode on iOS/Android
  // where the browser's reload UI isn't reachable. Useful elsewhere
  // too (Pi kiosk has no keyboard for Cmd/Ctrl+R). Short toast then
  // a small delay so the user sees the confirmation before the page
  // tears down.
  const btnRefresh = (
    <div
      key="refresh"
      onClick={(e) => {
        notify("toasts.refreshing", e);
        setTimeout(() => window.location.reload(), 200);
      }}
      title={t("controls.refreshApp")}
      aria-label={t("controls.refreshApp")}
    >
      <InlineIcon icon={renewIcon} />
    </div>
  );
  const btnSettings = (
    <div
      key="settings"
      onClick={(e) => { toggleSettingsMenuOpen(); notify(settingsMenuOpen ? "toasts.settingsClosed" : "toasts.settingsOpened", e); }}
      className={`${settingsMenuOpen ? styles.buttonDown : ""}`}
      title={t(settingsMenuOpen ? "controls.closeSettings" : "controls.openSettings")}
      aria-label={t(settingsMenuOpen ? "controls.closeSettings" : "controls.openSettings")}
    >
      <InlineIcon icon={settingsIcon} />
    </div>
  );
  // Action and label named for the overflow-menu row.
  const debugAction = (e) => { toggleDebugMenuOpen(); notify(debugMenuOpen ? "toasts.debugClosed" : "toasts.debugOpened", e); };
  const debugLabel = t(debugMenuOpen ? "controls.closeDebug" : "controls.openDebug");
  const btnDebug = hasDebugTools ? (
    <div
      key="debug"
      onClick={debugAction}
      className={`${debugMenuOpen ? styles.buttonDown : ""}`}
      title={debugLabel}
      aria-label={debugLabel}
    >
      <InlineIcon icon={bugIcon} />
    </div>
  ) : null;
  // Debug-only — quick toggle for the dashed analysis rings on
  // the map. Mirrors the `radarAnalysisEnabled` setting that
  // lives in AdvancedSettings → AI section; the dock button is
  // a convenience for live development / on-screen debugging.
  // The same `saveAdvancedAiFlag` setter is used so the change
  // round-trips to settings.json the same way the panel toggle
  // does. `carbon:circle-dash` literally depicts the dashed
  // rings the button controls.
  // Action and label named for the overflow-menu row.
  const ringsAction = (e) => { saveAdvancedAiFlag("radarAnalysisEnabled", !radarAnalysisEnabled); notify(radarAnalysisEnabled ? "toasts.radarRingsOff" : "toasts.radarRingsOn", e); };
  const ringsLabel = t(radarAnalysisEnabled ? "controls.disableRadarRings" : "controls.enableRadarRings");
  const btnRings = hasDebugTools ? (
    <div
      key="rings"
      onClick={ringsAction}
      className={`${radarAnalysisEnabled ? styles.buttonDown : ""}`}
      title={ringsLabel}
      aria-label={ringsLabel}
    >
      <InlineIcon icon={circleDashIcon} />
    </div>
  ) : null;
  // IA button — two behaviours sharing the sparkle glyph:
  //  • Any LayoutPi (`inPiDock`, the stacked rail AND the priority views):
  //    opens the full-rail AiView. Neither Pi rail carries the Claude summary
  //    inline since the 2026-06 layout overhaul, so this view is the ONLY way
  //    to read it on a Pi panel. It was gated on `inPriorityDock` until
  //    2026-10, which left the taller 10.1" panels (CSS 1024×640, outside the
  //    ≤ 540 px priority gate) with no AI access at all and a dead debug
  //    toggle in its place. Shown whenever the AI is configured server-side —
  //    NOT debug-gated, it's a real feature. It does NOT gate on
  //    `aiSummaryUserVisible`: that's the "hide the inline section" debug
  //    toggle, meaningless for a deliberate view open (and it persists, so a
  //    stale `false` would wrongly suppress the view).
  //  • Mobile / desktop: the original debug-only toggle that hides the inline
  //    AI summary section without touching the Anthropic key
  //    (`aiSummaryAvailable` = server key reachable; `aiSummaryUserVisible` =
  //    this override).
  const btnBot = inPiDock
    ? (aiSummaryAvailable ? (
      <div
        key="bot"
        onClick={(e) => { guardViewTap(e); setPiLayoutState("ai"); }}
        className={`${piLayoutState === "ai" ? styles.buttonDown : ""}`}
        data-pi-press=""
        title={t("controls.openAiView")}
        aria-label={t("controls.openAiView")}
      >
        {AI_VIEW_ICON}
      </div>
    ) : null)
    : (isLocal && debugEnabled && aiSummaryAvailable ? (
      <div
        key="bot"
        onClick={(e) => { saveAiSummaryUserVisible(!aiSummaryUserVisible); notify(aiSummaryUserVisible ? "toasts.aiSummaryHidden" : "toasts.aiSummaryShown", e); }}
        className={`${aiSummaryUserVisible ? styles.buttonDown : ""}`}
        title={t(aiSummaryUserVisible ? "controls.hideAiSummary" : "controls.showAiSummary")}
        aria-label={t(aiSummaryUserVisible ? "controls.hideAiSummary" : "controls.showAiSummary")}
      >
        {AI_VIEW_ICON}
      </div>
    ) : null);
  // Forecast view-open (rail-affordance redesign 2026-06-24). Shown on the
  // Pi dock in BOTH v3.2 (classic 3-states) and v3.3 (priority views) — the
  // gate is `piLayoutState != null`, which LayoutPi sets ("mid") on mount in
  // both. This is deliberate: NowcastLine
  // lost its maximize in both layouts, so the forecast MUST be reachable from
  // the dock in both or the v3.2 user is stranded (LLD §2.8 / §3.4). It is a
  // silent view-open (no toast: opening a full-rail view IS the visible
  // result, mirroring btnBot above) that promotes the layout to MAX where
  // ChartTabs renders the maximized forecast. This is now the ONLY forecast
  // entry point on the Pi. The down-state is a plain `.buttonDown` class
  // toggle when MAX is active — no animated highlight (kiosk-GPU rule #264).
  // No non-Pi analogue, so off the Pi dock the button is `null`.
  const btnForecast = inPiDock ? (
    <div
      key="forecast"
      onClick={(e) => { guardViewTap(e); setPiLayoutState("max"); }}
      className={`${piLayoutState === "max" ? styles.buttonDown : ""}`}
      data-pi-press=""
      title={t("controls.openForecast")}
      aria-label={t("controls.openForecast")}
    >
      {FORECAST_VIEW_ICON}
    </div>
  ) : null;
  const btnUpdateLocal = updateAvailable && isLocal ? (
    <div
      key="updateLocal"
      onClick={() => setUpdateModalOpen(!updateModalOpen)}
      className={`${styles.updateButton} ${updateModalOpen ? styles.buttonDown : ""}`}
      title={t(updateModalOpen ? "controls.closeUpdate" : "controls.openUpdate")}
      aria-label={t(updateModalOpen ? "controls.closeUpdate" : "controls.openUpdate")}
    >
      <InlineIcon icon={upgradeIcon} />
      <span className={styles.updateBadge} />
    </div>
  ) : null;
  const btnUpdateRemote = updateAvailable && !isLocal ? (
    <div
      key="updateRemote"
      className={`${styles.updateButton} ${styles.updateButtonRemote}`}
      title={t("controls.updateAvailableRemote")}
      aria-label={t("controls.updateAvailableRemote")}
      aria-disabled="true"
      role="button"
      onClick={(e) => notify("toasts.updateRemoteNotice", e)}
    >
      <InlineIcon icon={upgradeIcon} />
      <span className={styles.updateBadge} />
    </div>
  ) : null;

  // Transient toast — floats just above the dock to confirm
  // the effect of the last toggle. Rendered conditionally so the
  // CSS animation re-fires on each new tap; the `key` bound to
  // `toast.id` guarantees React unmounts the previous instance
  // even when consecutive toasts share the same message text.
  const toastNode = toast.message ? (
    <div
      key={toast.id}
      ref={toastRef}
      className={styles.toast}
      role="status"
      aria-live="polite"
      /* Three positioning modes:
       *   1. Button-anchored (wide viewport with `toast.x` set):
       *      inline `left` + `bottom` place the toast at the
       *      tapped button's centre in viewport coords; CSS
       *      `transform: translate(var(--toast-tx, -50%), …)`
       *      then centres it visually. `useLayoutEffect` clamps
       *      `--toast-tx` if the box overflows a viewport edge.
       *   2. Viewport-centred (narrow viewport ≤ 600 px,
       *      `toast.fullWidth` true): `left: 50%` + the same
       *      `--toast-tx: -50%` translate centres on the
       *      VIEWPORT — width is intrinsic to the content,
       *      capped by the CSS `max-width`. Drops the per-button
       *      anchor in exchange for honest sizing (short toasts
       *      no longer span the full screen, long toasts get up
       *      to 360 px instead of clipping at the dock edges).
       *   3. Default (no event provided): CSS handles it
       *      (left:50%, default bottom). */
      style={(() => {
        if (toast.x === null) return undefined;
        if (toast.fullWidth) {
          // `left: 50%` + the CSS default `--toast-tx: -50%`
          // centres on the viewport. Width is intrinsic to the
          // text content, capped by the CSS `max-width` so the
          // toast never overflows the screen edges.
          return { left: "50%", bottom: `${toast.bottom}px` };
        }
        return { left: `${toast.x}px`, bottom: `${toast.bottom}px` };
      })()}
    >
      {toast.message}
    </div>
  ) : null;

  // The overlay shell's "···" rows, in the design's order: marker, legend,
  // analysis rings, debug. Each runs its row button's action with the
  // trigger element standing in for the tapped button (a row's own rect
  // would be mid-screen, and the row is gone as soon as it is chosen);
  // `notify` ignores the anchor on the overlay shell's dock anyway, where
  // every toast is centred over the cleared map zone. The marker row is
  // unconditional, so the menu is never empty (ECCC radar, no DEBUG).
  // (Inline closures, not a `wrap(action)` helper: calling a helper here
  // would hand the ref-reading actions to a function during render, which
  // the React Compiler's `react-hooks/refs` rule rejects.)
  const overflowItems = dockOverflow ? [
    { id: "marker", icon: markerIcon, label: markerLabel, active: false, onSelect: (anchor) => markerAction({ currentTarget: anchor }) },
    ...(hasLegend ? [
      { id: "legend", icon: legendIcon, label: legendLabel, active: legendOn, onSelect: (anchor) => legendAction({ currentTarget: anchor }) },
    ] : []),
    ...(hasDebugTools ? [
      { id: "rings", icon: circleDashIcon, label: ringsLabel, active: radarAnalysisEnabled, onSelect: (anchor) => ringsAction({ currentTarget: anchor }) },
      { id: "debug", icon: bugIcon, label: debugLabel, active: debugMenuOpen, onSelect: (anchor) => debugAction({ currentTarget: anchor }) },
    ] : []),
  ] : null;

  const containerClass = `${styles.container} ${styles.grouped} ${
    darkMode ? styles.dark : styles.light
  } ${!mouseHide ? styles.showMouse : ""}`;

  // Labelled groups with hairline separators in CSS; group labels
  // CSS-hide on the 7" Pi kiosk and on mobile (see styles.css).
  // Map = view-affecting toggles; Display = palette / mode;
  // System = app-level actions. Under the overlay shell the marker, legend,
  // rings and debug buttons render in the trailing "···" group instead
  // (`dockOverflow`).
  return (
    <div ref={containerRef} className={containerClass}>
      <div className={styles.group}>
        <span className={styles.groupLabel}>{t("controls.groupMap")}</span>
        {btnRecenter}
        {btnPlaces}
        {dockOverflow ? null : btnMarker}
        {btnTimeline}
        {btnArrows}
        {dockOverflow ? null : btnLegend}
        {btnWeatherAlerts}
        {dockOverflow ? null : btnRings}
      </div>
      {/* Views group (rail-affordance redesign 2026-06-24) — "change topic
        * to a full-rail content view", distinct from the Map group's
        * "manipulate the map in place". Holds the IA/sparkle view-open
        * (relocated out of the Map group) and the new forecast view-open.
        * Both view-opens are Pi-dock-only (both on `inPiDock`); off the Pi
        * btnForecast is `null` and btnBot is at most the debug toggle. The
        * wrapper `.group` div + `.groupLabel` span are ALWAYS in the JSX, so
        * the group does NOT collapse on its own when empty — it would leave
        * an orphan "VIEWS" label (desktop) and a stray separator hairline.
        * Guard the whole wrapper on having at least one button so it
        * disappears entirely off the Pi. On the Pi this is never empty. */}
      {(btnBot || btnForecast) ? (
        <div className={styles.group}>
          <span className={styles.groupLabel}>{t("controls.groupViews")}</span>
          {btnBot}
          {btnForecast}
        </div>
      ) : null}
      <div className={styles.group}>
        <span className={styles.groupLabel}>{t("controls.groupDisplay")}</span>
        {btnContrast}
        {btnAuto}
        {btnNightRed}
      </div>
      <div className={styles.group}>
        <span className={styles.groupLabel}>{t("controls.groupSystem")}</span>
        {btnRefresh}
        {btnSettings}
        {dockOverflow ? null : btnDebug}
        {btnUpdateLocal}
        {btnUpdateRemote}
      </div>
      {/* The overlay shell's "···" in a group of its own (hairline
        * separator before it, as on the design canvas), always present
        * under that shell. Any layout change closes it in the switch's own
        * render (DockOverflowMenu reads the layout state itself, only while
        * it is open, so a switch with the menu closed doesn't render it) —
        * no effect, no frame with an open menu over a sliding-out dock, and
        * no remount (its Iconify glyph would set state on mount after every
        * switch). */}
      {dockOverflow ? (
        <div className={styles.group}>
          <DockOverflowMenu
            label={t("controls.moreControls")}
            items={overflowItems}
          />
        </div>
      ) : null}
      {toastNode}
      {/* Mounted only while open, ON PURPOSE: unmount is what drops the
        * popover's transient state (edit mode, armed remove, half-open
        * rename draft) on EVERY close path — ✕, backdrop, Esc, or this
        * dock button toggling. An always-mounted popover resurfaces that
        * state on reopen: an armed Remove confirm the user never asked
        * for, or an Edit mode where every row reads as dead to a kiosk
        * user. PlacesPopover's unmount cleanup relies on this contract. */}
      {placesOpen ? (
        <PlacesPopover
          open
          onClose={() => setPlacesOpen(false)}
          triggerRef={placesRef}
          onNotify={notify}
        />
      ) : null}
    </div>
  );
};

export default ControlButtons;
