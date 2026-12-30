import { createTestRepository } from './adminTestRepository.js';
import { testToolError } from './adminTestPolicy.js';
import { requireCurrentTerms } from './termsAcceptance.js';
import { InternalError, requireAuthenticatedUser } from './internalAuthorization.js';
import { nativeResetStep } from './nativeResetStep.js';
import { assertPrivacyAccess } from './privacyPolicy.js';
import { retryAfterMs } from './healthReadRetry.js';
import { healthReadDiagnostic } from './healthReadDiagnostics.js';

// Fresh actor admission; completed DELETE remains a permanent target tombstone.
// Per-write target admission is separate and is not a distributed fence.
export function withUserLifecycle(client, { calendar = false, sessionPrivacy = null, ownerById = false, journey = null } = {}) {
  const repository = createTestRepository(client, { ownerById });
  const wrapped = { ...client };
  Object.defineProperty(wrapped, 'auth', { value: {
    ...client.auth,
    async me() {
      const me = journey ? await requireAuthenticatedUser(client) : await client.auth.me();
      if (!me?.id) testToolError('AUTH_REQUIRED', 401);
      let stageStarted = Date.now();
      let stage = 'LIFECYCLE_USER_READ';
      try {
        const user = await repository.user(me.id);
        if (!user) testToolError('AUTH_REQUIRED', 401);
        const checkPrivacy = async () => {
          stage = 'LIFECYCLE_PRIVACY_READ';
          stageStarted = Date.now();
          return assertPrivacyAccess(client, me.id, { health: calendar || journey?.health === true });
        };
        // One self-service admission. Resolve Terms before the final lifecycle
        // and privacy reads, so a withdrawal during Terms cannot pass the gate.
        // No domain data is fetched until all three have succeeded.
        let termsFailure;
        if (journey) {
          stage = 'TERMS_READ';
          stageStarted = Date.now();
          try { await requireCurrentTerms(client, me, journey.version); }
          catch (error) {
            if (!(error instanceof InternalError) || error.status !== 403) throw error;
            termsFailure = error; // disclosure restrictions still take precedence
          }
        } else if (!sessionPrivacy) await checkPrivacy();
        stage = 'LIFECYCLE_OPERATION_READ';
        stageStarted = Date.now();
        const current = await repository.lifecycle(me.id);
        if (current?.operation === 'DELETE_USER') testToolError('ACCOUNT_DELETION_IN_PROGRESS', 403);
        if (calendar && current) testToolError('ONBOARDING_RESTART_REQUIRED', 409);
        if (journey) {
          await checkPrivacy();
          if (termsFailure) throw termsFailure;
          journey.observe(current);
        }
        // applicationSession needs the revision of the same verified privacy
        // rows it uses for access. Read them at the end of its lifecycle check.
        if (sessionPrivacy) sessionPrivacy(user.id, await checkPrivacy());
        return { id: user.id, role: user.role };
      } catch (error) {
        const failure = error instanceof InternalError ? error : new InternalError('TEST_LIFECYCLE_UNAVAILABLE', 503);
        failure.diagnostic ??= healthReadDiagnostic(error, { stage, durationMs: Date.now() - stageStarted });
        failure.retryAfterMs ??= retryAfterMs(error);
        throw failure;
      }
    },
  } });
  wrapped.shinkaLifecycle = owner => repository.lifecycle(owner);
  return wrapped;
}
export async function readUserLifecycle(client, owner) {
  return typeof client.shinkaLifecycle === 'function' ? client.shinkaLifecycle(owner) : null;
}
export const resetRoute = row => ({
  PROFILE: 'AUTHENTICATED_PROFILE_REQUIRED',
  CYCLE: 'AUTHENTICATED_CYCLE_STEP',
  FIRST_SHINKA: 'FIRST_SHINKA_DEPENDENCY',
})[row.stage];

// Native steps verify normal writes before advancing progress, and retain an
// intent fingerprint for recovery. The legacy coordinator remains a protocol
// test fixture only. Neither native path claims a transaction.
export async function resetOnboardingStep({ client, reset, owner, body, coordinator, perform }) {
  if (!client.shinkaNative && typeof coordinator?.resetStep !== 'function') testToolError('ADMIN_TEST_DURABLE_CAPABILITY_REQUIRED', 503);
  const expected = { initialize: 'PROFILE', saveProfile: 'PROFILE', saveCycle: 'CYCLE', skipCycle: 'CYCLE', today: 'FIRST_SHINKA' }[body.action];
  if (!expected || reset.status !== 'RESET_ACTIVE') testToolError('TEST_RESET_STEP_CONFLICT');
  const nextStage = body.action === 'initialize' ? 'PROFILE' : { PROFILE: 'CYCLE', CYCLE: 'FIRST_SHINKA', FIRST_SHINKA: 'DONE' }[expected];
  const performStep = async context => {
    const method = { initialize: 'savePreferences', saveProfile: 'saveProfile', saveCycle: 'saveCycle' }[body.action];
    if (method && typeof context?.persistence?.[method] !== 'function') testToolError('TEST_RESET_PERSISTENCE_REQUIRED', 503);
    const result = await perform(context);
    if (body.action === 'initialize' && result.state !== 'AUTHENTICATED_PROFILE_REQUIRED') testToolError('TEST_RESET_STEP_UNCONFIRMED');
    if (body.action === 'saveProfile' && result.state !== 'AUTHENTICATED_CYCLE_STEP') testToolError('PROFILE_COMPLETION_REQUIRED');
    if (['saveCycle', 'skipCycle'].includes(body.action) && result.state !== 'FIRST_SHINKA_DEPENDENCY') testToolError('TEST_RESET_STEP_UNCONFIRMED');
    if (body.action === 'today' && (!result.persisted || !result.daily?.id || result.state !== 'ACTIVE_EXISTING_USER')) testToolError('TEST_RESET_STEP_UNCONFIRMED');
    return { result, nextStage };
  };
  const result = client.shinkaNative
    ? await nativeResetStep({ client, reset, owner, body, perform: performStep, expected, nextStage })
    : await coordinator.resetStep({ owner, operationId: reset.operation_id, expectedStage: expected, body }, performStep);
  const repository = createTestRepository(client);
  const saved = await repository.operation(owner, reset.operation_id);
  const current = await repository.lifecycle(owner);
  if (!saved || saved.operation !== 'RESET_ONBOARDING' || saved.actor_id !== reset.actor_id || current && current.operation_id !== reset.operation_id) testToolError('TEST_RESET_STEP_UNCONFIRMED');
  const stages = ['PROFILE', 'CYCLE', 'FIRST_SHINKA', 'DONE'];
  if (!['RESET_ACTIVE', 'COMPLETED'].includes(saved.status) || stages.indexOf(saved.stage) < stages.indexOf(nextStage)) testToolError('TEST_RESET_STEP_UNCONFIRMED');
  return { ...result, state: saved.status === 'COMPLETED' ? 'ACTIVE_EXISTING_USER' : resetRoute(saved) };
}