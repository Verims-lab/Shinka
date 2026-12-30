import { lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import SessionRetry from '@/components/SessionRetry';
import RouteBoundary from '@/components/RouteBoundary';
import { useReadCooldown } from '@/hooks/useReadCooldown';
import { useAuth } from '@/lib/AuthContext';
import { resolveLanguage } from '@/foundation/i18n/strings';
import { onboardingCopy } from '@/foundation/i18n/onboardingCopy';
import { onboardingRequest, assertOnboardingSnapshot, isOnboardingPrivacyRestriction } from '@/services/onboardingService';
import PageContainer from '@/components/shinka/PageContainer';
import ShinkaButton from '@/components/shinka/ShinkaButton';
import Home from './Home';
import ProfileAccess from '@/components/profile/ProfileAccess';
import { OnboardingError, validTimezone } from '../../base44/shared/onboardingValidation.js';
import { applyAppTheme } from '@/lib/appTheme';
import { sanitizeHealthDiagnostic } from '../../base44/shared/healthReadDiagnostics.js';
import ProductTabs from '@/components/shinka/ProductTabs';
import { createYouReadScope } from '@/features/you/youReadScope';
import { dailyCopy } from '@/foundation/i18n/dailyCopy';
import { admitFirstDailyResume, firstFallbackFailure, stopFirstFallback, getFirstFallback, showFirstFallback, holdFirstFallback, clearFirstFallback } from '@/features/daily/firstFallbackSession';
const You = lazy(() => import('./You'));
const Pattern = lazy(() => import('./Pattern'));
const Calendar = lazy(() => import('./Calendar'));
const OnboardingScreen = lazy(() => import('@/features/onboarding/OnboardingScreen'));
const needsInitialization = value => value.state !== 'INACTIVE_ACCOUNT' && !validTimezone(value.preferences?.timezone);
export default function Onboarding({clock=undefined,initialEntry='UNAUTHENTICATED_INTRO',destination='home',request=onboardingRequest,dailyRequest=undefined}){
  const {user,isAuthenticated,isAdmin,logout,authError,isLoadingAuth,isLoadingPublicSettings}=useAuth();
  const [snapshot,setSnapshot]=useState(null),[entry,setEntry]=useState(initialEntry),[error,setError]=useState(''),[language]=useState(resolveLanguage);
  const [admissionEpoch,setAdmissionEpoch]=useState(0),[failure,setFailure]=useState(null),[fallbackEpoch,setFallbackEpoch]=useState(0);
  const { hold,blocked,clear,waiting }=useReadCooldown(user?.id,clock);
  const generation=useRef(0),pending=useRef(null),initialization=useRef(crypto.randomUUID());
  const activeOwner = snapshot?.state === 'ACTIVE_EXISTING_USER' && snapshot.ownerSession === user?.id ? user.id : null;
  const youReads = useMemo(() => activeOwner ? createYouReadScope() : null, [activeOwner, admissionEpoch]);
  useEffect(() => {
    if (!youReads) return;
    const invalidate = youReads.invalidate;
    window.addEventListener('shinka-session-ended', invalidate);
    window.addEventListener('shinka-health-access-changed', invalidate);
    return () => {
      invalidate();
      window.removeEventListener('shinka-session-ended', invalidate);
      window.removeEventListener('shinka-health-access-changed', invalidate);
    };
  }, [youReads]);
  useEffect(()=>{setEntry(initialEntry);},[initialEntry]);
  useEffect(()=>{const updated=()=>setFallbackEpoch(value=>value+1);window.addEventListener('shinka-first-fallback-updated',updated);return()=>window.removeEventListener('shinka-first-fallback-updated',updated);},[]);
  const load=useCallback(async()=>{
    if(pending.current===generation.current || blocked())return;
    const ticket=++generation.current;pending.current=ticket;setError('');setFailure(null);setSnapshot(null);
    try {
      let value=assertOnboardingSnapshot(await request('hydrate'));
      if(ticket!==generation.current)return;
      if(needsInitialization(value)){
        let timezone=null;try{timezone=Intl.DateTimeFormat().resolvedOptions().timeZone;}catch{/* Backend requires retry; no fake timezone. */}
        const initialized=await request('initialize',{language_code:resolveLanguage(value.preferences?.language_code),timezone,action_id:initialization.current});
        if(ticket!==generation.current)return;
        value=assertOnboardingSnapshot(initialized?.snapshot === undefined ? await request('hydrate') : initialized.snapshot);
        if(needsInitialization(value))throw new OnboardingError('ONBOARDING_READBACK_CONFLICT');
      }
      if (ticket === generation.current) {
        admitFirstDailyResume(user.id, value);
        setSnapshot({...value,ownerSession:user.id});
      }
    }catch(e){
      if(ticket===generation.current){
        setError(e.code || 'ONBOARDING_OPERATION_FAILED');
        if(e.diagnostic){
          hold(e.retryAfterMs);
          setFailure({...sanitizeHealthDiagnostic(e.diagnostic),responseStatus:e.responseStatus});
        }
      }
    }finally{if(pending.current===ticket)pending.current=null;}
  },[user?.id,request,hold,blocked]);
  useEffect(()=>{
    // Even a synchronously coalesced same-owner re-admission seals old product
    // controllers. Force a new verified snapshot rather than retaining a sealed view.
    const ended=()=>{generation.current++;clear();setFailure(null);setSnapshot(null);setError('');setAdmissionEpoch(value=>value+1);};
    window.addEventListener('shinka-session-ended',ended);
    return()=>window.removeEventListener('shinka-session-ended',ended);
  },[clear]);
  useEffect(()=>{if(isAuthenticated&&!isLoadingAuth&&!isLoadingPublicSettings)load();else {generation.current++;setSnapshot(null);}return()=>{generation.current++;};},[isAuthenticated,isLoadingAuth,isLoadingPublicSettings,user?.id,admissionEpoch,load]);
  useEffect(()=>{
    const invalidate=()=>{generation.current++;setSnapshot(null);if(isAuthenticated)void load();};
    window.addEventListener('shinka-health-access-changed',invalidate);
    return()=>window.removeEventListener('shinka-health-access-changed',invalidate);
  },[isAuthenticated,load]);
  // Only a verified snapshot of the current owner may select dark; logout,
  // account switch, loading and onboarding all resolve to the light default.
  const ownTheme=isAuthenticated&&!authError&&!isLoadingAuth&&!isLoadingPublicSettings&&snapshot?.ownerSession===user?.id&&snapshot?.state==='ACTIVE_EXISTING_USER'?snapshot.preferences?.theme_code:null;
  useEffect(()=>{applyAppTheme(ownTheme);},[ownTheme]);
  if(authError?.type==='lifecycle_restricted'||isOnboardingPrivacyRestriction(error))return <Navigate to="/account-privacy" replace/>;
  if(authError?.type==='session_unverified'&&!snapshot)return <SessionRetry/>;
  if(isLoadingAuth||isLoadingPublicSettings)return <PageContainer><p role="status" aria-label="Shinka">…</p></PageContainer>;
  if(!isAuthenticated)return <RouteBoundary><OnboardingScreen state={entry} initialLanguage={language} onState={setEntry}/></RouteBoundary>;
  if(!snapshot||snapshot.ownerSession!==user?.id)return <PageContainer><main className="mx-auto max-w-md space-y-5 py-10" aria-busy={!error}>
    {error?<><p role="alert" data-error-code={failure?.code} data-error-stage={failure?.stage} data-upstream-status={failure?.httpStatus}
      data-http-status={failure?.responseStatus} data-request-id={failure?.requestId} data-error-duration={failure?.durationMs} data-onboarding-error={error}>{onboardingCopy(waiting?'retryWait':'systemError',language)}</p><ShinkaButton disabled={waiting} onClick={load}>{onboardingCopy('retry',language)}</ShinkaButton></>:<p role="status" aria-label="Shinka">…</p>}
  </main></PageContainer>;
  // Only a freshly admitted owner and eligible server state can enter the
  // temporary UI; the fallback is never an onboarding completion receipt.
  const fallback = snapshot.ownerSession===user.id && ['FIRST_SHINKA_DEPENDENCY','ACTIVE_EXISTING_USER'].includes(snapshot.state) ? getFirstFallback(user.id) : null;
  void fallbackEpoch;
  const stopped = snapshot.ownerSession===user.id && !snapshot.daily && firstFallbackFailure(user.id);
  // A newly verified ACTIVE owner keeps Home and navigation. The stop bit
  // can only force an existing-day read, never veto verified progress.
  if (stopped && snapshot.state==='FIRST_SHINKA_DEPENDENCY')
    return <PageContainer><p role="alert" data-error-code={stopped.code} data-error-stage={stopped.stage}>{dailyCopy('empty',snapshot.uiLanguage||snapshot.preferences?.language_code||language)}</p></PageContainer>;
  if(snapshot.state==='ACTIVE_EXISTING_USER' || fallback) {
    const displayLanguage = snapshot.uiLanguage||snapshot.preferences?.language_code||language;
    const acceptYou = (value, section = undefined) => {
      const verifiedAt = performance.now();
      setSnapshot(s=>s?.ownerSession===user.id?{...s,
        ...(section==='preferences'?{}:{profile:value.profile,profileVerifiedAt:verifiedAt}),
        ...(section==='profile'?{}:{preferences:value.preferences,uiLanguage:value.preferences.language_code}),
      }:s);
    };
    const youPage=destination==='you'&&<RouteBoundary><You key={user.id} request={youReads?.request} language={displayLanguage} isAdmin={isAdmin} onLogout={logout} onLoaded={acceptYou} onSaved={acceptYou} renderProfileAccess={lang=><ProfileAccess language={lang} productReady/>}/></RouteBoundary>;
    const access=lang=><ProfileAccess language={lang} productReady/>;
    const tabs=<ProductTabs key={user.id} destination={destination} render={(tab,active)=>tab==='pattern'?<RouteBoundary><Pattern language={displayLanguage} active={active} renderProfileAccess={access}/></RouteBoundary>
      :tab==='calendar'?<RouteBoundary><Calendar language={displayLanguage} active={active} owner={user.id} renderProfileAccess={access}/></RouteBoundary>
      :<Home language={displayLanguage} active={active} request={dailyRequest} fallback={fallback} readExistingOnly={!!stopped} initialDaily={snapshot.daily?snapshot:null} profile={snapshot.profile} profileVerifiedAt={snapshot.profileVerifiedAt} renderProfileAccess={access}
        onFallbackStopped={(code,stage)=>stopFirstFallback(user.id,code,stage)}
        onFallbackHold={delay=>holdFirstFallback(user.id,delay)}
        onFallbackRestricted={code=>{generation.current++;setSnapshot(null);setError(code);}}
        onFallbackVerified={value=>{clearFirstFallback(user.id);setFallbackEpoch(x=>x+1);setSnapshot(s=>s?.ownerSession===user.id?{...s,...value,profile:{...s.profile,...value.profile},state:'ACTIVE_EXISTING_USER',completionReady:true}:s);}}/>}/>;
    if(destination==='you')return <>{youPage}{tabs}</>;
    return tabs;
  }
  return <RouteBoundary><OnboardingScreen authenticated owner={user.id} onFallback={({retryAt,settlement})=>{const owner=user.id;showFirstFallback(owner,Date.now(),retryAt);setFallbackEpoch(x=>x+1);settlement?.then(delay=>holdFirstFallback(owner,delay));}} onRestricted={code=>{generation.current++;setSnapshot(null);setError(code);}} request={request} dailyRequest={dailyRequest} key={user.id} state={snapshot.state} initialLanguage={snapshot.preferences?.language_code||language} today={snapshot.today} profile={snapshot.profile} dependencies={snapshot.dependencies||[]} onState={(state,result)=>setSnapshot(s=>s?.ownerSession===user.id?{...s,...result,state}:s)}/></RouteBoundary>;
}