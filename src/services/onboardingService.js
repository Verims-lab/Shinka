import { sanitizeGeoNamesDiagnostic } from '../../base44/shared/geonamesDiagnostics.js';
import { responseRetryDelay } from '../../base44/shared/healthReadRetry.js';
import { healthReadDiagnostic } from '../../base44/shared/healthReadDiagnostics.js';
import { base44 } from '@/api/base44Client';
import { ONBOARDING_ERROR_KEYS } from '@/foundation/i18n/onboardingCopy';
import { ONBOARDING_DEPENDENCIES } from '../../base44/shared/onboardingDependencies.js';
import { isCalendarDate, OnboardingError, validTimezone } from '../../base44/shared/onboardingValidation.js';
import { PRODUCT_TIMERS } from './productReadTransport';
// UI advancement requires the operation's explicit readback envelope. A fulfilled
// invocation or arbitrary state string is not a successful save.
export function assertOnboardingProgress(action, payload, result) {
  if (result?.state === 'INACTIVE_ACCOUNT') return;
  const valid = action === 'saveProfile'
    ? result?.persisted === true && typeof result.profile?.id === 'string' && result.profile.birth_date === payload.birth_date && ['AUTHENTICATED_PROFILE_REQUIRED','AUTHENTICATED_CYCLE_STEP'].includes(result.state)
    : ['FIRST_SHINKA_DEPENDENCY','ACTIVE_EXISTING_USER'].includes(result?.state) && result.persisted === (action === 'saveCycle' && !!payload.period_start_date);
  if (!valid) throw new OnboardingError('ONBOARDING_READBACK_CONFLICT');
}
// Read failures and unknown envelopes are never a "new user" decision.
const progressStates = ['AUTHENTICATED_NAME_REQUIRED','AUTHENTICATED_PROFILE_REQUIRED','AUTHENTICATED_CYCLE_STEP','FIRST_SHINKA_DEPENDENCY','ACTIVE_EXISTING_USER'];
export function assertOnboardingSnapshot(value) {
  const {state, profile, preferences, completionReady, today, dependencies} = value ?? {};
  if (state === 'INACTIVE_ACCOUNT') return value;
  const hasProfile = typeof profile?.id === 'string' && profile.id.length > 0;
  const validProfile = state === 'AUTHENTICATED_NAME_REQUIRED' ? profile === null
    : hasProfile || (state === 'AUTHENTICATED_PROFILE_REQUIRED' && profile === null);
  const validPreferences = preferences === null || (preferences && typeof preferences === 'object' && !Array.isArray(preferences));
  const validDependencies = dependencies == null || (Array.isArray(dependencies) && dependencies.every(code => typeof code === 'string'));
  if (!progressStates.includes(state) || !validProfile || !validPreferences || !validDependencies
      || completionReady !== (state === 'ACTIVE_EXISTING_USER')
      || (validTimezone(preferences?.timezone) && !isCalendarDate(today))) {
    throw new OnboardingError('ONBOARDING_READBACK_CONFLICT');
  }
  return value;
}
export const isOnboardingPrivacyRestriction = code => ['ACCOUNT_DELETION_IN_PROGRESS','HEALTH_DELETION_PENDING','CONSENT_REGRANT_WORKFLOW_REQUIRED'].includes(code);
const SAFE_CODES=new Set(['MAINTENANCE_WRITE_PAUSED',...ONBOARDING_ERROR_KEYS,...Object.values(ONBOARDING_DEPENDENCIES),'TIMEZONE_INITIALIZATION_REQUIRED','PREFERENCES_INITIALIZATION_REQUIRED','AUTH_REQUIRED','ACCOUNT_DELETION_IN_PROGRESS','HEALTH_DELETION_PENDING','CONSENT_REGRANT_WORKFLOW_REQUIRED','DUPLICATE_OWNER_STATE','ACTION_CONFLICT','ONBOARDING_ALREADY_SAVED','ONBOARDING_WRITE_UNCONFIRMED','ONBOARDING_READBACK_CONFLICT','SUN_SIGN_RULE_REQUIRED','HEALTH_CONSENT_SOURCE_REQUIRED','CONSENT_TIMESTAMP_INVALID','CONSENT_VERSION_CONFLICT','IMMUTABLE_RECORD','ONBOARDING_BUSY']);
/** @param {{functions:{invoke:(name:string,payload:object)=>Promise<{data:any}>}}} client
 * @param {{timers?:{set:Function,clear:Function},timeoutMs?:number}} options */
export async function onboardingRequest(action,payload={},client=base44,options={}) {
  const {timers=PRODUCT_TIMERS,timeoutMs=15000}=options;
  const started = performance.now();
  let timer, settled=false;
  const invocation=Promise.resolve().then(()=>client.functions.invoke('onboarding',{...payload,action}));
  const settlement=invocation.then(()=>{settled=true;},()=>{settled=true;});
  try {
    const response=await Promise.race([invocation,new Promise((_,reject)=>{timer=timers.set(()=>reject(Object.assign(new Error('TIMEOUT'),{code:'TIMEOUT'})),timeoutMs);})]);
    if(response.data?.error_code)throw {response};
    return response.data;
  }catch(error){
    // The SDK exposes Base44Error.data/status and keeps Axios in originalError.
    const data=error?.data ?? error?.response?.data ?? error?.originalError?.response?.data;
    const outer=error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
    const responseStatus=Number.isInteger(outer) && outer>=100 && outer<=599 ? outer : null;
    const durationMs=Math.round(performance.now()-started);
    const diagnostic=action==='hydrate' ? healthReadDiagnostic(error,{stage:'ONBOARDING_HYDRATE',durationMs})
      : (action==='searchPlaces' && sanitizeGeoNamesDiagnostic(data?.diagnostic)) || healthReadDiagnostic(error,{durationMs});
    const transport=action==='saveCycle' && ['RATE_LIMITED','SERVICE_UNAVAILABLE','TIMEOUT','NETWORK_UNAVAILABLE'].includes(diagnostic.code);
    const code=SAFE_CODES.has(data?.error_code)?data.error_code:transport?diagnostic.code:'ONBOARDING_OPERATION_FAILED';
    const field=['display_name','birth_date','birth_time','birthplace','period_start_date','period_duration_days','initial_cycle_length_days','health_consent'].includes(data?.field)?data.field:null;
    const retry = data?.retry_after_seconds;
    const retryAfterSeconds = Number.isInteger(retry) && retry > 0 && retry <= 172800 ? retry : null;
    const transportWait = responseRetryDelay(error);
    const throttled = ['hydrate','saveCycle'].includes(action) && 'httpStatus' in diagnostic && [429,503].includes(diagnostic.httpStatus) &&
      !(responseStatus >= 400 && responseStatus < 500 && responseStatus !== 429);
    const wait = throttled && Number.isSafeInteger(transportWait) && transportWait >= 0 ? transportWait : null;
    throw Object.assign(new Error(code),{code,field,retryAfterSeconds,diagnostic,responseStatus,retryAfterMs:wait,
      ...(action==='saveCycle'&&!settled?{settlement}:{})});
  }finally{timers.clear(timer);}
}
