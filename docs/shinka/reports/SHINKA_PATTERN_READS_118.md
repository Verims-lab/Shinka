# Buildmarker-118 — Pattern reads and section recovery

**Health catalog** HC-117.0

**Baseline** `3e2e820` on `origin/main` contains Buildmarker-117. The clean `AydanTest` branch fast-forwarded before development. During verification, main advanced to `98a5281` with the SDK 0.8.65 lockfile update. A second fast-forward preserved the staged Pattern patch byte-for-byte. The locked dependency graph passed installation with the repository npm settings.

## Production evidence, 8 December 2026

Base44 Monitoring for the Shinka app returned these Pattern function events in Türkiye time.

| Time | Function status |
| --- | --- |
| 10:31:13 | 503 and 503 |
| 10:31:25 | 503 and 429 |

The event detail supplied the function name, HTTP status and invocation identifier. It did not include the requested action, response payload, elapsed duration or SDK metadata. The filtered production CLI console query from 00:00 to 19:25:41 local time found one info record at 10:31:13. The session credential was valid and the app was specified explicitly. The 117 repository handler returned errors without a per-action console log. Monitoring did not establish the deployed source version. The four calls establish a production service failure and throttling. Their association with the exact recording, section identity, upstream entity, timeout and any frontend response rejection remain unverified. Other function errors in the interval have their own evidence.

Read-only inspection of the app's common reference tables found all six approved category codes and names in both languages. The visible Moon reference began 3 October 2026 and extended to 7 January 2029. On 8 December the contiguous 9 November–9 December cycle was present. The verified current WANING interval ran from 1 December 09:09 to 9 December 03:52 in the displayed local time. The incident account's private daily rows were outside this inspection. Local fixtures test assigned IDs, missing category links, bounded history, one daily assignment, empty history and the validated response boundary.

## Source behavior and correction

- One `themes` read and one `lunar` read start independently. The original admission and response verification each read persisted user, privacy and lifecycle twice, once around the SDK-auth wrapper and again through the domain guard. Consolidated admission keeps fresh SDK identity and current Terms plus an owner-filtered privacy, lifecycle/deletion, exact persisted role and active profile check at both boundaries. The sections remain independent. Read the timezone preference only if a valid request timezone is unavailable. Theme history and first-day reads are sequenced to reduce peak concurrent entity requests.
- A native throttle preserves the upstream 429, Retry-After and a safe outcome receipt. Ordinary backend transient failures without a provider hint settle after one attempt. A positive hint can allow one retry within the original read deadline. A cooldown only enables Retry after expiry. Foreground and rapid tab return reuse each confirmed panel in memory for up to 30 seconds. The lunar interval end can shorten that duration. Logout and changes in access clear both. Provider limits and private fields are excluded from UI copy.
- A complete Moon cycle requires contiguous, ordered, verified transitions. Missing references can yield a known current phase with an unavailable timeline. Missing coverage away from a complete current cycle still permits the real chart. Overlaps and contradictory sequence remain errors. Themes use approved labels tied to the assigned native category ID and return an honest empty result.
- Compact responsive error rows keep Retry away from the bottom bar on short portrait layouts. The shared navigation still reserves its safe area and supports scrolling to controls on short landscape and enlarged text. Pattern remains the approved screen and tab label.

## Local results

### Physical SDK reads and handler timing

The same HTTP loopback fixtures used the installed SDK 0.8.64 for both source versions. The native deployment entry imports SDK 0.8.54. Timing is the median of three cold runs with a fixed 60 ms delay on each SDK request, including SDK identity. Each panel was invoked separately. The measured interval begins at function invocation and ends at the function response.

| Measure | 117 | 118 |
| --- | ---: | ---: |
| Themes, with an assigned daily message | 22 reads / 1,479 ms | 15 reads / 1,114 ms |
| Lunar, with a complete cycle | 20 reads / 1,407 ms | 13 reads / 969 ms |
| Both sections, populated | 42 reads | 28 reads |
| Both sections, empty theme history | 41 reads | 27 reads |
| Peak concurrent SDK reads, cold fixture | 3 | 2 |
| SDK writes in all Pattern scenarios | 0 | 0 |

The populated walkthrough removed four persisted User reads, four privacy reads, four lifecycle reads and two timezone preference reads. The invalid-timezone fixture still uses the verified preference fallback. A local provider model with at most two concurrent reads needed three function invocations and 54 reads with 117. With 118 it needed two invocations and 28 reads. This model uses a chosen concurrency limit. Monitoring did not identify Base44's quota or request overlap. An injected Moon-only SDK 429 with a 22 s delay produced a distinct 429 and preserved the delay and successful themes result. Rendering and mobile network can have other costs. Hosted duration is unmeasured. After the SDK 0.8.65 fast-forward, the eight candidate loopback scenarios again confirmed 28 reads on the populated view, 27 on the empty history view, peak concurrency of two and zero writes.

### Regression and layout

| Check | Result |
| --- | --- |
| Chromium / WebKit, Pattern Foundation | 43/43 per engine. Empty, one assignment and multiple records, category links, partial/invalid Moon intervals, distinct responses, 429/503/timeout, bounded retry, privacy and session isolation. |
| Chromium / WebKit, H13-017 browser matrix | 47/47 per engine. Local actual routes, Turkish and English, light/dark, 320–430 px, landscape, enlarged text, independent retry, and no page overflow. |
| Chromium / WebKit, Pattern Health | H10-001 and H12-037 both PASS in each engine. The native entry preflight verified three Pattern cases using the actual route with injected platform services. |
| Chromium, local in-app Health | 149 PASS, 13 prerequisite BLOCKED and 0 FAIL. 26 cases require separate evidence. |
| WebKit, full local in-app Health | The app-level report save wait did not finish in 30 s on either attempt. The selected Pattern Health cases passed. |
| Canonical Foundation cases, both engines before the lockfile fast-forward | 914/919 per engine. NU03, SS09, DU07, DU11 and DU04 also failed on the unchanged Chromium 117 reference. |
| Full Foundation CLI, both engines | Stopped in the existing 360 px Turkish sign-in accessibility preflight, reproduced with the unchanged 117 app fixture in both engines. |
| Quality | Typecheck, lint, Vite build, Repo Health, dependency tree and five-package Buildmarker verification passed. The npm audit reported zero advisories. |

At 360 × 640 with a simulated 34 px bottom safe area and both panels failing, the old lunar button bottom was 620.8 px against the bar top at 539 px. The candidate button ends at 526.8 px, leaving 12.2 px above the bar in both browsers. It remains a 44 px control. At narrow/short and enlarged landscape sizes the content remains scrollable and the full button is reachable above the bar. Physical Android/iOS geometry remains unmeasured.

## Hosted acceptance

OPEN. The earlier monitoring and reference-table reads do not establish how the candidate runs on device. After an owner-authorized release, verify the matching frontend and `pattern-read/118` header. Check both section responses separately, including one-assignment and empty accounts, interleaved foreground events, and safe mobile retry reachability. Compare sanitized request times, SDK counts, statuses and section codes to the incident.
