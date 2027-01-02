import React, { useContext } from "react";
import { useTranslation } from "react-i18next";
import { InlineIcon } from "@iconify/react";
import closeIcon from "@iconify/icons-carbon/close";
import chevronDown from "@iconify/icons-carbon/chevron-down";
import chevronRight from "@iconify/icons-carbon/chevron-right";
import {
  RadarStateContext,
  AlertsContext,
  AppActionsContext,
  WeatherDataContext,
  PiLayoutMountedContext,
} from "~/AppContext";
import SourceBadge from "~/components/ambient/SourceBadge";
import ConfidencePill from "~/components/ambient/ConfidencePill";
import SeverityChip from "~/components/ambient/SeverityChip";
import RailSquareButton from "~/components/ambient/RailSquareButton";
import { ExpandIcon } from "~/components/WeatherMap/icons";
import AlertMetaChips from "~/components/ambient/AlertMetaChips";
import useDismissedAlerts from "~/hooks/useDismissedAlerts";
import useEligibleGovAlerts from "~/hooks/useEligibleGovAlerts";
import useTapGuard from "~/hooks/useTapGuard";
import {
  isCurrentlyPrecipitating,
  getRadarAlertState,
  chipProductType,
} from "~/ui/alertLogic";
import { alertDisplayTitle } from "~/ui/alertTitle";
import { COUNTED_FROM, compactAlertCardName } from "~/ui/alertCardName";
import { priorityViewsEnabled } from "~/ui/piLayout";
import styles from "./styles.css";

/**
 * Direction C variant of the persistent text alert banner —
 * v3.1 Phase 4 head row.
 *
 * Two distinct render branches:
 *
 *   1. **Government alert** (NWS / ECCC) — full Phase 4 head:
 *      severity chip + title + chevron + meta chips row. The
 *      whole head is clickable: tap toggles `govAlertExpanded`
 *      in AppContext, which `AlertDetailInline` reads to show/
 *      hide the body. Replaces the pre-4 layout of "chips row
 *      with SourceBadge + cycle badge above title".
 *
 *   2. **Radar-derived alert** — keeps the v3.0 slab visual
 *      (chips + title, no expansion). Radar alerts don't have
 *      structured detail to expand into, so the head IS the whole
 *      surface and there's no chevron.
 *
 * **v3.2 "3 états radar" (7" Pi MID rail, `piLayoutState != null`):**
 *   - The gov head renders a **compact** single-row variant (abbreviated
 *     severity chip + source + ellipsized title); the multi-alert counter
 *     becomes a **tap-to-cycle** control, replacing the `AlertMiniCards`
 *     stack (dropped from the Pi rail). Tapping the row still toggles
 *     `AlertDetailInline` (the stacked rail, above 540 px).
 *   - **v3.3 priority views** (`priorityViewsEnabled()`, opt-in / short
 *     7"): the gov card is instead a **2-line** compact card (tags + ⤢ on
 *     row 1, title + "1 / N" on row 2), and the WHOLE card is one
 *     `<button>`: a tap anywhere on it opens the full `AlertView`
 *     (`piLayoutState = "alert"`) on the alert shown, rather than toggling
 *     `AlertDetailInline`, which LayoutPi does not mount in that model. Its
 *     accessible name says the level, the source, the title and, with more
 *     than one alert, "1 of N" (`ui/alertCardName.js`:
 *     `alert.compactCardAria`, or `alert.compactCardAriaSingle` for a single
 *     alert). The ⤢ stays as a cue, decorative, with no tap zone of its own;
 *     "1 / N" is a passive indicator (no chevron) — switching alerts is the
 *     Alert view's chips. The view's back button lands under the finger, so
 *     the card arms the double-tap guard (`useTapGuard`, `ui/tapGuard.js`;
 *     Document 9, point 6): for 300 ms a second tap within 60 × 58 px of the
 *     first is swallowed instead of closing the view it just opened. The ⤢
 *     exists only here — the stacked rail (the 10.1" panels) and desktop /
 *     mobile have none: their head row toggles `AlertDetailInline` in place.
 *   - The **radar branch is suppressed** — `NowcastLine` is the always-
 *     present radar surface on Pi, so rendering it here too would double
 *     the same verdict. Desktop / mobile are unchanged on both points.
 *   - Air-quality alerts are NOT rendered here — they have their own
 *     sibling card, `ambient/AirAlertCard` (tag `AIR`; see CLAUDE.md →
 *     "Alert banners — always identify the source").
 *
 * **Test/exercise alerts (`currentAlert.isTest`):** an NWS alert with CAP
 * status ≠ `Actual`, surfaced only via the localhost-only "Show test alerts"
 * toggle (server-gated, see `govAlertsCtrl`). When present it's marked
 * unambiguously in all three gov branches: a neutral outlined `TEST` badge
 * (`SourceBadge variant="test"`, the `TEST` qualifier — see CLAUDE.md) beside
 * the source badge, plus a "TEST ·" title prefix (`alertDisplayTitle`,
 * ui/alertTitle.js, shared with every other gov-alert surface). The real
 * severity tier is kept (the gate hid it, not a downgrade) so the authentic
 * render is visible. The RADAR branch is never a test alert.
 *
 * **Gov titles drop the product word the chip prints.** In French they
 * lead with the hazard: the product prefix ECCC puts first (« Avertissement
 * de », « Veille d' », « Avis de ») is dropped because the SeverityChip
 * beside the title already prints that word. In English and Spanish (both
 * show the English title) a trailing "Warning" / "Watch" / "Advisory" is
 * dropped the same way ("Heavy Freezing Spray Warning" → "Heavy Freezing
 * Spray"); a statement keeps its word (`shortAlertTitle`,
 * ui/alertTitle.js). NWS titles in a French UI are shown as received.
 *
 * Returns `null` when there is no eligible alert — same SHOW gate
 * as v3.0.
 *
 * @returns {JSX.Element|null} the banner, or null when no alert
 *   is active
 */
