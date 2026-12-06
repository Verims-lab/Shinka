import { useCallback, useEffect, useRef, useState } from 'react';
import { useDailyMessage } from './useDailyMessage';
import DailyStatus from './DailyStatus';
import { useReadCooldown } from '@/hooks/useReadCooldown';
import { onboardingCopy } from '@/foundation/i18n/onboardingCopy';
import { assertOnboardingSnapshot } from '@/services/onboardingService';

const VERIFY_PREPARATION = new Set(['DAILY_OPERATION_FAILED','DAILY_READBACK_CONFLICT','TIMEOUT','NETWORK',
  'RATE_LIMITED','SERVICE_UNAVAILABLE','DAILY_READ_FAILED','TEST_LIFECYCLE_UNAVAILABLE','CONSENT_EVENT_UNCONFIRMED']);

/** @param {{language:string,onReady:Function,request?:(options?:any)=>Promise<any>,verify?:Function}} props */
export default function FirstShinka({ language, onReady, request = undefined, verify = undefined }) {
  // Today may create an assignment. First Shinka makes an initial attempt and
  // explicit retries only. Passive recovery observes admitted onboarding state.
  const daily = useDailyMessage(request, null, undefined, true, Date.now, false);
  const delivered = useRef(null), checked = useRef(null), activeCheck = useRef(null), generation = useRef(0);
  const ready = useRef(onReady);ready.current=onReady;
  const [checking,setChecking]=useState(false);
  const {hold,clear,blocked,waiting}=useReadCooldown('first-shinka');
  useEffect(()=>{
    const invalidate=()=>{generation.current++;activeCheck.current=null;checked.current=null;clear();setChecking(false);};
    window.addEventListener('shinka-session-ended',invalidate);
    window.addEventListener('shinka-health-access-changed',invalidate);
    return ()=>{
      generation.current++;
      window.removeEventListener('shinka-session-ended',invalidate);
      window.removeEventListener('shinka-health-access-changed',invalidate);
    };
  },[clear]);
  useEffect(() => {
    if (daily.value && delivered.current !== daily.value.daily.id) {
      delivered.current = daily.value.daily.id;
      onReady(daily.value);
    }
  }, [daily.value, onReady]);
  useEffect(()=>{hold(daily.retryAt-Date.now());},[daily.retryAt,hold]);
  const inspect = useCallback(async () => {
    if (!verify || blocked() || activeCheck.current) return null;
    const ticket=generation.current, task={};activeCheck.current=task;setChecking(true);
    try {
      const value=assertOnboardingSnapshot(await verify('hydrate'));
      if (ticket!==generation.current) return null;
      if (['ACTIVE_EXISTING_USER','INACTIVE_ACCOUNT'].includes(value.state) ||
          (daily.error==='CONSENT_EVENT_UNCONFIRMED' && value.state==='AUTHENTICATED_CYCLE_STEP')) {
        ready.current(value);
        return true;
      }
      return false;
    } catch (error) {
      if(ticket===generation.current)hold(error.retryAfterMs);
      return null;
    } finally {
      if (activeCheck.current===task) {activeCheck.current=null;setChecking(false);}
    }
  },[verify,blocked,daily.error,hold]);
  const needsRead = !!verify && VERIFY_PREPARATION.has(daily.error);
  const failure = daily.diagnostic || daily.error;
  useEffect(()=>{
    if (!daily.error) {checked.current=null;return;}
    if (!needsRead || waiting || Date.now()<daily.retryAt || checked.current===failure) return;
    checked.current=failure;
    void inspect();
  },[daily.error,daily.retryAt,needsRead,waiting,failure,inspect]);
  const retry = async () => {
    if (blocked() || checking) return;
    if (!needsRead || await inspect()===false) await daily.reload();
  };
  return <div className="space-y-5" data-dependency={daily.error === 'DAILY_ATOMIC_CAPABILITY_REQUIRED' ? 'FIRST_SHINKA_ENGINE_REQUIRED' : undefined}>
    <p>{onboardingCopy('preparing', language)}</p>
    {!daily.value && <DailyStatus {...daily} loading={daily.loading||checking} retryDisabled={waiting} reload={retry} language={language}/>}
  </div>;
}
