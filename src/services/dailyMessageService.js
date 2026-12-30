import { healthReadDiagnostic, isDailyContractFailure } from '../../base44/shared/healthReadDiagnostics.js';
import { productTransport, PRODUCT_TIMERS } from './productReadTransport';
import { responseRetryDelay } from '../../base44/shared/healthReadRetry.js';
import { base44 } from '@/api/base44Client';
const SAFE_CODES = new Set(['TEST_LIFECYCLE_UNAVAILABLE','DAILY_TIMEZONE_UNCONFIRMED','MAINTENANCE_WRITE_PAUSED',
  'DAILY_READBACK_CONFLICT','DAILY_OPERATION_FAILED','DAILY_CONTEXT_CHANGED','TIMEOUT','NETWORK','RATE_LIMITED','SERVICE_UNAVAILABLE']);
const ACCESS_CODES = new Set(['TERMS_REQUIRED','TERMS_VERSION_CHANGED','TERMS_FORBIDDEN','TERMS_CONFIGURATION_REQUIRED','ACCESS_DENIED', 'AUTH_REQUIRED', 'ACTIVE_ACCOUNT_REQUIRED', 'HEALTH_CONSENT_REQUIRED', 'HEALTH_DELETION_PENDING', 'CONSENT_STATE_CHANGED', 'CONSENT_EVENT_UNCONFIRMED', 'PROFILE_COMPLETION_REQUIRED', 'OWNER_REQUIRED', 'FORGED_OWNER', 'ACCOUNT_DELETION_IN_PROGRESS', 'ACCOUNT_DELETION_PENDING', 'ONBOARDING_RESTART_REQUIRED', 'TEST_TARGET_BUSY', 'TEST_RESET_STEP_CONFLICT', 'TEST_JOB_STATUS_UNCONFIRMED', 'TEST_LIFECYCLE_UNAVAILABLE', 'TEST_RESET_STEP_UNCONFIRMED', 'PRIVACY_STATE_UNCONFIRMED', 'PRIVACY_CONCURRENT_CONFLICT', 'CONSENT_VERSION_CONFLICT', 'CONSENT_TIMESTAMP_INVALID', 'CONSENT_REGRANT_WORKFLOW_REQUIRED']);
export const isDailyPrivacyError = code => code !== 'TEST_LIFECYCLE_UNAVAILABLE' && ACCESS_CODES.has(code);
const accepts = code => isDailyContractFailure(code) || SAFE_CODES.has(code) || isDailyPrivacyError(code);
export const safeDailyErrorCode = code => accepts(code) ? code : 'DAILY_OPERATION_FAILED';
// Only positively identified transport failures or a genuinely uncertain
// assignment may use the temporary pair. Never infer permission from the UI.
export function firstDailyFailure(code, diagnostic = null, notAttempted = false) {
  if (isDailyPrivacyError(code) || [401,403].includes(diagnostic?.httpStatus) || diagnostic?.code === 'ACCESS_DENIED') return 'restricted';
  if (isDailyContractFailure(code) || isDailyContractFailure(diagnostic?.code) ||
      ['INVALID_RESPONSE','INVALID_QUERY','NOT_FOUND','SDK_METHOD_UNAVAILABLE'].includes(diagnostic?.code)) return 'permanent';
  if (['NETWORK','TIMEOUT','RATE_LIMITED','SERVICE_UNAVAILABLE','TEST_LIFECYCLE_UNAVAILABLE'].includes(code))
    return notAttempted || ['SESSION_AUTH','SESSION_AUTH_LIFECYCLE','DAILY_PROFILE','DAILY_EXISTING','DAILY_SELECTION'].includes(diagnostic?.stage)
      ? 'temporary' : 'uncertain';
  if (code === 'DAILY_READBACK_CONFLICT' && diagnostic?.stage === 'DAILY_EXISTING') return 'permanent';
  if (['DAILY_OPERATION_FAILED','DAILY_READBACK_CONFLICT','DAILY_TIMEZONE_UNCONFIRMED','DAILY_CONTEXT_CHANGED'].includes(code)) return 'uncertain';
  return 'permanent';
}

