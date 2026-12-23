// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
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
  },
  {
    "build_marker": "Buildmarker-130",
    "health_catalog_version": "HC-125.0",
    "package_name": "Sign-in loading presentation",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-23T10:31:27.952Z",
    "short_summary": "Use an accessible loading indicator during provider and Terms confirmation, with explicit recovery after a timeout or error.",
    "full_health_status": "NOT_RUN",
    "notes": "TR/EN browser checks use local synthetic provider sessions. Live provider and device verification remains pending."
  },
  {
    "build_marker": "Buildmarker-131",
    "health_catalog_version": "HC-126.0",
    "package_name": "Background star readability",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-23T10:56:50.976Z",
    "short_summary": "Remove stars that cross text by applying a narrowly masked correction over the original shared artwork.",
    "full_health_status": "NOT_RUN",
    "notes": "Local synthetic screenshot and backdrop checks. Physical device and hosted verification remain separate."
  }
];
