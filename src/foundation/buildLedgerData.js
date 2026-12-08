// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-113",
    "package_name": "Immediate Calendar month navigation",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-07T07:07:28.798Z",
    "health_catalog_version": "HC-112.0",
    "short_summary": "Show the selected month immediately and coalesce authorized read-only requests without exposing previous-month records or bypassing Retry-After.",
    "full_health_status": "NOT_RUN",
    "notes": "Keep 104–112 admission, receipt, quiet failure and release policies. See reports/SHINKA_CALENDAR_MONTH_BROWSING_113.md. Active packages 109–113. Hosted/device acceptance remains external."
  },
  {
    "build_marker": "Buildmarker-114",
    "package_name": "Calendar month read completion",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-07T08:40:09.876Z",
    "health_catalog_version": "HC-113.0",
    "short_summary": "Keep the latest month request when an earlier same-month read fails, and distinguish unavailable data from verified empty history with a read-only reload.",
    "full_health_status": "NOT_RUN",
    "notes": "Preserve immediate navigation, bounded reads, owner and consent guards and original receipts. Reports/SHINKA_CALENDAR_MONTH_READ_114.md records local reproduction and separate outstanding hosted/device acceptance. Active packages 110–114."
  },
  {
    "build_marker": "Buildmarker-115",
    "package_name": "Calendar reads and bounded month reuse",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-07T16:55:37.423Z",
    "health_catalog_version": "HC-114.0",
    "short_summary": "Reuse bounded owner-verified Calendar month projections and limit phase generation to its view window with unchanged independent admission and write gates.",
    "full_health_status": "NOT_RUN",
    "notes": "Retain 113/114 scheduling and safe reload, current consent and unchanged backend safeguards. See reports/SHINKA_CALENDAR_READ_PERFORMANCE_115.md for measured SDK traffic and separate device evidence. Active packages 111–115."
  },
  {
    "build_marker": "Buildmarker-116",
    "package_name": "Calendar forecasts, quiet views and first read",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-07T18:06:31.000Z",
    "health_catalog_version": "HC-115.0",
    "short_summary": "Show six future Calendar cycles, keep verified month reuse quiet and remove a redundant consent lookup from the first admitted read.",
    "full_health_status": "NOT_RUN",
    "notes": "Retain final admission, two independent health observations, write fences and owner-bound memory. See reports/SHINKA_CALENDAR_FORECAST_FIRST_READ_116.md for local SDK and browser evidence and open hosted acceptance. Active packages 112–116."
  },
  {
    "build_marker": "Buildmarker-117",
    "package_name": "Calendar repeat reads",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-08T09:18:31.454Z",
    "health_catalog_version": "HC-116.0",
    "short_summary": "Use the existing authorized Calendar projection on passive tab and foreground returns and pace headerless transient read failures.",
    "full_health_status": "NOT_RUN",
    "notes": "Preserve cold server admission, read-only reuse, fresh period write authority, Retry-After and account/consent boundaries. See reports/SHINKA_CALENDAR_REPEAT_READS_117.md for matched local counts and open hosted acceptance. Active packages 113–117."
  }
];
