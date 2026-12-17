import { base44 } from "@/api/base44Client";
import { APPROVED_AUTH_METHODS } from "@/foundation/authPolicy";
import { AUTH_ERROR_CODES, safeAuthError } from "@/foundation/authErrors";
import { validateProviderDeclarations } from './termsService';
import { providerDestination, providerAttempt, holdProviderAttempt, clearProviderAttempt } from './termsIntent';

/** @param {string} provider @param {string} returnTo @param {boolean} ageConfirmed @param {Pick<typeof base44.auth, 'loginWithProvider'>} [auth] @param {{termsConfirmed?:boolean,version?:string,prepared?:{receipt:string,expiresAt:string}}} [declarations] */
export async function beginProviderAuth(provider, returnTo, ageConfirmed, auth = base44.auth, declarations = {}) {
  if (!APPROVED_AUTH_METHODS.includes(provider)) return { ok: false, code: AUTH_ERROR_CODES.UNSUPPORTED_METHOD };
  const invalid = validateProviderDeclarations(ageConfirmed, declarations);
  if (invalid) return { ok: false, code: invalid };
  if (providerAttempt()) return { ok: false, code: 'AUTH_PROVIDER_PENDING', pending: true };
  const { prepared } = declarations;
  if (!prepared) return { ok: false, code: 'TERMS_INTENT_UNAVAILABLE' };
  const destination = providerDestination(prepared.receipt, returnTo);
  if (!holdProviderAttempt({ receipt:prepared.receipt, expiresAt:prepared.expiresAt, destination })) return { ok: false, code: 'TERMS_INTENT_UNAVAILABLE' };
  try {
    // Keep dispatch in the tap's call stack (the SDK may open an OAuth popup).
    await auth.loginWithProvider(provider, destination);
    // The SDK returning is not sign-in success. Leave the launch locked until
    // it returns, fails, explicitly gets cancelled, or the receipt expires.
    return { ok: false, code: 'AUTH_PROVIDER_PENDING', pending: true };
  } catch (error) {
    clearProviderAttempt(prepared.receipt);
    return { ok: false, code: safeAuthError(error) };
  }
}