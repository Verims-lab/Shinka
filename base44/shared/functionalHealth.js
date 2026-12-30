import { assertPrivacyAccess } from './privacyPolicy.js';
import { assertAdmin, requireInternalAdmin, InternalError } from './internalAuthorization.js';
import { testEnvironment } from './adminTestOperation.js';
import { hashToolValue, validToolId } from './adminTestPolicy.js';
import { dailySlot } from './dailyClaim.js';
import { HEALTH_CATALOG_VERSION } from './healthConstants.js';
import { HEALTH_CONSENT_VERSION } from './onboardingDependencies.js';

// Closed QA inventory. Never accept an entity, native row ID, owner or filter
// from the caller. Login/Terms, restrictions and shared data are never removed.
const limits = Object.freeze({
  UserPeriodRecord: 2, UserCalendarAction: 5, UserHealthConsentEvent: 1, UserHealthConsent: 1,
  UserDailyMessage: 1, UserPreferences: 1, UserProfile: 1,
  UserCycleSettings: 0, HealthDataDeletionJob: 0, NotificationSchedule: 0,
});
const deny = (code = 'FUNCTIONAL_SCOPE_CONFLICT', status = 409) => { throw new InternalError(code, status); };
const must = test => { if (!test) deny(); };
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
async function snapshot(store, owner) {
  const records = {};
  for (const [name, limit] of Object.entries(limits)) {
    const rows = await store[name].filter({ user_id: owner }, 'id', limit + 1);
    must(Array.isArray(rows) && rows.length <= limit && rows.every(row => validToolId(row.id) && row.user_id === owner) &&
      new Set(rows.map(row => row.id)).size === rows.length);
    records[name] = rows;
  }
  return records;
}
const empty = records => Object.values(records).every(rows => !rows.length);

// The signed run begins on an empty, explicitly dedicated owner. Only the
// run-labelled profile and its related, independently observed rows qualify.
function prove(records, run) {
  const { UserProfile: [profile], UserDailyMessage: [day], UserPreferences: [prefs], UserCalendarAction: actions,
    UserPeriodRecord: periods, UserHealthConsent: [consent], UserHealthConsentEvent: [event] } = records;
  const label = 'QA-' + run.runId;
  if (empty(records)) return { empty: true };
  must(profile && [label, label + '-B'].includes(profile.display_name) && profile.birth_date === '1990-01-01' && profile.account_status === 'ACTIVE');
  // Base44 native created_date can omit the UTC suffix. Do not interpret
  // that shape in the browser or operator's local timezone.
  for (const row of Object.values(records).flat()) {
    const value = row.created_date;
    must(typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)?$/.test(value));
    must(Date.parse(/(?:Z|[+-]\d\d:\d\d)$/.test(value) ? value : value+'Z') >= run.started);
  }
  if (day) must(dailySlot(profile, day.shinka_date)?.id === day.id && day.slot_key == null && validToolId(day.category_id));
  must(actions.length === run.actions.length && run.actions.every(id => actions.some(a => a.action_id === id)) &&
    actions.every(a => ['APPLIED', 'PENDING'].includes(a.status) && ['add','edit','delete'].includes(a.operation)));
  const initial = actions.filter(a => a.initial_grant === true);
  must(initial.length <= 1);
  if (consent) must(initial.length === 1 && initial[0].operation === 'add' && consent.granted_at === initial[0].grant_at &&
    consent.consent_status === 'GRANTED' && consent.consent_version === HEALTH_CONSENT_VERSION && !consent.withdrawn_at);
  if (event) must(consent && event.occurred_at === consent.granted_at && event.event_type === 'GRANTED' && event.consent_version === consent.consent_version);
  for (const row of periods) must(event && actions.some(a => a.desired_date === row.period_start_date &&
    (a.operation === 'add' || (a.operation === 'edit' && a.period_id === row.id))));
  return {
    empty: false, profile: profile.id, edited: profile.display_name === label + '-B', preferences: prefs?.id,
    language: prefs?.language_code, theme: prefs?.theme_code, daily: day?.id, category: day?.category_id,
    consent: consent?.id, event: event?.id, periods: periods.map(p => ({ id: p.id, date: p.period_start_date })),
    receipts: run.actions.map(id => {
      const a = actions.find(row => row.action_id === id);
      return { id: a.id, kind: a.operation, initial: a.initial_grant, target: a.period_id, date: a.desired_date,
        applied: a.status === 'APPLIED' && /^[0-9a-f]{64}$/.test(a.result_revision) };
    }),
  };
}

