import { InternalError, requireAuthenticatedUser } from './internalAuthorization.js';
import { createTestRepository } from './adminTestRepository.js';
import { assertPrivacyAccess } from './privacyPolicy.js';
import { requireCurrentTerms } from './termsAcceptance.js';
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
  const repository = createTestRepository(raw, { ownerById });
  const assertSameTerms = version => {
    if (readVersion() !== version) throw new InternalError('TERMS_VERSION_CHANGED', 409);
  };
  const admit = async owner => {
    if (typeof owner !== 'string' || !owner) invalidTarget();
    const actor = await requireAuthenticatedUser(raw);
    if (actor.id !== owner) throw new InternalError('OWNER_REQUIRED', 403);
    const user = await repository.user(owner);
    if (!user) throw new InternalError('AUTH_REQUIRED', 401);
    const version = readVersion();
    await requireCurrentTerms(raw, actor, version);
    const lifecycle = await repository.lifecycle(owner);
    if (lifecycle?.operation === 'DELETE_USER') throw new InternalError('ACCOUNT_DELETION_IN_PROGRESS', 403);
    if (lifecycle) throw new InternalError('TEST_TARGET_BUSY', 409);
    await assertPrivacyAccess(raw, owner, { health: true });
    assertSameTerms(version);
    return version;
  };
  return {
    shinkaAdmitOnboardingCycle: admit,
    async shinkaWriteOnboardingCycle(name, method, args, beforeWrite) {
      const keys = writeKeys.get(name);
      if (keys === undefined || method !== (keys ? 'upsert' : 'create') || typeof beforeWrite !== 'function') invalidTarget();
      const record = keys ? args[0]?.[0] : args[0];
      if (!record || record.id !== undefined || typeof record.user_id !== 'string' || !record.user_id) invalidTarget();
      if (keys && (!Array.isArray(args[0]) || args[0].length !== 1 || !Array.isArray(args[1]?.key) ||
          args[1].key.length !== keys.length || !keys.every(key => args[1].key.includes(key)))) invalidTarget();
      const owner = record.user_id;
      const version = await admit(owner);
      // A withdrawal or deactivation can start during the SDK admission reads.
      await beforeWrite();
      assertSameTerms(version);
      const result = await raw.asServiceRole.entities[name][method](...args);
      await admit(owner);
      return result;
    },
  };
}