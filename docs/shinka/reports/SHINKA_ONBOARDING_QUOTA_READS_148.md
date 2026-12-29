# Buildmarker-148 — Onboarding and First Shinka quota reads

Scope: Onboarding and the native daily endpoint called by First Shinka. No schema, consent, deletion or Calendar architecture change. No publication.

The initialization response can carry its server-verified new-account snapshot after saved preferences, current same-owner admission, and a final profile observation. Normal client routing accepts that snapshot only in the current generation; old replies, existing profiles and legacy reset still use the ordinary hydrate. The local no-birthplace profile save checks completion at the adapter, including unchanged submissions. The provider path retains its early and fresh guards. Native onboarding and daily admissions fetch identity by exact Base44 User ID; First Shinka fetches the selected content reference by exact record ID. Invalid, mismatched or unavailable reads do not authorize access or substitute content. Natural-key reads with duplicate detection, fresh lifecycle/Terms/privacy/health gates and uncertain-write recovery remain in place.

Matched SDK-shaped in-memory fixture: real backend handlers, signed-in OAuth handoff simulated, no supplied cycle data, no Google or hosted network. Buildmarker-147 baseline was captured before edits. The revised runner follows the initialize response as the client does and corroborates exact operation counts against the synthetic store and opt-in metrics.

| Calls | Before | After |
|---|---:|---:|
| list | 0 | 0 |
| filter | 151 | 127 |
| count | 1 | 1 |
| **list/filter/count combined** | **152** | **128** |
| Onboarding through cycle skip, including legal entry (quota group) | 102 | 86 |
| First Shinka (quota group) | 50 | 42 |
| get (separate quota group) | 0 | 19 |
| All entity reads | 152 | 147 |
| Auth calls | 23 | 23 |
| Function calls | 11 | 10 |
| Writes | 6 | 6 |

Local AR01–AR12 and 14 diagnostic/summary tests passed. The native entry checks and active history check exited successfully. Repository Health is blocked only by the current-build content approval check: 148 has not been added to the explicitly approved content-validation packages. The rule, content and imports were not changed. A non-mutating malformed daily request returned the expected 400. The real-SDK Cycle loopback is not verified in this environment because the pinned backend SDK 0.8.54 was unavailable offline. Full Health, hosted/device timings, concurrent live enforcement and the combined onboarding plus first Calendar save rolling 60-second ceiling of 90 are not verified. Neither these totals nor the earlier Calendar 124 mixed-read result measure the hosted rolling-minute quota.
