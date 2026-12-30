import { requireAuthenticatedUser, InternalError } from './internalAuthorization.js';
import { withUserLifecycle } from './userLifecycle.js';
import { dailySlotWriter } from './dailyClaim.js';
import { assertWriteIdentity } from './nativeWriteChecks.js';

// A local result of one admission, consumed directly by its caller. No tokens,
// principal or permissions are kept on the client for a later SDK boundary.
export async function admitJourney(raw, readVersion, { calendar = false, health = false, expectedOwner = undefined, ownerById = true } = {}) {
  const version = readVersion();
  let lifecycle = null;
  const assertVersion = () => {
    if (version !== readVersion()) throw new InternalError('TERMS_VERSION_CHANGED', 409);
  };
  const client = withUserLifecycle(raw, { calendar, ownerById,
    journey: { version, health, expectedOwner, observe: value => { lifecycle = value; } },
  });
  const principal = await requireAuthenticatedUser(client);
  assertVersion();
  return { principal, lifecycle, assertVersion };
}

// Normal onboarding and first daily only. Generic, reset and administrator
// paths keep their own target checks. Even a signed-in admin must be the owner.
export function journeyBoundaries(raw, readVersion, onboarding) {
  const entry = (usesHealth = false) => admitJourney(raw, readVersion, { health: onboarding || usesHealth });
  const admit = async (owner, usesHealth = false) => {
    const result = await entry(usesHealth);
    if (result.principal.id !== owner) throw new InternalError('AUTH_REQUIRED', 401);
    if (result.lifecycle) throw new InternalError('ONBOARDING_RESTART_REQUIRED', 409);
    return result.assertVersion;
  };
  const write = async (name, method, args, verify) => {
    const row = method === 'upsert' ? args[0]?.[0] : args[0];
    const owner = row?.user_id;
    const allowed = onboarding && ['UserProfile', 'UserPreferences'].includes(name) &&
        (method === 'upsert' ? Array.isArray(args[0]) && args[0].length === 1 &&
          args[1]?.key === 'user_id' && row?.id === undefined
          : method === 'updateMany' && typeof row?.id === 'string' && !!row.id);
    if (!allowed || typeof owner !== 'string' || !owner || typeof verify !== 'function')
      throw new InternalError('WRITE_TARGET_REQUIRED', 409);
    assertWriteIdentity(method, args[1], owner);
    const assertVersion = await admit(owner);
    await verify();
    assertVersion();
    const result = await raw.asServiceRole.entities[name][method](...args);
    await admit(owner);
    return result;
  };
  return { shinkaJourneyEntry: entry, ...(onboarding ? { shinkaJourneyWrite: write } :
    { shinkaAssignDaily: dailySlotWriter(raw.asServiceRole.entities, admit) }) };
}
