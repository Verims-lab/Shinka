import { useEffect, useRef, useState } from "react";
import { ChevronLeft } from "lucide-react";
import OnboardingIntro from "@/features/onboarding/OnboardingIntro";
import PageContainer from "@/components/shinka/PageContainer";
import ShinkaCard from "@/components/shinka/ShinkaCard";
import ShinkaButton from "@/components/shinka/ShinkaButton";
import SignIn from "./SignIn";
import { ProfileForm, CycleForm } from "./OnboardingForms";
import FieldError from "./FieldError";
import { beginProviderAuth } from "@/services/authService";
import { resolveLanguage } from "@/foundation/i18n/strings";
import { onboardingCopy } from "@/foundation/i18n/onboardingCopy";
import { BUILD_MARKER } from "@/foundation/buildMarker";
import {
  optionalName,
} from "../../../base44/shared/onboardingValidation.js";
import { onboardingRequest, assertOnboardingProgress, assertOnboardingSnapshot, isOnboardingPrivacyRestriction } from "@/services/onboardingService";
import FirstShinka from '@/features/daily/FirstShinka';
import { useReadCooldown } from '@/hooks/useReadCooldown';
// Single screen metadata map (SRC-03 presentation + 2026-11-09 auth-first user decision). Five numbered main steps;
// Preparation/inactive are unnumbered. Back stays within the current session mode.
// ON-05 → ON-04 preserves form values for an explicit profile correction.
const SCREENS = {
  UNAUTHENTICATED_INTRO: { step: 1, title: "intro" },
  UNAUTHENTICATED_SIGN_IN: { step: 2, title: "signIn", subtitle: "signInSubtitle", back: "UNAUTHENTICATED_INTRO" },
  AUTHENTICATED_NAME_REQUIRED: { step: 3, title: "nameTitle", subtitle: "nameSubtitle" },
  AUTHENTICATED_PROFILE_REQUIRED: { step: 4, title: "aboutTitle", subtitle: "aboutSubtitle" },
  AUTHENTICATED_CYCLE_STEP: { step: 5, title: "cycle", subtitle: "cycleSubtitle", back: "AUTHENTICATED_PROFILE_REQUIRED" },
  FIRST_SHINKA_DEPENDENCY: { title: "preparation" },
  INACTIVE_ACCOUNT: { title: "inactive" },
};

const ONBOARDING_VIEWPORT_HEIGHT = "calc(var(--shinka-onboarding-viewport-height, 100dvh) - max(24px, var(--safe-top)) - max(24px, var(--safe-bottom)))";
// Scale ON-01 spacing inside the safe content area, above the 52px CTA.
const INTRO_USABLE_HEIGHT = `max(0px, calc(${ONBOARDING_VIEWPORT_HEIGHT} - 52px))`;
const INTRO_LAYOUT = {
  height: "calc(var(--shinka-onboarding-viewport-height, 100dvh) - var(--shinka-brand-space, max(24px, var(--safe-top))) - max(24px, var(--safe-bottom)))",
  minHeight: "min-content",
};
const CENTERED_CONTENT = "mx-auto max-w-md";
const CYCLE_WRITE_PART = {
  ONBOARDING_CYCLE_GRANT:'grant', ONBOARDING_CYCLE_EVENT:'event', ONBOARDING_CYCLE_SETTINGS:'settings', ONBOARDING_CYCLE_PERIOD:'period',
};
const CYCLE_UNCERTAIN = new Set([
  'ONBOARDING_OPERATION_FAILED','ONBOARDING_WRITE_UNCONFIRMED','ONBOARDING_READBACK_CONFLICT','ONBOARDING_ALREADY_SAVED',
  'ONBOARDING_BUSY','TIMEOUT','NETWORK','NETWORK_UNAVAILABLE','RATE_LIMITED','SERVICE_UNAVAILABLE','SESSION_UNAVAILABLE',
]);

