// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-143",
    "package_name": "Isolated User-state authority prototype",
    "package_type": "EXPERIMENT",
    "created_at": "2026-12-29T10:01:25.324Z",
    "health_catalog_version": "HC-138.0",
    "short_summary": "Prototype a fail-closed central User state and synthetic authorization/read-count comparison without connecting it to production.",
    "full_health_status": "NOT_RUN",
    "notes": "Only isolated in-memory simulation. User FLS and User conditional updates are not verified in hosted Base44. No schema rollout, authority cutover, historical deletion or live-data operation."
  },
  {
    "build_marker": "Buildmarker-144",
    "package_name": "Owner-bound admission reuse",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-29T16:00:49.099Z",
    "health_catalog_version": "HC-139.0",
    "short_summary": "Avoid a duplicate actor-only admission on validated owner-scoped native writes while retaining fresh owner and post-write checks.",
    "full_health_status": "NOT_RUN",
    "notes": "Synthetic end-to-end counts only; separate Calendar admission unchanged. Live performance, deployed access controls and full Health remain unverified. No database schema change."
  },
  {
    "package_type": "ASSESSMENT",
    "created_at": "2026-12-29T16:42:59.423Z",
    "short_summary": "Record measured test-operation reads and preserve deletion and legacy reset fences pending a verifiable separation.",
    "package_name": "Legacy test-operation safety assessment",
    "full_health_status": "NOT_RUN",
    "health_catalog_version": "HC-140.0",
    "notes": "No product query removed. Chromium and WebKit lifecycle tests use synthetic data only; live operation inventory, writer drain and hosted validation are not performed.",
    "build_marker": "Buildmarker-145"
  },
  {
    "build_marker": "Buildmarker-146",
    "package_name": "Bounded post-write Terms reuse",
    "full_health_status": "NOT_RUN",
    "created_at": "2026-12-29T16:59:47.940Z",
    "package_type": "TARGETED_FIX",
    "notes": "Synthetic onboarding journey Terms reads 22 to 19, total entity reads 155 to 152; hosted performance and enforcement not measured. Separate Calendar/Cycle guards and first acceptance remain unchanged.",
    "short_summary": "Reuse a verified owner and version within a single post-write confirmation sequence while retaining fresh identity and privacy checks.",
    "health_catalog_version": "HC-141.0"
  },
  {
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-29T19:15:11.116Z",
    "full_health_status": "NOT_RUN",
    "package_name": "Calendar initial-grant planning reads",
    "health_catalog_version": "HC-142.0",
    "build_marker": "Buildmarker-147",
    "notes": "Local actual-SDK loopback first grant 127 to 124 reads; add/edit unchanged at 103. Concurrent event/period changes fail closed. Hosted quota, device and platform uniqueness remain unverified.",
    "short_summary": "Remove three redundant first-grant planning reads while preserving write-boundary checks and same-receipt recovery."
  }
];
