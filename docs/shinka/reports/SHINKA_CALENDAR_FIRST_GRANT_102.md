# SHINKA — First health grant and Calendar recovery · 102

**Package:** Buildmarker-102 / HC-101.0

**Date:** 1 December 2026

**Scope:** Local synthetic SDK and source verification; no Base44 publication or live data writes.

## Incident and source boundary

The owner supplied published 101 evidence: the first UserHealthConsent create persisted GRANTED, then current Terms and lifecycle filters returned HTTP429 during CALENDAR_GRANT. The event and period were absent and the original action stayed PENDING. The interrupted live request reported 78 reads. That is not the full successful-request cost. The preceding read-only investigation compared all 44 Calendar/native/shared source files with main b1f29ee809c358904d9aff3a89fe92e1801d41c7 and found exact equality. This implementation does not re-query or mutate that account. It does not certify that the platform is still running that version after the earlier inspection.

AydanTest was clean at 40d15c6, with zero unique commits and 21 missing main commits. It fast-forwarded to b1f29ee before development. Main was never checked out or modified. Calendar now identifies this source as `calendar-readback/102`; a GitHub push does not deploy that source to Base44.

## Changed files

- Backend: nativeCalendarGrant.js, nativeCalendarClient.js and nativeCalendarPersistence.js; calendarReadContext.js and healthReadDiagnostics.js provide the version/substages.
- Package metadata: healthConstants.js, contentStateContract.js and the generated Foundation marker/ledger. No entity schema or health data field changed.
- Regression/Health: calendarGrantTests.js plus the existing Calendar/readback/data-model sets, domainRules.js and health/cases/calendar.js; measureCalendarGrant.mjs, calendarQuota runtime/scenarios, runFoundationTests.mjs and the Windows-only junction fix in measureCalendarQuota.mjs.
- Governance: README, canonical docs/current headers, generated Build History, this report and sanitized fixture measurements. package-lock.json contains the four compatible security patch resolutions listed in protected-files.json.
- Preserved: app/UI/Calendar controller, artwork, navigation, generic lifecycle/Terms code and entity models.

## Verified cause and correction

The physical consent write is followed by fresh native actor/lifecycle/current-Terms admission. A failure there must propagate even though the SDK write already succeeded. 101 also performed full admission again in the grant helper immediately around the same boundary. This multiplies physical User, privacy, lifecycle and Terms reads. A partial grant is therefore durable progress, not evidence of a failed consent write and not grounds to cancel or replay it.

102 places the helper's domain checks inside Calendar's existing guarded writer, after fresh actor/current Terms/privacy admission. An immediate post-write callback re-reads ACTIVE profile, deletion jobs and exact current consent using that writer's fresh post-admission. It is an invocation-local handoff, not an admission cache or reusable permission. Every physical write still authenticates both before and after. The helper's planning admission and independent final two-observation result/revision verification remain. No confirmedSnapshot or authoritative final observation was removed.

Each consent/event/period write now also verifies the original receipt and peer history at its physical boundary. The first consent checks absence and residual health data there. Event creation checks the exact original grant timestamp/version and current event absence after Terms. Period creation verifies that same event and rechecks period absence. A newly observed event or competitor fails closed; it never prompts a second create. Withdrawal, completed-erasure requirements and original scoped regrant predicates remain. The result still requires APPLIED receipt readback. This uses ordinary SDK CRUD and does not claim a distributed lock, unique constraint, transaction or linearizable CAS.

## Physical measurements

Run `node scripts/measureCalendarGrant.mjs --output <external-directory>/physical-calls.json`. It archives fixed main b1f29ee without checkout and measures both versions using the same actual SDK, loopback HTTP transport, fixture rows and client/handler/controller. Every raw auth/filter attempt is counted; the HTTP and SDK attempt totals must match. These are complete fresh, one-page, explicit-zone, valid-Terms fixture operations, not a measurement of the live tenant quota. The successful first request has five writes: receipt, consent, event, period and receipt finish.

| Measured operation | 101 reads | 102 reads | Writes, both versions |
| --- | ---: | ---: | ---: |
| Initial month open | 22 | 22 | 0 |
| Complete first grant and period | 157 | 145 | 5 |
| Same operation, a short Terms429 retried once | 158 | 146 | 5 |
| First consent persisted, long Terms429 | 62 | 59 | 2 |
| Explicit Check rejected by Terms429 | 5 | 5 | 0 |
| Read-only missing-event Check | 21 | 21 | 0 |
| Continue rejected by lifecycle429 | 37 | 37 | 0 |
| Continue after the wait, same partial consent | 136 | 123 | 3 |
| Continue after event-create reply loss | 111 | 101 | 2 |
| Continue after period-create reply loss | 48 | 48 | 1 |
| Read after APPLIED | 30 | 30 | 0 |

