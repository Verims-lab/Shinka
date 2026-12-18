import { responseRetryDelay } from '../../base44/shared/healthReadRetry.js';
import { base44 } from '@/api/base44Client';
import { TERMS_URL, PRIVACY_URL, validTermsVersion, currentTerms } from '@/foundation/termsPolicy';
import { validWelcomeReceipt } from './termsIntent';
export { TERMS_URL, PRIVACY_URL, validTermsVersion, currentTerms } from '@/foundation/termsPolicy';

const error = (code, unknown = false) => Object.assign(new Error(code), { code, unknown });
const CODES = new Set(['TERMS_VERSION_CHANGED','TERMS_INTENT_UNAVAILABLE','TERMS_CONFIRMATION_REQUIRED','TERMS_CONFIGURATION_REQUIRED','TERMS_STATE_UNAVAILABLE','TERMS_WRITE_UNCONFIRMED','AUTH_REQUIRED','ACCOUNT_DELETION_IN_PROGRESS','TERMS_FORBIDDEN','TERMS_RATE_LIMITED','TERMS_TEMPORARILY_UNAVAILABLE','TERMS_TIMEOUT','TERMS_INVALID_RESPONSE','TERMS_CANCELLED']);
/** @param {string} action @param {object} payload @param {{functions:{invoke:(name:string,body:object)=>Promise<{data:any}>}}} client @param {number} timeoutMs @param {{signal?:AbortSignal}} options */
export async function termsRequest(action, payload = {}, client = base44, timeoutMs = 15000, {signal} = {}) {
  let timer, abort;
  try {
    const response = await Promise.race([
      new Promise((_, reject) => {
        abort = () => reject(error('TERMS_CANCELLED'));
        if(signal?.aborted)return abort();
        signal?.addEventListener('abort',abort,{once:true});
        timer=setTimeout(()=>reject(error('TERMS_TIMEOUT')),timeoutMs);
      }),
      Promise.resolve().then(()=>{if(signal?.aborted)throw error('TERMS_CANCELLED');return client.functions.invoke('termsAcceptance',{action,...payload});}),
    ]);
    const value = response?.data;
    if (value?.error_code) throw error(value.error_code);
    const configured = validTermsVersion(value?.version);
    const writesAcceptance = action === 'accept' || action === 'completeWelcome';
    const valid = action === 'policy'
      ? value?.termsUrl === TERMS_URL && value?.privacyUrl === PRIVACY_URL && (value.state === 'READY' && configured || value.state === 'CONFIGURATION_REQUIRED' && value.version === null)
      : action === 'stageWelcome' ? value?.state === 'STAGED' && validWelcomeReceipt(value.receipt) && Date.parse(value.expiresAt) > Date.now()
      : action === 'cancelWelcome' ? value?.state === 'CLOSED'
      : currentTerms(value) || value?.state === 'REQUIRED' && configured || value?.state === 'CONFIGURATION_REQUIRED' && value.version === null;
    if (!valid || writesAcceptance && !currentTerms(value)) throw error('TERMS_INVALID_RESPONSE');
    return value;
  } catch (failure) {
    const status=failure?.response?.status ?? failure?.status;
    const raw=failure?.data?.error_code ?? failure?.response?.data?.error_code ?? failure?.code;
    const code=status===401?'AUTH_REQUIRED':status===403?(raw==='ACCOUNT_DELETION_IN_PROGRESS'?raw:'TERMS_FORBIDDEN'):status===429?'TERMS_RATE_LIMITED':status>=500&&!CODES.has(raw)?'TERMS_TEMPORARILY_UNAVAILABLE':CODES.has(raw)?raw:'TERMS_STATE_UNAVAILABLE';
    const definite = ['TERMS_VERSION_CHANGED','TERMS_INTENT_UNAVAILABLE','TERMS_CONFIRMATION_REQUIRED','TERMS_CONFIGURATION_REQUIRED','AUTH_REQUIRED','ACCOUNT_DELETION_IN_PROGRESS','TERMS_FORBIDDEN'].includes(code);
    throw Object.assign(error(code, ['accept','completeWelcome'].includes(action) && !definite),{retryAfterMs:[429,503].includes(status)?responseRetryDelay(failure):null});
  } finally { clearTimeout(timer);signal?.removeEventListener('abort',abort); }
}

export function stageWelcomeTerms(version, signal = undefined) {
  return termsRequest('stageWelcome', { version, confirmed: true, age_confirmed: true }, undefined, 15000, { signal });
}

// Cache only public, fixed document metadata. Account acceptance is never cached here.
const POLICY_KEY = 'shinka.terms-policy.v1';
export function clearCachedTermsPolicy() { try { sessionStorage.removeItem(POLICY_KEY); } catch { /* Storage is optional for metadata. */ } }
export async function loadTermsPolicy(signal) {
  try {
    const cached = JSON.parse(sessionStorage.getItem(POLICY_KEY) || 'null');
    if (validTermsVersion(cached?.version) && cached.until > Date.now()) return { state: 'READY', version: cached.version, termsUrl: TERMS_URL, privacyUrl: PRIVACY_URL };
  } catch { /* Read authoritative metadata when the cache is unavailable. */ }
  const policy = await termsRequest('policy', {}, undefined, 15000, { signal });
  if (policy.state === 'READY') {
    try { sessionStorage.setItem(POLICY_KEY, JSON.stringify({ version: policy.version, until: Date.now() + 10 * 60 * 1000 })); } catch { /* Metadata remains usable without caching. */ }
  }
  return policy;
}

export function validateAuthDeclarations(ageConfirmed, { termsConfirmed = false, version = null } = {}) {
  if (ageConfirmed !== true) return 'AGE_DECLARATION_REQUIRED';
  if (termsConfirmed !== true) return 'TERMS_CONFIRMATION_REQUIRED';
  return validTermsVersion(version) ? null : 'TERMS_CONFIGURATION_REQUIRED';
}

// A provider intent is not acceptance; app admission verifies Terms on the server.
export const validateProviderDeclarations = validateAuthDeclarations;