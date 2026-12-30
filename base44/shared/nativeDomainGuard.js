import { InternalError } from './internalAuthorization.js';
import { assertActiveAccount, assertHealthConsent } from './domainSecurity.js';
import { validatedOnboardingGrant, onboardingGrantEvent } from './onboardingConsent.js';
import { HEALTH_CONSENT_VERSION } from './onboardingDependencies.js';
import { HEALTH_ENTITIES } from './domainSchemas.js';
import { createTestRepository } from './adminTestRepository.js';

const needsHealth = name => HEALTH_ENTITIES.includes(name) || ['user_cycle_prediction','user_cycle_phase_day'].includes(name);
export async function guardDomainOwner(client, owner, entity) {
  const store = client.asServiceRole.entities;
  const { current } = await createTestRepository(client).restrictions(owner, { health: needsHealth(entity) });
  if (current?.operation === 'DELETE_USER') throw new InternalError('ACCOUNT_DELETION_IN_PROGRESS', 403);
  if (current) throw new InternalError('ONBOARDING_RESTART_REQUIRED', 409);
  const identities = await store.User.filter({ id: owner }, 'id', 2, 0, ['id']);
  if (identities.length !== 1 || identities[0].id !== owner) throw new InternalError('AUTH_REQUIRED', 401);
  const profile = await activeProfile(client, owner);
  if (needsHealth(entity)) {
    const consents = await store.UserHealthConsent.filter({ user_id: owner }, 'id', 2);
    const consent = consents.length === 1 ? consents[0] : null;
    const jobs = await store.HealthDataDeletionJob.filter({ user_id: owner, job_status: { $ne: 'COMPLETED' } }, 'id', 1);
    assertHealthConsent(owner, consent, jobs);
    const grant = validatedOnboardingGrant(consent, HEALTH_CONSENT_VERSION), expected = onboardingGrantEvent(grant);
    const events = await store.UserHealthConsentEvent.filter({ user_id: owner, occurred_at: { $gte: grant.granted_at } }, 'id', 3);
    if (events.length !== 1 || Object.entries(expected).some(([key, value]) => events[0][key] !== value)) throw new InternalError('CONSENT_EVENT_UNCONFIRMED', 409);
  }
  return profile;
}

async function activeProfile(client, owner, fields = undefined) {
  const profiles = await client.asServiceRole.entities.UserProfile.filter({ user_id: owner }, 'id', 2, 0, fields);
  const profile = profiles.length === 1 ? profiles[0] : null;
  assertActiveAccount(owner, profile);
  return profile;
}

// Called after fresh SDK identity and Terms in each Pattern or You admission. The
// checks here include the persisted User role and all reset/deletion states.
export async function guardSelfReadOwner(client, owner, fields = ['id','user_id','account_status']) {
  const repository = createTestRepository(client);
  const { current: lifecycle } = await repository.restrictions(owner);
  if (lifecycle?.operation === 'DELETE_USER') throw new InternalError('ACCOUNT_DELETION_IN_PROGRESS', 403);
  if (lifecycle) throw new InternalError('ONBOARDING_RESTART_REQUIRED', 409);
  if (!await repository.user(owner)) throw new InternalError('AUTH_REQUIRED', 401);
  return activeProfile(client, owner, fields);
}
