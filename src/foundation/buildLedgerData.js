// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-136",
    "package_name": "Temporary onboarding metrics",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-24T17:45:51.985Z",
    "health_catalog_version": "HC-131.0",
    "short_summary": "Opt-in, time-bounded anonymous per-function onboarding SDK and identity counters with safe 429 context.",
    "full_health_status": "NOT_RUN",
    "notes": "Local synthetic tests only. Publish, custom-header forwarding, platform-level 429s and device acceptance remain unverified. The secret expires within one hour and no user identifiers, arguments or request IDs are logged."
  },
  {
    "build_marker": "Buildmarker-137",
    "package_name": "Console-free mobile onboarding metrics",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-24T18:20:48.914Z",
    "health_catalog_version": "HC-132.0",
    "short_summary": "A phone link enables a random test-only measurement code in one tab; a bounded setting ends collection within 30 minutes.",
    "full_health_status": "NOT_RUN",
    "notes": "The random code is not an account identifier and is absent from application metric events. Other tabs sharing it or overlapping prior runs may mix. Base44 header forwarding, OAuth return and physical device acceptance remain unverified."
  },
  {
    "build_marker": "Buildmarker-138",
    "package_name": "First Shinka guarded write admission",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-24T21:22:58.172Z",
    "health_catalog_version": "HC-133.0",
    "short_summary": "Remove a duplicated admission immediately before the same guarded daily creation while preserving pre-write and post-write checks.",
    "full_health_status": "NOT_RUN",
    "notes": "Local synthetic first-insight scenario: 59 to 55 entity reads and 9 to 8 identity calls. Parallel independent clients can still create duplicate candidates; no atomic uniqueness is claimed. Hosted and device verification remain pending."
  },
  {
    "build_marker": "Buildmarker-139",
    "package_name": "Bounded first daily readback retry",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-24T21:53:44.555Z",
    "health_catalog_version": "HC-134.0",
    "short_summary": "Retry only final readback checks once after a short, provider-respecting delay without repeating daily assignment.",
    "full_health_status": "NOT_RUN",
    "notes": "Local synthetic 429, 503, long delay, account, consent and competing-row checks only. Existing independent-client duplicate risk remains; hosted and device verification are pending."
  },
  {
    "build_marker": "Buildmarker-140",
    "package_name": "First Shinka temporary fallback",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-25T11:01:41.689Z",
    "health_catalog_version": "HC-135.0",
    "short_summary": "Show an unpersisted bilingual fallback during unresolved first daily creation and switch only after five minutes and a verified read.",
    "full_health_status": "NOT_RUN",
    "notes": "The same-tab session fence stores opaque owner keys, pending state and timing only; it grants no server access or onboarding completion. Cross-tab atomic uniqueness remains unproven. Local synthetic tests only; hosted and device checks NOT_RUN."
  }
];
