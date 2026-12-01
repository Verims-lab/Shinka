# SHINKA — First Calendar grant SDK reads · 104

**Package** Buildmarker-104 / HC-103.0

**Date** 1 December 2026

`origin/main` contained Buildmarker-103 at `ca3e6bea38a65561acaf176740a542bd271de7eb`. Clean AydanTest fast-forwarded from `4d3259b` to that commit. Before delivery it also fast-forwarded to `aa7c32c56df9f715d5853f7fb55802590123326a`, which added independent protected-account deletion fixes and retained Buildmarker-103. P1 files were restored from a verified backup. The final SDK comparison uses the latter 103 commit. All test data came from isolated loopback fixtures.

## Physical SDK measurements

`node scripts/measureCalendarGrant.mjs --output <external-directory>/physical-calls.json` archives that fixed 103 source and runs the same function entry, request sequence, SDK and fixture for both versions. Transport counts every physical auth and entity read attempt and checks them against HTTP arrivals. Both pinned backend SDK 0.8.54 and installed SDK 0.8.64 reproduced these totals. The fixture has one-page results, valid current Terms and an explicit timezone.

| Operation | 103 reads | 104 reads | Writes in each |
| --- | ---: | ---: | ---: |
| First Calendar open | 22 | 18 | 0 |
| First grant and period | 145 | 129 | 5 |
| Continue the original partial grant after cooldown | 123 | 110 | 3 |
| First save with one bounded Terms429 read retry | 146 | 130 | 5 |
| First save interrupted after consent by long Terms429 | 59 | 47 | 2 |
| Read-only Check blocked by Terms429 | 5 | 5 | 0 |
| Read-only missing-event Check | 21 | 21 | 0 |
| Continue blocked by lifecycle429 | 37 | 37 | 0 |
| Continue after a lost event-create response | 101 | 86 | 2 |
| Continue after a lost period-create response | 48 | 48 | 1 |
| Read after APPLIED | 30 | 30 | 0 |

The first save uses 16 fewer reads (11.0%), including one each of auth.me, User, Terms and lifecycle. The remaining 12 auth reads cover initial admission, both sides of five writes and final response admission. Partial continuation includes the required fresh Check when the previous continuation was throttled. Test delays exercise the provider's full Retry-After and no automatic dispatch at expiry.

## Why the checks remain equivalent

- Opening an empty, unconsented Calendar with a valid explicit timezone reads profile, consent and deletion state once, then compares the same fields after the current owner is re-admitted. The intermediate four-read pass has no authorized period/settings or timezone data to add. At first receipt create the same independent check already occurs inside the writer after fresh admission. Granted consent and fallback timezone retain the normal observation path.
- Grant planning uses the existing admitted observation. This removes eight planning reads. The first, event and period writes independently validate their current domain and receipt after auth, Terms, lifecycle and privacy. Missing-event recovery plans only an event append, then verifies exact consent and event absence in the guarded write. A newly appearing competing event leads to a fresh explicit review. A complete event and period proof still require the original receipt and original grant instant.
- The first post-period readback already reads privacy, profile, deletion and consent. It also verifies the exact original grant and event before reading periods or settings, replacing four matching reads after the same writer admission. Both independent post-period observations and the exact APPLIED receipt/result readback remain.
- The guarded physical methods, native actor/Terms/lifecycle checks, scoped release authorization, period and consent schemas, Calendar frontend and recovery protocol are preserved. Existing retry rules apply to eligible physical reads. A possibly persisted write is reconciled by an explicit check and continuation.

## Checks

The two SDK measurements passed. CG07 and CG08 exercise privacy/active-account/grant/job changes at empty read, first receipt creation and post-period readback. CG01 retains both sides of each physical admission. Existing CG02–CG05/CW01–CW03 and Calendar recovery tests cover stale identity, missing Terms, competing work, partial writes and lost responses.


| Final verification on the integrated 104 source | Result |
| --- | --- |
| Canonical Foundation, Chromium | 866/866 PASS, no page errors |
| Canonical Foundation, Windows WebKit | 866/866 PASS, no page errors |
| Protected-account privacy browser regression, Chromium | 38/38 PASS, including the new main review and sign-out |
| Local in-app Health, Chromium | Report flow PASS. 149 cases PASS, 13 BLOCKED pending hosted evidence. H08-004, H08-007 and H12-027 PASS. |
| Calendar Health cases, Windows WebKit | H08-007 and H12-027 PASS. H08-004 BLOCKED when RC26 hit the original time limit. |
| Local in-app Health/report, Windows WebKit | FAIL. The report-save UNKNOWN state did not appear within the unchanged 30-second limit. |
| Production build, lint, typecheck, Repo Health and generated history | PASS |
| Dependency tree and npm audit | PASS. Audit found 0 vulnerabilities. |
| Production bytes and local performance gate | PASS. Initial JS 450,902 raw / 151,808 gzip bytes. CSS 61,405 / 13,204 bytes. Existing 9 routes and 27 samples. |

The broader Foundation pipelines started before the second main fast-forward were stopped once superseded. Neither was a complete pipeline pass. The integrated source ran the complete canonical set in both engines, the updated privacy browser flow and the scoped Health runs above. Windows WebKit release acceptance remains open under OPEN103-WK-HEALTH-SAVE and OPEN102-WK-RC26. The unchanged keyboard/Terms check on macOS or Linux remains open under OPEN102-WK-KEYBOARD. The prior intermittent canonical failures did not reproduce in this integrated canonical run. No test deadline or assertion was relaxed.

[Sanitized execution and physical read breakdown](calendar-first-reads-104/execution.json).

## Deployment and follow-up

The Calendar response version for this source is `calendar-readback/104`. AydanTest delivery is a GitHub source change. Hosted acceptance, tenant quota, and physical-device behavior require separate evidence. Less IO reduces exposure to 429 responses. The real quota threshold and window were not measured.
