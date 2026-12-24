# Onboarding request measurement — Buildmarker-135

Scope: local in-memory synthetic user, no network, no real users or data. The harness calls the current production backend entry handlers directly and counts emulated SDK entity `filter` / `count` calls separately from `auth.me`. It does not invoke a real Base44 SDK over HTTP, drive the browser UI, or exercise Google or Base44 platform infrastructure. Counts reflect this particular no-health-consent, empty-cycle path and fixed fictional inputs, not live production quotas or latency. Successful entity writes occur exclusively in the local fixture.

| Step | Function calls | Entity reads | auth.me | Fixture writes |
|---|---:|---:|---:|---:|
| 1/5 introduction | 0 | 0 | 0 | 0 |
| 2/5 policy, consent handoff and session | 5 | 22 | 5 | 3 |
| 3/5 initial hydrate, initialization and rehydrate | 3 | 48 | 7 | 1 |
| 4/5 profile save | 1 | 33 | 5 | 1 |
| 5/5 empty cycle | 1 | 9 | 1 | 0 |
| First Shinka | 1 | 59 | 9 | 1 |
| Total | 11 | 171 | 27 | 6 |

Most frequent operations: AdminTestOperation.filter 42; UserPrivacyRequest.filter 38; User.filter 27; UserTermsAcceptance.filter 26; auth.me 27. First Shinka is the largest individual handler (59 entity reads and 9 auth calls); its content reference, account, consent and safety guards remain active. These repeated checks can sit at different authorization or write boundaries: this measurement alone does not prove they can be removed or cached safely.

The already-delivered Buildmarker-135 removes an extra hydrate only when the server proves a daily write did not start. That is a different, failed-request path; it is not subtracted from the successful path above. Combining repeated reads at the same admission boundary is a candidate for further investigation, not a verified safe reduction. Validate races with deletion, privacy, Terms changes and ownership before changing any guard.

The fixture did not simulate throttling: no 429 occurred. The previously observed production 429 and its uncertain correlation are recorded separately in SHINKA_FIRST_DAILY_135.md. For future real-device acceptance, the owner can use a separately authorized test account and a published matching build, with request-scoped counters and a temporary opaque correlation token; only aggregated stage counts/statuses and no tokens, identifiers, dates or health payloads should be retained. A real onboarding necessarily writes test-account records and was not performed here.

Run `node scripts/measureOnboardingJourney.mjs`. The script blocks fetch, creates synthetic records in memory only, checks one daily result and no health consent or period record, cross-checks entity counts and fixture writes, and outputs aggregates only. The provider, platform rate limits, multi-worker races and browser timing remain unmeasured.

Validation: two independent local runs produced identical aggregate counts and passed the fixture, no-network and count-reconciliation assertions. Targeted onboarding/daily security regression: Chromium 11/11, WebKit 11/11. Lint, typecheck, build and Repo Health passed. The first Repo Health run correctly flagged a static create call and duplicated marker literal in the test harness; the harness was revised to use only in-memory table operations and the canonical marker, then the check passed. No runtime application files, build marker or Health catalog were changed.
