import { InternalError } from './internalAuthorization.js';
import { admitJourney } from './journeyAdmission.js';
import { DOMAIN_SCHEMAS } from './domainSchemas.js';

const writeKeys = new Map([
  ['UserHealthConsent', null],
  ['UserHealthConsentEvent', Object.keys(DOMAIN_SCHEMAS.user_health_consent_event.properties)],
  ['UserCycleSettings', null],
  ['UserPeriodRecord', ['user_id', 'period_start_date']],
]);
const invalidTarget = () => { throw new InternalError('WRITE_TARGET_REQUIRED', 409); };

// The normal onboarding dispatcher has already admitted the actor. For each
// subsequent self-service write/response boundary resolve it again. Only
// read the owner's health data after the fresh Terms and target checks.
export function onboardingCycleAccess(raw, readVersion, { ownerById = false } = {}) {
  const admit = async owner => {
    if (typeof owner !== 'string' || !owner) invalidTarget();
    const admission = await admitJourney(raw, readVersion, { health: true, expectedOwner: owner, ownerById });
    if (admission.lifecycle) throw new InternalError('TEST_TARGET_BUSY', 409);
    return admission.assertVersion;
  };
  return {
    shinkaAdmitOnboardingCycle: admit,
    async shinkaWriteOnboardingCycle(name, method, args, beforeWrite, nextBoundary = null) {
      const keys = writeKeys.get(name);
      if (keys === undefined || method !== (keys ? 'upsert' : 'create') || typeof beforeWrite !== 'function') invalidTarget();
      const record = keys ? args[0]?.[0] : args[0];
      if (!record || record.id !== undefined || typeof record.user_id !== 'string' || !record.user_id) invalidTarget();
      if (keys && (!Array.isArray(args[0]) || args[0].length !== 1 || !Array.isArray(args[1]?.key) ||
          args[1].key.length !== keys.length || !keys.every(key => args[1].key.includes(key)))) invalidTarget();
      const owner = record.user_id;
      const assertVersion = await admit(owner);
      // A withdrawal or deactivation can start during the SDK admission reads.
      await beforeWrite();
      assertVersion();
      const result = await raw.asServiceRole.entities[name][method](...args);
      // The caller validates the acknowledgement synchronously. With no
      // intervening I/O, the next writer (or each waiting caller individually)
      // must re-admit before it can touch the SDK or receive any result.
      if (name === 'UserHealthConsent' && nextBoundary === 'event') return result;
      if (name === 'UserPeriodRecord' && nextBoundary === 'readback') return result;
      await admit(owner);
      return result;
    },
  };
}