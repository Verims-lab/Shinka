// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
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
  },
  {
    "build_marker": "Buildmarker-150",
    "package_name": "Calendar read method type guard",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-29T21:00:00.000Z",
    "health_catalog_version": "HC-144.0",
    "short_summary": "Preserve SDK read classification while guarding symbol-valued Proxy keys and integrating both branch histories.",
    "full_health_status": "NOT_RUN",
    "notes": "Local typecheck and synthetic regression evidence only. Base44 hosted Health and device acceptance remain unverified; no publication or live data mutation."
  },
  {
    "build_marker": "Buildmarker-151",
    "package_name": "Health scope and GeoNames probe alignment",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-29T23:00:00.000Z",
    "health_catalog_version": "HC-145.0",
    "short_summary": "Align the read-only GeoNames diagnostic with the real search and retain local-only Health regressions outside the in-app plan.",
    "full_health_status": "NOT_RUN",
    "notes": "Local Health and synthetic regression evidence only; hosted Full Health and physical acceptance require separate verification. No deployment or product data mutation."
  },
  {
    "build_marker": "Buildmarker-152",
    "package_name": "Health coverage and current behavior",
    "package_type": "MAINTENANCE",
    "created_at": "2026-12-30T11:30:00.000Z",
    "health_catalog_version": "HC-146.0",
    "short_summary": "Reconcile the Health report, Welcome handoff, profile fields, first Home fallback and Calendar confirmation with executable coverage. Verify initialization readback and exact plan membership.",
    "full_health_status": "NOT_RUN",
    "notes": "Local validation recorded in SHINKA_HEALTH_ALIGNMENT_152.md. No deployment, live Health, import, schema or product change."
  }
];