/** @param {{state:string,initialLanguage?:string,today?:string,profile?:any,request?:Function,dailyRequest?:(options?:any)=>Promise<any>,onState?:Function,authenticated?:boolean,onRestricted?:Function,onSignOut?:Function|null,authenticate?:typeof beginProviderAuth,legalPolicy?:()=>Promise<any>,dependencies?:string[],backTarget?:string|null,onAuthenticated?:Function,legalLinks?:{terms:string,privacy:string}}} props */
export default function OnboardingScreen({
  state,
  initialLanguage = undefined,
  authenticated = false,
  today = null,
  profile = null,
  request = onboardingRequest,
  dailyRequest = undefined,
  onState = () => {},
  onRestricted = () => {},
  authenticate = beginProviderAuth,
  legalPolicy = undefined,
  dependencies = [],
  onSignOut = null,
  backTarget = undefined,
  onAuthenticated = undefined,
  legalLinks = undefined,
}) {
  const language = resolveLanguage(initialLanguage);
  const [canReturnToName, setCanReturnToName] = useState(false);
  const [name, setName] = useState(
      () => profile?.display_name ?? "",
    ),
    [form, setForm] = useState({
      birth_date: profile?.birth_date || "",
      birth_time: profile?.birth_time || "",
      period_start_date: "",
      period_duration_days: "",
      initial_cycle_length_days: "",
      health_consent: false,
    });
  const nameDraft = useRef(name);
  nameDraft.current = name;
  const [birthplace, setBirthplace] = useState({
    selection: profile?.birthplace_geonames_id ? profile : null,
    incomplete: false,
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(null),
    [cyclePending, setCyclePending] = useState(false), [cycleReadEpoch,setCycleReadEpoch]=useState(0);
  const { hold, blocked, clear, waiting } = useReadCooldown(profile?.id || 'onboarding');
  const title = useRef(null),
    lock = useRef(false),
    action = useRef(null),
    mounted = useRef(false),
    generation = useRef(0);
  const t = (key) => onboardingCopy(key, language);
  useEffect(() => {
    mounted.current = true;
    const invalidate = () => {
      generation.current++; action.current=null; lock.current=false;
      clear(); setBusy(false); setError(null); setCyclePending(false);
    };
    window.addEventListener('shinka-session-ended', invalidate);
    return () => { mounted.current = false; generation.current++; window.removeEventListener('shinka-session-ended', invalidate); };
  }, [clear]);
  useEffect(() => {
    setError(null);
    const heading = title.current;
    if (state === "UNAUTHENTICATED_INTRO") {
      heading?.focus();
    } else {
      heading?.ownerDocument.defaultView?.scrollTo(0, 0);
      heading?.focus({ preventScroll: true });
    }
  }, [state]);
  useEffect(() => {
    if (error?.field && !busy)
      // Date input focus can reopen the native picker on iOS. Announce/focus its
      // adjacent error instead; editing remains an explicit user action.
      title.current?.ownerDocument.getElementById(error.field === 'birth_date' ? 'birth_date-error' : error.field)?.focus();
  }, [error, busy]);
  const showError = (e) => {
    if (isOnboardingPrivacyRestriction(e.code)) { onRestricted(e.code); return; }
    if (action.current?.unconfirmed) hold(e.retryAfterMs);
    setError({
      code: action.current?.unconfirmed ? 'cycleUnconfirmed' : e.code || "ONBOARDING_OPERATION_FAILED",
      field: e.field || null,
      diagnostic:e.diagnostic,
    });
  };
  const run = async (fn) => {
    if (lock.current || blocked()) return;
    const ticket = generation.current;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      if (mounted.current && ticket === generation.current) showError(e);
    } finally {
      if (mounted.current && ticket === generation.current) { lock.current = false; setBusy(false); }
    }
  };
  const advance = result => {
    if (result.profile) {
      setCanReturnToName(false);
      setName(result.profile.display_name || "");
      setForm(value => ({ ...value, birth_date: result.profile.birth_date || "", birth_time: result.profile.birth_time || "" }));
    }
    action.current=null; clear(); setCyclePending(false);
    onState(result.state, result);
  };
  const verifyCycle = async intent => {
    const ticket=generation.current;
    const result=assertOnboardingSnapshot(await request('hydrate', {cycle_intent:intent.payload}));
    if (!mounted.current || ticket!==generation.current || action.current!==intent) return;
    if (['ACTIVE_EXISTING_USER','INACTIVE_ACCOUNT'].includes(result.state) ||
        (result.state==='FIRST_SHINKA_DEPENDENCY' && result.cycleVerification==='VERIFIED')) {
      advance(result);
      return;
    }
    setError({code:result.cycleVerification==='CONFLICT'?'cycleConflict':'cycleUnconfirmed'});
    return result;
  };
  const submit = async (actionName, payload) => {
    const ticket = generation.current;
    const key = JSON.stringify([actionName, payload]);
    let intent=action.current;
    if(intent?.unconfirmed) {
      if(actionName!=='saveCycle' || intent.key!==key) return;
      const verification=await verifyCycle(intent);
      // Only an explicit Finish can submit again, with the frozen original ID
      // and a fresh admitted projection. A browser deadline alone proves nothing.
      if(!['MISSING','PARTIAL'].includes(verification?.cycleVerification) || !intent.serverResponded || intent.inFlight ||
          (intent.writePart && !verification.cycleConfirmedParts?.includes(intent.writePart))) return;
      setError(null);
    } else if(intent?.key!==key) {
      intent={key,id:crypto.randomUUID(),payload:Object.freeze({...payload})};
      action.current=intent;
    }
    try {
      const result=await request(actionName, {
        ...intent.payload,
        ...(actionName==='skipCycle'?{}:{action_id:intent.id}),
      });
      if (!mounted.current || ticket!==generation.current) return;
      assertOnboardingProgress(actionName,intent.payload,result);
      advance(result);
    } catch(e) {
      if (!mounted.current || ticket!==generation.current) return;
      if (actionName==='saveCycle' && intent.payload.period_start_date && (!e.code || CYCLE_UNCERTAIN.has(e.code))) {
        intent.unconfirmed=true;intent.automaticRead=false;
        intent.serverResponded=!!(e.responseStatus && e.diagnostic?.requestId);
        intent.writePart=['ONBOARDING_WRITE_UNCONFIRMED','ONBOARDING_READBACK_CONFLICT'].includes(e.code)
          ? CYCLE_WRITE_PART[e.diagnostic?.stage] || 'unknown' : null;
        intent.inFlight=!!e.settlement;
        e.settlement?.then(()=>{
          if (!mounted.current || generation.current!==ticket || action.current!==intent) return;
          intent.inFlight=false;intent.automaticRead=false;
          setCycleReadEpoch(value=>value+1);
        });
        setCyclePending(true);
      }
      throw e;
    }
  };
  useEffect(()=>{
    const intent=action.current;
    if(state!=='AUTHENTICATED_CYCLE_STEP'||!cyclePending||busy||waiting||!intent?.unconfirmed||intent.automaticRead)return;
    intent.automaticRead=true;
    void run(()=>verifyCycle(intent));
  },[state,cyclePending,busy,waiting,cycleReadEpoch]);
  const update = (key, value) => {
    setForm((v) => ({ ...v, [key]: value }));
    setError(null);
  };
  const fieldError = (key) => <FieldError name={key} error={error} t={t} />;
  const formProps = { form, update, error, busy, t, today, run, submit };
  const screen = SCREENS[state];
  const intro = state === "UNAUTHENTICATED_INTRO";
  const anonymousSignIn = state === "UNAUTHENTICATED_SIGN_IN";
  const anonymous = intro || anonymousSignIn;
  if (!screen || anonymous === authenticated) return null;
  const step = screen.step;
  const airy = Boolean(step);
  const numbered = airy && !intro;
  // Only an unsaved name choice made in this mounted form can be revisited.
  const back = backTarget !== undefined ? backTarget : state === "AUTHENTICATED_PROFILE_REQUIRED" && canReturnToName && !profile
    ? "AUTHENTICATED_NAME_REQUIRED"
    : screen.back;
  const advanceName = (value) => {
    setName(value ?? "");
    setCanReturnToName(true);
    onState("AUTHENTICATED_PROFILE_REQUIRED");
  };
  const body = () => {
    if (state === "UNAUTHENTICATED_INTRO")
      return (
        <OnboardingIntro
          t={t}
          onBegin={() => run(async () => onState("UNAUTHENTICATED_SIGN_IN"))}
        />
      );
    if (state === "AUTHENTICATED_NAME_REQUIRED")
      return (
        <>
          <div className="shinka-framed-field shinka-name-field">
            <label htmlFor="display_name" className="block text-shinka-small text-shinka-plum">{t("display_name")}</label>
            <input
              id="display_name"
              autoComplete="given-name"
              className="block min-h-11 w-full min-w-0 bg-transparent text-[17px] leading-[1.5] text-shinka-ink"
              value={name}
              onChange={(e) => {
                nameDraft.current = e.target.value;
                setName(e.target.value);
                setError(null);
              }}
              aria-invalid={error?.field === "display_name"}
              aria-describedby={
                error?.field === "display_name" ? "display_name-error" : undefined
              }
            />
          </div>
          {fieldError("display_name")}
          <ShinkaButton
            className="w-full"
            onClick={() =>
              run(async () => advanceName(optionalName(nameDraft.current)))
            }
          >
            {t("continue")}
          </ShinkaButton>
          <ShinkaButton
            variant="ghost"
            className="w-full"
            disabled={busy || Boolean(name.trim())}
            onClick={() => run(async () => {
              if (nameDraft.current.trim()) return;
              advanceName(null);
            })}
          >
            {t("preferNot")}
          </ShinkaButton>
        </>
      );
    if (anonymousSignIn)
      return <SignIn language={language} authenticate={authenticate} onBusy={setBusy} loadPolicy={legalPolicy} onAuthenticated={onAuthenticated} legalLinks={legalLinks} />;
    if (state === "AUTHENTICATED_PROFILE_REQUIRED")
      return (
        <ProfileForm
          {...formProps}
          name={name}
          birthplace={birthplace}
          language={language}
          request={request}
          onPlaceChange={(value) => {
            setBirthplace(value);
            setError(null);
          }}
        />
      );
    if (state === "AUTHENTICATED_CYCLE_STEP")
      return (
        <CycleForm
          {...formProps}
          frozen={cyclePending}
          waiting={waiting}
          onSkip={() => submit("skipCycle", {})}
        />
      );
    if (state === "FIRST_SHINKA_DEPENDENCY")
      return (
        <FirstShinka language={language} request={dailyRequest} verify={dailyRequest ? undefined : request} onReady={result => onState(result.state, { ...result, uiLanguage: language })}/>
      );
    return null;
  };
  const message = error
    ? t(error.code) === "COPY_KEY_MISSING"
      ? t(['AUTH_REQUIRED','ACCESS_DENIED','ACTIVE_ACCOUNT_REQUIRED','TERMS_REQUIRED','TERMS_CONFIGURATION_REQUIRED','TEST_TARGET_BUSY'].includes(error.code) || [401,403].includes(error.diagnostic?.httpStatus) ? 'systemError' : 'saveError')
      : t(error.code)
    : null;
  return (
    <PageContainer className={numbered ? "shinka-onboarding shinka-onboarding-numbered" : "shinka-onboarding"} surface="section">
      {numbered && (
        <header className="shinka-progress-slot" lang={language}>
          <div className="flex items-center gap-1" data-onboarding-progress>
            <ShinkaButton variant="ghost" aria-label={t("back")} data-onboarding-back className="shrink-0" style={{ paddingInline: 0 }} disabled={!back || busy || cyclePending} onClick={back ? () => onState(back) : undefined}>
              <ChevronLeft aria-hidden="true" className="h-5 w-5" />
            </ShinkaButton>
            <p className="min-w-0 break-words text-shinka-small leading-tight text-shinka-taupe" data-onboarding-step={step}>
              {t("stepOf").replace("{n}", String(step))}
            </p>
          </div>
        </header>
      )}
      <main
        className={`${CENTERED_CONTENT} ${intro ? "flex flex-col" : "space-y-3"}`}
        style={intro ? INTRO_LAYOUT : undefined}
        data-onboarding-step={intro ? step : undefined}
        data-onboarding-state={state}
        data-shinka-build={BUILD_MARKER}
        lang={language}
      >
        <>
          {dependencies.length > 0 && (
            <div role="status" className="break-words text-shinka-small">
              {t('systemError')}
            </div>
          )}
          {intro && (
            <div aria-hidden="true" style={{ flexGrow: 1, maxHeight: `calc(${INTRO_USABLE_HEIGHT} / 10)` }} />
          )}
          <div
            className={airy ? "space-y-2 text-center" : ""}
            style={intro ? { marginBlockEnd: `calc(${INTRO_USABLE_HEIGHT} / 40)` } : undefined}
          >
            <h1
              ref={title}
              tabIndex={-1}
              className={`shinka-unframed-title font-heading ${intro ? "text-shinka-h2" : "text-shinka-h1"} text-shinka-plum-deep outline-none ${airy ? "text-center" : ""}`}
            >
              {t(screen.title)}
            </h1>
            {screen.subtitle && <p className="text-shinka-taupe">{t(screen.subtitle)}</p>}
          </div>
          <ShinkaCard surface={airy || state === 'FIRST_SHINKA_DEPENDENCY' ? 'plain' : 'card'} padded={!airy} className={airy ? "shinka-intro-shell" : ""}>
            <div className="space-y-5" aria-busy={busy}>
              {body()}
              {error && !error.field && (
                <p role="alert" data-onboarding-error={error.code} data-error-stage={error.diagnostic?.stage}
                  data-http-status={error.diagnostic?.httpStatus} data-request-id={error.diagnostic?.requestId}>{waiting ? t('retryWait') : message}</p>
              )}
              {authenticated && onSignOut && state !== "INACTIVE_ACCOUNT" && (
                <ShinkaButton variant="secondary" className="w-full" disabled={busy} onClick={() => onSignOut()}>{t("signOut")}</ShinkaButton>
              )}
            </div>
          </ShinkaCard>
        </>
      </main>
    </PageContainer>
  );
}
