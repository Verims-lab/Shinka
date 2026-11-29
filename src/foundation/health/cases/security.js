import { selectTestsById } from '../../testExecution';
import { GEONAMES_QUOTA_TESTS } from '../../tests/geonamesQuotaTests';
import { SECURITY_028_UI_TESTS } from '../../tests/security028UiTests';
import { CORE_QUALITY_TESTS } from '../../tests/coreQualityTests';
import { makeCase, localCase } from '../caseFactory';
import { CLASS, RUNNER } from '../constants';
import { syntheticProbe } from './domainProbe';
const runtime = { runnerType: RUNNER.RUNTIME, classification: CLASS.SYNTHETIC_RUNTIME };
// 028 security closure. Hosted enforcement and live GeoNames quota are NOT exercised here.
export const SECURITY_HEALTH_CASES = [
  makeCase('H12', runtime)('H12-044', 'Shared GeoNames credit reservations', 'GQ01–GQ11: actual quota/guard against an isolated conditional store; daily/hourly bounds, two workers, missing/duplicate state, lost reply, cache, abort and burst. Actual adapter → onboarding/You HTTP → services retain setup/read/reservation/provider codes, status, stage, request ID and duration; retry and selection remain guarded. No real quota reads/writes, provider calls or hosted atomicity claim.', syntheticProbe(GEONAMES_QUOTA_TESTS)),
  makeCase('H12', runtime)('H12-042', 'Bounded domain read completeness and projection', 'CQ01/CQ02 execute the real guarded domain reader over synthetic SDK: 100/101 boundary, sentinel owner, duplicate/malformed rows, closed projection and withdrawn consent. A bounded view is never represented as complete history.', syntheticProbe(selectTestsById(CORE_QUALITY_TESTS, ['CQ01','CQ02']))),
  makeCase('H12', runtime)('H12-040', 'GeoNames rate limit: approved TR/EN copy, kept selection/draft, no automatic retry', 'SC06, SC10, SC11 in-app with synthetic request functions: onboarding and You service mapping (no raw detail); birthplace picker keeps the typed query and confirmed birthplace and retries only on user action; You keeps the profile draft and does not resend. Rendered screens, real backend and provider are not exercised.', syntheticProbe(SECURITY_028_UI_TESTS)),
  localCase('H12', 'H12-041', 'Server request limits, real GeoNames guard+adapter chain and unauthenticated rejection (local only)', 'LOCAL ONLY — in-app Full Health does not run these; it reports this case as local. Actual onboarding/You TS-entry negative quota boundaries and SDK transport are checked by verifyGeoNamesQuotaEntries/verifyGeoNamesQuotaSdk; SC01–SC05 and SC07–SC09 via the canonical runner or scripts/verifySecurity028.mjs: bounded reader; real guard + adapter with synthetic fetch for app, user-upstream and worker limits (429, retry kept, no extra fetch); onboarding search handler and You read-handler error injection preserve 429/Retry-After (not the You saveProfile/provider path); network and forged errors stay 503. Worker-local burst plus isolated shared-quota tests in H12-044; hosted enforcement remains separate.'),
];
