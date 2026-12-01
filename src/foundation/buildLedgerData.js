// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-098",
    "package_name": "Calendar native read volume and shared retry deadline",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-11-30T09:20:54.673Z",
    "health_catalog_version": "HC-097.0",
    "short_summary": "Reduce Calendar native reads during explicit receipt recovery. A request shares the longest outstanding Retry-After interval across eligible reads.",
    "full_health_status": "NOT_RUN",
    "notes": "Published 097 H02-006 passed. A single UI attempt to continue the existing move returned HTTP 429 and the same receipt remained PENDING. See reports/SHINKA_CALENDAR_QUOTA_098.md for observed rows, request evidence and release steps. Active packages 094–098."
  },
  {
    "build_marker": "Buildmarker-099",
    "package_name": "Calendar receipt checks and native query budget",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-11-30T10:00:27.833Z",
    "health_catalog_version": "HC-098.0",
    "short_summary": "Use fresh owner admission at Calendar write boundaries, verify an explicit pending check without building a month view, and measure calls below the SDK wrappers under contention.",
    "full_health_status": "NOT_RUN",
    "notes": "Last verified published version is 097. Keep the original pending move for same-ID UI acceptance after release. See reports/SHINKA_CALENDAR_RECOVERY_099.md. Active packages 095–099."
  },
  {
    "build_marker": "Buildmarker-100",
    "package_name": "Calendar consecutive recovery and published acceptance",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-11-30T10:36:01.464Z",
    "health_catalog_version": "HC-099.0",
    "short_summary": "Avoid a duplicate Calendar read on focus and preserve a checked original intent across a server cooldown. Exercise consecutive Calendar operations and independent readbacks with a shared rolling SDK request counter.",
    "full_health_status": "NOT_RUN",
    "notes": "Published 099 completed the original move and deletion in the application. The independent read retained the prior period. See reports/SHINKA_CALENDAR_CONTINUOUS_100.md for hosted and local evidence. Active packages 096–100."
  },
  {
    "build_marker": "Buildmarker-101",
    "package_name": "Startup admission and measured reopen",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-11-30T11:34:12.388Z",
    "health_catalog_version": "HC-100.0",
    "short_summary": "Preserve transport failures and read stages during onboarding hydration, remove a duplicate session privacy read and coalesce Pattern foreground reads.",
    "full_health_status": "NOT_RUN",
    "notes": "Published 100 reproduced an upstream 429 behind onboarding HTTP 500. Published 099 Calendar acceptance remains closed. See reports/SHINKA_STARTUP_READS_101.md. Active packages 097–101."
  },
  {
    "build_marker": "Buildmarker-102",
    "package_name": "Calendar first health grant and same-receipt recovery",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-01T10:04:23.214Z",
    "health_catalog_version": "HC-101.0",
    "short_summary": "Reduce repeated first-health-grant admission reads without caching authority. Fence consent/event/period writes with fresh domain/receipt checks and test Terms/lifecycle throttling through explicit same-receipt recovery.",
    "full_health_status": "NOT_RUN",
    "notes": "Canonical tests 858/858 in Chromium and Windows WebKit; full Chromium PASS. Full Windows WebKit FAIL at native link-keyboard traversal; owner approved AydanTest-only delivery with the limitation retained. Existing RC26 Health 5s timeout also reproduces on101; both101/102 pass20s. SDK first-grant reads157→145; Continue136→123. Security audit0 after approved cross-spawn7.1.2. OPEN102-WK-KEYBOARD and102-WK-RC26 require macOS/Linux follow-up. No Base44 publication or live continuation. See reports/SHINKA_CALENDAR_FIRST_GRANT_102.md. Active packages098–102."
  }
];
