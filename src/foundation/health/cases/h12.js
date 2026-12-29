import { selectTestsById } from '../../testExecution';
import { localCase, futureCase } from '../caseFactory';
import { SECURITY_TESTS } from '@/foundation/tests/securityTests';
import { CLASS, RUNNER, APPLICABILITY } from '../constants';
import { ev, blockedResult } from '../evidence';
import { makeCase } from '../caseFactory';
import { syntheticProbe } from './domainProbe';
const c=makeCase('H12',{classification:CLASS.SYNTHETIC_RUNTIME,runnerType:RUNNER.RUNTIME});
// First three stable IDs preserve the previous conceptual contract; others expand it.
const groups=[
 ['H12-001','User row isolation',['S01','S03','S04','S24']],
 ['H12-002','Admin cannot modify immutable records',['S12','S14']],
 ['H12-003','Internal tooling denied to non-admins',['S08']],
 ...SECURITY_TESTS.filter(([id])=>!['S01','S03','S04','S24','S12','S14','S08'].includes(id)).map(([id,title],i)=>[`H12-${String(i+4).padStart(3,'0')}`,title,[id]]),
];
export const H12_CASES=[
 ...groups.map(([id,title,ids])=>c(id,title,'Executes canonical backend/security helpers with isolated synthetic identities.',syntheticProbe(selectTestsById(SECURITY_TESTS, ids)))),
  localCase('H12','H12-025','Admin route and session regression','SS09 admits one Google redirect only after both declarations for a READY Terms version. Local AN02–AN07, SS01–SS02, SS06–SS16 and SS17–SS18. SS17–SS18 separate one full account/legal invalidation from same-owner health-only invalidation. SS14 preserves Retry-After within 15s and rejects 403 without retry; SS15 seals old product scope before cold re-admission and preserves the same Terms scope across diagnostic-only changes. checkReopenApp adds successful settings/session order and no early reads; actual BFCache is reported separately if observed. real AuthProvider/routes/login with synthetic transport; 15s total session/settings deadline and fresh post-timeout retry with stale result isolation (SS13), bounded 700/1400ms transient retry with injected wait and actual logout/account timer cancellation, denied admin, lost session/role, coalescing, obsolete account responses and parallel settings/session order (membership refusal, logout, account change). Node AR01–AR08: exactly two auth phases for Home reopen/You read only; first daily, writes, account/consent and reset boundaries. checkStartupRoutes exercises the real App routes with both startup orders and old-account refusal/success. Node server classification separate; no live OAuth proof.'),
 localCase('H12','H12-045','Isolated User-state authority experiment','Run node --test scripts/experiments/user-state/prototype.test.mjs. In-memory mock only: unknown states, policy, consent, withdrawal/deletion races, event verification, simulated field denial and actual existing guard comparison. Does not establish Base44 User FLS, conditional update, hosted authorization or cutover.'),
 localCase('H12','H12-046','Owner-bound native write admission','Run NA144, NA138, NA139, NA01, NA03, NA05, NA07, NA15, NA20 and NA22 in Chromium and WebKit. Preserve current Terms, actor/owner, account deletion, privacy and post-write authorization; measure onboarding, first daily and Calendar with the same local synthetic fixtures. Hosted evidence remains external.'),
 localCase('H12','H12-047','Legacy test operation and deletion fence assessment','Require NA145, NA18–NA22 and AT18: a lifecycle read outage cannot grant access, retired reset cannot be started or resumed, old receipts remain fenced and genuine deletion tombstones and recovery remain authoritative. Baseline and after counts are unchanged; production cutover and live evidence are not claimed.'),
 futureCase('H12','H12-903','User-state authority migration acceptance','BLOCKED: no central authority exists. Require verified owner uniqueness/bootstrap, conditional single-record transition, history-preserving fail-closed migration, all writers cut over with old versions fenced, deletion/withdrawal races, unknown onboarding progress and rollback evidence; no live data during local checks.',APPLICABILITY.EXTERNAL,CLASS.LIVE_ENFORCEMENT),
 c('H12-901','LIVE_ENFORCEMENT_REQUIRED','Separate deployed anonymous / owner A / owner B / admin evidence is mandatory.',async()=>blockedResult(ev(CLASS.LIVE_ENFORCEMENT,'Base44 deployed enforcement',{verified:false},'Independent identity denials, protected mutation rejection, timestamp/readback proof','No synthetic result can close live enforcement')),{classification:CLASS.LIVE_ENFORCEMENT,runnerType:RUNNER.NONE,applicability:APPLICABILITY.EXTERNAL,executionLocation:'EXTERNAL',blocker:false}),
];
