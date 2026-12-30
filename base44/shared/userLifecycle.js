import { createTestRepository } from './adminTestRepository.js';
import { testToolError } from './adminTestPolicy.js';
import { requireCurrentTerms } from './termsAcceptance.js';
import { InternalError, requireAuthenticatedUser } from './internalAuthorization.js';
import { retryAfterMs } from './healthReadRetry.js';
import { healthReadDiagnostic, healthReadError } from './healthReadDiagnostics.js';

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
      if (journey?.expectedOwner !== undefined && me.id !== journey.expectedOwner) throw new InternalError('OWNER_REQUIRED', 403);
      let stageStarted = Date.now();
      let stage = 'LIFECYCLE_USER_READ';
      try {
        const user = await repository.user(me.id);
        if (!user) testToolError('AUTH_REQUIRED', 401);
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
        }
        stage = 'LIFECYCLE_PRIVACY_READ';
        stageStarted = Date.now();
        const { current, privacy } = await repository.restrictions(me.id, {
          health: calendar || journey?.health === true, revision: !!sessionPrivacy,
        });
        stage = 'LIFECYCLE_OPERATION_READ';
        if (current?.operation === 'DELETE_USER') testToolError('ACCOUNT_DELETION_IN_PROGRESS', 403);
        if (calendar && current) testToolError('ONBOARDING_RESTART_REQUIRED', 409);
        if (journey) {
          if (termsFailure) throw termsFailure;
          journey.observe(current);
        }
        // applicationSession needs the revision of the same verified privacy
        // rows it uses for access. Read them at the end of its lifecycle check.
        if (sessionPrivacy) sessionPrivacy(user.id, privacy);
        return { id: user.id, role: user.role };
      } catch (error) {
        const failure = error instanceof InternalError ? error : new InternalError('TEST_LIFECYCLE_UNAVAILABLE', 503);
        const malformedRestriction = stage === 'LIFECYCLE_PRIVACY_READ' && ['TEST_READ_UNCONFIRMED','TEST_PAGINATION_CONFLICT','TEST_OPERATION_STATE_INVALID'].includes(error?.code);
        failure.diagnostic ??= healthReadDiagnostic(malformedRestriction ? healthReadError('INVALID_RESPONSE') : error, { stage, durationMs: Date.now() - stageStarted });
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