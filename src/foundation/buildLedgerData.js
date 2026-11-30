// Generated active package data; update with scripts/recordBuild.mjs. Older entries remain in Git.
export default [
  {
    "build_marker": "Buildmarker-092",
    "package_name": "Calendar optional empty-state invitation and consent",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-11-27T17:33:23.399Z",
    "health_catalog_version": "HC-091.0",
    "short_summary": "Use verified empty Calendar data for an optional first-period invitation and one approved consent checkbox. Preserve explicit local checkbox intent through unchanged reads/date selection; persist only through existing save, with no repeat for GRANTED consent.",
    "full_health_status": "NOT_RUN",
    "notes": "188 cases retained, 4 updated; active 088–092. CU14/CU15/RC16 plus existing mobile Calendar matrix cover empty/no-consent/GRANTED, full history, unchanged/revised/blocked/pending/private reads, withdrawal and event uniqueness. Keep original mutation, native/backend/security/recovery/onboarding contracts and 088/087/083 protected surfaces. Shared Health changes are package/coverage metadata only. Actual results, failed attempts, unchanged performance budgets and hosted/device limits are in reports/SHINKA_CALENDAR_CONSENT_092.md. No automatic grant, skip flag, new model/storage, real receipt operation, main write, PR or Base44 publication."
  },
  {
    "build_marker": "Buildmarker-093",
    "package_name": "Calendar idempotent receipt recovery and bounded readback throttling",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-11-27T20:29:09.838Z",
    "health_catalog_version": "HC-092.0",
    "short_summary": "Complete a verified existing period through original receipt-only recovery; retain security, revision, competing-operation and two-pass read guards. Calendar raw GET429 retries honor Retry-After within a bounded request budget; uncertain writes never retry automatically.",
    "full_health_status": "NOT_RUN",
    "notes": "188 cases retained, 3 updated; active 089–093. RC17–RC24 cover persisted November 3 record/readback429/PENDING/APPLIED without duplicates, receipt fencing and rival/revision/consent denial, bounded GET-only retry and sanitized diagnostics. Native TS entry tests retain lifecycle and Terms. No schema, UI, live mutation, main write, PR or Base44 publication. Published backend/source parity NOT_VERIFIED because CLI is not logged in. Actual local results, failed attempts, performance and owner rollout prerequisites are recorded separately in reports/SHINKA_CALENDAR_READBACK_093.md."
  },
  {
    "build_marker": "Buildmarker-094",
    "package_name": "Mobile and data reliability audit",
    "package_type": "AUDIT_FIX",
    "created_at": "2026-11-29T17:30:13Z",
    "health_catalog_version": "HC-093.0",
    "short_summary": "Remove unreferenced UI templates and dependencies, defer optional UI code, narrow legal reads, protect owner updates and retained reports, and isolate cancelled Health runs. Exercise both browser engines and compare production entry bytes against the existing budgets.",
    "full_health_status": "NOT_RUN",
    "notes": "The Test audit starts from the published 093 baseline. Production Health, native acceptance, local browser results, entity coverage and source-specific availability are tracked separately in reports/SHINKA_CORE_AUDIT_094.md. Active packages 090–094."
  },
  {
    "build_marker": "Buildmarker-095",
    "package_name": "Content verification and Calendar receipt recovery",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-11-29T20:36:16Z",
    "health_catalog_version": "HC-094.0",
    "short_summary": "Report approved content conflicts by source key and field. Preserve Calendar intent, native IDs and independent readback when a revision is revisited.",
    "full_health_status": "NOT_RUN",
    "notes": "The published 094 result and the targeted hosted checks are recorded separately in reports/SHINKA_CONTENT_CALENDAR_095.md. Active packages 091–095."
  },
  {
    "build_marker": "Buildmarker-096",
    "package_name": "Approved content spelling and Calendar continuation",
    "package_type": "TARGETED_FIX",
    "created_at": "2026-11-30T07:24:03Z",
    "health_catalog_version": "HC-095.0",
    "short_summary": "Apply the product-approved SHF-002 Turkish spelling with independently verified workbook and effective source receipts. Avoid repeating a just-verified Calendar status read before explicit continuation.",
    "full_health_status": "NOT_RUN",
    "notes": "Published 095 observations and Test follow-up in reports/SHINKA_HOSTED_FOLLOWUP_096.md. Keep original native IDs and immutable action recovery. Active packages 092–096."
  }
];
