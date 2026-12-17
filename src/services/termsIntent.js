import { validTermsVersion } from '@/foundation/termsPolicy';

// This is a declaration draft, not proof of identity or a grant of access.
const KEY = 'shinka.terms-intent.v1';
const MAX_AGE = 10 * 60 * 1000;
const CALLBACK = /^\/login\/terms\/([a-f0-9-]{36})$/i;
const read = () => JSON.parse(sessionStorage.getItem(KEY) || 'null');
const write = value => sessionStorage.setItem(KEY, JSON.stringify(value));
export function clearTermsIntent() { try { sessionStorage.removeItem(KEY); } catch { /* No browser authority. */ } }

export function prepareTermsIntent(version, destination) {
  const nonce = crypto.randomUUID();
  const url = new URL(destination, window.location.origin);
  if (url.origin !== window.location.origin || url.pathname.startsWith('//')) throw Object.assign(new Error('TERMS_INTENT_UNAVAILABLE'), { code: 'TERMS_INTENT_UNAVAILABLE' });
  try { write({ nonce, version, age: true, confirmed: true, createdAt: Date.now() }); }
  catch { throw Object.assign(new Error('TERMS_INTENT_UNAVAILABLE'), { code: 'TERMS_INTENT_UNAVAILABLE' }); }
  url.searchParams.set('terms_intent', nonce);
  // Keep the default return bound even when the provider drops the query string.
  if (url.pathname === '/login') url.pathname = `/login/terms/${nonce}`;
  return url.pathname + url.search + url.hash;
}

export function termsCallbackDestination(pathname, search) {
  const nonce = pathname.match(CALLBACK)?.[1];
  if (!nonce) return null;
  const params = new URLSearchParams(search), supplied = params.get('terms_intent');
  if (!supplied) params.set('terms_intent', nonce);
  else if (supplied !== nonce) params.set('terms_intent', 'invalid');
  return `/login?${params}`;
}

export function getTermsIntent(owner) {
  try {
    const value = read();
    const nonce = new URLSearchParams(window.location.search).get('terms_intent') ?? window.location.pathname.match(CALLBACK)?.[1];
    if (!owner || !value || value.age !== true || value.confirmed !== true || !validTermsVersion(value.version) ||
      !Number.isFinite(value.createdAt) || Date.now() < value.createdAt || Date.now() - value.createdAt > MAX_AGE ||
      (value.owner && value.owner !== owner) || (nonce ? nonce !== value.nonce : value.owner !== owner)) return null;
    return value;
  } catch { return null; }
}

export function bindTermsIntent(owner) {
  const value = getTermsIntent(owner);
  if (!value || value.owner === owner) return value;
  try { const bound = { ...value, owner }; write(bound); return bound; }
  catch { return null; }
}

export function markTermsIntentAttempted(owner, nonce) {
  const value = getTermsIntent(owner);
  if (value?.owner !== owner || value.nonce !== nonce) return false;
  try { write({ ...value, attempted: true }); return true; } catch { return false; }
}

export function finishTermsIntent(owner) {
  if (getTermsIntent(owner)) clearTermsIntent();
  const url = new URL(window.location.href);
  if (url.searchParams.has('terms_intent')) {
    url.searchParams.delete('terms_intent');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }
}