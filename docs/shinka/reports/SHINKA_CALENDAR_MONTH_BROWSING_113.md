# Buildmarker-113 — Immediate Calendar month navigation

**Catalog:** HC-112.0
**Baseline:** `64b2125` (Buildmarker-112), fast-forwarded on `AydanTest`.
**Evidence:** 6 December 2026 at 22:43, Europe/Istanbul. Local source verification on 7 December.

## Cause and measurement

The manual video shows November 2026 still on screen at 00:18 and 00:33.5. The selected month and the rendered grid came from the last server projection. Calendar also disabled both month arrows during loading or Retry-After. The video does not identify the server status, timing, or deployed source revision.

Both source revisions ran the same real Calendar component in Chromium with synthetic data, a 390×844 viewport, and one read held for 10 seconds. The interval is from the previous-month button handler to the first matching December-to-November header and date grid DOM commit. The interval measures local UI response in the synthetic browser run.

| Observation | 112 | 113 |
| --- | --- | --- |
| Month header and date grid change | 10,017.8 ms | 2.8 ms |
| While the read is held | December remains visible, Next is disabled | November dates only, arrows available, loading status |
| Invocations after one tap | 1 read, 0 writes | 1 read, 0 writes |

## Behavior

- Apply the relative month choice immediately, including before the first verified result. A missing projection renders date numbers only. Health markers, details, consent and write actions require a matching server projection. Obsolete replies cannot replace the selected month.
- Wait 150 ms after the most recent tap before starting its read. During an in-flight read, keep only the latest choice. Finish that read without launching parallel month traffic, then fetch the latest month if it still needs data. Browser deadlines can release the local slot while an already dispatched SDK read is still settling.
- Keep the provider cooldown across months, including a 429 from an obsolete read. Only a waiting explicit month selection can start its first read at expiry. No failed read or user mutation is replayed by the cooldown timer. Offline and hidden views defer reads. A queued month opens after reconnect or return. Ordinary failed reads use the 112 neutral state; kept results only belong to their actual month.
- Leave private data and the immutable write receipt in the admitted owner scope. Stale or absent data cannot authorize a write. Account/privacy invalidation clears data and queued reads. Native Calendar calculations, storage, permission and 104–112 protections are unchanged.

## Verification

| Check | Local result |
| --- | --- |
| Focused Foundation, Chromium and WebKit | 23/23 in each engine. CM01–CM05, the initial 429/empty/busy states, verified current-month markers, receipt isolation and session cleanup passed. |
| Actual App Calendar flow and continuity, Chromium and WebKit | 10 flow and 2 continuity scenarios in each engine. Held reads, month navigation, inspection and ordinary writes passed with zero page errors. |
| Complete Chromium Calendar gate | 10/10 flow, 2/2 continuity, 40/40 corrections, 20/20 recovery and 20/20 feedback. Zero page errors. TR/EN, 429, pending states and four-second verified success passed. An earlier run encountered a paused fixture clock at the debounce boundary. The fixture now asserts the date-only grid before advancing the clock to the verified projection. |
| Canonical Chromium Foundation | 892/897 passed. NU03, SS09, DU07, DU11 and DU04 each failed with the same result on unchanged 112 in both browser engines. The five cases cover notification/Home or authentication. |
| HC-112.0 in-app Health | 149 passed, 13 blocked by hosted evidence prerequisites, 26 separate acceptance requirements. H08-007 passed. Actual App browser checks were run separately from the in-app Health dispatcher. |
| Calendar physical SDK budgets | Existing loopback measurements retained 18 initial-read, 129 first-save and 110 same-receipt continuation reads, with 0/5/3 respective writes. |
| Build, lint, typecheck, Repo Health and generated history | Passed. |

Hosted deployment and physical-device acceptance remain NOT_RUN.