The complete initial grant section falls from 84 to 72 reads. Four repeated admission chains are removed: raw auth, native User, lifecycle operation and Terms each fall from 17 to 13 across the full first save. Privacy reads fall from 26 to 24, including two added post-Terms privacy checks. Profile and open deletion-job reads remain 13 each. Additional fresh consent/event/period absence checks add one read each and per-write receipt checks add three. Net saving: 12 reads, with stronger grant write-boundary validation. The partial-grant successful Continue saves 13 reads.

The raw matrices list stage / caller / entity / method for each physical operation. Both pinned backend SDK 0.8.54 and installed SDK 0.8.64 produce the same totals. [SDK 0.8.54](calendar-grant-102/sdk054.json) · [SDK 0.8.64](calendar-grant-102/sdk064.json).

## Throttling and idempotency

The existing request-wide raw GET retry budget remains: at most one retry per query, two retry slots shared by the request and the 17-second retry deadline within the 18-second admission budget. Current Terms and lifecycle wrappers retain the real HTTP429 classification and safe stage. Retry-After is preserved through initial save, read-only Check and explicit Continue. An injected one-second wait retries only the rejected GET. An injected 60-second wait returns HTTP429 and the same delay, without queuing a write.

The controller coalesces repeated taps and blocks Check, Continue and new writes until the server deadline. Expiry updates controls only. After expiry, an explicit successful Check admits a separate explicit Continue for the original action. Recovery reuses the original action ID, fingerprint, revision and grant_at. A partial consent is validated, its single missing event is appended, its missing period is created once and the original receipt becomes APPLIED. If a period/event already exists, it is verified instead of recreated. No change automatically resumes the live pending action.

Allowlisted `CALENDAR_GRANT_CONSENT`, `CALENDAR_GRANT_EVENT` and `CALENDAR_GRANT_PERIOD` logs add phase-level physical counts and safe entity/method failures. They contain no user ID, date, consent payload or SDK response body. CG06 also asserts that its diagnostic stream contains no fixture owner.

## Permanent regression and Health coverage

- CG01: physical first-grant ceiling, all five writes and complete readback.
- CG02: partial grant denies stale identity/Terms, withdrawal, deletion, inactive profile, changed receipt and rivals without health writes.
- CG03: consent/event/period/receipt reply loss, read-only inspection, original timestamp, one event/period and APPLIED replay without writes.
- CG04: consent/profile/deletion/privacy/rival/event changes during the event's Terms filter cannot escape its physical write boundary.
- CG05: absence/residue/rival checks immediately before consent create; Period/Action still reject missing mandatory domain proof.
- CG06: mandatory executable actual-SDK gate, baseline comparison, initial Terms429, Check Terms429, Continue lifecycle429, full server wait, no expiry dispatch, same-receipt completion, short GET retry and event/period reply loss.

CG01–CG05 join the canonical Foundation set and the existing H08-004/H12-027 probes. CG06 runs with the default Chromium and Calendar Foundation commands alongside RC29/RC33. D22 recognizes only the grant helper's exact guarded call sites and rejects unknown targets or dispatch outside the owning module. HC-101.0 retains all 188 case IDs; five existing cases are updated (H04-007, H05-009, H08-004, H08-007, H12-027); none added or retired. Historical published Health/099 acceptance stays attached to its original version.

## Execution and dependency gate

**Chromium full Foundation: PASS**, 858/858 canonical tests, 104/104 local Health checks and zero page errors. **WebKit full Foundation: FAIL** on Windows Terms-link keyboard traversal; it is not reported as PASS. Its 858/858 canonical tests passed, including all Calendar safety/recovery cases. Dedicated WebKit Calendar passed. WebKit local Health confirmed 98 cases, then failed H08-004/RC26 at its original 5s budget, both cold and after canonical execution. Isolated baseline101/current102 comparison reproduces that same 5s timeout; both pass the unchanged 20s canonical budget in about6.9s. This existing Health-budget issue remains OPEN; checks after the full run’s focus abort remain NOT_RUN in that attempt. After the approved clean install, all 858 Chromium core tests and both actual SDK comparisons passed again. Typecheck, lint, production build, 19 Repo Health checks, dependency tree, security:deps and generated five-package history passed. The nine-route / 27-sample performance gate passed with unchanged budgets. [Exact execution, scopes and preserved failures](calendar-grant-102/execution.json) · [Performance](calendar-grant-102/performance.json) · [Protected source hashes](calendar-grant-102/protected-files.json).

