import { localCase } from '../caseFactory';
import { futureCase } from '../caseFactory';
import { APPLICABILITY } from '../constants';
// H13 static UI/UX v1.1 contract cases.
import { appThemeExpectation } from "@/lib/appTheme";
import { checkLocalization } from "@/foundation/inspection/uiRules";
import { CLASS, RUNNER } from "../constants";
import { ev, verdict } from "../evidence";
import { makeCase } from "../caseFactory";

const c = makeCase("H13");
export const H13_STATIC_CASES = [
  localCase('H13','H13-012','Mobile forms and localized list regression','Local App and component checks cover TR/EN, narrow screens, enlarged text, keyboard focus and modal return, both provider declarations, session recovery, the sign-in spinner, optional time clearing, localized birthplace selection and the shared backdrop. Verify user-selected theme after admission, retained navigation, Android viewport history, dock clearance and simulated insets. Physical keyboard, native Back and installed safe areas require H13-013.'),
  futureCase('H13','H13-013','Physical Android and iOS browser and store-build acceptance','On each device record store build, OS/WebView, keyboard, safe area, zoom, focus and provider callback. Use disposable accounts to check background/lock, renderer or process death, recovery without replay, and logout/account switch isolation. Inspect wrapper cache, storage, cookies and suspended snapshots for leftover synthetic sensitive values; attach redacted evidence. Browser simulation does not qualify.',APPLICABILITY.EXTERNAL,CLASS.DEVICE),
  c("H13-010", "Rendered theme matches the verified application preference", "appTheme resolver's accepted account preference is independent of the measured DOM; unverified/onboarding defaults to light. OS changes never select the theme.", async () => {
    const expected = appThemeExpectation();
    const darkActive = document.documentElement.classList.contains('dark');
    const scheme = getComputedStyle(document.documentElement).colorScheme;
    const meta = document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') ?? null;
    return verdict(darkActive === (expected.theme === 'dark') && scheme === expected.theme && (meta === null || meta === expected.theme), ev(CLASS.LIVE_RUNTIME, 'appTheme accepted input + independent DOM observation', { darkActive, scheme, meta }, expected, 'Verified view preference or unresolved light default; no OS/native permission claim'));
  }, { runnerType: RUNNER.DOM, classification: CLASS.LIVE_RUNTIME }),
  c("H13-011", "Centralized localization for Foundation UI", "EN/TR catalogs have identical non-empty keys; Foundation shell/state components hardcode no nav or retry strings.", async (ctx) => {
    const l = checkLocalization();
    const hard = (await ctx.inspection()).ui.hardcoded;
    return verdict(l.ok && !hard.length, ev(CLASS.STATIC, "i18n/strings.js + Foundation UI sources", { ...l, hardcoded: hard }, { ok: true, hardcoded: [] }, "Localization inspection"));
  }),
  c("H13-020", "Shared application backdrop", "Original PNG and narrowly masked correction at the document top. T82, checkAppBackdrop and checkOnboardingLayers cover centered logo clearance, stable document scrolling, safe areas and untinted artwork in both app themes.", async () => {
    const probe = document.createElement('div');
    probe.className = 'shinka-app-backdrop';
    probe.hidden = true;
    document.body.append(probe);
    try {
      const css = getComputedStyle(probe), art = getComputedStyle(probe, '::before');
      const actual = {
        bundledPng: /^url\("([^"]*\/)?shinka-background(?:-[\w-]+)?\.png"\)$/.test(art.backgroundImage),
        position: css.position,
        pointerEvents: css.pointerEvents,
        size: art.backgroundSize,
        repeat: art.backgroundRepeat,
        filter: art.filter,
        mask: art.maskImage,
        opacity: art.opacity,
        overlay: getComputedStyle(probe, '::after').content,
        correctionMask: getComputedStyle(probe, '::after').maskImage.includes('radial-gradient'),
        internalLayers: document.querySelectorAll('[data-app-backdrop]').length,
        onboardingImages: document.querySelectorAll('.shinka-onboarding img').length,
      };
      const expected = { bundledPng: true, position: 'absolute', pointerEvents: 'none', size: 'contain', repeat: 'no-repeat', filter: 'none', mask: 'none', opacity: '1', overlay: '""', correctionMask: true, internalLayers: 0, onboardingImages: 0 };
      const ok = Object.keys(expected).every(key => actual[key] === expected[key]);
      return verdict(ok, ev(CLASS.SYNTHETIC_RUNTIME, "Computed backdrop CSS and current Health document", actual, expected, "The hidden CSS fixture checks paint rules. Real user routes and decoded asset are covered by the local browser matrix."));
    } finally {
      probe.remove();
    }
  }, { runnerType: RUNNER.DOM, classification: CLASS.SYNTHETIC_RUNTIME }),
  c("H13-021", "Anonymous Welcome sign-in controls contract", "Static inspection checks the anonymous branch, both declarations, unified provider controls and handler guard. H06-002 and H06-009 exercise the runtime gates. The separate App matrix checks disabled states, keyboard, legal links and presentation.", async (ctx) => {
    const signIn = (await ctx.inspection()).onboarding.signIn;
    return verdict(signIn.ok, ev(CLASS.STATIC, "src/features/onboarding/OnboardingScreen.jsx + SignIn.jsx + src/services/authService.js", signIn, { anonymousBranch: true, ageDeclaration: true, termsDeclaration: true, appleProvider: true, googleProvider: true, unifiedProviders: true, ageGateBeforeAuth: true, artworkSpacerAbsent: true }, "The local browser matrix and /auth-shell-probe verify the committed sign-in layout."));
  }),
];