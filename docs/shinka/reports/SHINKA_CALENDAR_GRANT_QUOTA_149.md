# Buildmarker-149 / HC-143.0: Calendar first-consent quota reads

## Synthetic measurement

One new test owner, no cycle details at onboarding, then an assigned first Shinka, Calendar open and an explicit first period start with health consent. The same fixture ran on 148 before the product changes and on 149. `ONBOARDING_METRICS_FIXTURE=1 node scripts/measureOnboardingJourney.mjs --with-calendar` counts SDK-shaped calls into the production handlers and verifies the persisted local receipt, grant, event and period. A fixed clock deliberately puts every request in a single modeled 60-second window. It is a demand comparison, not a live quota or device timing test; it excludes external OAuth traffic, real user pauses and concurrent traffic.

| Step | 148 list/filter/count | 149 list/filter/count | Difference |
|---|---:|---:|---:|
| Onboarding including legal entry and cycle skip | 86 | 86 | 0 |
| First Shinka | 42 | 42 | 0 |
| Calendar open | 16 | 14 | -2 |
| Calendar first consent save | 112 | 99 | -13 |
| Calendar subtotal | 128 | 113 | -15 |
| **Combined** | **256** | **241** | **-15** |
| Excess over 90 in the modeled minute | 166 | 151 | -15 |

Combined methods: list 0→0, filter 255→240, count 1→1, get 19→33 (separate group). All entity reads 275→274; authentication 37→37, writes 11→11, function calls 12→12. The save alone is still 9 above 90; even without Calendar, Onboarding plus First Shinka use 128 in the modeled minute. Optimizing Calendar by itself cannot bring this particular combined scenario to 90.

## Scope and independent verification

Calendar only switches the freshly verified native User lookup to an exact primary key; invalid replies and transport errors still fail closed, only a confirmed 404 means absence, and the authenticated owner never comes from the request payload. All 12 first-save auth checks and their lifecycle, privacy and Terms checks remain. On the new empty first-grant path with explicit valid timezone and acknowledged receipt ID, the ID identifies the candidate only. Fresh full intent and peer verification is still mandatory inside the consent-write boundary; a missing or ambiguous response keeps the original same-receipt read or recovery path. Existing grant/regrant, period write guards, privacy, independent readback and confirmation are preserved. There is no new lock or transaction claim.

- SYNTHETIC_RUNTIME: 190/190 in `node scripts/verifyCalendarGrantRegressions.mjs` (111 Calendar, 10 Calendar readback, 33 daily, 36 onboarding). CG12 and CG13 check changed/cancelled/deleted/duplicate receipts, acknowledgement loss, missing/mismatched User and upstream outage. AR01–AR12 and 18 metrics tests also passed.
- SDK LOOPBACK: `node scripts/measureCalendarGrant.mjs` passes using the installed SDK (0.8.74), including Retry-After and same-receipt recovery after lost replies; first save 99 list/filter/count, 12 get, 12 auth, 5 writes. `node scripts/measureCalendarQuota.mjs` passes add/edit/delete, Check and Continue, modeled rolling contention and recovery. The entry regression covers a paced exact-ID 429 and the normal Terms throttling path. The local SDK mutation wire contract passes.
- STATIC: repository Health and build history pass. The exact approved source verification passes with six categories, 240 mappings and 260 pairs. Only 149 is newly registered for the same content policy; future unapproved versions remain blocked. No import, product data or schema change.
- PREVIEW SMOKE: a malformed Calendar request returned 400, backend version `calendar-readback/149` and zero writes. This does not verify real saves or deployed quota.
- NOT_RUN: full Foundation did not reach its browser checks because the pinned Cycle SDK was not available offline; the focused WebKit run also stopped at the missing browser executable, and Chromium is not installed in the runner. Hosted Full Health, device acceptance, real rolling quota and publication were not run.