export async function functionalHealth(client, principal, body, { policy, owner, signer, now = Date.now }) {
  assertAdmin(principal);
  const env = testEnvironment(client, policy);
  if (!env.authorized || !signer || !validToolId(owner) || owner === principal.id) deny('FUNCTIONAL_NOT_CONFIGURED', 403);
  const fields = { functionalStart: [], functionalInspect: ['ticket','actions'], functionalCleanup: ['ticket'] };
  if (!Object.hasOwn(fields, body.action) || Object.keys(body).some(k => k !== 'action' && !fields[body.action].includes(k))) deny('INVALID_REQUEST', 400);
  const binding = { purpose: 'functional-health', catalog: HEALTH_CATALOG_VERSION, admin: principal.id, owner, app: env.app_id };
  const store = client.asServiceRole.entities;
  async function guard() {
    const target = await store.User.get(owner);
    if (target?.id !== owner || target.role !== 'user' || await client.shinkaLifecycle(owner)) deny('FUNCTIONAL_ACCOUNT_DENIED', 403);
    await assertPrivacyAccess(client, owner, { health: true });
    if ((await requireInternalAdmin(client)).id !== principal.id) deny('FUNCTIONAL_ACTOR_CHANGED', 403);
  }
  if (body.action === 'functionalStart') {
    await guard();
    if (!empty(await snapshot(store, owner))) deny('FUNCTIONAL_ACCOUNT_NOT_EMPTY');
    const run = { ...binding, runId: crypto.randomUUID(), started: now(), actions: [] };
    return { runId: run.runId, owner, catalog: binding.catalog, ticket: await signer.sign(run) };
  }
  if (typeof body.ticket !== 'string' || body.ticket.length > 5000) deny('INVALID_REQUEST',400);
  const run = await signer.verify(body.ticket, binding);
  must(uuid(run.runId) && now() - run.started < 30 * 60 * 1000 && now() >= run.started);
  await guard();
  const records = await snapshot(store, owner);
  if (body.action === 'functionalInspect') {
    must(Array.isArray(body.actions) && body.actions.length <= 5 && body.actions.every(uuid) &&
      new Set(body.actions).size === body.actions.length && run.actions.every((id,i) => body.actions[i] === id));
    run.actions = body.actions;
    const evidence = prove(records, run);
    // A later inspection must never absorb a replacement row into this run.
    // Only the real UI's delete receipts justify a missing period ID.
    for (const [name, ids] of Object.entries(run.inventory || {})) {
      must(Object.hasOwn(limits,name) && ids.every(id => records[name].some(row => row.id === id) ||
        (name === 'UserPeriodRecord' && records.UserCalendarAction.some(a =>
          a.operation === 'delete' && a.period_id === id && a.status === 'APPLIED'))));
    }
    run.inventory = Object.fromEntries(Object.entries(records).map(([name, rows]) => [name, rows.map(row => row.id)]));
    // Bind the full native inventory, including IDs, before any cleanup.
    run.digest = await hashToolValue(records);
    return { runId: run.runId, evidence, ticket: await signer.sign(run) };
  }
  must(run.digest && run.digest === await hashToolValue(records));
  prove(records, run);
  let removed = 0;
  for (const [name, rows] of Object.entries(records)) for (const row of rows) {
    await guard();
    const where = { id: row.id, user_id: owner, ...(row.updated_date ? { updated_date: row.updated_date } : {}) };
    const current = await store[name].filter(where, 'id', 2);
    must(Array.isArray(current) && current.length === 1 && await hashToolValue(current[0]) === await hashToolValue(row));
    const result = await store[name].deleteMany(where);
    if (result?.success !== true || result.deleted !== 1) deny('FUNCTIONAL_CLEANUP_UNCONFIRMED');
    removed++;
  }
  await guard();
  if (!empty(await snapshot(store, owner))) deny('FUNCTIONAL_CLEANUP_UNCONFIRMED');
  return { runId: run.runId, removed, empty: true };
}
