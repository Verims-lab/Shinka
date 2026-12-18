import { InternalError, assertAuthenticatedPrincipal } from './internalAuthorization.js';

export const validTermsIntentId = value => typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);
const ttlMs = 10 * 60 * 1000;
const fail = (code, status) => { throw new InternalError(code, status); };
const invalid = () => fail('TERMS_INTENT_UNAVAILABLE', 400);
const digest = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))), byte => byte.toString(16).padStart(2, '0')).join('');
const storeFor = client => client.asServiceRole.entities.WelcomeTermsIntent;

async function pruneExpired(store, until) {
  const rows = await store.filter({ expires_at: { $lte: until } }, 'expires_at', 12, 0, ['id']);
  const ids = rows.map(row => row.id).filter(id => typeof id === 'string' && id);
  if (ids.length) await store.deleteMany({ id: { $in: ids }, expires_at: { $lte: until } });
}

export async function issueWelcomeTerms(client, body, policy, now, defer) {
  if (body.confirmed !== true || body.age_confirmed !== true) fail('TERMS_CONFIRMATION_REQUIRED', 400);
  if (policy.state !== 'READY') fail('TERMS_CONFIGURATION_REQUIRED', 503);
  if (body.version !== policy.version) fail('TERMS_VERSION_CHANGED', 409);
  const store = storeFor(client), receipt = crypto.randomUUID();
  const instant = now().toISOString(), expiresAt = new Date(Date.parse(instant) + ttlMs).toISOString();
  // Public, bounded declaration staging only: no user, profile or acceptance lookup.
  const active = await store.count({ expires_at: { $gt: instant } });
  if (!Number.isSafeInteger(active) || active < 0) fail('TERMS_STATE_UNAVAILABLE', 503);
  if (active >= 2000) fail('TERMS_RATE_LIMITED', 429);
  const row = await store.create({ receipt_hash: await digest(receipt), version: policy.version, expires_at: expiresAt, binding: 'OPEN' });
  if (!row?.id) fail('TERMS_STATE_UNAVAILABLE', 503);
  if (defer) defer(pruneExpired(store, instant).catch(() => {}));
  return { state: 'STAGED', receipt, expiresAt };
}

async function findReceipt(store, receipt, instant) {
  if (!validTermsIntentId(receipt)) invalid();
  const hash = await digest(receipt);
  const rows = await store.filter({ receipt_hash: hash, expires_at: { $gt: instant } }, 'id', 2, 0);
  if (!Array.isArray(rows)) fail('TERMS_STATE_UNAVAILABLE', 503);
  const row = rows[0];
  if (rows.length !== 1 || !row?.id || row.receipt_hash !== hash || !(Date.parse(row.expires_at) > Date.parse(instant))) invalid();
  return row;
}

async function claim(store, row, instant, binding) {
  const result = await store.updateMany(
    { id: row.id, receipt_hash: row.receipt_hash, binding: 'OPEN', expires_at: { $gt: instant } },
    { $set: { binding } },
  );
  if (result?.success !== true || result.has_more !== false || ![0, 1].includes(result.updated)) fail('TERMS_STATE_UNAVAILABLE', 503);
  return result.updated === 1;
}

export async function cancelWelcomeTerms(client, receipt, now) {
  const store = storeFor(client), instant = now().toISOString(), row = await findReceipt(store, receipt, instant);
  if (row.binding === 'OPEN' && !await claim(store, row, instant, 'CANCELLED')) fail('TERMS_STATE_UNAVAILABLE', 503);
  return { state: 'CLOSED' };
}

export async function bindWelcomeTerms(client, principal, receipt, policy, now) {
  assertAuthenticatedPrincipal(principal);
  if (policy.state !== 'READY') fail('TERMS_CONFIGURATION_REQUIRED', 503);
  const store = storeFor(client), instant = now().toISOString(), row = await findReceipt(store, receipt, instant);
  if (row.version !== policy.version) fail('TERMS_VERSION_CHANGED', 409);
  const binding = await digest(`${receipt}\0${principal.id}`);
  if (row.binding === binding) return; // Only this verified owner may recover a lost write response.
  if (row.binding !== 'OPEN') invalid();
  if (!await claim(store, row, instant, binding)) {
    const winner = await findReceipt(store, receipt, instant);
    if (winner.binding !== binding) invalid();
    fail('TERMS_WRITE_UNCONFIRMED', 503); // Read before a delayed explicit retry.
  }
}