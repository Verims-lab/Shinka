import { withCalendarReads } from './calendarReadContext.js';
import { admitJourney } from './journeyAdmission.js';
import { assertWriteIdentity } from './nativeWriteChecks.js';
import { InternalError } from './internalAuthorization.js';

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
  let requestOwner;
  const admit = async (owner = undefined) => {
    const { principal: actor, assertVersion } = await admitJourney(sdk, readVersion, { calendar: true });
    if (requestOwner !== undefined && actor.id !== requestOwner) throw new InternalError('AUTH_REQUIRED', 401);
    requestOwner = actor.id;
    if (owner !== undefined && actor.id !== owner) throw new InternalError('OWNER_REQUIRED', 403);
    return { actor, assertVersion };
  };
  const write = async (name, method, args, verifyDomain = null, verifyAfter = null, nextWrite = null) => {
    const owner = args[0]?.user_id;
    if (!writes.get(name)?.includes(method) || typeof owner !== 'string' || !owner ||
        (method === 'create' ? args[0].id !== undefined : typeof args[0].id !== 'string' || !args[0].id)) {
      throw new InternalError('WRITE_TARGET_REQUIRED', 409);
    }
    assertWriteIdentity(method, args[1], owner);
    const { assertVersion } = await admit(owner);
    // The operation supplies its current grant/receipt proof at the physical
    // boundary, after all asynchronous actor checks. Do not reuse the proof.
    if (name === 'UserPeriodRecord' || name === 'UserCalendarAction') {
      if (typeof verifyDomain !== 'function') throw new InternalError('WRITE_TARGET_UNCONFIRMED', 409);
    }
    if (typeof verifyDomain === 'function') await verifyDomain();
    assertVersion();
    const result = await sdk.asServiceRole.entities[name][method](...args);
    // In an acknowledged receipt or new-grant chain there is no intervening SDK operation, wait or
    // response. The next mandatory pre-write admission is the post-check too.
    // Never pass an authorization result to the next writer. Missing IDs,
    // standalone writes and final outcomes retain their own post-check.
    if (method === 'create' && typeof verifyDomain === 'function' && !verifyAfter &&
        typeof result?.id === 'string' && result.id.trim() &&
        ((name === 'UserCalendarAction' && ['UserHealthConsent','UserPeriodRecord'].includes(nextWrite)) ||
         (name === 'UserHealthConsent' && nextWrite === 'UserHealthConsentEvent') ||
         (name === 'UserHealthConsentEvent' && nextWrite === 'UserPeriodRecord'))) return result;
    // A resumed edit/delete must immediately re-admit at the period writer.
    if (name === 'UserCalendarAction' && method === 'updateMany' && nextWrite === 'UserPeriodRecord' &&
        args[1]?.$set?.recovery_started === true && result?.success === true && result.updated === 1 &&
        result.has_more === false && !verifyAfter) return result;
    const confirmed = await admit(owner);
    // Invocation-local handoff of this fresh post-write admission, never a cached
    // authority token. The helper still re-reads its domain state here.
    if (typeof verifyAfter === 'function') {
      await verifyAfter();
      confirmed.assertVersion();
    }
    return result;
  };
  const entities = new Proxy(sdk.asServiceRole.entities, { get(target, name) {
    return new Proxy(target[name], { get(entity, method) {
      const call = entity[method];
      if (typeof call !== 'function') return call;
      if (method === 'filter') return call.bind(entity);
      return (...args) => write(name, method, args);
    } });
  } });
  const actor = async (owner = undefined) => (await admit(owner)).actor;
  return { ...sdk, auth: { ...sdk.auth, me: () => actor() }, asServiceRole: { ...sdk.asServiceRole, entities },
    shinkaNative: true, shinkaAssertCalendarOwner: actor, shinkaCalendarWrite: write };
}