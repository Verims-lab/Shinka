import { assertAdmin, requireInternalAdmin } from './internalAuthorization.js';
import { retryAfterMs } from './healthReadRetry.js';
import { healthReadDiagnostic, healthReadError } from './healthReadDiagnostics.js';
export const NATIVE_READINESS_SCHEMAS = Object.freeze(['OwnerRestriction', 'UserCalendarAction', 'InternalHealthRun', 'UserTermsAcceptance', 'PrivacyRecoveryReceipt']);
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
// Names, bounded sample size and closed diagnostics only. Never return records.
// Reads are sequential (no 5-read burst after the admission reads) with at most
// one wait+retry per schema on RATE_LIMITED. The budget only gates retry starts;
// it does not impose a hard timeout on the reads themselves.
export async function nativeReadiness(client, { wait = pause, retryDelayMs = 800, budgetMs = 6000, clock = () => Date.now(), onePass = false } = {}, admittedPrincipal = null) {
  if (admittedPrincipal) assertAdmin(admittedPrincipal, 'FORBIDDEN_INTERNAL_TOOLING');
  else await requireInternalAdmin(client);
  const deadline = clock() + budgetMs, schemas = [];
  for (const name of NATIVE_READINESS_SCHEMAS) {
    const started = clock();
    const read = async () => {
      const entity = client.asServiceRole.entities[name];
      if (typeof entity?.filter !== 'function') throw healthReadError('SDK_METHOD_UNAVAILABLE');
      const rows = await entity.filter({}, 'id', 1, 0, ['id']);
      if (!Array.isArray(rows) || rows.length > 1 || rows.some(row => typeof row?.id !== 'string' || !row.id)) throw healthReadError('INVALID_RESPONSE');
      return { name, readable: true, sampledRows: rows.length };
    };
    try { schemas.push(await read()); }
    catch (first) {
      let error = first, diagnostic = healthReadDiagnostic(first, { stage: 'ENTITY_READ', durationMs: clock() - started });
      const hint = retryAfterMs(first, clock());
      const delay = hint === null ? null : Math.max(hint, retryDelayMs);
      if (!onePass && diagnostic.code === 'RATE_LIMITED' && diagnostic.httpStatus === 429 && delay !== null && clock() + delay < deadline) {
        await wait(delay);
        try { schemas.push(await read()); continue; }
        catch (second) { error = second; diagnostic = healthReadDiagnostic(error, { stage: 'ENTITY_READ', durationMs: clock() - started }); }
      }
      schemas.push({ name, readable: false, diagnostic });
    }
  }
  return { authority: 'BASE44_NATIVE_V1', strategyVersion: 'native-continuation/6', schemas, daily: 'BOUND_DAILY_SLOT_CAS', calendar: 'OBSERVATIONS_AND_RECEIPTS', reset: 'RETIRED_READ_ONLY', deletion: 'TARGET_LIFECYCLE_RESUMABLE', distributedFence: false, hostedMutationVerified: false };
}