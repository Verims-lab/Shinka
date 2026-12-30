import { requireAuthenticatedUser, InternalError } from './internalAuthorization.js';
import { withUserLifecycle } from './userLifecycle.js';
import { claimDaily } from './dailyClaim.js';
import { assertWriteIdentity } from './nativeWriteChecks.js';

// A local result of one admission, consumed directly by its caller. No tokens,
// principal or permissions are kept on the client for a later SDK boundary.
export async function admitJourney(raw, readVersion, { calendar = false, health = false } = {}) {
  const version = readVersion();
  let lifecycle = null;
  const assertVersion = () => {
    if (version !== readVersion()) throw new InternalError('TERMS_VERSION_CHANGED', 409);
  };
  const client = withUserLifecycle(raw, { calendar, ownerById: true,
    journey: { version, health, observe: value => { lifecycle = value; } },
  });
  const principal = await requireAuthenticatedUser(client);
  assertVersion();
  return { principal, lifecycle, assertVersion };
}

// Normal onboarding and first daily only. Generic, reset and administrator
// paths keep their own target checks. Even a signed-in admin must be the owner.
export function journeyBoundaries(raw, readVersion, onboarding) {
  const entry = () => admitJourney(raw, readVersion, { health: onboarding });
  const admit = async owner => {
    const result = await entry();
    if (result.principal.id !== owner) throw new InternalError('AUTH_REQUIRED', 401);
    if (result.lifecycle) throw new InternalError('ONBOARDING_RESTART_REQUIRED', 409);
    return result.assertVersion;
  };
  const write = async (name, method, args, verify, after) => {
    const row = method === 'upsert' ? args[0]?.[0] : args[0];
    const owner = row?.user_id;
    const allowed = onboarding
      ? ['UserProfile', 'UserPreferences'].includes(name) &&
        (method === 'upsert' ? Array.isArray(args[0]) && args[0].length === 1 &&
          args[1]?.key === 'user_id' && row?.id === undefined
          : method === 'updateMany' && typeof row?.id === 'string' && !!row.id)
      : name === 'UserDailyMessage' && method === 'create' && row?.id === undefined;
    if (!allowed || typeof owner !== 'string' || !owner || typeof verify !== 'function')
      throw new InternalError('WRITE_TARGET_REQUIRED', 409);
    assertWriteIdentity(method, args[1], owner);
    const assertVersion = await admit(owner);
    const beforeDispatch = await verify();
    assertVersion();
    if (!onboarding) beforeDispatch();
    const result = await raw.asServiceRole.entities[name][method](...args);
    const confirmVersion = await admit(owner);
    if (after) await after();
    confirmVersion();
    return result;
  };
  const claim = async (owner, profile, day, onDispatch, verify) => {
    const assertVersion = await admit(owner);
    await verify(true);
    assertVersion();
    // The very next create performs another complete admission; if we lose,
    // the read-only winner path does the same before returning any data.
    return claimDaily(raw.asServiceRole.entities.UserProfile, owner, profile, day, onDispatch);
  };
  return { shinkaJourneyEntry: entry, shinkaJourneyWrite: write,
    ...(!onboarding ? { shinkaClaimDaily: claim } : {}) };
}
