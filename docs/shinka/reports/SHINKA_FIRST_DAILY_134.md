# Buildmarker-134 — First Shinka 429 and safe retry

The production diagnostic near the reported time showed DAILY_PERSISTENCE, HTTP 429 / RATE_LIMITED, 4473 ms. It did not identify the SDK method, confirm whether the assignment was written, or report Retry-After. Production source identity and a causal match to the specific user session are not established.

The native handler marks a 429/503 as not attempted only when no potentially mutating step began. The first-insight screen reuses the in-memory assignment fence: only a verified pre-write failure releases it; uncertain outcomes are checked via the existing read-only current-assignment endpoint, not retried automatically. Explicit retry honors the available Retry-After. No content or selection policy changes.

DM31, DM32 and OV15 exercise pre-write failures, failure during/after create, one-row readback and repeated taps. Chromium and WebKit local synthetic test results do not establish production device success. An unresolved result with no visible row can remain blocked in the current session; the fence alone does not establish cross-client atomic uniqueness. Further platform-backed reconciliation needs independent verification. No production data or deployment was changed.

Local verification: the focused daily/onboarding synthetic suite passed 54/54 in Chromium and 54/54 in WebKit; typecheck, lint, build and repository Health passed. A prior broader selection based on an older test inventory failed with UNKNOWN_TEST_ID before executing tests and is not represented as a full Foundation pass. Hosted Full Health and real-device verification remain NOT_RUN.
