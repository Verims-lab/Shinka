import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { onboardingMetricEnabled, withOnboardingMetrics } from '../../shared/onboardingMetrics.js';
import { healthReadDiagnostic } from '../../shared/healthReadDiagnostics.js';
import { createNativeClient } from '../../shared/nativeClient.ts';
import { InternalError, requireAuthenticatedUser } from '../../shared/internalAuthorization.js';
import { privacyHash } from '../../shared/privacyPolicy.js';
import { readBoundedJson } from '../../shared/boundedJson.js';
import { secrets } from 'base44:runtime';
import { termsPolicy, sessionTermsStatus } from '../../shared/termsAcceptance.js';

export default function (req) {
  return withOnboardingMetrics(req,'applicationSession',onboardingMetricEnabled(req,secrets),wrap=>handle(req,wrap));
}
async function handle(req,wrap) {
  const requestId=crypto.randomUUID(),started=Date.now();
  let stage='SESSION_AUTH_LIFECYCLE';
  try {
    if (req.method !== 'POST') throw new InternalError('METHOD_NOT_ALLOWED', 405);
    const body = await readBoundedJson(req, 1000, (code, status) => { throw new InternalError(code, status); });
    if (Object.keys(body).length) throw new InternalError('INVALID_REQUEST', 400);
    let admittedPrivacy;
    const client = createNativeClient(req, { rawClient:wrap(createClientFromRequest(req)), terms: false, sessionPrivacy: (owner, rows) => { admittedPrivacy = { owner, rows }; } });
    const user = await requireAuthenticatedUser(client);
    if (admittedPrivacy?.owner !== user.id) throw new InternalError('PRIVACY_STATE_UNCONFIRMED',503);
    const privacyRevision = await privacyHash(JSON.stringify(admittedPrivacy.rows.map(row => [row.id, row.status])));
    stage='TERMS_READ';
    const terms = await sessionTermsStatus(client, user, termsPolicy(secrets.get('SHINKA_TERMS_VERSION')), error => {
      const diagnostic={...healthReadDiagnostic(error,{stage,durationMs:Date.now()-started}),requestId};
      console.error('SESSION_TERMS_FAILURE',JSON.stringify(diagnostic));
      return diagnostic;
    });
    return Response.json({ id: user.id, role: user.role, privacyRevision, terms, authority: 'BASE44_NATIVE_V1' });
  } catch (error) {
    const diagnostic={...healthReadDiagnostic(error,{stage,durationMs:Date.now()-started}),requestId};
    console.error('SESSION_FAILURE', JSON.stringify(diagnostic));
    // Unclassified read failures (e.g. 429 on the privacy read) are retryable
    // unavailability, never session invalidity.
    return Response.json({ error_code: error instanceof InternalError ? error.code : 'SESSION_UNAVAILABLE', diagnostic,
      ...(Number.isFinite(error?.retryAfterMs) && error.retryAfterMs >= 0 ? { retry_after_ms: error.retryAfterMs } : {}) },
      { status: error instanceof InternalError ? error.status : 503 });
  }
}
