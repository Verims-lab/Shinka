// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-109",
    "package_name": "Mobile release audit and bounded recovery",
    "package_type": "AUDIT_FIX",
    "created_at": "2026-12-06T18:16:21.000Z",
    "health_catalog_version": "HC-108.0",
    "short_summary": "Protect owner daily history from shifting pages, stop hidden Pattern polling timers, consolidate session invalidation and remove the unreachable OAuth consent shell.",
    "full_health_status": "NOT_RUN",
    "notes": "Authorized main-only exception without publication or live data changes. Local evidence, 29-entity inventory, and pending mobile and browser acceptance in reports/SHINKA_MOBILE_RELEASE_AUDIT_109.md. Active packages 105–109."
  },
  {
    "build_marker": "Buildmarker-110",
    "package_name": "Released Health content policy and Moon tail",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-06T18:38:00.000Z",
    "health_catalog_version": "HC-109.0",
    "short_summary": "Register 109 and 110 for strict content verification, add a release guard, and document the separately verified five-interval Moon append.",
    "full_health_status": "NOT_RUN",
    "notes": "Published 109 receipt remains historical. See reports/SHINKA_HEALTH_CONTENT_MOON_110.md for actual synthetic and live readback evidence. Publication, Full Health and Security Scan remain owner actions. Active packages 106–110."
  },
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
  }
];
