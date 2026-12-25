// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-134",
    "package_name": "First Shinka safe throttling recovery",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-23T14:19:12.299Z",
    "health_catalog_version": "HC-129.0",
    "short_summary": "Permit paced retry only for proven pre-write throttling and verify ambiguous first daily writes read-only.",
    "full_health_status": "NOT_RUN",
    "notes": "Production diagnostic observed 429 in DAILY_PERSISTENCE; exact SDK operation and deployed source identity unverified. Synthetic tests and hosted/device acceptance are separate."
  },
  {
    "build_marker": "Buildmarker-135",
    "package_name": "First Shinka quota pressure",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-24T08:39:43.145Z",
    "health_catalog_version": "HC-130.0",
    "short_summary": "Skip redundant hydrate only after server-proven pre-write throttling; retain read-only verification for ambiguous writes.",
    "full_health_status": "NOT_RUN",
    "notes": "Logs near reported test show lifecycle 429 and daily 503; incident request correlation and published frontend version remain unverified. Device and production acceptance pending."
  },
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
  }
];
