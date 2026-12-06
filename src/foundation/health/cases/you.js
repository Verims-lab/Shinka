import { selectTestsById } from '../../testExecution';
import { YOU_TESTS } from '../../tests/youTests';
import { CORE_QUALITY_TESTS } from '../../tests/coreQualityTests';
import { makeCase, localCase } from '../caseFactory';
import { CLASS, RUNNER } from '../constants';
import { syntheticProbe } from './domainProbe';
const probe = ids => syntheticProbe(selectTestsById([...YOU_TESTS, ...CORE_QUALITY_TESTS], ids));
const runtime = { runnerType: RUNNER.RUNTIME, classification: CLASS.SYNTHETIC_RUNTIME };
export const YOU_HEALTH_CASES = [
  makeCase('H11', runtime)('H11-007', 'You profile and preferences verified persistence', 'Actual HTTP success, common validation/Sun, existing/cleared GeoNames, stored language/notification-only preferences, unchanged consent/cycle/daily history. No withdrawal/deactivation/delivery claim.', probe(['YT01','YT03','YT04','YT05','YT09'])),
  makeCase('H12', runtime)('H12-038', 'You owner, conflict, response-loss and session boundary', '107 YT14–YT16 cover independent profile admissions, response-shape handling, readonly retries and one in-flight read across rapid reopen. Closed fields/session owner/ACTIVE/reset/deletion guards; observed conflict and same-input retry, unknown versus verified result, section isolation and obsolete response disposal. CQ03/04 preserve pending preferences across edit/load and failed verification. Ordinary synthetic SDK only, no native CAS claim.', probe(['YT02','YT06','YT07','YT08','YT09','YT10','YT11','YT12','YT13','YT14','YT15','YT16','CQ03','CQ04'])),
  localCase('H13', 'H13-018', 'You forms, saved locale and profile access', '107 checkYouFlow verifies approved public links, no fixed nav overlap and reopening a held read without a duplicate. 050 checkPreferenceSheets: real App TR/EN 320/360/390px 100/200% sheet keyboard/selected value, local navigation vs draft commit, Cancel/Escape/browser Back/focus, false dirty notice prevention, pending/conflict/reopen/account isolation and simulated single safe inset. YU01–YU06, CQ08, checkYouFlow and 048 checkAppTheme (draft/verified theme, failed/lost save, same-intent check/retry, reopen, OS independence, unverified identity/preference, account change/late response and logout from admin): actual forms/routes, focus, errors/unknown lock and failed-check recovery, saved place outage/clear, TR/EN and 200% text, notification checkbox keyboard/save focus and linked descriptions with saved/draft/unknown feedback, current role and logout. Physical acceptance separate.'),
];
