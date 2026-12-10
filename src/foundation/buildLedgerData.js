// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-119",
    "package_name": "Four-phase lunar window",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-09T09:05:00.000Z",
    "health_catalog_version": "HC-118.0",
    "short_summary": "Show the current Moon phase and three future astronomical transitions in a horizontal Pattern card, without changing the Pattern read contract.",
    "full_health_status": "NOT_RUN",
    "notes": "SHINKA_LUNAR_WINDOW_119.md distinguishes executed projection checks and static geometry from pending browser/Preview checks. No Publish. Active packages 115–119."
  },
  {
    "build_marker": "Buildmarker-120",
    "package_name": "You save performance and notification visibility",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-12-09T14:57:34.577Z",
    "health_catalog_version": "HC-119.0",
    "short_summary": "Hide the notification section in You, avoid unchanged saves and reduce repeated SDK reads around verified profile and preference updates.",
    "full_health_status": "NOT_RUN",
    "notes": "See reports/SHINKA_YOU_SAVES_120.md for matched SDK timings, retained guards and verified test outcomes. Hosted acceptance remains open. Active packages 116–120."
  },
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
  }
];
