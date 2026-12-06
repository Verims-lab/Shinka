// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-105",
    "package_name": "Calendar user actions and read-only verification",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-01T20:13:01.403Z",
    "health_catalog_version": "HC-104.0",
    "short_summary": "Keep ordinary Calendar actions and brief verification feedback, with read-only refresh and background confirmation for uncertain changes.",
    "full_health_status": "NOT_RUN",
    "notes": "P3 removes user-facing receipt controls and notices. Preserve P1 guarded writes, SDK budgets, and original-intent evidence. A durable operation that needs a write remains fenced. See reports/SHINKA_CALENDAR_USER_FLOW_105.md. Active packages 101–105. Hosted acceptance NOT_RUN."
  },
  {
    "build_marker": "Buildmarker-106",
    "package_name": "Onboarding and First Shinka outcome verification",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-06T14:01:31.290Z",
    "health_catalog_version": "HC-105.0",
    "short_summary": "Verify uncertain cycle and daily outcomes by admitted reads, retain the initial save intent, distinguish transport from invalid session, and preserve localized progress.",
    "full_health_status": "NOT_RUN",
    "notes": "P1/P3 retained. Hosted root causes require sanitized request correlation and paired deployment. See reports/SHINKA_ONBOARDING_LIVE_RECOVERY_106.md. Active packages 102–106."
  },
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
  }
];