function dailyFailure(error) {
  const data = error?.data ?? error?.response?.data ?? error?.originalError?.response?.data;
  const raw = data?.error_code ?? error?.code;
  const diagnostic = healthReadDiagnostic(error,{stage:'DAILY_REQUEST'});
  const status = error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
  let code;
  if (isDailyPrivacyError(raw)) code = raw;
  else if (diagnostic.code === 'ACCESS_DENIED' || [401,403].includes(diagnostic.httpStatus)) code = 'ACCESS_DENIED';
  else if (isDailyContractFailure(raw)) code = raw;
  else if (isDailyContractFailure(diagnostic.code)) code = diagnostic.code;
  else if (SAFE_CODES.has(raw) && raw !== 'DAILY_OPERATION_FAILED') code = raw;
  else if (data?.error_code && !['DAILY_OPERATION_FAILED','SESSION_UNAVAILABLE','TERMS_RATE_LIMITED','TERMS_TEMPORARILY_UNAVAILABLE'].includes(raw)) code = 'DAILY_RESPONSE_INVALID';
  else if (['TIMEOUT','RATE_LIMITED','SERVICE_UNAVAILABLE'].includes(diagnostic.code)) code = diagnostic.code;
  else if (['NOT_FOUND','INVALID_QUERY','INVALID_RESPONSE','SDK_METHOD_UNAVAILABLE'].includes(diagnostic.code)) code = 'DAILY_RESPONSE_INVALID';
  else code = diagnostic.httpStatus == null && !data?.error_code ? 'NETWORK' : 'DAILY_OPERATION_FAILED';
  return { code, diagnostic, status, data };
}
/** @param {{functions:{invoke:(name:string,payload:object)=>Promise<{data:any}>}}} client
 * @param {{set: Function, clear: Function}} timers
 * @param {{readExisting?:boolean,resume?:boolean,signal?:AbortSignal,timeoutMs?:number,now?:()=>number,onLateFailure?:Function}} options */
export async function dailyMessageRequest(client = base44, timers = PRODUCT_TIMERS, { readExisting = false, resume = false, onLateFailure = undefined, ...options } = {}) {
  let timezone = null;
  /** @type {Promise<number|null>|null} */
  let settlement = null;
  let assignmentNotAttempted = false, timedOut = false;
  try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* Backend uses last valid stored zone. */ }
  try {
    // today can create an immutable assignment: it must never inherit the
    // read-only auto-retry policy. Share only its deadline/cancellation boundary.
    const response = await productTransport(async () => {
      try {
        const invocation=client.functions.invoke('dailyMessage', { action: readExisting ? 'existing' : resume ? 'resume' : 'today', timezone });
        // A browser deadline releases only our wait, not the remote write. A
        // payload-free notification lets preparation check the durable result.
        const done=error=>{
          settlement=null;
          if (timedOut && error && onLateFailure) {
            const { code, diagnostic } = dailyFailure(error);
            const kind = firstDailyFailure(code,diagnostic);
            if (kind === 'permanent' || kind === 'restricted') onLateFailure(code, diagnostic.stage);
          }
          const status=healthReadDiagnostic(error).httpStatus;
          return [429,503].includes(status)?responseRetryDelay(error):null;
        };
        settlement=invocation.then(reply=>done(reply?.data?.error_code?{response:reply}:null),done);
        const response=await invocation;
        if(response?.data?.error_code)throw {response};
        return response;
      }
      catch (error) {
        const { code, diagnostic, status, data } = dailyFailure(error);
        assignmentNotAttempted = !readExisting && data?.assignment_not_attempted === true &&
          [429,503].includes(status) && [429,503].includes(diagnostic.httpStatus) &&
          firstDailyFailure(code, diagnostic, true) === 'temporary';
        throw Object.assign(new Error(code), { code, diagnostic, retryAfterMs: responseRetryDelay(error) });
      }
    }, { accepts, fallback:'DAILY_OPERATION_FAILED', stage:'DAILY_REQUEST', timers, ...options, readOnly:false });
    const result = response.data, row = result?.daily;
    if ((readExisting || resume) && result?.state === 'NO_CURRENT_DAILY' && result.persisted === false && !row) return result;
    if (!result?.persisted || result.state !== 'ACTIVE_EXISTING_USER' || !row?.id || !row.shinka_date || ['message_tr_snapshot', 'suggestion_tr_snapshot', 'message_en_snapshot', 'suggestion_en_snapshot'].some(key => typeof row[key] !== 'string' || !row[key].trim())) throw Object.assign(new Error(), { code: 'DAILY_READBACK_CONFLICT', diagnostic:{ code:'INVALID_RESPONSE', stage:'DAILY_READBACK' } });
    return result;
  } catch (error) {
    if(error?.code==='READ_CANCELLED')throw error;
    const raw = error?.response?.data?.error_code ?? error?.code;
    const code = safeDailyErrorCode(raw);
    timedOut = code === 'TIMEOUT';
    throw Object.assign(new Error(code), { code, diagnostic: healthReadDiagnostic(error,{stage:'DAILY_REQUEST'}), retryAfterMs:error?.retryAfterMs ?? null,
      ...(code!=='TIMEOUT'&&assignmentNotAttempted?{assignmentNotAttempted:true}:{}),
      ...(code==='TIMEOUT'&&settlement?{settlement}:{}) });
  }
}
export const dailyMessageInvoke = options => dailyMessageRequest(base44, undefined, options);

export function dailyErrorState(code) {
  if (code === 'NETWORK') return navigator.onLine === false ? 'offline' : 'failure';
  return ['DAILY_ATOMIC_CAPABILITY_REQUIRED', 'CONTENT_NOT_READY', 'CONTENT_CATEGORY_DECISION_REQUIRED', 'MOON_LOOKUP_NOT_READY', 'MOON_LOOKUP_COVERAGE_REQUIRED','RATE_LIMITED','SERVICE_UNAVAILABLE'].includes(code) ? 'notReady' : 'failure';
}