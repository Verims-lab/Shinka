// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-103",
    "package_name": "Calendar confirmed-write and refresh feedback",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-01T18:03:04.536Z",
    "health_catalog_version": "HC-102.0",
    "short_summary": "Separate verified Calendar writes from later month refresh failures. Expire saved feedback and show one honest retained-view notice, preserving recovery and stale-view write locks.",
    "full_health_status": "NOT_RUN",
    "notes": "Local Calendar 94/94, feedback20/20, recovery20/20 and corrections40/40 pass in each engine; H08-007 passes. Full selected Windows WebKit remains FAIL (serial U06; isolated PASS), as does its report-save flow. Full published Health/device acceptance NOT_RUN. See reports/SHINKA_CALENDAR_FEEDBACK_103.md. Active packages 099–103. No backend/model change, publication or live data action."
  },
  {
    "build_marker": "Buildmarker-104",
    "package_name": "Calendar first-grant physical read reduction",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-01T18:59:01.441Z",
    "health_catalog_version": "HC-103.0",
    "short_summary": "Reduce first Calendar read, first grant and partial recovery SDK calls using the existing admitted observations and write/readback checks.",
    "full_health_status": "NOT_RUN",
    "notes": "Matched loopback SDK 0.8.54 and 0.8.64: open 22→18, save 145→129, partial continuation 123→110. See reports/SHINKA_CALENDAR_FIRST_READS_104.md. Active packages 100–104. Hosted acceptance NOT_RUN."
  },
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
  }
];
