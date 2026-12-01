# Calendar confirmed-write and refresh feedback — 103

Date: 1 December 2026. Package: Buildmarker-103 / HC-102.0. Delivery: AydanTest only.

## Evidence and root cause

The owner reported that a live 16 November recovery showed saved success together with refresh failure and unavailable-write notices. This task did not inspect or mutate hosted records. Source reproduction RC34 used an isolated native fixture: the original pending receipt is explicitly resumed once, becomes APPLIED, and a separate read of the inspected month fails with 429. Against the pre-fix source it failed with “a later refresh error retained the saved announcement”. No second period was created.

The controller kept operation success indefinitely. Cross-month recovery correctly retained the inspected projection and refreshed it separately; a failure left the older read-only snapshot. Calendar simultaneously rendered shared RefreshControl's error, generic !writable status and saved feedback. A verified receipt and a refreshed month are different evidence.

## Change and preserved safeguards

- Separate in-memory viewStale from confirmed outcome and original pending intent. A read failure preserves APPLIED but marks retained data, clears success and blocks new changes until a fresh authorized projection. Fresh retry never reannounces the old save.
- Verified saved/deleted feedback is a polite caption for 4 seconds. Replacement, errors, privacy invalidation and disposal cancel it. Expiry performs no IO.
- Calendar owns one primary notice. Its passive RefreshControl remains mounted; the shared component and other screens are unchanged. TR/EN stale copy explicitly identifies the last verified view, with one Refresh calendar action and the full server cooldown.
- A stale ordinary deletion dialog offers read-only Refresh before confirmation. Unresolved writes keep their original read-only Check and separate explicit Continue. No automatic uncertain mutation or receipt cancellation.
- Calendar backend, service validation, schemas and data model are unchanged. Two shared files change package/catalog recognition metadata only. Artwork, profile and bottom navigation sources are unchanged.

## Regression coverage and current execution

RC34–RC36 and CU16 cover the reported sequence, transient feedback, stale-write locks, month changes, privacy and TR/EN primary notice. checkCalendarFeedback is mandatory through the existing recovery/default/Calendar runner; its focused entry is FOUNDATION_CALENDAR_FEEDBACK_ONLY=1.

The new local App matrix passed 20/20 in each of Chromium and Windows WebKit: 320/360/390/430 plus 768/1280, TR/EN and Android/iOS inset models, 500/429, full Retry-After, explicit fresh retry, no duplicate write, timer expiry and protected artwork/profile/nav geometry. Focused controller/UI, consent, privacy and product-read tests passed in both engines. Typecheck and lint passed at the intermediate check.

The first App matrix attempt failed because it selected the fixture's existing 1 October record instead of an eligible empty day. The test now selects 19 October and correctly includes the pre-existing receipt/period in its count. This harness failure and the expected pre-fix RC34 failure are retained in execution evidence.

Final quality, broader regression, Health and performance results are recorded below after execution. No unexecuted check is a pass.

## Hosted acceptance and remaining limits

Hosted and physical Android/iOS acceptance: NOT_RUN. Do not infer source deployment or live resolution from these loopback tests. No Base44 publication, live read/write, account repair or automatic continuation occurred.

After a separately authorized owner release, verify 103/HC-102.0 frontend identity. Check a verified save, a later failed refresh and an explicit successful refresh in TR/EN. Confirm one short success or one stale-view notice with Refresh, original receipt APPLIED, no duplicate mutation, locked stale-view writes and preserved Check/Continue for a genuinely pending receipt. Do not generate live throttling traffic or resume another receipt without authorization.

Historical 102 full Windows WebKit keyboard/Terms failure and Health H08-004/RC26 timeout remain separate, open records. This package must not be described as full WebKit or physical-device acceptance. The unchanged keyboard gate still needs macOS/Linux verification.

## Final executed checks

| Check | Chromium | Windows WebKit |
| --- | --- | --- |
| All selected canonical tests | 862/862 PASS | Serial run 861/862; U06 FAIL |
| Calendar canonical subset (CA/CU/RC/CG/CW/CF/CR) | 94/94 PASS | 94/94 PASS |
| New focused controller/UI/read/consent/privacy tests | 19/19 PASS | 19/19 PASS |
| App feedback matrix | 20/20 PASS | 20/20 PASS |
| App recovery matrix (plus feedback gate) | 20/20 PASS | 20/20 PASS |
| Mobile correction matrix, TR/EN, light/dark, enlarged text | 40/40 PASS | 40/40 PASS |
| Updated H08-007, original case/deadline | PASS in local Health | PASS in isolated unchanged-case runner |
| Local in-app Health/report flow | 149 PASS, 13 expected hosted-evidence BLOCKED; flow PASS | FAIL: report-save UNKNOWN state not observed in 30 seconds |

Typecheck, lint, production build, Repo Health, generated-history check, dependency tree and security audit: PASS (audit: 0 vulnerabilities). Performance gate PASS with unchanged limits: initial JS 450,247 raw / 151,670 gzip bytes; CSS 61,405 / 13,204 bytes; 9 routes / 27 samples, no import cycles or sample errors. The lazy-chunk failure/reload check passed. These are local controlled browser measurements, not device performance.

[Sanitized execution, failed attempts and source preservation](calendar-feedback-103/execution.json). Eighteen protected source hashes match the fast-forward base, including the original PNG, shared refresh/nav/profile, Calendar service/backend and unchanged onboarding/focus tests.

The first complete selected Chromium run failed CU08 because its old broad “no feedback attribute” selector also matched the new, correctly separate success target. The updated assertion explicitly requires recovery/error/refresh targets absent and a polite success status present; the subsequent 862-case Chromium run passed. No recovery or focus assertion was removed.

The first selected WebKit run passed 860/862 and failed CU11 and AU01 focus assertions. Both unchanged assertions passed in isolation. A later serial 862-case run passed those two but failed unchanged onboarding U06; U06 subsequently passed alone. Calendar code, onboarding production code and these focus/onboarding tests were not changed to force a pass. The exact cause of the intermittent broad-run failures is not established. **OPEN103-WK-SUITE:** reproduce and resolve the whole-run failure independently; isolated passes do not make the broad run PASS.

Both attempted Windows WebKit in-app Health/report flows failed the unchanged 30-second wait for report-save UNKNOWN. **OPEN103-WK-HEALTH-SAVE:** diagnose the report flow separately. The focused H08-007 result used the original Health case and its original deadline through a local runner copy outside the repository, without exercising the report-save screen; it is not a successful full Health/report flow. The runner's first attempt failed Playwright import setup before any case ran; after correcting only that external runner import, H08-007 passed.

Full WebKit pipeline and published Full Health are not PASS. Historical OPEN102-WK-KEYBOARD / OPEN102-WK-RC26 and their original results remain preserved; macOS/Linux keyboard verification is still required. This AydanTest UI delivery does not grant production release acceptance.
