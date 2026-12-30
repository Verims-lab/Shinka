import { useCallback, useEffect, useRef, useState } from 'react';
import { useDailyMessage } from './useDailyMessage';
import DailyStatus from './DailyStatus';
import { useReadCooldown } from '@/hooks/useReadCooldown';
import { onboardingCopy } from '@/foundation/i18n/onboardingCopy';
import { assertOnboardingSnapshot } from '@/services/onboardingService';
import { dailyMessageInvoke, firstDailyFailure, safeDailyErrorCode } from '@/services/dailyMessageService';
import { dailyCopy } from '@/foundation/i18n/dailyCopy';
import { reserveFirstDaily, clearFirstFallback, firstFallbackFailure, stopFirstFallback } from './firstFallbackSession';

const VERIFY_PREPARATION = new Set(['DAILY_OPERATION_FAILED','DAILY_READBACK_CONFLICT','TIMEOUT','NETWORK',
  'RATE_LIMITED','SERVICE_UNAVAILABLE','DAILY_READ_FAILED','TEST_LIFECYCLE_UNAVAILABLE','CONSENT_EVENT_UNCONFIRMED']);

/** @param {{language:string,onReady:Function,owner?:string|null,onFallback?:Function,onRestricted?:Function,request?:(options?:any)=>Promise<any>,verify?:Function,clock?:{now:()=>number,set:(fn:()=>void,ms:number)=>any,clear:(id:any)=>void}}} props */
export default function FirstShinka({ language, onReady, request = undefined, verify = undefined, clock = undefined, owner = null, onFallback = undefined, onRestricted = undefined }) {
  // Today may create an assignment. First Shinka makes an initial attempt and
  // explicit retries only. Passive recovery observes admitted onboarding state.
  const guardedRequest = useCallback(options => {
    if (!owner) return (request || dailyMessageInvoke)(options);
    // Reserve before transport. A missing or inaccessible fence fails closed.
    const readExisting = options?.readExisting || !reserveFirstDaily(owner);
    const onLateFailure = (code,stage) => stopFirstFallback(owner,code,stage);
    return (request || dailyMessageInvoke)({...options,readExisting,onLateFailure});
  }, [owner,request]);
  const daily = useDailyMessage(guardedRequest, null, undefined, true, Date.now, false);
  const kind = firstDailyFailure(daily.error,daily.diagnostic,daily.assignmentNotAttempted);
  const stopped = onFallback && owner && firstFallbackFailure(owner);
  const permanent = onFallback && daily.error && kind !== 'restricted' && (stopped || kind === 'permanent');
  const delivered = useRef(false), checked = useRef(null), activeCheck = useRef(null), generation = useRef(0);
  const ready = useRef(onReady);ready.current=onReady;
  const [checking,setChecking]=useState(false), [observedSettlement,setObservedSettlement]=useState(null);
  const {hold,clear,blocked,waiting}=useReadCooldown('first-shinka',clock);
  useEffect(()=>{
    const invalidate=()=>{generation.current++;activeCheck.current=null;checked.current=null;delivered.current=false;clear();setChecking(false);};
    window.addEventListener('shinka-session-ended',invalidate);
    window.addEventListener('shinka-health-access-changed',invalidate);
    return ()=>{
      generation.current++;
      window.removeEventListener('shinka-session-ended',invalidate);
      window.removeEventListener('shinka-health-access-changed',invalidate);
    };
  },[clear]);
  useEffect(() => {
    if (daily.value && !delivered.current) {
      delivered.current = true;
      if(owner)clearFirstFallback(owner);
      ready.current(daily.value);
    }
  }, [daily.value,owner]);
  useEffect(()=>{
    if(!daily.error || !onFallback || delivered.current)return;
    if(kind==='restricted'){onRestricted?.(daily.error);return;}
    if(permanent){
      if(owner && !stopped)stopFirstFallback(owner,safeDailyErrorCode(daily.error),daily.diagnostic?.stage || 'DAILY_REQUEST');
      return;
    }
    console.warn('SHINKA_FIRST_DAILY_FALLBACK',{code:safeDailyErrorCode(daily.error),stage:daily.diagnostic?.stage || 'DAILY_REQUEST'});
    delivered.current=true;onFallback({retryAt:daily.retryAt,settlement:daily.settlement});
  },[daily.error,daily.diagnostic,daily.retryAt,daily.settlement,onFallback,onRestricted,kind,owner,permanent,stopped]);
  useEffect(()=>{
    const settlement=daily.settlement;
    if(!settlement)return;
    let current=true;const ticket=generation.current;
    void settlement.then(delay=>{
      if(!current||ticket!==generation.current)return;
      hold(delay);setObservedSettlement(settlement);
    });
    return()=>{current=false;};
  },[daily.settlement,hold]);
  useEffect(()=>{hold(daily.retryAt-Date.now());},[daily.retryAt,hold]);
  const inspect = useCallback(async () => {
    if (!verify || blocked() || activeCheck.current || delivered.current) return null;
    const ticket=generation.current, task={};activeCheck.current=task;setChecking(true);
    try {
      const value=assertOnboardingSnapshot(await verify('hydrate'));
      if (ticket!==generation.current) return null;
      if (['ACTIVE_EXISTING_USER','INACTIVE_ACCOUNT'].includes(value.state) ||
          (daily.error==='CONSENT_EVENT_UNCONFIRMED' && value.state==='AUTHENTICATED_CYCLE_STEP')) {
        delivered.current=true;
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
  // The server has already proved that this attempt did not write. An immediate
  // hydrate adds admission reads during throttling without resolving ambiguity.
  const needsRead = !onFallback && !!verify && !daily.assignmentNotAttempted && VERIFY_PREPARATION.has(daily.error);
  const failure = daily.diagnostic || daily.error;
  const afterSettlement=daily.settlement===observedSettlement?daily.settlement:null;
  const settlementPending=!!daily.settlement&&!afterSettlement;
  useEffect(()=>{
    if (!daily.error) {checked.current=null;return;}
    if (!needsRead || waiting || Date.now()<daily.retryAt || checking || activeCheck.current || delivered.current ||
        (checked.current?.failure===failure && checked.current?.afterSettlement===afterSettlement)) return;
    checked.current={failure,afterSettlement};
    void inspect();
  },[daily.error,daily.retryAt,needsRead,waiting,failure,afterSettlement,checking,inspect]);
  const retry = async () => {
    if (blocked() || checking) return;
    if ((!needsRead || await inspect()===false) && !settlementPending) await daily.reload();
  };
  if (permanent) return <p role="alert" data-error-code={stopped?.code || safeDailyErrorCode(daily.error)}
    data-error-stage={stopped?.stage || daily.diagnostic?.stage || 'DAILY_REQUEST'}>{dailyCopy('empty',language)}</p>;
  return <div className="space-y-5" data-dependency={daily.error === 'DAILY_ATOMIC_CAPABILITY_REQUIRED' ? 'FIRST_SHINKA_ENGINE_REQUIRED' : undefined}>
    {onFallback ? <div role="status" className="flex items-center gap-3"><span aria-hidden="true" className="h-5 w-5 rounded-full border-2 border-shinka-plum-deep border-t-transparent animate-spin"/><span>{language==='tr'?'Shinka’n hazırlanıyor':'Your Shinka is being prepared'}</span></div> : <p>{onboardingCopy('preparing', language)}</p>}
    {!onFallback && !daily.value && <DailyStatus {...daily} loading={daily.loading||checking} retryDisabled={waiting} reload={retry} language={language}/>}
  </div>;
}
