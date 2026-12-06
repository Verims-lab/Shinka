// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-107",
    "package_name": "Existing-account Profile and Calendar reads",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-06T15:28:07.113Z",
    "health_catalog_version": "HC-106.0",
    "short_summary": "Keep the owner-admitted Profile read bounded, share an in-flight read across rapid reopen, honor server backoff, and use the approved public legal links. Skip redundant Tab-return Calendar reads during a short same-month freshness window.",
    "full_health_status": "NOT_RUN",
    "notes": "Local measured SDK and browser runs in reports/SHINKA_EXISTING_ACCOUNT_READS_107.md. Preserve 104/105/106; hosted/device acceptance remains external. Active packages 103–107."
  },
  {
    "build_marker": "Buildmarker-108",
    "package_name": "Release candidate end-to-end verification",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-06T16:30:55.000Z",
    "health_catalog_version": "HC-107.0",
    "short_summary": "Recover late First Shinka assignments with an admitted read and no replay. Reject incomplete Health acknowledgements, preserve report-bound retry, and verify mobile controls in both engines.",
    "full_health_status": "NOT_RUN",
    "notes": "Test-only delivery from d343a9f. Evidence and external acceptance in reports/SHINKA_RELEASE_READINESS_108.md. No schema, published version or live product-data change. Active packages 104–108."
  },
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
  }
];