// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [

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
  },
  {
    "build_marker": "Buildmarker-148",
    "package_name": "Onboarding and First Shinka quota reads",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-29T20:01:00.000Z",
    "health_catalog_version": "HC-142.0",
    "short_summary": "Reuse verified initialization results and use exact-ID reads without changing consent, deletion, or Calendar write gates.",
    "full_health_status": "NOT_RUN",
    "notes": "Matched local synthetic quota reads 152 to 128; get 0 to 19. Live rolling-minute quota and combined first Calendar save remain unverified. Existing per-package content gate awaits 148 approval. No schema change or publication."
  },
  {
    "build_marker": "Buildmarker-149",
    "package_name": "Calendar first-consent quota reads",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-29T20:16:35.000Z",
    "health_catalog_version": "HC-143.0",
    "short_summary": "Keep fresh Calendar identity/admission and receipt verification while shifting exact User reads to get and merging first-receipt verification.",
    "full_health_status": "NOT_RUN",
    "notes": "Fixed-clock combined quota reads 256 to 241 (151 above target); first consent save 112 to 99. Existing 260 pairs and domain schemas unchanged. No publication or live combined quota claim."
  }
];