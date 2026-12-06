# Buildmarker-107 — Existing-account Profile and Calendar reads

**Catalog:** HC-106.0
**Evidence:** 6 December 2026, Europe/Istanbul. Buildmarker-106 baseline at `2610a21` after fast-forward on AydanTest.

## Incident and reproduced causes

| Observation | Evidence and change |
| --- | --- |
| Profile sometimes fails, then opens on a later visit | The 18.06.35 video shows the generic Profile failure and reopen action at 01:17. It exposes no HTTP status, request ID, served build or server timing. On 106 a synthetic physical `UserPreferences.filter` 429 came out as generic 503 after 11 SDK reads, with its retry hint lost. The 107 handler preserves the sanitized failure stage, status and correlation ID. A short, recoverable read failure can use one bounded readonly retry. An exhausted/long wait uses the existing Profile retry, paced by the full hint. |
| Slow Profile open and repeated open/close | Both identity/Terms and privacy/lifecycle phases are necessary. The admitted full Profile row was selected again inside that same read, and closing the route before its SDK request returned could start a second read on reopening. Project the already admitted row and compare its ID, timestamp and relevant fields independently at the final gate. In-flight reads share one promise for the admitted owner. Completed results are never reused by a new Profile mount. Logout, owner/Terms and privacy changes seal the old work. |
| Intermittent Calendar refresh failure | The video notes establish the visible symptom, not the provider class. A retained view can fail a fresh read during upstream rate limits/outages. A millisecond response hint could override a longer HTTP Retry-After. Use the stricter hint and retain the previously confirmed period as stale on failure. Keep ordinary Refresh, the P3 uncertain-intent fence, the backend GET budget and no automatic mutation. |
| Variable Calendar first open and revisit | The first authorized month with an existing grant reads the lifecycle, privacy, consent evidence, deletion state, two independent period/settings observations, and receipt state. SDK time, history paging, backend waits and browser/network timing can vary. The original 12–13 s cannot be attributed to any one of them from video. A short same-app return now uses the already verified month for up to five seconds only if there is no stale/error/uncertain state. Older, explicit, focus/reconnect and pending paths retain verification. A new read on an older tab return marks the retained view stale until confirmed. |
| Legal documents shown as unpublished | You hard-coded the historical placeholder. The 074/075 decisions, existing Terms policy constants and 6 December unauthenticated HTTPS GETs agree. The public site, Privacy Policy and Terms of Use each returned HTTP 200 with the corresponding HTML title. The links read public documents. They issue no Terms or consent mutations. |

[Approved site](https://shinkadaily.com/) · [Privacy Policy](https://shinkadaily.com/privacy/) · [Terms of Use](https://shinkadaily.com/terms/) · [075 document decision](SHINKA_ONBOARDING_RECOVERY_075.md)

## Controlled measurements

Actual installed Base44 SDK 0.8.64 on localhost, seeded completed owner with one grant, matching grant event, one saved period and current Terms. Each auth or entity attempt receives 40 ms of fixture delay. Three runs per normal case, median app-function wait through actual handlers. The rapid reopen starts a second consumer at 80 ms, and the tab return occurs 2.1 s after a settled read. Local wall times are sensitive to host scheduling. No writes occurred. A first Calendar with an existing grant is a different case from the 104 no-grant first-open fixture.

| Scenario | 106 SDK reads / elapsed | 107 SDK reads / elapsed |
| --- | --- | --- |
| Profile, one open | 22 / 1,051 ms | 21 / 1,105 ms |
| Profile, overlapping reopen | 44 / 1,172 ms | 21 / 1,017 ms |
| Calendar, first open with stored grant and period | 30 / 1,204 ms | 30 / 1,244 ms |
| Calendar, short same-month return | 30 / 1,210 ms | 0 / under 1 ms |
| Calendar, explicit refresh | 30 / 1,210 ms | 30 / 1,234 ms |
| Calendar, injected physical period-read 429 with Retry-After 1 s | 31 / 2,261 ms, verified | 31 / 2,222 ms, verified |
| Profile, one injected physical 429 with Retry-After 1 s | 11 / 454 ms, failed | 31 / 2,479 ms, verified after one retry |

The cold visits have comparable waits in this small sample. In particular, the Calendar guard and readback budget was preserved. The one extra Calendar physical attempt was handled inside the existing backend limit; the client sent one Calendar call in both runs.

The only removed physical query in a single Profile fetch is the middle `UserProfile.filter`. The two independent actor, Terms, privacy, lifecycle and ACTIVE checks and the one owner-projected consent, preferences and daily completion read remain. All records are from isolated fixtures. No live latency, quota threshold, or incident closure is inferred.

## Verification

| Local check | Observed result |
| --- | --- |
| Chromium Foundation and in-app Health | 881/881 canonical tests, zero page errors. HC-106.0 has 149 PASS, 13 hosted-prerequisite BLOCKED and 26 separately tracked checks. H08-007 and H12-038 passed. The local Health save retry, history and private report flow passed with zero product mutations. |
| Chromium real App Profile and Calendar | 25 Profile scenarios, including TR/EN links, width and 200% text, fixed navigation clearance and one request across a rapid reopen. 90 Calendar scenarios (8 flow, 2 continuity, 20 feedback, 20 recovery and 40 correction cases). H13-018's dedicated Profile gate passed. |
| Windows WebKit | 43/43 targeted Foundation cases passed with zero page errors. The broader Calendar correction run stopped at the 320×568 Turkish dark consent-checkbox visibility/stability wait. That exact viewport and control passed a separate isolated interaction with no writes. The broader run remains FAIL. Earlier broader parallel selected runs had DOM timeouts; the final focused run used the unchanged scenarios. |
| Prior safeguards | Native SDK Calendar first-open/save/partial-continuation budgets remain 18/129/110 reads with 0/5/3 writes. 105 P3 and 106 outcome/session regressions passed in the targeted engines. |
| Repository gates | Typecheck, lint, production build, Repo Health and generated history passed locally. |

An initial Foundation boot failed because a new case duplicated the existing CP07 identifier. New IDs CP08/CP09 keep the old case. The SC08 GeoNames preflight caught the read handler dropping the legacy Retry-After contract, which was preserved before the passing run. YT15 now asserts the existing fail-closed outer 403 classification and zero retries for that denial. The earlier aggregate Chromium attempt recorded the outdated YT15 assertion failure. The final canonical and Health runs use the corrected assertion. No release-wide hosted or physical-device test was run.

## Hosted evidence still needed

Correlate the already observed incidents with their deployed frontend/backend markers, sanitized function request IDs, statuses and stages. `SHINKA_YOU_READ_FAILURE` contains only an allowlisted diagnostic. The existing Calendar diagnostics already identify upstream stages and bounded retries. No credentials, historical Google requests or live records were inspected. Base44 publication, data migration and physical-device acceptance are outside this package.
