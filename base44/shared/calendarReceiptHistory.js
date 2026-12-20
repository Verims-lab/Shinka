import { hashToolValue } from './adminTestPolicy.js';
import { InternalError } from './internalAuthorization.js';
import { provesRetiredPeriodCycle } from './calendarRetiredPeriodProof.js';

export const calendarIntentFields = ['id','user_id','action_id','fingerprint','base_revision','operation','period_id','desired_date','previous_date','initial_grant','grant_at','started_at'];
export const calendarIntentSignature = row => JSON.stringify(calendarIntentFields.map(key => row?.[key] ?? null));
const receiptFields = [...calendarIntentFields, 'status', 'result_revision'];
// New-intent discovery precedes the health snapshot. Only journal identifiers
// and opaque verification fields may cross that boundary.
const discoveryFields = ['id', 'user_id', 'action_id', 'base_revision', 'fingerprint', 'status', 'result_revision'];
const discoverySignature = rows => JSON.stringify(rows.map(row => JSON.stringify(discoveryFields.map(key => row[key] ?? null))).sort());
const conflict = () => { throw new InternalError('CALENDAR_ACTION_CONFLICT', 409); };
const digest = /^[a-f0-9]{64}$/;
const withHistory = /^v2:([a-f0-9]{64}):[a-f0-9]{64}$/;
export function calendarBusinessFingerprint(value) {
  if (typeof value !== 'string') return null;
  return digest.test(value) ? value : withHistory.exec(value)?.[1] ?? null;
}

// A content-derived revision can recur after undoing a change. Capture peers
// already APPLIED before the independent pre-write snapshots. Never infer
// their order from wall clocks or discard a newly appearing competitor.
async function fingerprintWithHistory(intent, rows, owner, revision) {
  if (!rows.length) return intent;
  if (rows.some(row => row.status !== 'APPLIED' || !row.id || row.user_id !== owner || typeof row.started_at !== 'string' ||
    !/^[a-zA-Z0-9_-]{16,80}$/.test(row.action_id) || !['add', 'edit', 'delete'].includes(row.operation) ||
    row.base_revision !== revision || !digest.test(row.result_revision) || !calendarBusinessFingerprint(row.fingerprint)) ||
    new Set(rows.map(row => row.id)).size !== rows.length) return null;
  const evidence = rows.map(row => JSON.stringify([calendarIntentSignature(row), row.result_revision])).sort();
  return `v2:${intent}:${await hashToolValue(evidence)}`;
}

function revisionAndPending(journal, owner, revision, fields, actionId = null) {
  const alternatives = [{ status: 'PENDING' }, { base_revision: revision, status: { $ne: 'CANCELLED' } },
    ...(actionId ? [{ action_id: actionId }] : [])];
  return journal.filter({ user_id: owner, $or: alternatives }, 'id', 101, 0, fields);
}

export async function initialCalendarReceipt(journal, owner, revision, intent, actionId = null) {
  // A new entry can detect a reused ID (including cancelled or older revisions)
  // in the same bounded owner query as pending work and base-revision peers.
  // An existing receipt still needs the exact, full lookup before use.
  const rows = await revisionAndPending(journal, owner, revision, discoveryFields, actionId);
  if (!Array.isArray(rows) || rows.length > 100 || rows.some(row => row.user_id !== owner)) conflict();
  if (actionId) {
    const named = rows.filter(row => row.action_id === actionId);
    if (named.length > 1 || named.some(row => !row.id || !row.fingerprint)) conflict();
    if (named.length) return { receipt: named[0], history: [] };
  }
  const pending = rows.filter(row => row.status === 'PENDING');
  if (pending.length > 1 || pending.some(row => calendarBusinessFingerprint(row.fingerprint) !== intent)) conflict();
  if (pending.length) return { receipt: pending[0], history: [] };
  // The later bounded rival query also has to fit the new receipt.
  if (rows.length >= 100 || rows.some(row => row.status !== 'APPLIED' || row.base_revision !== revision)) conflict();
  return { receipt: null, history: rows };
}

export async function calendarFingerprintForCreate(journal, owner, revision, intent, observed) {
  if (!observed.length) return intent;
  // After current health admission, verify that the same peers still exist
  // and bind their complete intent/result to this newly issued receipt.
  const rows = await journal.filter({ user_id: owner, base_revision: revision, status: { $ne: 'CANCELLED' } }, 'id', 101, 0, receiptFields);
  if (!Array.isArray(rows) || rows.length !== observed.length || discoverySignature(rows) !== discoverySignature(observed)) conflict();
  const fingerprint = await fingerprintWithHistory(intent, rows, owner, revision);
  if (!fingerprint) conflict();
  return fingerprint;
}

// Read the exact current receipt and its peers together. Looking up the action
// ID across all revisions also detects a changed, cancelled or duplicate row.
export async function readCalendarReceiptEvidence(journal, receipt, legacyState = null) {
  const intent = calendarBusinessFingerprint(receipt.fingerprint);
  const rows = await revisionAndPending(journal, receipt.user_id, receipt.base_revision, receiptFields, receipt.action_id);
  if (!receipt.id || !intent || !Array.isArray(rows) || rows.length > 100 || new Set(rows.map(row => row.id)).size !== rows.length ||
    rows.some(row => row.user_id !== receipt.user_id || row.base_revision !== receipt.base_revision || (row.status === 'PENDING' && row.id !== receipt.id))) return null;
  const exact = found => found.length === 1 && ['PENDING','APPLIED'].includes(found[0].status) &&
    calendarIntentSignature(found[0]) === calendarIntentSignature(receipt) ? found[0] : null;
  const current = exact(rows.filter(row => row.action_id === receipt.action_id));
  if (!current) return null;
  const peers = rows.filter(row => row.id !== receipt.id);
  if (!peers.length) return intent === receipt.fingerprint ? current : null;
  const witnessed = await fingerprintWithHistory(intent, peers, receipt.user_id, receipt.base_revision) === receipt.fingerprint;
  if (!witnessed && !(legacyState && intent === receipt.fingerprint && peers.length === 1 &&
    await provesRetiredPeriodCycle(journal, receipt, peers[0], legacyState, receiptFields))) return null;
  // A historical proof may inspect further revisions. Fence a competitor that
  // appeared while the peer digest or the legacy chain was being checked.
  const final = await journal.filter({ user_id: receipt.user_id, $or: [{ status: 'PENDING' }, { action_id: receipt.action_id }] }, 'id', 2, 0, receiptFields);
  return Array.isArray(final) ? exact(final) : null;
}

export async function calendarHistoryMatches(journal, receipt, legacyState = null) {
  return !!await readCalendarReceiptEvidence(journal, receipt, legacyState);
}