The first npm audit reported two High entries in React Router and one Critical cross-spawn entry inherited from main. The compatible Router lock patch is 7.18.6 with set-cookie-parser 2.7.3; package.json's Router range is unchanged. The project `.npmrc` enforces `min-release-age=7`. Patched cross-spawn 7.1.x was published on 28–29 November and is too young under that rule on 1 December. Automatic npm update/audit fix left 7.0.6 in place. The owner explicitly approved only cross-spawn 7.1.2. The update used a command-scoped `--min-release-age-exclude=cross-spawn`; the exact resulting version was asserted. The lock audit returned zero vulnerabilities. The project `.npmrc` and package.json remain unchanged, including the seven-day general rule and pre-existing exclusions. The final clean install, installed dependency tree and both audit commands passed with zero known vulnerabilities. The first install attempt hit a Windows native CSS module file lock while browser tests were running and remains a failed attempt in the execution record. [cross-spawn advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) · [Router advisory](https://github.com/advisories/GHSA-2rq8-3rm6-2w8f) · [Router deserializer advisory](https://github.com/advisories/GHSA-qhgm-jj2j-75wj).

## Windows WebKit limitation and explicit delivery approval

The final Windows WebKit full run passed all 858 canonical tests and the prior field-focus matrix, then failed the unchanged assertion that sequential keyboard traversal reaches the Terms link. An isolated plain HTML page, without Shinka code, SDK or network, reproduced link skipping with both Tab and Alt+Tab; checkboxes and buttons remained in the sequence. [Probe](calendar-grant-102/webkit-keyboard-probe.json). This establishes the limitation of this runtime, not a successful application accessibility check. No application behavior, test expectation, link tabindex, focus indicator, or test timeout was changed to force a pass. Both the additional cold Health-only attempt and the full-order canonical→Health attempt timed out at H08-004/RC26.98 other local Health cases passed. An isolated unchanged RC26 comparison produced:101 timeout5003ms at5s/PASS6946ms at20s;102 timeout5003ms at5s/PASS6903ms at20s. [Baseline comparison](calendar-grant-102/rc26-comparison.json). OPEN102-WK-RC26 retains this pre-existing Windows Health-budget limitation; neither its deadline nor its assertions were relaxed. The Calendar Health group is FAIL, not PASS.

The owner explicitly authorized AydanTest-only delivery on 1 December with this limitation documented, and expressly prohibited labeling full WebKit as PASS. This is a one-package delivery decision, not a general gate relaxation. **OPEN 102-WK-KEYBOARD:** rerun the unchanged complete WebKit keyboard/onboarding gate on macOS or Linux, recording exact environment/results. General release/full WebKit acceptance remains open. Base44 publication and live data actions remain outside this approval.

## Separate live acceptance, not executed here

1. The owner separately synchronizes the complete matching Calendar/native/shared graph and frontend/Health package, then publishes through the approved workflow. Verify source equality, Buildmarker-102 / HC-101.0 and the `X-Shinka-Calendar-Version: calendar-readback/102` response header. Preview and published evidence remain separate.
2. Wait for any actual server Retry-After. Read only the intended owner's original receipt, exact consent version/grant_at, event/period matches, deletion jobs and competing receipts. Do not infer failure from PENDING, recreate a period, insert a manual event or cancel an uncertain receipt.
3. If those guards allow it, the owner explicitly uses Check and then Continue for that original receipt. This task does not authorize or execute that live action. Confirm exactly one matching GRANTED event, one desired period and the same receipt APPLIED; confirm their IDs and unchanged grant instant after independent reopen/readback.
4. With a separately authorized fresh test account, exercise first consent, throttle/cooldown if observed, refresh, withdrawal and a competing action. Sanitize error code, stage, entity/method, HTTP status, safe request ID and counters. Do not generate traffic to discover a production quota.

The real quota key/window/limit remains unknown. Fewer reads do not guarantee no future429. Known competitors and invalid/uncertain authority remain fail-closed. Hosted acceptance and physical-device verification are NOT_RUN; synthetic passes do not close the live incident.
