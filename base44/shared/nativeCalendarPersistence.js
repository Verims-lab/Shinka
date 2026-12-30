import { InternalError } from './internalAuthorization.js';
import { calendarReader } from './base44CalendarReader.js';
import { calendarRevision, validateCalendarAccess, validateCalendarHealth } from './calendarState.js';
import { validatePeriodChange, validatePeriodDate } from './calendarCalculation.js';
import { resolveTimezone, serverLocalDate, validTimezone } from './onboardingValidation.js';
import { completeCalendarGrant } from './nativeCalendarGrant.js';
import { hashToolValue } from './adminTestPolicy.js';
import { calendarResultMatches, calendarResultRevisionMatches } from './calendarActionStatus.js';
import { calendarBusinessFingerprint, calendarFingerprintForCreate, calendarIntentFields, calendarIntentSignature, initialCalendarReceipt, readCalendarReceiptEvidence } from './calendarReceiptHistory.js';

const fail = code => { throw new InternalError(code, 409); };
const fingerprint = body => hashToolValue([body.action, body.period_id ?? null, body.date ?? null, body.health_consent === true]);
// Reject overlapping edits of the same existing period in this worker only.
// No shared response, queuing, timer or authority. Reads and other accounts
// proceed. Persisted evidence and conditional writes remain mandatory.
const changingPeriods = new Set();
export async function nativeCalendarChange(client, principal, body, now, stage = (_name) => {}) {
  if (body.action !== 'edit' && body.action !== 'delete') return change(client, principal, body, now, stage);
  const key = JSON.stringify([client.getConfig?.().appId, principal.id, body.period_id]);
  if (changingPeriods.has(key)) fail('CALENDAR_STATE_CHANGED');
  changingPeriods.add(key);
  try { return await change(client, principal, body, now, stage); }
  finally { changingPeriods.delete(key); }
}

