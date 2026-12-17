import { safeReturnTo } from '@/lib/authReturnTo';

const KEY = 'shinka.provider-attempt.v2';
const RETURN_PROOF = 'shinkaWelcomeReturn';
const FALLBACK_PATHS = ['/', '/login', '/onboarding'];
const PATH = '/auth-return';
export const validWelcomeReceipt = value => typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);
let active = null;
const usable = entry => validWelcomeReceipt(entry?.receipt) && Date.parse(entry.expiresAt) > Date.now();

// Storage is optional and only guards the *launching* document. Legal proof
// lives on the server and does not depend on sharing this browser storage.
export function providerAttempt() {
  if (usable(active)) return active;
  try { const stored = JSON.parse(sessionStorage.getItem(KEY) || 'null'); return usable(stored) ? stored : null; }
  catch { return null; }
}
export function holdProviderAttempt(entry) {
  if (providerAttempt() || !usable(entry)) return false;
  active = entry;
  try { sessionStorage.setItem(KEY, JSON.stringify(entry)); } catch { /* Memory guard still applies. */ }
  return true;
}
export function clearProviderAttempt(receipt) {
  if (receipt && providerAttempt()?.receipt !== receipt) return;
  active = null;
  try { sessionStorage.removeItem(KEY); } catch { /* Storage is not legal proof. */ }
}

export function providerDestination(receipt, destination) {
  const params = new URLSearchParams({ terms_intent: receipt });
  if (destination !== '/login') params.set('returnTo', safeReturnTo(new URLSearchParams({ returnTo: destination }).toString()));
  return `${PATH}/${receipt}?${params}`;
}

export function providerReturn(pathname, search) {
  const params = new URLSearchParams(search);
  const prefix = [PATH, '/login/terms'].find(path => pathname.startsWith(`${path}/`));
  const pathReceipt = prefix ? pathname.slice(prefix.length + 1) : null;
  const query = params.getAll('terms_intent');
  if (pathname !== PATH && pathReceipt === null && !(pathname === '/login' && query.length)) return null;
  const token = pathReceipt || query[0];
  const receipt = validWelcomeReceipt(token) && query.length <= 1 && (!pathReceipt || !query.length || query[0] === pathReceipt) ? token : null;
  const target = new URL(safeReturnTo(search), window.location.origin);
  target.searchParams.delete('terms_intent');
  const destination = ['/', PATH].includes(target.pathname) || target.pathname.startsWith(`${PATH}/`) || target.pathname.startsWith('/login/terms/')
    ? '/login' : target.pathname + target.search;
  return { receipt, destination };
}

export function launchedProviderReturn(pathname) {
  const attempt = FALLBACK_PATHS.includes(pathname) ? providerAttempt() : null;
  if (typeof attempt?.destination !== 'string' || !attempt.destination.startsWith(`${PATH}/`)) return null;
  const url = new URL(attempt.destination, window.location.origin);
  const callback = providerReturn(url.pathname, url.search);
  return callback?.receipt === attempt.receipt ? callback : null;
}

export function markProviderReturn(receipt) {
  if (receipt) window.history.replaceState({ ...window.history.state, [RETURN_PROOF]: receipt }, '', window.location.href);
}
export function hasProviderReturnProof(receipt) {
  return Boolean(receipt && (window.history.state?.[RETURN_PROOF] === receipt || providerAttempt()?.receipt === receipt));
}