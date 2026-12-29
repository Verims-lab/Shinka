# Buildmarker-148 — verified onboarding initialization

The native initialization response reuses the preference row verified by its write instead of fetching the same preferences in a second hydrate request. It reauthenticates and rechecks lifecycle, health privacy and a fresh owner-scoped profile. Existing profiles, reset flows, legacy servers and ambiguous responses retain hydration. This avoids one function call and one entity read; no live timing or rate-limit improvement is claimed.

Synthetic in-memory production handler journey, same fixture before/after:

| Screen / action | Before functions / reads / auth | After functions / reads / auth |
|---|---:|---:|
| 2/5 policy + consent + sessions | 5 / 22 / 5 | 5 / 22 / 5 |
| 3/5 hydrate + initialize + hydrate | 3 / 43 / 6 | 2 / 42 / 6 |
| 4/5 profile | 1 / 28 / 4 | 1 / 28 / 4 |
| 5/5 no health | 1 / 9 / 1 | 1 / 9 / 1 |
| 5/5 health | 1 / 76 / 10 | 1 / 76 / 10 |
| First Shinka without / with health | 1 / 50 / 7, 1 / 61 / 7 | unchanged |
| Total without health | 11 / 152 / 23 | 10 / 151 / 23 |
| Total with health | 11 / 230 / 32 | 10 / 229 / 32 |

OAuth provider, hosted latency and device testing are outside this fixture. The measurement is not production quota evidence. No live data or deployment was touched.

Historical note: this report describes the independent AydanTest 148 commit 233af68. Base44 main independently used the same build number for a broader implementation. During the 150 history-preserving integration its separately tested snapshot implementation became authoritative; both 148 histories remain in Git. The regression continues to require injected and legacy writers to use hydrate.
