// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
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
  },
  {
    "build_marker": "Buildmarker-118",
    "package_name": "Pattern reads and section recovery",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-08T16:54:13.476Z",
    "health_catalog_version": "HC-117.0",
    "short_summary": "Reduce repeated Pattern admission reads, pace transient failures, preserve independent sections and handle incomplete Moon coverage.",
    "full_health_status": "NOT_RUN",
    "notes": "The 118 report records production Monitoring and reference evidence separately from isolated SDK/browser execution. Hosted candidate acceptance remains open. Active packages 114–118."
  }
];
