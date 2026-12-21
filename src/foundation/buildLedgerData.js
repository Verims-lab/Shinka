// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-125",
    "package_name": "Shinka UX fixes package 2",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-17T09:18:00.000Z",
    "health_catalog_version": "HC-122.0",
    "short_summary": "Preserve Welcome declarations through authenticated Terms verification, clarify health consent, display GeoNames regional context and reuse the birth time picker in You.",
    "full_health_status": "NOT_RUN",
    "notes": "See SHINKA_UI_UX_STANDARDS.md for behavior, evidence and pending provider/browser/device acceptance. Active packages 121–125."
  },
  {
    "build_marker": "Buildmarker-126",
    "package_name": "Google sign-in and durable Welcome confirmation",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-17T17:18:00.000Z",
    "health_catalog_version": "HC-122.0",
    "short_summary": "Lock the active provider attempt and carry an expiring server-issued Welcome receipt through the verified provider return.",
    "full_health_status": "NOT_RUN",
    "notes": "See SHINKA_UI_UX_STANDARDS.md. Android provider, browser matrix and new legal acceptance on hosted data remain NOT_RUN. Active packages 122–126."
  },
  {
    "build_marker": "Buildmarker-127",
    "package_name": "Calendar mutation diagnostics and First Shinka readiness",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-18T10:16:00.000Z",
    "health_catalog_version": "HC-122.0",
    "short_summary": "Measure Calendar add and move without extra reads or writes. Verify the current approved First Shinka references without importing content.",
    "full_health_status": "NOT_RUN",
    "notes": "See reports/SHINKA_CALENDAR_TELEMETRY_CONTENT_127.md for synthetic SDK-shaped measurements and live reference evidence. Android and Full Health remain NOT_RUN. Active packages 123–127."
  },
  {
    "build_marker": "Buildmarker-128",
    "package_name": "Calendar confirmed saves and bounded receipt lookup",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-18T11:28:11.370Z",
    "health_catalog_version": "HC-123.0",
    "short_summary": "Show the confirmed start immediately after adding or moving it. Reuse the returned month, verify uncertain explicit retries without repeating writes, and combine receipt discovery for new entries.",
    "full_health_status": "NOT_RUN",
    "notes": "Local synthetic evidence and outstanding gates in reports/SHINKA_CALENDAR_SAVES_128.md. No hosted data access or publication. Active packages 124–128."
  },
  {
    "build_marker": "Buildmarker-129",
    "health_catalog_version": "HC-124.0",
    "package_name": "Welcome Terms inspection and TypeScript corrections",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-20T11:33:25.384Z",
    "short_summary": "Verify the existing server-only Welcome Terms handoff in the schema and writer inventory. Type the existing profile projection and time picker fixtures.",
    "full_health_status": "NOT_RUN",
    "notes": "Local synthetic validation only. See SHINKA_RELEASE_HEALTH_CHECK.md. No hosted data changes."
  }
];
