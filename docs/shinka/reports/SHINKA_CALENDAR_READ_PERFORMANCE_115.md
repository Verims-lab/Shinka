# Buildmarker-115 — Calendar reads and bounded month reuse

**Health catalog:** HC-114.0
**Baseline:** `141f64b`, fast-forwarded on `AydanTest`. Its source tree matches Buildmarker-114 (`9888ccd`).
**Device evidence:** 7 December 2026, recording labeled 19:29:20 Europe/Istanbul.

## Measured bottleneck

The manual video shows an immediate title change, the November date-only grid still loading at 00:18, and the saved 10 November start at 00:19. These are positions in the recording. Backend request durations, deployment identity and provider status are unknown from the device evidence.

The installed Base44 SDK sent 30 physical reads for each local ordinary month response with an active consent and one saved start: two auth GETs and 28 entity filters, with at most two entity reads overlapping. Admission used 5 reads. Two independent health observations used 15. The pending-journal and final actor/domain verification used 10. With 80 ms modeled per SDK call, the cold initial function took approximately 2.08 seconds in the matched model. A distinct month used about 2.00 seconds, plus the 150 ms client debounce. At 850 ms per call this chain can exceed the 20-second client deadline. These models characterize local request serialization. They establish no hosted rate limit or live latency.

| Function phase | Physical reads | Dependencies under the 80 ms model |
| --- | ---: | --- |
| Admission | 5 | auth.me → native User row → privacy → lifecycle → current Terms (400 ms) |
| Snapshot | 15 | Two independent observations. Each overlaps consent with deletion jobs and period history with cycle settings. The second grant is rechecked after event verification (960 ms in the first-open baseline sample). |
| Response verification | 10 | Pending journal → fresh actor and current Terms → final domain confirmation, including consent/deletion evidence (720 ms). |

The owner-scoped period list is read twice to check the history, settings, consent and revisions. Full history supports cycle estimates, period conflicts and write-revision equivalence. Removing one independent pass, reusing identity or Terms, or hoisting final access ahead of pending receipts weakens existing guarantees. Instead, one admitted read produces the selected month and up to its two neighboring projections. Browsing within that verified window needs no second history traversal or SDK request. Uncached reads still run the same admission, recovery and fresh consent checks. They generate phase days only within the projected months while computing estimates from the complete history.

The 114 reload control is intentionally disabled during read, provider cooldown, offline state or an active write. HC-114.0 verifies the localized wait reason and reactivation at Retry-After expiry. The sampled video does not identify a disabled state's cause.

## Browser cache and invalidation

- The admitted route supplies the current account owner. A new native read exposes its verified projection owner only in the bounded read envelope. The client validates owner, allowed neighboring months and date membership. An owner mismatch is rejected, including when the calendar is mounted during a session change. A single-month older backend response remains usable.
- Each controller holds at most nine months in memory. Entries are reusable for 30 seconds measured from dispatch, in the same owner, revision, server date and zone. A revalidated view may overwrite the prior projection. A different revision/day/zone clears older windows. Failed reads, logout, disposal, health-access changes, and local mutation attempts clear reuse. Pending and receipt-only views are kept outside the cache. The HTTP response is marked no-store.
- Cached projections are identifiable and read-only. Selecting an editable date requires a fresh admitted read. The existing lifecycle refresh triggers stay bounded. A valid response from an already active neighboring read can satisfy the latest selected month, with no new request. A miss keeps the 150 ms coalescing and original Retry-After pacing.
- Backend ownership, Terms, lifecycle, privacy, health consent, snapshot/revision and same-receipt write safeguards remain in effect. Background work sends reads only. A late client timeout may leave the original SDK call finishing server-side.

## Verification

### Device and local measurements

| Observation | 114 | 115 |
| --- | ---: | ---: |
| Device recording, November 10 start | Visible between 00:18 and 00:19 | NOT_RUN |
| Local Chromium first open, Calendar mount to verified data | 2,222.6 ms | 2,200.7 ms |
| Local Chromium first November selection with December already admitted | 2,316.1 ms | 13.9 ms |
| Local Chromium revisit to December / November | 2,347.6 / 2,312.5 ms | 8.1 / 11.4 ms |
| Local Chromium unpopulated distant month after ten rapid taps | 2,335.8 ms | 2,327.0 ms |
| Local backend first function response with actual SDK, median of three | 2,322.0 ms, 30 SDK reads | 2,305.3 ms, 30 SDK reads |
| Physical SDK reads in initial December → November → December → November sequence | 120 | 30 |
| Physical SDK reads after ten rapid taps to an uncached month | 30 | 30 |
| Calendar CPU, 360 synthetic starts, median of fifteen | 35.24 ms, 10,164 phase days, one rendered month | 2.61 ms, 92 phase days, three rendered months |

Chromium timings capture the DOM transition in a 390×844 local App with 80 ms added per native entity filter. Heading and date-only grid updates took 2.8–13.9 ms across the two measured App runs. The backend measurement is local loopback time from native handler entry until its verified response, with 80 ms wall delay injected per actual SDK HTTP read including auth. The four-view sequence measures physical HTTP under installed SDK 0.8.64. Both measurements exclude live Base44 network, device and provider variability. Each measured journey sent zero writes.

The cold read remains dominated by the same network and security gates. The observed local cold distant data load is above two seconds. The data-load gains come from avoiding the full repeat rather than removing authorization checks. The 80/850 ms model and injected 429/503 cases are synthetic. The cause of the live recording's wait remains unverified.

### Regression execution

| Check | Local result |
| --- | --- |
| Complete Calendar browser gate | 98/98 in Chromium and 98/98 in Windows WebKit. 16 flow, 2 continuity, 40 corrections, 20 recovery and 20 feedback cases per engine. Zero page errors. The 10 November fixture, ten rapid taps, 429/503/timeout and confirmed edit/delete pathways passed. Windows WebKit retains the negative gesture-capability check and exercises ordinary refresh through the existing reconnect path. |
| Focused Calendar Foundation | 38/38 per engine, including all new cache/window cases, the original receipt proof and the three Windows WebKit refresh fixtures adapted to the production reconnect path. |
| Canonical Chromium Foundation | 903/908. NU03, SS09, DU07, DU11 and DU04 are the existing 114 notification/auth/Home/Daily failures. |
| Canonical Windows WebKit Foundation | 900/908 in the separate run before the three gesture fixture adjustments. The same five product-suite failures persisted. CU06, CU07 and CU12 timed out in both unchanged 114 and the initial 115 run on Windows WebKit. The three passed after the fixture used the supported reconnect path, with all original receipt and consent assertions retained. |
| HC-114.0 local Chromium in-app Health | 149 PASS, 13 BLOCKED by hosted prerequisites, 26 separate acceptance cases. H08-007 PASS. Windows WebKit's separate Health UI report run timed out awaiting the synthetic unknown-save state. |
| Existing native SDK loopback gate | No-consent open, initial save and original continuation retain 18/129/110 reads and 0/5/3 writes. Browser navigation and cache verification produced zero mutations. |
| Build, lint, typecheck, Repo Health and generated ledger | Passed. |

The inspected device recording is historical evidence for the 114-era problem. Hosted deployment, physical 115 timings, real provider quota behavior and user-data verification remain external acceptance. The additive response allows staged source compatibility, with bounded month reuse enabled when the matching native backend returns the owner-verified window.
