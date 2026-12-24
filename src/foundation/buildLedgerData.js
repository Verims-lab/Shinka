// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-132",
    "health_catalog_version": "HC-127.0",
    "package_name": "Onboarding date focus and background correction",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-23T12:01:04.181Z",
    "short_summary": "Remove the small star under the wordmark and keep the birth date focus indicator on its outer frame.",
    "full_health_status": "NOT_RUN",
    "notes": "Local browser and synthetic fixture checks only. Physical device and hosted acceptance remain separate."
  },
  {
    "build_marker": "Buildmarker-133",
    "health_catalog_version": "HC-128.0",
    "package_name": "Birth time picker simplification",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-23T12:19:15.203Z",
    "short_summary": "Use two empty time selections to clear the optional birth time and remove the separate clear control.",
    "full_health_status": "NOT_RUN",
    "notes": "Onboarding and profile picker regressions use local synthetic data. Hosted and physical-device tests remain separate."
  },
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
  }
];
