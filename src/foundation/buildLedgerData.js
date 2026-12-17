// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [

  {
    "build_marker": "Buildmarker-121",
    "package_name": "Mobile Welcome layout",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-10T17:25:10.806Z",
    "health_catalog_version": "HC-120.0",
    "short_summary": "Match the introduction's responsive heading spacing on anonymous Welcome, separate the declarations and provider group, and left-align the existing privacy caption.",
    "full_health_status": "NOT_RUN",
    "notes": "See reports/SHINKA_ONBOARDING_WELCOME_LAYOUT_121.md for the local browser matrix, baseline comparison and hosted/device acceptance limits. Active packages 117–121."
  },
  {
    "build_marker": "Buildmarker-122",
    "package_name": "Onboarding Cycle save and recovery reads",
    "package_type": "PERFORMANCE",
    "created_at": "2026-12-10T21:02:43.058Z",
    "health_catalog_version": "HC-121.0",
    "short_summary": "Reduce same-owner Cycle save and recovery reads while preserving fresh write admission, consent and durable readback.",
    "full_health_status": "NOT_RUN",
    "notes": "Matched synthetic SDK counts, recovery scenarios, browser execution and release order are recorded in reports/SHINKA_ONBOARDING_CYCLE_READS_122.md. Hosted and physical acceptance remain open. Active packages 118–122."
  },
  {
    "build_marker": "Buildmarker-123",
    "package_name": "Foundation closure and Cycle read verification",
    "package_type": "STABILIZATION",
    "created_at": "2026-12-10T21:52:25.728Z",
    "health_catalog_version": "HC-122.0",
    "short_summary": "Align browser regressions with verified product behavior, fit narrow Pattern labels and close completed Cycle submissions before loading preferences.",
    "full_health_status": "NOT_RUN",
    "notes": "Local SDK and two-engine evidence in reports/SHINKA_FOUNDATION_CYCLE_123.md. Active packages 119–123."
  },
  {
    "build_marker": "Buildmarker-124",
    "package_name": "Shinka UX fixes package 1",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-17T08:30:00.000Z",
    "health_catalog_version": "HC-122.0",
    "short_summary": "Simplify Calendar add and move messages, remove onboarding sign-out buttons and make onboarding birth time picker-only.",
    "full_health_status": "NOT_RUN",
    "notes": "See SHINKA_UI_UX_STANDARDS.md for scope and pending runtime/device checks. Active packages 120–124."
  },
  {
    "build_marker": "Buildmarker-125",
    "package_name": "Shinka UX fixes package 2",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-17T09:18:00.000Z",
    "health_catalog_version": "HC-122.0",
    "short_summary": "Preserve Welcome declarations through authenticated Terms verification, clarify health consent, display GeoNames regional context and reuse the birth time picker in You.",
    "full_health_status": "NOT_RUN",
    "notes": "See SHINKA_UI_UX_STANDARDS.md for behavior, evidence and pending provider/browser/device acceptance. Active packages 121–125."
  }
];