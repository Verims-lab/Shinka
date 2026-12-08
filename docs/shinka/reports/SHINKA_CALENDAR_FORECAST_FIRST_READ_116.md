# Buildmarker-116 — Calendar forecasts, quiet views and first read

**Health catalog:** HC-115.0

**Baseline:** `89aaf63` on `origin/main`, fast-forwarded on `AydanTest`. Its tree matches Buildmarker-115 (`c438cc4`).

**Device evidence:** 7 December 2026, recording named 20:26:42 Europe/Istanbul.

## Device evidence and source findings

The recording shows the last-verified-view message during ordinary browsing. It shows predicted days in December, January and February, then none in March and April. At about 00:48 the November month is still loading in the sampled frame. The recording contains no matching function timing or hosted source receipt. The observed wait remains open for hosted measurement.

The old Calendar display loop stopped at the current cycle plus three supported cycles. Its current response had to cross two health observations and final authorization. In the middle observation, the first consent read supplied a timestamp for the event filter and a second consent read verified the grant after the filter. Only the timestamp lookup was redundant after a first independently validated GRANTED observation in the same native invocation.

## Implementation

- The current Calendar response uses six future cycles from the existing complete-history estimate. It keeps recorded starts, derived intervals and predicted menstrual days distinct. It recalculates on the next authoritative snapshot after a confirmed change. Unavailable estimates and existing history guards remain effective. The private derived-row default and Daily calculations are unchanged.
- November 10 with a 28-day estimate starting from December 7 produces Dec 8–12, Jan 5–9, Feb 2–6, Mar 2–6, Mar 30–Apr 3 and Apr 27–May 1. The 27/29/47-day illustrative history excludes the 47-day outlier under the existing rule. A synthetic new December 11 start moves the next predicted beginning to January 11. Browsing adds zero periods, consents, events or receipts.
- An ordinary admitted native read scopes a new event filter to the first verified grant timestamp. It rechecks privacy and active profile first. The event and open-deletion queries overlap. A fresh exact consent row follows, before the second period and settings read. All access records and the resulting revisions still have to match. The original journal read precedes fresh final actor, current Terms, lifecycle, privacy, consent and deletion verification. Reads for ungranted accounts, receipt-specific checks and mutations keep their existing observations, retry budgets and mutation rules. Native reads still provide best-effort race detection.
- The owner-bound 115 memory continues to render the selected month immediately. TR/EN remove the three last-view/checking/stale-cache phrases. Silent normal refresh remains quiet. Cold missing views retain loading and a plain failure with read-only reload. Failed revalidation of a selected eligible date can show the same safe action. An uncertain write retains its separate notice and fence.

## Local measurements

Physical reads include the real installed SDK auth and entity HTTP attempts on a loopback fixture. Timings here are synthetic. Live quota, deployment pairing and device performance remain unverified.

| Ordinary native cold read | 115 reads | 116 reads | 115 modeled 80 ms per call | 116 modeled 80 ms per call |
| --- | ---: | ---: | ---: | ---: |
| Admission | 5 | 5 | 400 ms | 400 ms |
| Health observations | 15 | 14 | 960 ms | 880 ms |
| Journal and response verification | 10 | 10 | 720 ms | 720 ms |
| Total | 30 | 29 | 2,080 ms | 2,000 ms |

| Local measurement with controlled latency | Buildmarker-115 | Buildmarker-116 |
| --- | ---: | ---: |
| Calendar function entry to verified response, actual SDK loopback, three-run median | 2,340.7 ms | 2,228.4 ms |
| Chromium Calendar mount to verified first grid, three-run median | 2,179.5 ms | 2,057.1 ms |
| Chromium cold distant month after ten taps, three-run median | 2,351.8 ms | 2,255.1 ms |
| Chromium first adjacent November month, three-run median | 14.3 ms | 15.2 ms |
| Physical SDK reads in December → November → December → November | 30 | 29 |
| Route-triggered writes | 0 | 0 |

The installed SDK loopback adds 80 ms wall time to each physical call. The Chromium App fixture adds 80 ms to each native entity call. The verified November projection reuses zero SDK calls in both versions. A rapid ten-tap navigation to a cold distant month coalesces to one native read. At a simulated 850 ms per call the cold function model falls from 22.10 s to 21.25 s. The new model still exceeds the client deadline and does not establish hosted latency or the provider quota. Existing handling for failed requests and provider hints remains effective.

## Verification

| Check | Local outcome |
| --- | --- |
| Chromium and Windows WebKit Calendar browser matrix | 98/98 per engine on the final source. 16 App flows, 2 continuity cases, 40 corrections, 20 recovery and 20 feedback cases. Zero page errors. Covers TR/EN, mobile through desktop, safe areas, preserved write and consent fences, April/May markers, 429/503/timeout and a safe read-only refresh. |
| Focused Foundation | 42/42 in each engine. CM17–CM20 cover the six-cycle estimates and reanchoring, unsupported history, the 29-call cold path and denial after grant, event, history, privacy, Terms or identity changes. Existing expiry, owner/session isolation, month queue, throttling and receipt cases passed. |
| Canonical Chromium Foundation | 907/912. NU03, SS09, DU07, DU11 and DU04 failed with the same outcomes on the unchanged 115 baseline. |
| HC-115.0 local Chromium Health | 149 PASS, 13 BLOCKED by hosted prerequisites and 26 cases scheduled separately by the catalog. H08-007 PASS. |
| HC-115.0 Windows WebKit Calendar Health | Five of six runtime cases passed, including H08-007. H08-004/RC26 hit the existing 5-second budget documented in the [102 report](SHINKA_CALENDAR_FIRST_GRANT_102.md). The broader WebKit Foundation/Health attempt ended when the browser closed. |
| Actual SDK quota and recovery | The 104 no-consent open, initial save and original continuation stayed at 18/129/110 reads and 0/5/3 writes. A 1-second mid-observation provider hint caused one paced read retry and HTTP 200. A 22-second hint returned HTTP 429, fenced early reload and allowed an explicit read after cooldown. Both throttle tests made zero writes. |
| Quality checks | Typecheck, lint, production build, Repo Health, generated five-package history and diff checks passed. |

The first Chromium matrix exposed an extra reload behind the delete dialog during throttling. The final guard hides that background action while the dialog or unresolved write has priority. The first WebKit matrix waited for the empty intro on a cached November read. The fixture now confirms that a read-only cached projection cannot show that intro, and uses ordinary read-only refresh before checking the fresh state. The exact WebKit TR 390 × 844 dark case and all full corrections matrices passed in the final rerun.

## Hosted acceptance

Open. Verify the deployed Buildmarker-116 UI and calendar-readback/116 function. Measure authorized cold opening, uncached month and warm revisit on a physical device. Compare sanitized function stage timings and SDK counts, check November's existing record and the longer forecast, and record 429 or timeout separately. This delivery uses isolated fixtures.
