# SHINKA — Calendar user actions and verification · 105

**Package** Buildmarker-105 / HC-104.0

**Date** 1 December 2026

## Scope

Calendar keeps browsing, date details, save, move, confirmed deletion, health consent and verified four-second success. TR/EN technical receipt controls and status messages are removed from the screen and the delete dialog. During uncertainty or a failed refresh the user sees at most one primary notice and the ordinary read-only Calendar refresh. Retained views are identified as last verified. The calendar grid, artwork, profile control and bottom navigation keep their existing layout.

## How the write fence clears

- A newly uncertain response can schedule one paced, read-only verification after any Retry-After. Tab return, foreground focus, reconnect, polling and the normal Refresh action share the existing read path. Failed reads, absent receipts after a lost response, and unresolved competitors cannot approve a new write.
- With the original identity and revision in memory, a fresh server projection can verify an APPLIED receipt and release the fence. A definitive terminal conflict without other pending work can retire the intent without announcing success. A server-confirmed pre-dispatch admission 429 can recover after an admitted writable read with no unresolved operation. A later explicit normal save then has its own authorization.
- A genuinely PENDING partial grant, partial period mutation, or unfinalized receipt can require a physical write. Calendar stays browsable and keeps mutations fenced. A missing receipt alone is also insufficient after an ambiguous lost response. User-facing Refresh does not replay or finalize either operation. Durable incomplete cases require separate, authorized review of the original receipt under the existing backend contract. No approved in-app support destination is configured. This package does not automate operator action.
- P1 retains the original receipt, revision, grant_at and owner/Terms/lifecycle/privacy/deletion/health safeguards. The native backend and data model are unchanged. High-volume and device evidence remain separate from the local SDK fixture.

## Verification

P1 was committed on AydanTest at `4995050`. GitHub then merged the same tree into main at `6eca96d`. AydanTest fast-forwarded to that commit. A verified external backup and before/after hashes confirmed that all 33 P3 file states were retained.

| Local check | Actual result |
| --- | --- |
| Chromium canonical Foundation | 867/867 PASS with no page errors |
| Chromium Calendar application | 8 flow, 2 continuity, 40 correction, 20 recovery and 20 feedback cases PASS |
| Chromium in-app Health | 149 PASS, 13 BLOCKED for hosted evidence, 26 separate catalog items. H08-004, H08-007 and H12-027 PASS. H13-015 uses the local browser gate. |
| Windows WebKit Calendar application | 40 correction, 20 recovery and 20 feedback cases PASS on focused runs. One earlier correction run timed out reopening the ordinary delete dialog. |
| Windows WebKit Foundation | Broad run 865/867. E03 and CU17 passed on focused rerun. A subsequent focused run exposed an intermittent CU11 focus wait. CU11, CU17, RC05 and E03 passed together in the final focused rerun. The broad run remains non-passing. |
| Windows WebKit in-app Health | FAIL. The report-saving UNKNOWN state was not visible within the existing 30-second deadline. |
| Repo Health, typecheck, lint, build and generated history | PASS |
| P1 SDK checks and local build/performance limits | PASS. The first-open, first-save and partial-Continue fixture budgets remain 18, 129 and 110 physical reads. |

The app matrices used the local Calendar route and isolated SDK fixtures. They cover TR/EN, 320–430 px mobile widths, tablet and desktop, safe insets, text scaling, keyboard/modal behavior, 429 and connection loss, and refreshing after a verified save. The assertions check ordinary action labels, secure consent, retained views and unchanged artwork/profile/navigation. The fixture can finish the original receipt as a separate simulated actor so the app can prove read-only confirmation with zero replacement writes. Reload discovers an owner-scoped durable receipt from the server. In-memory write intent is not stored by the browser.

Full hosted Health, production application and physical-device acceptance remain NOT_RUN. The Windows WebKit report-save issue remains open under OPEN103-WK-HEALTH-SAVE. OPEN102-WK-RC26 and the unchanged Terms-link keyboard check on macOS or Linux remain separate follow-ups. No Base44 publication or live data operation was performed.
