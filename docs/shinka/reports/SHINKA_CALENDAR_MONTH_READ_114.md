# Buildmarker-114 — Calendar month read completion

**Catalog:** HC-113.0
**Baseline:** `7170a3d` (`origin/main`), fast-forwarded on `AydanTest`. Its source tree matches 113 (`28e8f28`).
**Manual evidence:** 7 December 2026, 11:20:57 Europe/Istanbul.

## Findings

The video shows the November date-only grid loading at 00:13, verified December estimates at 00:17, and the November neutral message from 00:25 through the end. The 10 November row's live status, HTTP result, request sequence and deployed revision require separate authorized evidence. December estimates alone do not identify a particular November record.

The unchanged 113 App was run locally at 390×844 with a confirmed synthetic 10 November start and December estimates. Select December → November, hold that read, then select December → November again. In three separate runs the held read ended with a 503, a backend-managed 429 or the 20-second client deadline. All three showed the generic empty view. The fixture's row remained and the browser issued one read through the end of the observation.

The error handler compared the failed request's month with the month on screen. Returning to the same month made the older request look current, so it cleared the queued choice and had no work left at settlement or cooldown expiry. A terminal read failure also used the generic empty-view copy. The native read computes month projections from two authorized observations and a final admission check. Its month input and response validator require matching dates. The fixture's November projection contains the row when a fresh read reaches the handler.

## Correction

- Keep the 150 ms debounce and immediate header/date grid. A later waiting choice survives an older failed read for the same month. A valid matching success satisfies the choice and saves an extra request.
- Keep one logical read slot and carry Retry-After across pending choices. A terminal failure without a newer choice stays settled until a normal reload or existing lifecycle read. The existing deadline releases the slot. The SDK may still finish an earlier request server-side.
- A missing current projection renders date numbers and a loading status. A failed current projection gets a localized unavailable message and a read-only reload. The action respects loading, offline state and provider cooldown. The existing verified empty-history state uses server evidence. Same-month verified retained views and receipt fences keep their prior behavior.
- Health markers and date actions require the matching authorized projection. An obsolete owner or privacy denial clears pending work and previously shown health data. Existing backend reads, calculations, consent, receipt, and mutation contracts are preserved.

## Verification

### Calendar and quality checks

| Check | Local result |
| --- | --- |
| Matched 390×844 Chromium timing with a 10-second held read | 113: 4.9 ms. 114: 3.6 ms. Each sample committed the selected title and date-only grid before the response, kept the arrows available and issued one read with zero writes. |
| Chromium and WebKit focused Foundation | 27/27 in each engine, with zero page errors. CM06–CM09 cover a failed same-month revisit, matched success without duplicate read, a terminal failure/reload, and account/access loss. CU09/CU16 cover TR/EN loading, failure, cooldown, offline and verified history. |
| Real App Calendar on both engines | 14 flow and 2 continuity scenarios in each engine, with zero page errors. The 429, 503 and timeout revisit each showed the saved 10 November start from a new authorized read. The terminal 429 case issued no repeat at cooldown expiry, then one explicit reload. Records, consent, events and receipts matched their seeded copies. |
| Full Chromium Calendar gate | 96/96. Flow 14, continuity 2, corrections 40, recovery 20 and feedback 20. Zero page errors. The earlier focused Chromium attempt used a descendant selector for a cooldown attribute on the root. It passed after the fixture targeted the root. |
| Calendar request counts | Faulted same-month revisit: one initial invocation and one queued invocation. The native fixture recorded 28 entity filter calls after injected 429/503 and 56 when both the timed-out SDK call and the later invocation completed. No entity mutations. The existing loopback gate retained 18/129/110 reads and 0/5/3 writes for open, first save and continuation. |
| In-app Health HC-113.0 | 149 PASS, 13 BLOCKED by hosted prerequisites, 26 separate acceptance requirements. H08-007 PASS. |
| Typecheck, lint, Repo Health, build and generated history | Passed. |

### Prior Foundation failures

Canonical Chromium Foundation finished 896/901, compared with 892/897 on 113. Each of the five failed cases produced the same signature in an isolated comparison of untouched 113 and 114 in both Chromium and WebKit. The notification, SignIn/session, Home, Daily and associated test sources have no package diff.

| ID | Signature reproduced on both revisions |
| --- | --- |
| NU03 | Notification/Home fixture DOM wait timed out. |
| SS09 | SignIn callback fixture DOM wait timed out. |
| DU07 | Home recovery UI was visible in the transient lifecycle fixture. |
| DU11 | Home retry UI was visible in the pre-write 429 fixture. |
| DU04 | Daily UI timed out in the reconciled success fixture. |

### Live acceptance

Physical-device and hosted acceptance remain NOT_RUN. Correlating the event requires separate authorization to inspect the deployed version and sanitized Calendar timing, status, stage and request IDs around the manual test. The test environment used synthetic owner-scoped rows.
