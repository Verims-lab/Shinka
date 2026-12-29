import { withCalendarReads } from './calendarReadContext.js';
import { withUserLifecycle } from './userLifecycle.js';
import { withTermsAdmission } from './termsAcceptance.js';
import { assertWriteIdentity } from './nativeWriteChecks.js';
import { InternalError } from './internalAuthorization.js';
import { assertPrivacyAccess } from './privacyPolicy.js';

const writes = new Map([
  ['UserCalendarAction', ['create', 'updateMany']],
  ['UserPeriodRecord', ['create', 'updateMany', 'deleteMany']],
  ['UserHealthConsent', ['create', 'updateMany']],
  ['UserHealthConsentEvent', ['create']],
]);

// One instance per request. Bind the owner, never the result of admission.
// Calendar is always self-service, including for a signed-in admin. The same
// fresh actor read therefore also verifies the mutation target's lifecycle.
export function createCalendarClient(raw, reads, readVersion) {
  const sdk = withCalendarReads(raw, reads);
  // Native User IDs are primary keys. Keep every fresh admission; use the
  // exact-key quota for the identity read, not a filter over User records.
  const client = withTermsAdmission(withUserLifecycle(sdk, { calendar: true, ownerById: true }), readVersion);
  let requestOwner;
  const admit = async (owner = undefined) => {
    const actor = await client.auth.me();
    if (requestOwner !== undefined && actor.id !== requestOwner) throw new InternalError('AUTH_REQUIRED', 401);
    requestOwner = actor.id;
    if (owner !== undefined && actor.id !== owner) throw new InternalError('OWNER_REQUIRED', 403);
    return actor;
  };
  const write = async (name, method, args, verifyDomain = null, verifyAfter = null) => {
    const owner = args[0]?.user_id;
    if (!writes.get(name)?.includes(method) || typeof owner !== 'string' || !owner ||
        (method === 'create' ? args[0].id !== undefined : typeof args[0].id !== 'string' || !args[0].id)) {
      throw new InternalError('WRITE_TARGET_REQUIRED', 409);
    }
    assertWriteIdentity(method, args[1], owner);
    await admit(owner);
    // Admission gives an existing privacy restriction precedence over Terms.
    // A write must also catch a withdrawal/deletion begun during the Terms read.
    await assertPrivacyAccess(sdk, owner, { health: true });
    // The operation supplies its current grant/receipt proof at the physical
    // boundary, after all asynchronous actor checks. Do not reuse the proof.
    if (name === 'UserPeriodRecord' || name === 'UserCalendarAction') {
      if (typeof verifyDomain !== 'function') throw new InternalError('WRITE_TARGET_UNCONFIRMED', 409);
    }
    if (typeof verifyDomain === 'function') await verifyDomain();
    const result = await client.asServiceRole.entities[name][method](...args);
    await admit(owner);
    // Invocation-local handoff of this fresh post-write admission, never a cached
    // authority token. The helper still re-reads its domain state here.
    if (typeof verifyAfter === 'function') {
      await assertPrivacyAccess(sdk, owner, { health: true });
      await verifyAfter();
    }
    return result;
  };
  const entities = new Proxy(client.asServiceRole.entities, { get(target, name) {
    return new Proxy(target[name], { get(entity, method) {
      const call = entity[method];
      if (typeof call !== 'function') return call;
      if (method === 'filter') return call.bind(entity);
      return (...args) => write(name, method, args);
    } });
  } });
  return { ...client, auth: { ...client.auth, me: () => admit() }, asServiceRole: { ...client.asServiceRole, entities },
    shinkaNative: true, shinkaAssertCalendarOwner: admit, shinkaCalendarWrite: write };
}