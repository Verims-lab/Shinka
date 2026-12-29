// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-140",
    "package_name": "First Shinka temporary fallback",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-25T11:01:41.689Z",
    "health_catalog_version": "HC-135.0",
    "short_summary": "Show an unpersisted bilingual fallback during unresolved first daily creation and switch only after five minutes and a verified read.",
    "full_health_status": "NOT_RUN",
    "notes": "The same-tab session fence stores opaque owner keys, pending state and timing only; it grants no server access or onboarding completion. Cross-tab atomic uniqueness remains unproven. Local synthetic tests only; hosted and device checks NOT_RUN."
  },
  {
    "build_marker": "Buildmarker-141",
    "package_name": "Calendar read-only verification and grant efficiency",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-29T09:20:35.205Z",
    "health_catalog_version": "HC-136.0",
    "short_summary": "Use at most two read-only confirmations after an uncertain calendar save and avoid one redundant grant-event read.",
    "full_health_status": "NOT_RUN",
    "notes": "No automatic write replay. PENDING is not APPLIED and remains fenced if read-only checks cannot finish it. Hosted and physical device acceptance not run."
  },
  {
    "build_marker": "Buildmarker-142",
    "package_name": "User state authority migration safety assessment",
    "package_type": "ASSESSMENT",
    "created_at": "2026-12-29T09:42:34.319Z",
    "health_catalog_version": "HC-137.0",
    "short_summary": "Document current user-state authorities and the external evidence needed before replacing them with one reliable record.",
    "full_health_status": "NOT_RUN",
    "notes": "No central authority, shadow table, production access, migration or authorization change is implemented. Single-id conditional update documentation is distinguished from unverified cross-record atomicity and unique bootstrap."
  },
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
  }
];
