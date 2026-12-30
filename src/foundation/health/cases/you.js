import { selectTestsById } from '../../testExecution';
import { YOU_TESTS } from '../../tests/youTests';
import { CORE_QUALITY_TESTS } from '../../tests/coreQualityTests';
import { makeCase, localCase } from '../caseFactory';
import { CLASS, RUNNER } from '../constants';
import { syntheticProbe } from './domainProbe';
const probe = ids => syntheticProbe(selectTestsById([...YOU_TESTS, ...CORE_QUALITY_TESTS], ids));
const runtime = { runnerType: RUNNER.RUNTIME, classification: CLASS.SYNTHETIC_RUNTIME };
export const YOU_HEALTH_CASES = [
  makeCase('H11', runtime)('H11-007', 'You profile and preferences verified persistence', 'Actual HTTP success, common validation/Sun, GeoNames re-resolution, read-only region enrichment and clearing, stored language and appearance with notification fields preserved, unchanged consent/cycle/daily history. No withdrawal/deactivation/delivery claim.', probe(['YT01','YT03','YT04','YT05','YT09','YT17','YT18'])),
  makeCase('H12', runtime)('H12-038', 'You owner, conflict, response-loss and session boundary', '120 YT17–YT20 cover zero-dispatch no-op, narrow native save, fresh boundaries, untouched notifications and safe Retry-After. 107 YT14–YT16 cover independent profile admissions, response-shape handling, readonly retries and one in-flight read across rapid reopen. Closed fields/session owner/ACTIVE/reset/deletion guards; observed conflict and same-input retry, unknown versus verified result, section isolation and obsolete response disposal. CQ03/04 preserve pending preferences across edit/load and failed verification. Ordinary synthetic SDK only, no native CAS claim.', probe(['YT02','YT06','YT07','YT08','YT09','YT10','YT11','YT12','YT13','YT14','YT15','YT16','YT17','YT18','YT19','YT20','CQ03','CQ04'])),
  localCase('H13', 'H13-018', 'You forms, saved locale and profile access', 'YU01–YU06 and CQ08 cover form edits, cleared fields, saved locale, account isolation, hidden notification controls and unknown saves. App checks verify the saved name on Home, consent status and withdrawal entry, approved links, keyboard and sheet focus, unmodified saves and last-action clearance after resizing the navigation dock.'),
];
