// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-111",
    "package_name": "Dual sign-in declarations and quiet retained views",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-06T19:09:00.000Z",
    "health_catalog_version": "HC-110.0",
    "short_summary": "Require both declarations before Apple or Google sign-in; retain verified Home and Calendar views silently and recover through bounded reads without replaying a write.",
    "full_health_status": "NOT_RUN",
    "notes": "Published request correlation and validation limits are recorded in SHINKA_DEVELOPMENT_NOTES.md. Protect 109/110 and register 111 under the existing exact content policy. No publication, live Full Health, Security Scan or maintenance write. Active packages 107–111."
  },
  {
    "build_marker": "Buildmarker-112",
    "package_name": "Quiet Calendar opening and bounded Home assignment recovery",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-06T19:16:00.000Z",
    "health_catalog_version": "HC-111.0",
    "short_summary": "Keep ordinary Calendar read failures quiet from first load. Recover Home after a server-proven pre-persistence 429 without replaying an ambiguous daily write.",
    "full_health_status": "NOT_RUN",
    "notes": "See SHINKA_DEVELOPMENT_NOTES.md for scoped execution. Preserve 110 exact content/Moon validation and 111 sign-in gating. No publication, live Full Health, Security Scan or data maintenance. Active packages 108–112."
  },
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
  }
];
