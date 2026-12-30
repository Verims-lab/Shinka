// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-153",
    "package_name": "Owner checks and first daily failures",
    "package_type": "MAINTENANCE",
    "created_at": "2026-12-30T13:11:31.889Z",
    "health_catalog_version": "HC-147.0",
    "short_summary": "Patch dependency advisories, reduce duplicate journey reads and distinguish temporary First Shinka from permanent failures.",
    "full_health_status": "NOT_RUN",
    "notes": "See SHINKA_TARGETED_FIXES_153.md for synthetic costs, SDK gates and external acceptance. No schema change, live run or deployment."
  },
  {
    "build_marker": "Buildmarker-154",
    "package_name": "Owner restrictions and daily dispatch",
    "package_type": "MAINTENANCE",
    "created_at": "2026-12-30T14:41:32.000Z",
    "health_catalog_version": "HC-148.0",
    "short_summary": "Consolidate restriction checks, retire four derived tables and serialize daily dispatch on the owner profile.",
    "full_health_status": "NOT_RUN",
    "notes": "SHINKA_DB_AUDIT_FIX_154.md records the staged cutover, synthetic costs and pending hosted checks. No deployment."
  },
  {
    "build_marker": "Buildmarker-155",
    "package_name": "Recoverable daily assignment",
    "package_type": "MAINTENANCE",
    "created_at": "2026-12-30T15:44:42.147Z",
    "health_catalog_version": "HC-149.0",
    "short_summary": "Bind a neutral row to the owner and day. Resume the same assignment by conditional update and verify it independently.",
    "full_health_status": "NOT_RUN",
    "notes": "SHINKA_DAILY_RECOVERY_155.md covers interruption evidence and release dependencies. No live mutation."
  },
  {
    "build_marker": "Buildmarker-156",
    "package_name": "Final storage contract and metrics retirement",
    "package_type": "MAINTENANCE",
    "created_at": "2026-12-30T16:46:00.000Z",
    "health_catalog_version": "HC-150.0",
    "short_summary": "Remove retired instrumentation, cutover generators and old reset writers. Verify the final storage contract and remove two obsolete GeoNames keys without changing credits.",
    "full_health_status": "NOT_RUN",
    "notes": "See SHINKA_FINAL_STORAGE_156.md for production data readback, local checks and publication boundaries. Physical deletion of already inaccessible collections is not verified."
  },
  {
    "build_marker": "Buildmarker-157",
    "package_name": "Shared Health admission and retired reset evidence",
    "package_type": "MAINTENANCE",
    "created_at": "2026-12-30T17:23:00.000Z",
    "health_catalog_version": "HC-151.0",
    "short_summary": "Split saved preference and retired reset tests. Share five read-only evidence sources under one fresh admin admission and report bounded rate-limit outcomes independently.",
    "full_health_status": "NOT_RUN",
    "notes": "See SHINKA_HEALTH_READS_157.md. No change to the data model or approved content. Publication, published Full Health and Security Scan are owner actions."
  }
];