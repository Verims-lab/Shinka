# Calendar save and move verification · Buildmarker-128 / HC-123.0

18 December 2026 · AydanTest · local synthetic evidence

## Source boundary

The Base44 editor snapshot matched 28 Calendar and build-marker files on origin/main 3c2127b before development and again before delivery (line endings and trailing newline normalized). The CLI function list supplied no source digest for the published runtime. AydanTest 7fb4d9f and main had diverged. The AydanTest-only change had been reverted. Merge b351d77 preserved both histories and matched the main tree before edits. No live data operations or deployment.

## Reproduction and correction

- CU13 failed before the change. Success feedback suppressed the selected date's recorded status even after the verified start arrived. The confirmed date now shows its status and actions immediately, alongside the existing timed notification.
- RC37 failed with the confirmed month still loading. Leaving and returning to the target month while saving left a queued browse. The controller now consumes that queue only when the final server projection matches the displayed month and records its verification time. The synthetic delayed return now takes the initial read and one save, with zero follow-up month reads. Explicit refresh, inspection of a different month and a new admission for cached dates remain available.
- RC39 reproduced a contradictory edit response that showed one ID on both dates. A matching day must have exactly one start, with a unique ID and the original ID on edit. Inconsistent or pending responses cannot establish success.
- An explicit retry keeps the original ID. Tracking the one-shot read by ID alone prevented verification of a second lost reply. CU18 exercises a 429 after a period write and a 503 after explicit resume. Each uncertain submission can schedule one read after cooldown. A failed check cannot schedule a write. The test observes a single period write, one receipt and its eventual APPLIED status. RC38 already passed before the change and covers lost responses after committed adds and edits.

## SDK loopback measurements

Same synthetic flows on Buildmarker-127 and 128 with @base44/sdk 0.8.67. Physical reads include auth. Writes count SDK attempts under normal success.

| Operation | Reads before | Reads after | Writes before and after |
| --- | ---: | ---: | ---: |
| First grant with add | 129 | 128 | 5 |
| Add with consent | 104 | 103 | 3 |
| Move | 104 | 103 | 3 |
| Delete | 104 | 104 | 3 |

New add/edit receipt discovery includes the exact action ID across revisions in the bounded owner query for rivals and history. It reads only journal identifiers and opaque verification fields. If a receipt exists, its full lookup is still mandatory and may cost one extra read on a direct replay. The independent checks after creation, before each physical write, at readback and at final admission remain in force. CG09 covers cancelled and duplicate IDs, including another revision, and applied replays. Quota gates run in scripts/measureCalendarQuota.mjs and scripts/measureCalendarGrant.mjs.

## Evidence and release limits

- Chromium and WebKit Calendar flows each returned 100 passing cases, zero failed assertions and zero page errors. Each includes 20 feedback, 18 flow, 2 continuity, 40 correction and 20 recovery cases. These use the local app with synthetic services.
- Chromium selected Foundation cases passed 233/233. WebKit passed the same 233/233 cases. This is targeted coverage. Full Foundation, hosted Health and physical devices remain NOT_RUN.
- On the unmodified source the selected Chromium suite had 223 passes and five failures. CU13 now passes. HD10, HD11, HD13 and HD19 pass after registering 128 for the existing Health content validation policy. No First Shinka content, import, selection or schema changes.
- Local build, lint, build ledger validation and both SDK measurement gates passed. TypeScript reports the same 13 diagnostics on the original and final source in youOperation.js, youUiTests.js and onboardingClosureUiTests.jsx.
- Repo Health improved from four failed checks to two. The existing WelcomeTermsIntent schema and its create operation still fail noUnexpectedProductSchemas and noProductSeedCalls. The local Health UI gate stops at H04-007 (D01 and D22 check those same boundaries). No exemption was added for these failures.

The local checks do not prove hosted query behavior, mobile timing, quota headroom or atomic database guarantees. After separately authorized publication, verify the calendar-readback/128 header, redacted mutation metrics, the newly saved start, identity-preserving moves, cold reopen and retry pacing on a designated test account. Do not replay a live user's operation to diagnose it.
