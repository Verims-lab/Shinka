# Buildmarker-117 — Calendar repeat reads

**Health catalog:** HC-116.0
**Baseline:** `b62d5a5` on `origin/main`, Buildmarker-116. A clean `AydanTest` was fast-forwarded before editing.
**Date:** 8 December 2026, Europe/Istanbul.

## Observed production sample

The owner reported six Calendar invocations and 164 SDK reads in a five-minute window. One invocation hit HTTP 429 on `UserCycleSettings.filter` during the snapshot. The sample establishes traffic volume and the failing SDK boundary. It has no screen-trigger correlation, duplicate-request attribution or provider quota measurement. Production acceptance remains open.

## Reproduction and correction

- Kept-alive bottom tabs hide Calendar and retain its owner-scoped controller. First mount reads. Returning to a tab, browser focus, becoming visible and the visible 60-second interval share the passive load path. Hidden Calendar skips these reads. That path used a five-second freshness shortcut, while the admitted month cache was consulted only while browsing and handling superseded month responses. A verified month already rendered from the cache also failed the five-second shortcut because it was read-only.
- Reuse the same bounded 30-second owner projection for passive inspection. Reuse leaves empty/consent and unavailable-estimate states, active drafts and selected eligible dates on their regular revalidation paths. A period selection from the read-only view requires a new admitted read before edit/delete or add. Expiry, manual read-only refresh, reconnect and unresolved receipt checks continue to reach the server. Existing request sharing and latest-month scheduling remain in use.
- A locally injected 429 or 503 without a positive Retry-After hint let spaced focus events launch five additional failing requests. A failed read without a hint now defers passive tab/foreground/poll events for 30 seconds. There is no retry timer for this pause. Explicit reads and queued month choices remain available. An actual server hint continues to fence reads and writes under the existing cooldown; connection recovery cannot clear that deadline.
- Calendar backend reads, consent/Terms/identity and deletion admission, write fences, action identity, server revision and outcome verification remain in the same code paths. A mutation, failed read, offline transition, access invalidation or logout still clears reusable projections. Each account receives its own in-memory controller. Calendar data stays out of persistent browser storage. Normal TR/EN Calendar uses the same quiet UI.

## Local measurements

The physical-call comparison uses Base44 SDK 0.8.64 over loopback with the same admitted owner and a synthetic November 10 record. All counts include auth and entity HTTP calls. Browser clock acceleration controls trigger spacing; an 80 ms delay per synthetic entity call controls the cold timing comparison.

| Scenario | Calendar invocations 116 → 117 | SDK reads 116 → 117 | SDK writes 116 → 117 |
| --- | ---: | ---: | ---: |
| Cold mount, health consent granted | 1 → 1 | 29 → 29 | 0 → 0 |
| Five passive reopens at 5.1-second intervals, after cold mount | 5 → 0 | 145 → 0 | 0 → 0 |
| Return to admitted November projection while the original window remains valid | 1 → 0 | 29 → 0 | 0 → 0 |
| Concurrent passive events after expiry | 1 → 1 | 29 → 29 | 0 → 0 |
| Ten rapid taps to a cold month | 1 → 1 | 29 → 29 | 0 → 0 |
| Open without consent | 1 → 1 | 18 → 18 | 0 → 0 |
| First consent and save | 1 → 1 | 129 → 129 | 5 → 5 |
| Normal add, move or delete, per action | 1 → 1 | 104 → 104 | 3 → 3 |

The five reopens plus cold open total **6 → 1 invocations** and **174 → 29 SDK reads** locally. The loopback confirms one consent, grant event and period on the first approved save, one settled receipt per explicit write, the same native ID through a move, and preservation of the seeded November start after deleting a separate date.

Chromium mount to verified first grid, median of three isolated contexts, was **2,123.6 → 2,102.3 ms**. Direct route entry to observed grid was **3,832.9 → 3,251.5 ms**, including fixture startup. Both versions do the same cold work; these synthetic measurements do not establish a faster cold read.

The Chromium test with a foreground read at 54 seconds and the scheduled poll around 60 seconds saved one additional read (1 → 0 invocation, 29 → 0 native SDK-method calls for the poll). Without any activity, the visible 60-second check still ran five times over five minutes after first mount (145 reads in both fixture versions). It revalidates access and changes from other devices. Same-device session and health-access events invalidate immediately. A change without a local event is discovered on the next authoritative read or access check.

The browser failure fixture injects a terminal headerless 429 or 503 before Calendar enters the native SDK. After the first error, five focus events at 1.4-second intervals generated **5 → 0 additional invocations** for each status. Scope-specific tests verify one shared in-flight read, full Retry-After, safe manual refresh and no new writes on retries.

## Verification

| Check | Local outcome |
| --- | --- |
| Calendar App, Chromium and Windows WebKit | 100/100 in each engine. Eighteen App flows, two continuity cases, 40 corrections, 20 recovery and 20 feedback cases. Includes retained Tab returns, TR/EN foreground/visibility, rapid months, disabled edit/delete until fresh read, 429/503, consent and standard add/move/delete. Zero page errors. |
| Focused Foundation | 45/45 per engine. CM21–CM23 verify same-owner passive reuse and expiry, in-flight deduplication, fresh authority, consent/session invalidation, paced headerless errors and zero passive mutations. Existing owner isolation, pending write, cooldown and six-cycle forecast cases pass. |
| Canonical Chromium Foundation | 910/915. NU03, SS09, DU07, DU11 and DU04 fail with identical outcomes on the unmodified 116 fixture in a matched rerun. |
| HC-116.0 local Chromium Health | 149 PASS, 13 BLOCKED by hosted prerequisites, 26 scheduled separately by the catalog. H08-007 PASS. |
| HC-116.0 Windows WebKit Calendar Health | Five of six cases passed, including H08-007. H08-004/RC26 hit the existing five-second timeout also observed in the 116 report. Full WebKit Foundation/Health was outside this targeted execution. |
| Quality | Typecheck, lint, production build, Repo Health (20/20), generated active history and diff checks passed. |

## Hosted verification

NOT_RUN for 117. Compare the initial read separately from tab/foreground/month reads after the owner-authorized release. Use matched invocations and sanitized stage/read/write counts. The initial backend cost and risk of a hosted 429 remain open.