// Receipts are durable intent/result evidence, not a lock or multi-row transaction.
async function change(client, principal, body, now, stage) {
  stage('CALENDAR_RECEIPT_READ');
  const owner = principal.id, entities = client.asServiceRole.entities, journal = entities.UserCalendarAction;
  let receiptActionId = body.action_id;
  const lookup = async () => {
    const rows = await journal.filter({ user_id: owner, action_id: receiptActionId }, 'id', 3);
    if (!Array.isArray(rows) || rows.length > 1 || rows.some(row => row.user_id !== owner || row.action_id !== receiptActionId)) fail('CALENDAR_ACTION_CONFLICT');
    return rows[0] || null;
  };
  const finalizeOnly = body.action === 'finalize';
  const entry = !finalizeOnly && body.action !== 'resume';
  let receipt = entry ? null : await lookup();
  if (!entry) {
    if (!receipt || !['PENDING','APPLIED'].includes(receipt.status) || body.revision !== receipt.base_revision) fail('CALENDAR_STATE_CHANGED');
    const original = { ...body, action: receipt.operation, date: receipt.desired_date, period_id: receipt.period_id, health_consent: false };
    // initial_grant describes the server's consent state, not necessarily the
    // original checkbox payload. Recover that bit from the saved fingerprint.
    if (await fingerprint(original) !== calendarBusinessFingerprint(receipt.fingerprint)) original.health_consent = true;
    if (receipt.initial_grant && !original.health_consent) fail('ACTION_CONFLICT');
    body = original;
  }
  const digest = await fingerprint(body);
  let observedHistory = [];
  if (!receipt) {
    const initial = await initialCalendarReceipt(journal, owner, body.revision, digest, entry ? body.action_id : null);
    observedHistory = initial.history;
    if (initial.receipt) {
      receiptActionId = initial.receipt.action_id;
      receipt = await lookup();
      if (!receipt || receipt.id !== initial.receipt.id || receipt.fingerprint !== initial.receipt.fingerprint) fail('CALENDAR_ACTION_CONFLICT');
    }
  }
  if (receipt && calendarBusinessFingerprint(receipt.fingerprint) !== digest) fail('ACTION_CONFLICT');
  if (receipt && (!['PENDING','APPLIED'].includes(receipt.status) || receipt.base_revision !== body.revision)) fail('CALENDAR_STATE_CHANGED');
  const existingReceipt = !!receipt;
  const pendingIntent = () => ({
    ...Object.fromEntries(calendarIntentFields.map(key => [key, receipt[key] ?? null])), status: 'PENDING',
  });
  const receiptAndHistory = async (state = null) => {
    const current = await readCalendarReceiptEvidence(journal, receipt, existingReceipt ? state : null);
    if (!current) fail('CALENDAR_ACTION_CONFLICT');
    return current;
  };
  const reader = calendarReader(client, principal, body.timezone);
  const writeCalendarEntity = async (state, entity, method, args, verifyIntent = null, nextWrite = null) => {
    if (client.shinkaCalendarWrite) {
      return client.shinkaCalendarWrite(entity, method, args, async () => {
        if (verifyIntent) await verifyIntent();
        await reader.confirmWriteDomain(state);
      }, null, nextWrite);
    }
    if (verifyIntent) await verifyIntent();
    await reader.confirmAccess(state);
    return entities[entity][method](...args);
  };
  const assertDate = async () => {
    const zone = validTimezone(body.timezone) ? body.timezone : resolveTimezone(null, (await reader.preferences())?.timezone);
    validatePeriodDate(body.action, body.date, serverLocalDate(now(), zone));
  };
  await assertDate();
  const sameResult = state => calendarResultMatches(state, { operation: body.action, period_id: body.period_id, desired_date: body.date });
  const finish = async state => {
    stage('CALENDAR_RESULT_VERIFY');
    await assertDate(); validateCalendarHealth(state, owner);
    if (!validateCalendarAccess(state, owner) || !sameResult(state)) fail('CALENDAR_READBACK_CONFLICT');
    if (!await calendarResultRevisionMatches(state, receipt)) fail(receipt.initial_grant ? 'CONSENT_STATE_CHANGED' : 'CALENDAR_STATE_CHANGED');
    const resultRevision = await calendarRevision(state), saved = await receiptAndHistory(state);
    if (saved.status === 'APPLIED') {
      if (saved.result_revision !== resultRevision) fail('CALENDAR_STATE_CHANGED');
      return state;
    }
    stage('CALENDAR_RECEIPT_FINISH');
    // Narrow predicate fences changed/cancelled receipts. Ordinary SDK updateMany
    // is NOT assumed to be linearizable CAS; fresh readback still decides success.
    const result = await writeCalendarEntity(state, 'UserCalendarAction', 'updateMany', [
      pendingIntent(), { $set: { status: 'APPLIED', result_revision: resultRevision } },
    ]);
    if (result?.success !== true || ![0,1].includes(result.updated) || result.has_more !== false) fail('CALENDAR_WRITE_UNCONFIRMED');
    stage('CALENDAR_RECEIPT_VERIFY');
    const final = await receiptAndHistory(state);
    if (final.status !== 'APPLIED' || final.result_revision !== resultRevision) fail('CALENDAR_READBACK_CONFLICT');
    if (!client.shinkaAssertCalendarOwner) await client.shinkaAssertWritable?.();
    return state;
  };
  // Only used immediately after the period writer's post-admission.
  const observeTwice = async () => reader.repeatObservation(await reader.observeEntry());
  // A separate, receipt-only mutation. In particular, never fall through to
  // recoverGrant or to an add/edit/delete writer if the observed result vanished.
  if (finalizeOnly) {
    stage('CALENDAR_READBACK');
    const first = await reader.observe(receipt.initial_grant ? receipt.grant_at : null);
    if (!validateCalendarAccess(first, owner) || !sameResult(first) ||
        await calendarRevision(first) !== body.observed_revision) fail('CALENDAR_READBACK_CONFLICT');
    return finish(await reader.repeatObservation(first));
  }
  const recoverGrant = async (observation = null) => {
    // A newly created receipt is independently verified at the first grant
    // write boundary. Existing receipts retain this early recovery check.
    if (existingReceipt && (await receiptAndHistory()).status !== 'PENDING') fail('CALENDAR_STATE_CHANGED');
    stage('CALENDAR_GRANT');
    await completeCalendarGrant(client, owner, receipt, observation, assertDate, async () => {
      if ((await receiptAndHistory()).status !== 'PENDING') fail('CALENDAR_STATE_CHANGED');
    }, stage, !existingReceipt && validTimezone(body.timezone));
    // The period writer has re-admitted the actor after the physical write.
    // The first readback now also verifies the grant and current access.
    stage('CALENDAR_READBACK');
    const first = !existingReceipt && observation?.consent === null && validTimezone(body.timezone)
      ? await reader.observeEntry(receipt.grant_at) : await reader.observe(receipt.grant_at);
    const readbackDay = serverLocalDate(now(), resolveTimezone(body.timezone, first.preferences?.timezone));
    validatePeriodDate(body.action, body.date, readbackDay);
    return finish(await reader.repeatObservation(first));
  };
  stage('CALENDAR_SNAPSHOT');
  let state;
  // For a persisted receipt, the first observation selects recovery. Its
  // selected path independently verifies the result or rechecks the write.
  try {
    const first = await reader.observe();
    // An absent grant with an explicit timezone has no period, settings or
    // preference data to reread. The receipt writer independently confirms
    // the same profile, consent and deletion state after fresh admission.
    const confirmEmptyAtReceipt = client.shinkaCalendarWrite && body.action === 'add' &&
      body.health_consent === true && first.consent === null && validTimezone(body.timezone);
    state = existingReceipt || confirmEmptyAtReceipt ? first : await reader.repeatObservation(first);
  }
  catch (error) {
    if (error.code !== 'CONSENT_EVENT_UNCONFIRMED' || receipt?.status !== 'PENDING' || !receipt.initial_grant || body.health_consent !== true) throw error;
    return recoverGrant();
  }
  const revision = await calendarRevision(state);
  if (receipt?.status === 'APPLIED') {
    if (receipt.result_revision !== revision || !sameResult(state)) fail('CALENDAR_STATE_CHANGED');
    state = await reader.confirmObservation(state);
    const saved = await receiptAndHistory(state);
    if (saved.status !== 'APPLIED' || saved.result_revision !== revision) fail('CALENDAR_STATE_CHANGED');
    return state;
  }
  if (receipt && validateCalendarAccess(state, owner) && sameResult(state)) return finish(await reader.repeatObservation(state));
  // A verified same-receipt partial grant may have advanced the revision before
  // the period write. All incomplete grant safeguards stay inside its helper.
  if (receipt?.initial_grant && body.health_consent === true && state.consent?.consent_status === 'GRANTED' && state.consent.granted_at === receipt.grant_at) {
    return recoverGrant(await reader.confirmObservation(state));
  }
  if (revision !== (receipt?.base_revision || body.revision)) fail('CALENDAR_STATE_CHANGED');
  const today = serverLocalDate(now(), resolveTimezone(body.timezone, state.preferences?.timezone));
  const consent = validateCalendarAccess(state, owner);
  if (!consent && (body.action !== 'add' || body.health_consent !== true)) fail('HEALTH_CONSENT_REQUIRED');
  validateCalendarHealth(state, owner);
  validatePeriodChange(state.periods, body.action, body.period_id, body.date, today);
  let consecutivePeriod = false, issuedHere = false;
  if (!receipt) {
    const storedFingerprint = await calendarFingerprintForCreate(journal, owner, revision, digest, observedHistory);
    stage('CALENDAR_RECEIPT_CREATE');
    const intent = { user_id: owner, action_id: body.action_id, fingerprint: storedFingerprint, base_revision: revision,
      ...(body.period_id && client.shinkaCalendarWrite ? { recovery_started: false } : {}),
      operation: body.action, ...(body.period_id ? { period_id: body.period_id } : {}), ...(body.date ? { desired_date: body.date } : {}),
      ...(body.period_id ? { previous_date: state.periods.find(row => row.id === body.period_id).period_start_date } : {}),
      initial_grant: !consent, ...(!consent ? { grant_at: now().toISOString() } : {}), status: 'PENDING', started_at: now().toISOString() };
    const firstGrant = client.shinkaCalendarWrite && body.action === 'add' && body.health_consent === true &&
      !consent && state.consent === null && validTimezone(body.timezone) && !observedHistory.length;
    const created = await writeCalendarEntity(state, 'UserCalendarAction', 'create', [intent], null,
      firstGrant ? 'UserHealthConsent' : consent ? 'UserPeriodRecord' : null);
    if ((firstGrant || (consent && client.shinkaCalendarWrite)) && typeof created?.id === 'string' && created.id.trim()) {
      // Use only the acknowledged ID plus the server's intended fields. The
      // next writer matches the full persisted intent and its peers after
      // fresh admission, before any consent/period write is possible.
      receipt = { ...intent, id: created.id };
      consecutivePeriod = !!consent;
      issuedHere = consecutivePeriod && receipt.recovery_started === false;
    } else {
      receipt = await lookup();
      if (!receipt || receipt.fingerprint !== storedFingerprint || receipt.base_revision !== revision) fail('CALENDAR_ACTION_CONFLICT');
    }
  }
  if (!consent) {
    if (existingReceipt) state = await reader.confirmObservation(state);
    return recoverGrant(state);
  }
  stage('CALENDAR_PREFLIGHT');
  // Only this issuer knows it has never dispatched a period mutation. A
  // concurrent continuation must win the opposite predicate on this same
  // receipt before it can send one. Never cancel a peer, legacy receipt,
  // interrupted grant, or anything based on elapsed time or missing data.
  const withdrawUnsent = async error => {
    if (!issuedHere || !['CALENDAR_STATE_CHANGED','CALENDAR_ACTION_CONFLICT'].includes(error?.code)) throw error;
    const result = await writeCalendarEntity(state, 'UserCalendarAction', 'updateMany', [
      { ...pendingIntent(), recovery_started: false, result_revision: null }, { $set: { status: 'CANCELLED' } },
    ]);
    if (result?.success !== true || result.updated !== 1 || result.has_more !== false) throw error;
    const current = await lookup();
    if (current?.status !== 'CANCELLED' || calendarIntentSignature(current) !== calendarIntentSignature(receipt)) {
      stage('CALENDAR_RECEIPT_HISTORY');
      throw error;
    }
    stage('CALENDAR_RECEIPT_READ');
    fail('CALENDAR_STATE_CHANGED');
  };
  if (!consecutivePeriod) state = await reader.repeatObservation(state);
  const verifyIntent = async () => {
    try {
      // For a newly acknowledged receipt the period writer's own admission
      // precedes both the second observation and the independent receipt read.
      if (consecutivePeriod) state = await reader.repeatObservation(state, { afterAdmission: true });
      stage('CALENDAR_RECEIPT_HISTORY');
      if ((await receiptAndHistory(state)).status !== 'PENDING') fail('CALENDAR_STATE_CHANGED');
    } catch (error) { await withdrawUnsent(error); }
    stage('CALENDAR_PERIOD_WRITE');
    await assertDate();
  };
  if (existingReceipt && receipt.recovery_started === false && ['edit','delete'].includes(body.action)) {
    const result = await writeCalendarEntity(state, 'UserCalendarAction', 'updateMany', [
      { ...pendingIntent(), recovery_started: false, result_revision: null }, { $set: { recovery_started: true } },
    ], verifyIntent, 'UserPeriodRecord');
    if (result?.success !== true || result.updated !== 1 || result.has_more !== false) fail('CALENDAR_ACTION_CONFLICT');
  }
  const writeCalendarPeriod = (method, ...args) => writeCalendarEntity(state, 'UserPeriodRecord', method, args, verifyIntent);
  stage('CALENDAR_PERIOD_WRITE');
  if (body.action === 'add') await writeCalendarPeriod('create', { user_id: owner, period_start_date: body.date });
  else {
    const before = state.periods.find(row => row.id === body.period_id), query = { id: before.id, user_id: owner, period_start_date: before.period_start_date };
    if (body.action === 'edit') {
      const result = await writeCalendarPeriod('updateMany', query, { $set: { period_start_date: body.date } });
      if (result?.success !== true || result.updated !== 1 || result.has_more !== false) fail('CALENDAR_WRITE_UNCONFIRMED');
    } else {
      const result = await writeCalendarPeriod('deleteMany', query);
      if (result?.success !== true || result.deleted !== 1) fail('CALENDAR_WRITE_UNCONFIRMED');
    }
  }
  stage('CALENDAR_READBACK');
  return finish(await observeTwice());
}