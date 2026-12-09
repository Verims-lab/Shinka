# Buildmarker-120 — You profile and preference saves

**Health catalog** HC-119.0

**Baseline** AydanTest fast-forwarded to `d1aebf2` on main with Buildmarker-119 and the existing Pattern and Calendar history.

## Findings and changes

The profile form sent an unchanged draft to the server. The server found no differences and performed no mutation, but the request spent 21 SDK reads on admission and projection. The form now compares the normalized draft against the verified values locally. An unchanged save closes the editor without a request or success notice.

A real profile or preference edit used 66 SDK reads. The generic cross-target SDK wrapper re-read actor and target authorization before and after the same-owner mutation, next to the existing fresh domain admissions. The You-specific update path permits only the two existing owned entities. It checks fresh identity and Terms, role, current owner/profile, lifecycle/reset and privacy, and open health deletion jobs before the physical conditional update. Fresh post-write admission, exact readback and final admission still run. The active profile fetched by a guard serves as the same-phase data source. Revision predicates, previously verified notification values, 429/Retry-After, 503, timeout and unknown write handling remain part of the contract.

You no longer renders notification controls, schedule, preference, permission, guidance or availability text in either language. Ordinary preferences omit both notification fields from the write. The record and the legacy explicit notification input remain compatible with existing integrations. Legacy backend notification workflow and data model are outside the package.

## Matched local SDK results

Three samples per case through SDK 0.8.65 on loopback, using the same synthetic owner and a 50 ms fixture delay on each SDK request. Times are median function durations. The no-op UI dispatch count is asserted at the controller and App boundaries.

| Scenario | 119 physical reads / writes | 120 physical reads / writes | 119 → 120 duration |
| --- | ---: | ---: | ---: |
| Unchanged profile via You | 21 / 0 | 0 / 0 | 1,245 ms → no function invocation |
| Real profile change | 66 / 1 | 40 / 1 | 4,098 → 2,509 ms |
| Language and appearance save | 66 / 1 | 41 / 1 | 4,065 → 2,585 ms |

An explicit matching save sent by an older client still has a guarded result, with 20 reads and zero writes in the candidate loopback. The new You form avoids that round trip.

| Read stage | 119 real save | 120 profile | 120 preferences |
| --- | ---: | ---: | ---: |
| Initial admission | 9 | 9 | 9 |
| Snapshot and existing onboarding record | 3 | 2 | 2 |
| Before mutation | 22 | 10 | 10 |
| After acknowledgement and readback | 23 | 10 | 11 |
| Independent final check | 9 | 9 | 9 |

There is one conditional SDK update per genuine save. The provider quota and hosted latency remain unmeasured. The native entry imports SDK 0.8.54. Both measurements used the installed SDK 0.8.65 and loopback services.

## Verification

| Check | Result |
| --- | --- |
| You Foundation cases | Chromium and WebKit 34/34 each. Normalized no-op, actual profile and preference changes, 429/503/timeout, conflict, uncertain recovery and session/privacy isolation. |
| You actual App screens | 26/26 per engine. TR/EN, mobile and short landscape layouts, zero-call no-op, preserved notification setting, keyboard and navigation, and Retry-After expiry with zero extra invocations. |
| Preference sheets | 25/25 per engine. |
| You Health | H11-007 and H12-038 PASS in both engines. H13-018 and H14-004 use the local browser and notification contracts. |
| Full local in-app Health | Chromium 149 PASS, 13 prerequisite BLOCKED, 0 FAIL. WebKit timed out waiting for the simulated Health report save state. |
| Complete Foundation CLI | Both engines stopped at the 360 px Turkish sign-in accessibility preflight. The unchanged 119 reference reproduced it in Chromium. |
| Canonical Foundation cases executed separately | Chromium 917/923, WebKit 915/923. Chromium failures: DU04, DU07, DU11, NU03, PU03, SS09. WebKit failures: AU03, DU04, DU07, DU11, NU03, PU03, SS09, U07. Reference failures: DU04, DU07, DU11, NU03, PU03, SS09. |
| Pattern / Calendar guard cases | 30/31 per engine. PU03 failed on the unmodified 119 reference with the same two-line phase-label assertion. |
| Quality | Vite build, lint, typecheck, Repo Health, five-package ledger, installed dependency tree and npm audit passed. Zero npm advisories. Native and GeoNames entry checks passed with isolated platform services. |

The original 119 failures are retained. The final isolated WebKit rerun passed AU03 and U07 on 120. The unmodified 119 fixture reproduced U07 in isolation and passed AU03. AU03 remained a failure in the full 120 WebKit run. The focused browser matrices verify the approved language and theme behavior while notification text and controls are absent.

## Hosted acceptance

OPEN. Use the matching 120 frontend and You function for Base44 acceptance. The older function required a notification field in a preference save. The 120 function accepts legacy explicit preference values as well as the new payload. Hosted acceptance should measure saves separately for stored on and off. This package has no live user mutation evidence.