const AlertBanner = () => {
  const {
    innerRisk, outerRisk,
    innerTrend, outerTrend,
    innerBumped, outerBumped,
    innerTrendConfidence, outerTrendConfidence,
  } = useContext(RadarStateContext);
  const { govAlertExpanded } = useContext(AlertsContext);
  const { setGovAlertExpanded, selectGovAlert, setPiLayoutState } = useContext(AppActionsContext);
  const { currentWeatherData } = useContext(WeatherDataContext);
  const { t, i18n } = useTranslation();
  const { dismiss } = useDismissedAlerts();
  // Double-tap guard for the priority card (one button; see the JSDoc above).
  const guardTap = useTapGuard();

  // On the 7" Pi rail (PiLayoutMountedContext: true only while LayoutPi is
  // mounted, i.e. piLayoutState is non-null; it never changes with a view
  // switch, so a switch doesn't re-render the banner) the banner renders a
  // single-row COMPACT gov card and the radar-derived branch is suppressed
  // entirely — v3.2 gives radar its own always-present
  // surface (NowcastLine), so an AlertBanner radar card here would duplicate
  // the same verdict. Desktop / mobile keep the full Phase-4 head + radar
  // banner unchanged.
  const isPi = useContext(PiLayoutMountedContext);
  // v3.3 priority model (opt-in/short-7"): the compact gov card opens the
  // full Alert view on tap instead of expanding AlertDetailInline inline.
  const priority = isPi && priorityViewsEnabled();

  // Eligible (red/orange, non-dismissed) gov alerts and the current
  // one, derived by the shared hook so the counter, the primary
  // index, AlertDetailInline, FloatingMiniBanner and AlertMiniCards
  // never disagree on the displayed set (yellow-tier alerts must not
  // inflate the counter — see useEligibleGovAlerts).
  const { eligibleGovAlerts, safeIdx, currentAlert } = useEligibleGovAlerts();

  if (currentAlert) {
    const lang = (i18n.language || "en").slice(0, 2);
    // Test/exercise alerts (revealed via the localhost-only "Show test alerts"
    // toggle) are marked two ways for ZERO ambiguity: a neutral TEST badge
    // beside the source badge, AND a "TEST ·" title prefix so the word leads
    // the title even when the narrow Pi rail ellipsizes it. The real tier is
    // kept (it's the gate that hid the alert, not a downgrade) so the
    // maintainer still sees how a genuine Extreme/etc. actually renders.
    const testLabel = t("alert.testTag", { defaultValue: "TEST" });
    // Every gov branch below prints the SeverityChip WITH its word (full, or
    // « AVERT. » on the Pi card), so a French ECCC title drops the product
    // prefix the chip already shows and leads with the hazard: « Pluie
    // verglaçante », not « Avertissement de pluie ver… » once the one-line
    // Pi card ellipsizes it. An English title (the Spanish UI's too) drops
    // the trailing word instead: "Heavy Freezing Spray", not "Heavy
    // Freezing Spray Warn…". The TEST prefix goes on after that shortening
    // (alertDisplayTitle, ui/alertTitle.js).
    const title = alertDisplayTitle(
      lang === "fr" ? currentAlert.title_fr : currentAlert.title_en,
      {
        lang,
        productType: chipProductType(currentAlert.title_en, currentAlert.severity),
        isTest: currentAlert.isTest,
        testLabel,
      },
    );
    const testBadge = currentAlert.isTest
      ? <SourceBadge source={testLabel} variant="test" />
      : null;
    // The count shows from COUNTED_FROM eligible alerts, the threshold the
    // compact card's accessible name follows too (ui/alertCardName.js).
    const hasOthers = eligibleGovAlerts.length >= COUNTED_FROM;

    // v3.1 Phase 4c: the head row is the toggle for
    // `AlertDetailInline` — tap anywhere in the head expands /
    // collapses the body. Multi-alert navigation has moved out
    // of the head entirely (the cycle pill is gone) and into
    // the `AlertMiniCards` list rendered as a sibling below.
    // Here the counter on the meta-chips row stays as a passive
    // text label so the user still sees "1 / 3 active alerts"
    // without it looking like a button.
    const toggleExpanded = () => setGovAlertExpanded(!govAlertExpanded);
    const onKeyDown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleExpanded();
      }
    };
    // The compact card's tap target: open the full Alert view in the v3.3
    // priority model, else toggle the inline AlertDetailInline (v3.2). The
    // v3.2 card's cycle counter is a sibling tap zone of its own; the
    // priority card's "1 / N" is passive.
    const headAction = priority ? () => setPiLayoutState("alert") : toggleExpanded;
    const headKeyDown = (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); headAction(); }
    };
    // The priority card (one button): opening the Alert view puts its back
    // button under the finger, so the tap that opens it arms the double-tap
    // guard first (a keyboard activation does not arm it: no second tap to
    // fear). The guard's 60 x 58 box is centred on the first tap, so on its
    // own it covers the view's back button only when the first tap lands
    // near it (the card's top-right corner, where the ⤢ sits): a second tap
    // on the back button more than half the box from the first tap (30 px
    // across, 29 px down) would pass and close the view. Under the overlay
    // shell, the guard's back-button exception (ui/tapGuard.js,
    // `[data-pi-shell] [data-pi-back]`) swallows that tap wherever the first
    // one was: any gesture begun inside the window whose click lands on that
    // button, even pressed on the sliding sheet.
    const openAlertView = (e) => {
      guardTap(e);
      headAction();
    };

    // Cycle to the next eligible gov alert. The v3.2 compact card's counter
    // doubles as the navigation control (the AlertMiniCards list is dropped
    // from the MID rail), so it must step through the ELIGIBLE list — not
    // the raw govAlerts — to never land on a filtered-out alert. Same index
    // space the mini-cards pass to selectGovAlert on desktop/mobile.
    const cycleNext = () => selectGovAlert((safeIdx + 1) % eligibleGovAlerts.length);
    // The priority card's accessible name: level (the chip's full product
    // word), source, title, and "1 of N" — left out with a single alert,
    // like the passive "1 / N" indicator (ui/alertCardName.js).
    const productWord = chipProductType(currentAlert.title_en, currentAlert.severity);
    const cardName = compactAlertCardName(t, {
      level: t(`alert.severity${productWord.charAt(0).toUpperCase()}${productWord.slice(1)}`),
      source: currentAlert.source,
      title,
      current: safeIdx + 1,
      count: eligibleGovAlerts.length,
    });

    return (
      <div
        className={`${styles.banner} ${styles[`tier-${currentAlert.tier}`]} ${styles.govAlert} ${isPi && currentAlert.severity === "extreme" ? styles.compactExtreme : ""}`}
        data-state={govAlertExpanded ? "expanded" : "collapsed"}
      >
        {isPi ? (
          priority ? (
            /* v3.3 priority glance — 2-line compact gov card, ONE button:
             * a tap anywhere opens the full AlertView on the alert
             * shown. Row 1: the severity + source tags and the ⤢ square,
             * a decorative cue (RailSquareButton `decorative`, the same
             * square as the Hero / Nowcast). Row 2: the alert title on its
             * OWN line + the passive "1 / N" indicator. Spans only: a
             * button's content is phrasing content. */
            <button
              type="button"
              className={styles.compactCard}
              onClick={openAlertView}
              aria-label={cardName}
              data-pi-press=""
            >
              <span className={styles.compactTop}>
                <SeverityChip severity={currentAlert.severity} eventName={currentAlert.title_en} abbreviated />
                <SourceBadge source={currentAlert.source} />
                {testBadge}
                <RailSquareButton icon={ExpandIcon} decorative className={styles.compactMax} />
              </span>
              <span className={styles.compactBottom}>
                <span className={styles.titleCompact}>{title}</span>
                {hasOthers && (
                  <span className={styles.cycleIndicator}>
                    {t("alert.activeAlertsCountShort", {
                      current: safeIdx + 1,
                      count: eligibleGovAlerts.length,
                    })}
                  </span>
                )}
              </span>
            </button>
          ) : (
          /* COMPACT one-row gov card (7" MID rail), v3.2 non-priority. Two
           * SIBLING tap zones — the cycle button is NOT nested inside the
           * role="button" expand zone (interactive-content nesting is invalid
           * + screen-reader ambiguous):
           *   - headCompact: severity chip + source + ellipsized title;
           *     tapping it toggles AlertDetailInline (the full description
           *     lives behind the tap — the kiosk's minimal-glance budget).
           *   - cycleCounter: the multi-alert "1 / N" doubling as the
           *     next-alert control (the AlertMiniCards stack is dropped on
           *     Pi — this is the whole navigation surface), sized to a real
           *     touch target.
           * No dismiss ✕ here: it would crowd the counter on the ~300px rail
           * and steal the title's width — dismissing moves into the expanded
           * detail footer (AlertDetailInline, Pi only). */
          <div className={styles.compactRow}>
            <div
              className={styles.headCompact}
              role="button"
              tabIndex={0}
              onClick={headAction}
              onKeyDown={headKeyDown}
              aria-expanded={priority ? undefined : govAlertExpanded}
              aria-label={priority
                ? t("alert.view.openRow", { defaultValue: "Open alert detail" })
                : t(govAlertExpanded ? "alert.collapseRow" : "alert.expandRow")}
            >
              <SeverityChip severity={currentAlert.severity} eventName={currentAlert.title_en} abbreviated />
              <SourceBadge source={currentAlert.source} />
              {testBadge}
              <span className={styles.titleCompact}>{title}</span>
            </div>
            {hasOthers && (
              <button
                type="button"
                className={styles.cycleCounter}
                onClick={cycleNext}
                aria-label={t("alert.cycleNextAria")}
              >
                <span className={styles.cycleCount}>
                  {t("alert.activeAlertsCountShort", {
                    current: safeIdx + 1,
                    count: eligibleGovAlerts.length,
                  })}
                </span>
                <InlineIcon icon={chevronRight} className={styles.cycleChevron} />
              </button>
            )}
          </div>
          )
        ) : (
        <>
        {/* Clickable head — severity chip + title + chevron, then
         * meta-chips row under. The whole head is the toggle so the
         * user doesn't have to aim at the small chevron (design's
         * F15 fix). */}
        <div
          className={styles.head}
          role="button"
          tabIndex={0}
          onClick={toggleExpanded}
          onKeyDown={onKeyDown}
          aria-expanded={govAlertExpanded}
          aria-label={t(govAlertExpanded ? "alert.collapseRow" : "alert.expandRow")}
        >
          {/* Three rows in the head:
            *   1. topRow — source badge + severity chip cluster on the
            *      left, chevron flush
            *      right. The title used to live here too but on the
            *      Pi 7" rail (~250 px wide) the chip + chevron +
            *      dismiss button left ~100 px for the title, which
            *      truncated multi-word labels like "Avertissement
            *      de chaleur" to a single letter. Moving the title
            *      to its own row matches the Phase 4a CHANGELOG
            *      ("title now sits on its own line") and gives it
            *      the full container width.
            *   2. title — full-width, wraps freely on narrow rails.
            *   3. metaRow — chips + counter as before. */}
          <div className={styles.topRow}>
            {/* Leading source badge — project rule (CLAUDE.md → "Alert
              * banners — always identify the source"): every banner
              * names its authority at a glance, official feed (ECCC /
              * NWS) vs derived (RADAR, in the radar branch below).
              * Grouped with the severity chip so the topRow's
              * space-between keeps the chevron flush right. */}
            <div className={styles.topRowBadges}>
              <SourceBadge source={currentAlert.source} />
              {testBadge}
              <SeverityChip severity={currentAlert.severity} eventName={currentAlert.title_en} />
            </div>
            <InlineIcon icon={chevronDown} className={styles.chevron} />
          </div>
          <div className={styles.title}>{title}</div>
          {/* Meta-chips row + (when multiple alerts) a passive
           * informational counter on the right. The counter
           * mirrors the design's footer counter — it tells the
           * user how many active alerts exist without doubling
           * as a control. Cycling/navigation between alerts lives
           * in the sibling `AlertMiniCards` list below this
           * banner; tapping a mini-card makes that alert the
           * primary one. */}
          <div className={styles.metaRow}>
            <AlertMetaChips
              source={currentAlert.source}
              senderName={currentAlert.senderName}
              sentAt={currentAlert.sentAt}
              expiresAt={currentAlert.expiresAt}
            />
            {hasOthers && (
              <span
                className={styles.counter}
                aria-label={t("alert.activeAlertsCount", {
                  current: safeIdx + 1,
                  count: eligibleGovAlerts.length,
                })}
              >
                {t("alert.activeAlertsCountShort", {
                  current: safeIdx + 1,
                  count: eligibleGovAlerts.length,
                })}
              </span>
            )}
          </div>
        </div>
        </>
        )}

        {/* Dismiss (✕) — top-right, desktop / mobile only. On the Pi compact
         * card the ✕ would crowd the cycle counter and steal the title's
         * width, so dismissing relocates to the expanded detail footer
         * (AlertDetailInline). stopPropagation so a tap doesn't also toggle
         * the head. */}
        {!isPi && (
          <button
            type="button"
            className={styles.dismissBtn}
            onClick={(e) => { e.stopPropagation(); dismiss(currentAlert); }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") e.stopPropagation();
            }}
            aria-label={t("alert.dismiss", { defaultValue: "Dismiss" })}
            title={t("alert.dismissTooltip", { defaultValue: "Hide for 4 h (re-surfaces if it escalates)" })}
          >
            <InlineIcon icon={closeIcon} />
          </button>
        )}
      </div>
    );
  }

  // v3.2: on the Pi MID rail the radar verdict belongs to NowcastLine
  // (always present), so the AlertBanner radar branch is suppressed here —
  // rendering it would duplicate the same verdict. Gov alerts already
  // returned above; desktop / mobile fall through to the radar banner.
  if (isPi) return null;

  // Radar-derived alert — keeps the pre-4 chips-row + title
  // visual (no severity chip, no expansion). RADAR is a derived
  // source with no upstream "structured body" to expand into.
  const weatherCode = currentWeatherData?.data?.timelines?.[0]?.intervals?.[0]?.values?.weatherCode;
  const radarState = getRadarAlertState(
    innerRisk, outerRisk,
    innerTrend, outerTrend,
    innerBumped, outerBumped,
    innerTrendConfidence, outerTrendConfidence,
    isCurrentlyPrecipitating(weatherCode),
  );
  if (!radarState) return null;

  return (
    <div className={`${styles.banner} ${styles[`tier-${radarState.tier}`]}`}>
      <div className={styles.chips}>
        <SourceBadge source="RADAR" />
        <ConfidencePill confidence={radarState.confidence} />
      </div>
      <div className={styles.title}>{t(radarState.i18nKey)}</div>
    </div>
  );
};

export default AlertBanner;
