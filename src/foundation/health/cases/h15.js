import { selectTestsById } from '../../testExecution';
import { ONBOARDING_AUDIT_TESTS } from '../../tests/onboardingAuditTests';
import { PATTERN_TESTS } from '../../tests/patternTests';
import { makeCase, localCase } from '../caseFactory';
import { CLASS, RUNNER } from '../constants';
import { syntheticProbe } from './domainProbe';
import { CLOSURE018_TESTS } from '../../tests/closure018Tests';
import { BIRTHPLACE_SELECTION_TESTS } from '../../tests/birthplaceSelectionTests';
import { PATTERN_REFRESH_TESTS } from '../../tests/patternRefreshTests';
import { HEALTH_RETENTION_TESTS } from '../../tests/healthRetentionTests';
import { DAILY_REFERENCE_TESTS } from '../../tests/dailyReferenceTests';
const c = makeCase('H15',{runnerType:RUNNER.RUNTIME,classification:CLASS.SYNTHETIC_RUNTIME});
export const H15_CASES = [
  c('H15-005','Projected payload growth and complete paged reads','HR07 preserves the catalog version with a bounded Health history projection; ID03 batches 205 pair IDs; ID15 verifies owner-only daily history on three pages when an earlier candidate is removed. Isolated SDK fixtures, not hosted latency or snapshot isolation.',syntheticProbe([...selectTestsById(HEALTH_RETENTION_TESTS, ['HR07']),...selectTestsById(DAILY_REFERENCE_TESTS, ['ID03','ID15'])])),
  c('H15-006','Repeated recovery releases runtime resources','PF03 exercises 100 recovery cycles and teardown. PF04 measures zero scheduled polls while hidden or after session end, retained confirmed content while hidden and one coalesced refresh on return.',syntheticProbe(selectTestsById(PATTERN_REFRESH_TESTS, ['PF03','PF04']))),
  c('H15-001','Bounded transport and body timeouts','Actual client deadline and provider stream cancellation; no fabricated response or live write.',
    syntheticProbe([...selectTestsById(CLOSURE018_TESTS, ['E04']),...selectTestsById(BIRTHPLACE_SELECTION_TESTS, ['BS12'])])),
  localCase('H15','H15-002','Production bundle and route lab budgets','measureMaintenance checks compressed JS/CSS budgets; measureTransitions exercises 36 consecutive switches in five Chromium contexts, compares retained listener/document counts after warmup, checks reopen/foreground and rejects unexpected endpoint/page errors; measureTransitions uses matched source/asset/latency/CPU profiles and separates cold content, retained paint, fresh-response settlement, LCP/CLS and small-lab EventTiming (not field INP). measureCoreData compares identical isolated SDK read/write/auth/byte traces on baseline and final source. Product navigation checks reload/back/late owner isolation and attempts actual cross-document BFCache restoration; persisted=true is required, otherwise NOT_RUN separately from synthetic pageshow. The separate 051 hosted DevTools trace uses event/network/filmstrip timestamps, excludes tool waits and distinguishes maintenance-only comparison from unpublished code optimization. Lab results are not field INP, credits or hosted timing.'),
  c('H15-003','Cancellation and reused helper work','Abort active wait, clean resources and execute shared helpers once per run.',syntheticProbe(selectTestsById(CLOSURE018_TESTS, ['E02']))),
  c('H15-004','Offline retry and stale completion isolation','Pattern controlled-clock polling/event coalescing, retained sections on retry, privacy/disposal and actual search controller ignore old query/locale/disposed responses; explicit retry keeps the failed page even after zero filtered matches, short-query retry is inert.',
    syntheticProbe([...selectTestsById(ONBOARDING_AUDIT_TESTS, ['OA04']),...selectTestsById(BIRTHPLACE_SELECTION_TESTS, ['BS03','BS11']), ...selectTestsById(PATTERN_TESTS, ['PT15','PT16','PF01','PF02'])])),
];