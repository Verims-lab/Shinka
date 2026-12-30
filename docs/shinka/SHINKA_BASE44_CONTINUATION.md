# Shinka — Base44 continuation

**Document:** SHINKA_BASE44_CONTINUATION.md
**Status:** ACTIVE — repository contract with historical evidence and open hosted acceptance
**Current BuildMarker:** Buildmarker-155
**Last Updated:** 2026-12-30
**Authoritative Source References:** User's Base44 architecture replacement instruction and explicit “Hayır, hiçbir SQL kurulumu veya veri aktarımı yapılmadı” reply; canonical product sources and OD-012; official Base44 references below.
**Purpose:** Current implementation, accepted failure behavior, evidence and deployment handoff.
**Scope:** Repository handoff and historical deployment evidence. Owner-controlled release.

## Current handoff

**155 release runbook · owner controlled · HOLD before publication (2026-12-30).** [Hosted pre-publication receipt](reports/SHINKA_DAILY_RECOVERY_155.md#base44-ön-kontrolü). The published checkpoint is 153 (`e1316d4`), not the synced 155 (`a65ef71`). The shared production inventory was already at 25 definitions including User when inspected. This is a partial cutover, not a clean 154 source or a verified contraction. The six legacy schemas are inaccessible; neither zero rows nor deletion follows. The current credit row still exposes both legacy keys despite their absence from the schema. No schema or product record was changed during the check.

**Resume from the mixed state, not a fresh 153/154 expansion.** Keep both generations from writing, including preview, scheduled and administrative writers. Require operator evidence of stopped ingress and drained calls and retries. The visible private snapshot is not a backup of hidden records. Obtain a privileged storage inventory and restorable copy of the six sources, especially the two old restriction journals and their references, from the platform. Reconcile any rows with their original semantics before switching authority. Do not recreate entities just to test absence, or infer that 153 can still admit an owner. Recheck the protected snapshot after the freeze and qualify the 155 writer in an isolated environment as below. Resolve any necessary compatibility access under that freeze. Neither editor readiness nor publishing alone resolves missing source evidence.

**Owner publish only after these gates.** Publish the matching 155 functions/shared graph and frontend together. An admin with current Terms must obtain the five readiness results and confirm the strategy. Repeat the applicable checks before the scoped quota cleanup. Legacy key filter probes returned 400: the reviewed quota bridge may be needed for its guarded predicate. Never replace it with a broader write. Verify the original counter, no stale claims, no hidden sources, the 25 final definitions and direct policies independently. Do not run the 154 claim cleanup on absent keys. No Full Health or Security Scan by the migration operator.

**Original 155 release procedure.** See the [daily recovery tests and costs](reports/SHINKA_DAILY_RECOVERY_155.md) and [154 inventory](reports/SHINKA_DB_AUDIT_FIX_154.md). Git does not describe which schema is deployed. A Preview or branch name does not isolate a database. Stop at the first unverified step.

### 1. Establish the source and preserve rollback

Confirm Shinka app `6ad5190f4845d4e3af03b420`, selected data environment, owner/admin sign-in, OAuth callbacks, legal configuration, disabled scheduler and an independently restorable private backup. Export full schema definitions, RLS and field inventory, owner keys, restrictions and recovery records, quota state and existing assignment IDs with their immutable references. Never commit exports or credentials. Repeat after freezing writes. Block old clients and stop all publishers including scheduled and administrative paths. Obtain evidence that earlier calls and retries have drained. A timer, missing daily row or zero visible workers on one client cannot establish this. Do not mix 154 create with 155 assignment.

| Independently verified source | Git baseline for generation | Expansion | Final |
|---|---|---|---|
| Complete 153 inventory including six retiring entities and old quota properties | `e1316d4f2896b39848926159f8869ccb177eb4e7` | 31 definitions, preserve six and quota fields, add OwnerRestriction | 25 |
| Complete 154 inventory, including `daily_claims` and no retired entities | `413bdb3eb9aa81aaa980c783d03f559798b1b17a` or identical entity tree such as `1236765` | 25 definitions, preserve `daily_claims` | 25 |

Counts include the native User extension. A partially applied 154 expansion, different RLS, missing field, new entity, different inventory or unexpected activity requires a separately reconciled snapshot. Never take a union by guessing or use the narrower source against it. The 154 path never reinstates the retired entities.

### 2. Prepare and qualify off production

Generate new directories from the reviewed 155 source. Set `base` to the verified full commit above and `out` to a new private, absolute directory outside the checkout. These commands only prepare and test files.

```sh
node scripts/verifyDailyCompatibilityStage.mjs
node scripts/prepareSchemaStage.mjs "$out-expand" "$base" expand
node scripts/prepareSchemaStage.mjs "$out-final" "$base" final
```

Compare all files, hashes, patch, environment and RLS. Each patch is relative to its declared Git baseline. Compare the full expansion directly with the full final snapshot to review contraction. The [entity CLI](https://docs.base44.com/developers/references/cli/commands/entities-push) synchronizes the complete set. Omission can remove remote schema access while data remains. Never deploy functions from a schema-only directory. Both stages retain all six logical daily fields, add private `daily_slots` and `slot_key` and relax the physical daily required list for allocation only. Confirm all four direct CRUD operations remain denied.

Before touching production, exercise the exact expanded definitions and functions in a separately verified disposable environment with synthetic data. Require two independent clients, an interrupted binding, late fill and relaunch. Verify that absent fields match `null`, returned IDs and hashes survive projection, one plain-ID conditional update wins, the other updates zero rows, and `$set` of all six fields with `$unset` of `slot_key` is one operation. Verify negative RLS and an owner/day scan of **all** rows including empty allocations. Confirm that no profile DTO or log exposes either secret. Verify conditional removal of only a never-published blank. No local SDK transport test proves these hosted properties. Failure blocks production expansion.

### 3. Expand, inspect and switch

1. With the old writers drained and the source rechecked, apply only the reviewed expansion. Export independently and compare again. Run `check-storage.ts` and `check-daily.ts` from the expansion twice, in separate privileged [CLI exec](https://docs.base44.com/developers/references/cli/commands/exec) sessions. Specify the exact app and data environment on every call. Check owner, access controls and independent inventory separately. The scripts use the injected client and return no authorization to publish.
2. The bounded gate is for the recorded cutover inventory only. It requires two unique profile and preference owners, three assigned dailies, two Terms rows, 6/240/260 content rows, 112 Moon rows, an admin, one valid quota counter and no new restrictions or privacy receipts. The 153 path additionally requires zero rows in **each** retiring entity. No data is copied from an empty source. Any legacy deletion, withdrawal, tombstone, unfinished operation, cache or changed count blocks this path. Preserve it and reconcile its authority before a revised migration. Never clear records to pass.
3. Require `EMPTY_SOURCES_RECONFIRMED` or the single reviewed quota exception `REVIEW_QUOTA_METADATA` on the old inventory. Require `DAILY_CHECKED` or, for 154, `REVIEW_MATCHED_CLAIMS`. Each old claimed day must have exactly one verified same-owner assignment with consistent instant, local date and category/pair. Keep the assignment unchanged. A claim alone lacks a physical ID and cannot become a 155 binding. A missing match, bad key, duplicate, active new binding or drift blocks the old-release transition. Preserve evidence and drain and reconcile the old writer from authoritative records before proceeding. Never clear it by age, rerun the old create, fabricate an assignment or backfill a guessed draw.
4. While writes remain stopped, the owner merges and publishes the matching backend and client together. Include all 14 function entries and shared code. Confirm Buildmarker-155, HC-149.0, `native-continuation/5`, `BOUND_DAILY_SLOT_CAS` and the five existing operational read probes with `readiness.ts`. Verify owner login, access restrictions, references, feature flags and version identity. A successful sample read cannot establish mutation safety. Re-run both expansion checks after publication before any removal.

### 4. Remove only after publication and independently confirm absence

| Scope | What can be removed | Order and required evidence |
|---|---|---|
| From 153 | `GeoNamesDailyQuota.quota_date` and `.count` | Only on reviewed legacy metadata use expansion `cleanup-quota.ts`. Its conditional unset preserves the same ID, scope, revision, window and credit buckets. |
| From 154 | `UserProfile.daily_claims` | Only on `REVIEW_MATCHED_CLAIMS` use expansion `cleanup-claims.ts`. It rechecks inventory and all matches, then unsets only the unchanged old field by ID, owner, account state, original claim and absent new slots. Never write `daily_slots` from dates. |
| From 153 | `AdminTestOperation`, `UserPrivacyRequest`, `UserCyclePhaseDay`, `UserCyclePrediction`, `UserPatternSummary`, `CyclePhaseLookup` | Prove all six empty twice before contraction. Keep `OwnerRestriction` as the shared authority. No derived cache, history copy or scheduled cleanup is needed. |
| Both | No other product records, fields or tables | Preserve User, profiles, preferences, daily records, permissions, Calendar receipts, health data, historical evidence and the credit counter. `slot_key` is unset per successful assignment, never dropped from the schema. |

1. Each cleanup is a privileged **write**, never part of checking or generating a package. A conflict, partial execution, lost reply or changed inventory stops further writes. Re-read independently before resuming. An already absent field causes zero writes. Compare all protected IDs, values, counts and references with the private backup. Before hiding fields, require `EMPTY_SOURCES_RECONFIRMED` and `DAILY_CHECKED` in two fresh expansion runs plus an independent privileged export showing no old field keys, including null-valued keys. Do not accept a filtered projection alone.
2. Only now apply the complete final 25 definitions. Re-export from the target into a **separate** directory of full per-entity JSON objects named `*.jsonc`. Run `node scripts/verifySchemaExport.mjs "$independent_export"` and compare policy and field inventory independently in another authorized session. Re-run final `check-storage.ts` and `check-daily.ts` before reopening. They never query inaccessible retired schemas. A local manifest, SDK error, missing projection or a definition match cannot certify physical deletion.
3. Obtain storage-level absence evidence for all six names and the obsolete fields from an independent privileged inventory or platform confirmation. Record separate statuses for source emptiness, exported schema absence and physical deletion. If the platform cannot attest physical deletion, keep that status **UNVERIFIED**. Never recreate an entity to test absence. Keep unexplained residual data blocked for owner review.
4. Before releasing traffic verify the actual published build and functions, admin and normal owner access, current Terms and health withdrawal, read-only status, assignment by independent readback and the owner-run Full Health and Security Scan. Retain hosted and physical-device evidence separately. Restore writes only after the applicable checks pass. Keep the scheduler disabled.

### 5. Rollback boundaries

Before new writes and cleanup, restore old code against its matching preserved inventory under the freeze. After any 155 binding, assignment, new restriction, unset or contraction, keep writers stopped. Preserve the post-failure snapshot and compare by ID with the backup. Restore reviewed schema access before data reconciliation if necessary. Recover missing metadata only from verified private evidence, preserving live credits, new restrictions and daily IDs. A 154 writer cannot see 155 bindings. Prefer a forward repair. A downgrade requires a verified compatible authority for every new binding and restriction and a fresh no-in-flight proof. Never re-enable competing generations, bulk overwrite newer records or replay daily creation.

> Numbered package entries below preserve the decisions and evidence of each build. Later approved changes take precedence for the affected behavior.

## 108 — Owner publication and acceptance

No schema delta, content import, recovery-receipt cleanup or account operation. After reviewing the Test delivery, the owner merges into main, verifies the complete schema inventory, syncs the paired native/shared graph (including the HC-107.0 and content-policy metadata) and publishes the matching frontend. Retain the 076/075 legal contract and check the active public Terms policy version before test-account acceptance. Verify published build/readback, then run owner Full Health and Security Scan, followed by physical iOS/Android checks. [Ordered acceptance steps and blockers](reports/SHINKA_RELEASE_READINESS_108.md).

## 094 — Operator sequence

094 has no schema delta. Confirm the matching entity inventory, synchronize the complete backend function/shared graph and verify the Calendar version, then publish the matching frontend. Check version and owner-scoped reads on the published build. Preserve receipts and existing consent if rolling both layers back to 093. [094 audit and execution](reports/SHINKA_CORE_AUDIT_094.md).

## 090 — Separate safe backend follow-up

No native operation, service, schema or data-model change. AydanTest delivery is not publication. If the device still reports pending state, an authorized operator needs the deployed build, read-only original-action receipt status, safe stage/request ID and matching revision/result evidence. Do not infer APPLIED from a date, reset/delete receipts or retry under a new ID. No hosted Full Health, live mutation, main modification or publication is authorized. [090](reports/SHINKA_CALENDAR_RECOVERY_090.md)

## 089 — Calendar frontend package

No backend operation, schema, consent or data migration is required. Deliver only AydanTest. Later owner sync/publication and physical acceptance remain separate. For a hosted unconfirmed warning, inspect the current deployed build, original safe action/error identifiers and owner-scoped receipt status through the existing authorized workflow; a visible date is not APPLIED proof. Do not clear/reset receipts or repeat a write under a new ID. No live inspection, publication or production mutation is performed here. [089](reports/SHINKA_CALENDAR_SIMPLIFICATION_089.md)

## 087 — Profile position frontend package

No schema, backend, OAuth, import, account or user-progress change is required. Deliver only the frontend/component, tests and governance to AydanTest. The owner controls later Base44 synchronization/publication and physical-device acceptance; none is performed here. [087](reports/SHINKA_PROFILE_POSITION_087.md)

## 086 — Home frontend package

This Home-only presentation package needs no schema, content import, account operation or backend rollout. Background and the 083 navigation implementation remain unchanged. Git delivery is only AydanTest; the owner controls later Base44 synchronization/publication and physical acceptance. [086](reports/SHINKA_HOME_REFINEMENT_086.md)

## 085 — Frontend-only Test Tools simulation

The new admin route needs no schema, seed, user reset, backend test switch or OAuth configuration. All fictional IO is in memory behind the existing real admin/Terms gate. Git delivery is only AydanTest. Base44 synchronization/publication and hosted/device/provider acceptance remain separate owner actions; this package performs none. Preserve 084 deletion recovery and all earlier production acceptance prerequisites. [085](reports/SHINKA_ONBOARDING_TEST_MODE_085.md)

## 074 — Legal acceptance release prerequisite

This delivery adds UserTermsAcceptance (29 physical schemas) and termsAcceptance, with matching session/shared/native/internal entries and frontend. Owner release must review the complete inventory, sync the new closed schema and full matching code graph, and configure the legally approved SHINKA_TERMS_VERSION. It is intentionally unavailable without that decision. No entity push, CLI deploy, live acceptance write or publication is performed. Preserve public owner privacy/erasure access and the separate optional health model. [074 contract, source review and execution](reports/SHINKA_ONBOARDING_TERMS_074.md).

## 064 — Admin reset retirement and selected-user removal (2026-11-11)

Admin reset is no longer a supported operation. Do not follow historical preparation instructions below to create RESET_ACTIVE rows. Existing receipt lookup/status and owner-only normal-step completion remain for the two observed active resets; admin resume is closed. Do not clear/reset/reclassify the rows or bypass TEST_TARGET_BUSY to delete a target. Other unfinished legacy states need explicit integrity review, not an automatic transition.

Publication needs no schema push/import. Owner merges Test, syncs matching shared code and native entries, then publishes the frontend. internalHealth nativeReadiness expects native-continuation/3 / LEGACY_PROGRESS_ONLY after this release. Existing deployed button can remain visible until publication. The two requested removals remain blocked until their existing receipts are legitimately completed; no live Full Health/scan or new maintenance operation is part of this delivery.

[064 delivery and execution](reports/SHINKA_ADMIN_RESET_RETIREMENT_064.md).


## 059 — Matching Pattern publication

Owner sync/publish must include `pattern` and matching shared calculation/operation code, then the frontend response validator and LunarTimeline. Old/new DTOs are intentionally incompatible; do not publish one side in isolation. No schema push, content import, cleanup, notification/workflow activation or live Health belongs to this delivery. Existing 058 Moon/quota and 045/051 maintenance receipts remain unchanged. Physical APK version/inset verification and missing category copy/illustrations remain open. [059 handoff](reports/SHINKA_PATTERN_NAVIGATION_059.md).


## 058 — Narrow core closure (2026-11-01)

The supplied 057/HC-056.0 FULL run is also present in the official current Health export (159 PASS / 0 FAIL / 1 BLOCKED). No agent Full Health/scan ran. The monthly Moon tail was completed through the existing admin function surface and independent dry-run/full export; 045 final daily schema was observed live, with no repeat cleanup. Current Health history has 15 rows: 051's original five plus ten later reports, not a failed retention operation. The 49 historical file candidates remain unreferenced by these 15; zero files were erased. Original private manifest is preserved and a 0600 updated support attachment protects all current references. Owner sessions, native platform proof and dependency security remain separate. [One closure ledger and actionable handoff](reports/SHINKA_CORE_CLOSURE_058.md).


058 also prepared the absent GeoNames singleton once after explicit owner-confirmed old-writer drain. One native ID/revision0/saturated current-hour bucket is verified in full exports before/after the backend startup refusal. Earliest bootstrap expiry: **2026-11-02 19:00 UTC / 22:00 Türkiye**; provider and hosted conditional-update acceptance remain open. Never repeat bootstrap or reset this counter. [Exact current receipt](reports/core-closure-058/quota-hosted.json).

## 055 — Read-only GeoNames observation and owner handoff

On 2026-11-01 the named app's existing web session showed GeoNamesDailyQuota schema with no records, Main editor's 053 quota implementation and 054 sync, and published frontend Buildmarker-054. Publish menu said last published two days ago; no publish was executed. One editor Test Function search returned HTTP503 / GEONAMES_NETWORK_ERROR / FETCH / UNKNOWN. The response exposed no request ID/duration. Empty quota setup and its local exception misclassification are proven; provider/secret availability and exact published backend hash are not.

055 changes no schema. Owner merges/syncs the complete onboarding/you/shared graph plus frontend through the existing flow. Counter preparation remains a separate operator step using the [053 runbook](reports/SHINKA_GEONAMES_QUOTA_053.md#owner-publication--counter-activation): verify full schema and current absence, drain old writers, generate the conservative single APP_CREDITS_V1 row, create once/read back, preserve its startup reservation until the window expires. Never reset a valid counter to zero or create from runtime requests. Then a small explicit search and selected-ID resolution must pass before live birthplace closure. This package did not prepare/reset any row, run live Health/scan, delete/reset users, clean DB or publish. [055 receipt](reports/SHINKA_ONBOARDING_FIX_055.md).


## 053 — Shared GeoNames credits and endpoint classification (2026-10-30)

Continue native Base44 only. Editor read confirmed the named Shinka app/Main GitHub connection and the old quota algorithm; published runtime equality is not inferred. Stage all 28 physical schemas, then the matching entry/shared graph and frontend. Quota bootstrap is a separate one-operator preparation after old writers drain; no request-time singleton create, no secret/system-identity workaround. No live preparation or provider request occurred. [Exact publication and conservative bootstrap steps](reports/SHINKA_GEONAMES_QUOTA_053.md#owner-publication--counter-activation).


## 051 continuation — verified maintenance and measured performance

The owner accepts published 051 / HC-050.0 functional and Full Health evidence (159 PASS, zero FAIL/BLOCKED). Preserve that acceptance and historical failures. This continuation retains Buildmarker-051 and active packages 047–051; HC-050.1 identifies changed assertions without creating a new product package. Live Full Health/Security scan and main/publish were not run. Detailed dated receipts and separate hosted/local limits: [051 continuation](reports/SHINKA_CORE_RELIABILITY_051.md#051-continuation).

The existing app/prod web session, native admin/ACTIVE, 051 frontend and current maintenance entry behavior were verified; full deployed source hash equality was not independently established. CLI login was not requested. Daily cleanup is fully verified (18 clean/0 pending); final 27-schema artifact is prepared locally only. Retention uses the owner-confirmed stopped writers and no open recovery IDs, not an inferred distributed lock. Private live-upload files are absent from editor media-library search; the official platform route is Customer Care, with a private local manifest preserving the five retained references. No guessed deletion endpoint or support message is used.

Owner release remains schema inventory/diff review → matching native entry/shared functions → frontend sync/publish, including calendar and internalHealth/HC-050.1. Re-measure Calendar on that published build; the live before/after in this continuation is maintenance-only on 051/HC-050.0. Notifications/scheduler remain disabled; no SQL or new service.

## 051 — initial delivery (historical evidence retained)

051 maintenance uses the existing authenticated Base44 Test Function surface: internalHealth {action:dailyReferenceMigration,request:{action:dryRun|applyBatch|verify,...}}. Fresh reviewed digests and ≤25 literal IDs; verify all pages and preserve assignment/link fingerprints. MIGRATION_TARGET_BUSY is a real lifecycle blocker, not permission to cancel/reset/delete its owner. Keep optional compatibility schema until every row verifies. The new Test-only healthRetention dispatch follows dryRun → reviewed applyBatch → verify with protected_run_ids and explicit writers_drained:true. Pause/drain Health writers first, retain all pending recovery run IDs, and resume via re-dryRun of the same selected IDs. It deletes only eligible InternalHealthRun rows; private files remain inventoried but untouched pending a verified platform method. Publish shared/module/entry/frontend together through the owner workflow before invoking new actions.

Current 051 hosted facts supersede historical 045/048/049 pending counts below: authorized web cleanup ran, 12 rows verified clean and six lifecycle-blocked; final verify is false. New healthRetention dryRun is unavailable on published 050 (400 INVALID_INTERNAL_ACTION, safe request receipt stored). 051 also fixes the terminal deleted-owner exception; publish complete shared/entry/frontend graph before retry. Active deletion jobs remain separate resume/investigation prerequisites, never silently cancelled by migration. No final schema push until all pages verify clean.

## 049 — Web maintenance handoff supersedes CLI-only cleanup

Current web observation: correct Shinka app, published frontend Buildmarker-048 / HC-047.0 and current native admin verified through applicationSession. Base44 Code → internalHealth/entry.ts → Test Function exists; the read-only dailyReferenceMigration/dryRun request returned INVALID_INTERNAL_ACTION (400, OPERATION), proving the deployed dispatcher lacks this action. No code was edited or published there. No arbitrary server-script executor was exposed in that function test dialog; its input is JSON for the already deployed function.

Owner merges Test and waits for full GitHub sync of applicationSession, onboarding, dailyMessage, internalHealth and all shared dependencies, then publishes matching 049 frontend. No schema push/import/secret setup or notification activation. After publication, verify the target app and current data environment in the web UI, compare the compatible code/schema, drain old writers, then resume the already-authorized cleanup through the existing Test Function and the closed request examples in reports/SHINKA_LOADING_CLEANUP_049.md. The published domain uses the existing shared app; Test/Preview is not an isolated DB. This run did not independently establish a web data-env selector or complete deployed graph/drain proof, and made no maintenance write. Final physical schema remains unchanged until full cleanup evidence.

## 048 — Current theme delivery; 045 hosted cleanup deferred

Base44 remains the only product data authority. The current manual theme contract is documented in UI_UX and architecture. After two CLI `whoami` attempts required login, the owner explicitly requested local theme delivery while live cleanup waits. No app/admin/published-source/drain verification or row inventory was obtained; no hosted mutation occurred. Preserve the optional four-field compatibility schema and current generator/inspector/D23 contract. `prepareSchemaStage final` remains only a conditional candidate, not the checked-in final phase. Actual cleanup is **0 inspected / 0 cleaned / unknown remaining; full verify NOT_RUN**. Next authorized continuation starts with usable CLI access and full read-only prerequisites, then all-page dryRun, reviewed sequential ≤25-ID batches and complete assignment/link-preserving verify. Owner still owns main/sync/publish and any eventual final schema deployment. [045 actual continuation](reports/SHINKA_ID_MODEL_045.md) · [048 report](reports/SHINKA_THEME_CLEANUP_048.md).

## 045 — ID-content rollout (historical preparation)

Test now contains the publishable 045 compatibility schema: four legacy daily text fields are optional, with no defaults, while all new writes remain assignment-only and reads use current MessagePair. No intermediate commit/schema creation is left to the owner. Main's later 046 section backgrounds and HC-045.0 remain intact; this continuation creates no new package or catalog version. Merge this Test tree through the existing owner flow; verify all 27 schemas, then the complete native entry/shared graph, then matching frontend publication. Keep scheduler disabled. No live cleanup/Health/publish occurred.

`prepareSchemaStage.mjs` now defaults to `current`, copying the complete checked-in compatibility schema; `daily-compat` is an identical alias. `final` remains an explicit **post-cleanup candidate**, never proof of cleanup. The inspector reports `OPTIONAL_LEGACY_FIELDS_CLEANUP_PENDING` and `cleanupVerified:false`. Drain older writers after compatible publication, then run reviewed dryRun/applyBatch/verify across every page. Retain optional fields until hosted absence and unchanged assignment IDs are confirmed. [Short owner runbook and commands](reports/SHINKA_ID_MODEL_045.md#offline-legacy-cleanup-and-publish-sequence).

Installed SDK loopback verifies ID `$in`, positional field projection and updateMany `{query,data:{$unset:…}}` wire format. Official [entity methods](https://docs.base44.com/developers/references/sdk/docs/type-aliases/entities) document `$unset`; [schemas](https://docs.base44.com/developers/backend/resources/entities/entity-schemas) document native IDs and no UNIQUE. This is API-contract evidence, not hosted cleanup/readback proof. All live changes and post-publish acceptance remain owner-owned.


## 040 — publish before authorized cleanup

Test branch is source control, not a separate data environment. No schema or reference-data migration is required. Owner merges reviewed Test to main through the existing GitHub flow, waits for Base44 “Synced commits from GitHub”, inspects all matching shared/native code (including adminTestTools, applicationSession and HC plan), then publishes matching frontend. Do not deploy a local partial graph or push entities to solve this task. Marker/HC alone is not source matching; compare the exported deployed graph against tested-source hashes.

After matching publication and current protected admin/session verification: paginated initial native User + operation inventory → freeze explicit targets excluding protected ID → one real preview/execute/status/resume/readback → compare protected identity/role/profile/consent/cycle/daily data → sequential remaining targets. Resume old unique receipts; diagnose conflicts without bulk cleanup. Newly created accounts are not automatically included. Check final full active inventory and each target's manifest/pending jobs; preserve retention history and shared content. Owner publication is a prerequisite, not a second deletion-consent request. [040 report and live NOT_RUN/PENDING status](reports/SHINKA_TEST_DELETION_STABILIZATION_040.md).

## Historical delivery — 039 core quality audit

No entity/schema/secret/reference-data change. Through the owner's normal Test→main/Base44 sync, deploy matching native entries and the full shared graph (including `domainReadPage`, `domainAccess`, `healthPlan`/HC version and `applicationSession`) before the matching frontend. Keep all 036–038 Calendar/Pattern/onboarding code aligned. No agent schema/function push, hosted Health, provider probe, mutation/import, scheduler or native build in this task.

Owner acceptance: uncertain You preference save → failed Check → same saved-result check/retry; Home access loss/logout/reopen; same-day Home and existing Calendar/Pattern recovery; published HC-039.0 save/list/open. Use the original partial ON-05 account for normal saveCycle/readback acceptance; do not reset it to erase evidence. Original First Shinka error/published-source match and physical Android/iOS remain unverified. [039 delivery and exact limitations](reports/SHINKA_CORE_QUALITY_MILESTONE_039.md).

## 038 — owner rollout and remaining hosted acceptance

No entity migration. Owner syncs the complete matching shared graph and native entries, especially `calendar`, `pattern`, `applicationSession` and `internalHealth`, before frontend assets. Lunar response and Calendar recovery projection must deploy with their matching frontend. Do not mix 037 frontend with 038 lunar response. Agent delivers Test only; owner handles main merge/publish. No schema/function push, live mutation/import/Health/scan or notification/scheduler call in this package. Existing 12 backend findings stay OPEN / USER-DEFERRED. Hosted Calendar incident, original First Shinka/ON-05 and physical Android/iOS acceptance remain open. [Four-item report and in-app checks](reports/SHINKA_CALENDAR_PATTERN_038.md).

## Historical delivery — 035 onboarding audit

Sync the changed onboarding handler/shared persistence, GeoNames search/diagnostic modules and matching frontend together through the owner’s normal Test→main/Base44 workflow. No schema, secret, dependency or notification activation change. Old list actions/selector modules are retired; A/P ID re-resolution remains server-owned. No agent-run live Health/provider probe/user operation is authorized. Post-publish owner acceptance covers OAuth/callback/reopen, ON-04 A/P search/save/readback, ON-05 back/partial retry/Skip, preparation/Home reuse and current Full Health save/list/open. Physical devices remain separate. [035 audit, execution and evidence](reports/SHINKA_ONBOARDING_AUDIT_035.md).

## 034 — local verification complete; owner publication and hosted acceptance pending

Resumed from clean Test 1f061ec with current main 041b40b; zod 4.6.7/resolvers 5.9.2 package/lock are unchanged. Clean install/tree/runtime peers/audit and mandatory local gates pass. Chromium/WebKit each 649/649, required 17 IDs unique PASS, Node 9/9; local Health retains 13 hosted-prerequisite BLOCKED cases. Existing Test / draft PR #36 and 034 / HC-034.0 continue, no new package. Original blockers/failures are retained. [034 results and evidence](reports/SHINKA_STABILIZATION_034.md).

Official integration documentation confirms 100/500/50 character limits, optional action/link and Home default. User-relayed Dmytro / Base44 Support confirms field names and possible silent field discard on success. Full wire types/requiredness/nullability/Unicode counting, native User mapping, concrete acceptance/error/no-device JSON, secure workflow secret/header transport, eligibility, idempotency and logout/account rebinding remain open. Provider UNKNOWN, actual entry enabled:false; H14-901/H16-901 stay open.

Owner actions: merge/sync/publish matching backend/shared/frontend, then current 034 in-app Full Health save/list/open and session/admin/Retry/OAuth/device checks. The two existing deletion targets were previously PARTIAL; current lookup and same-operation continuation remain owner actions. This local work performs no live operation or publication. Twelve backend findings remain OPEN / USER-DEFERRED.

## 033 — local secret preparation, hosted binding still closed

The new owner-approved shared secret supersedes any keyless/admin-session-only requirement for automatic scheduling. Support recommends carrying an app secret; its safe workflow reference/transport example is still missing. Preserve manual current-native-admin admission. The prepared verifier and trusted handler callback are local only: the actual entry contains no secrets.get, no guessed header and no machine binding; enabled:false remains.

Proposed app secret name: SHINKA_NOTIFICATION_SCHEDULER_SECRET, dedicated to this operation; do not reuse SHINKA_WRITE_MODE, GeoNames or admin-preview keys. Owner-only registration, environment-aware publish, binding verification and rotation steps are in [033 delivery](reports/SHINKA_SCHEDULER_AUTHORIZATION_033.md). Official docs describe request-time secrets, immediate deployed-backend updates and possible old values in an editor-published app until Publish. This is not proof of this app’s hosted behavior or cancellation of in-flight requests. No live work is performed; existing 032 native setup remains independent.

## 032 — native setup preparation, sending still closed

Current source is based on owner-merged PR #33 (0a8b1e8; same tree as b4b654f). No product/backend/schema/dependency behavior changes. Publish preparation must carry matching marker/catalog/content-policy metadata; no content import or credential file belongs in the repo. Agent delivery is Test only. The owner can prepare native accounts/configuration/builds before the pending provider/workflow answer, but native credentials do not activate the closed entry. This supersedes any earlier ordering that made independent setup wait on the two code bindings.

[032 native readiness](reports/SHINKA_NATIVE_NOTIFICATION_READINESS_032.md) contains current official sources, observed settings, unknown identifiers/credentials and two-stage device instructions. Firebase's only role is Base44 Android push configuration; keep default Base44 identity/data. No workflow, live push/Health/scan/user mutation, key/account/project creation, native build or store upload is executed here. Main merge/publish and later controlled device work remain owner-owned. H14-901/H16-901 and existing 12 deferred findings stay open.

## 031 — local backend performance continuation

031 changes only notification read scheduling and same-phase daily admission reuse; no product/schema/SDK/provider contract change. Source starts from owner-merged b61228e; preserve all prior 029/030 setup and platform evidence below. Caller guard runs after request body IO and before BUSY/provider construction. Actual entry remains enabled:false, current admin DISABLED/processed:0. No workflow, real push, live Health/scan/import, credential or user operation. The owner still owns merge/publish and later platform/device acceptance. [031 report and matched SDK counts](reports/SHINKA_NOTIFICATION_PERFORMANCE_031.md).

## 030 — corrected notification platform continuation

**033 scope amendment:** the following 030 description remains the manual/unbound-entry baseline; its keyless/session-only assumption is superseded for the prepared scheduler machine path by §033. General admin guards are unchanged.

On 2026-10-22 the owner relayed Base44 support: workflow auth.me identity, creator downgrade/deletion behavior, signed headers/run-ID verification and workflow-only access are undocumented. The earlier Base44 AI “creator admin” statement is therefore unverified, not an authoritative contract and not proof of non-support. Beta Workflow Run APIs are management/observation, not caller authentication. No secure workflow credential transport/storage contract was supplied; secrets.get alone would not establish it. No guessed header, URL/body secret or custom signature service is introduced.

Manual native-admin starts are now expressly acceptable. The common backend guard checks authentication then fresh native role/lifecycle and the same principal. Missing/error identity never becomes system. The real entry remains enabled:false: admin receives DISABLED, others 401/403, zero job/provider IO. Enabling a workflow still requires a verified supported caller contract. Service-role access is only post-auth privileged transport, not identity proof.

Frontend and notification entry retain SDK 0.8.57, Vite plugin 1.0.47 and the existing lockfile (other native entries retain 0.8.54). Installed SDK exposes a dynamic Core proxy rather than a named push type. The user-relayed platform input is implemented narrowly: user_id/title/content required, 100/500 limits, optional nullable action_label/action_url with label limit 50. It is not live verified. Unknown output and exceptions do not establish SENT or retry safety. Native User.id mapping, accepted/queued/delivered distinction, error/no-device semantics, eligibility/token lifecycle and provider idempotency remain open. CAP-13/17 are PARTIALLY_VERIFIED from documentation/local evidence only.

Use one Workflows path; historical 029 read-only list was empty, not freshly queried in 030. No workflow created/run/activated, no function.jsonc automation or call chain. Existing 25-row/20-second between-owner budget and checkpoints are retained; real latency/capacity must be measured before activation under the platform five-minute ceiling. No exact-once guarantee. No 030 schema delta; when the owner merges/publishes, include the unmerged 029 five delivery fields/sixth operational schema, all shared/backend modules and matching frontend/HC-030.0.

Owner setup stays APNs .p8 + Key ID (separate from App Store Connect key), Android google-services.json + service-account JSON from the same Firebase project/package, trusted Base44 UI only. Generate/install updated native builds. Firebase remains push configuration only; application data stays Base44. After verified bindings/setup, select one test account for controlled push → physical display → guarded Home/current content → in-app Health, plus OS denial/logout/account-switch checks. Main merge/publish and all live/device actions stay with the owner. [Single existing delivery report](reports/SHINKA_NOTIFICATIONS_029.md).

## 028 security continuation (ACTIVE)

No entity/schema, content, identity or privacy contract change. `SHINKA_WRITE_MODE` is no longer read; setting it has no effect. The historical 016 “Controlled deletion runbook” step 2 (`SHINKA_WRITE_MODE=PAUSED`) is kept as a record only and is superseded by the 017 lifecycle decision and this removal. Per-owner identity, lifecycle, consent, privacy-tombstone and current-admin checks remain mandatory. GeoNames limits are worker-local and separate for the `onboarding` and `you` functions (see SHINKA_SECURITY_PRIVACY.md §028). 028 fix: user-upstream and worker-upstream limit errors now reach the client as 429 with Retry-After instead of 503. Save/redeploy restarts workers and therefore resets these counters; preview and published share the same app data.

## 027 implementation continuation

No entity/schema, reference/content, identity, native concurrency or privacy contract changes. Browser requests still reach Base44 functions; onboarding reuses only the current dispatcher's authenticated principal within that request. Route continuity removes redundant browser hydration, not server admission. Publish all affected native entry/shared code together with frontend/catalog under the owner's existing flow; this package does not publish or execute live mutations. [027 local evidence and remaining acceptance](reports/SHINKA_PRE_NOTIFICATION_QUALITY_027.md).

## 026 publication and platform boundary

Base44 identity/data/functions remain sole authority. Schema delta: none. Owner workflow: merge Test when ready, complete GitHub sync of HC-026.0 shared healthConstants/healthPlan/contentStateContract and all existing native entry/shared sources, then matching frontend Publish. The agent pushes only Test. Staged content authorization extends through 026; source hashes/import predicates/data are unchanged and no import is run.

No hosted call is necessary for this package. Current official Base44 store documentation describes a published-app WebView but specifies no usable JavaScript system-back or native bar-color bridge. Web changes are implemented; wrapper/device behavior remains pending, not unsupported or proven fixed. No Capacitor, native project, notification delivery or external service is added. Original ON-05 and prior hosted/private-history acceptance remain open.


## Historical targeted Health closure — 024

The supplied HC-023 run remains NOT_READY (131 PASS / 4 FAIL / 9 BLOCKED). Explicit `functionsVersion=prod`, data environment `prod` read-only probes on 2026-10-21 succeeded for all five readiness schemas, 6/240/260 aggregate counts and the three artifact workbooks; this is no mutation or Full Health acceptance. The incident-time log query returned zero entries. The historical root cause is unproven; no missing schema, SDK incompatibility or stale published bundle is asserted. Pulled current function sources match the pre-change baseline, but CLI pull has no prod selector and is not a hash attestation of the published runtime.

024 changes the Health read/diagnostic boundaries and preserves all existing guards/strategies. No entity schema/policy delta. Owner publication: Test → main under the existing flow, sync all function entry/shared dependencies (especially internalHealth, validateContentArtifacts and nativeClient/userLifecycle consumers), then publish the matching frontend. No entities push or content import is needed for this patch. See [024 evidence and three-step handoff](reports/SHINKA_HEALTH_READ_024.md).

## Historical privacy rollout — 023

Base44 remains sole authority. Start: clean Test `31b1989`; origin/main three commits ahead at `ec2f8d3`; Test fast-forwarded and pushed to that current base before development. Buildmarker-022/HC-022.0 becomes 023/HC-023.0 once. Upstream generated OAuth templates are preserved; narrow type fixes only. No live Full Health, native mutation, reset/resume, remote schema push, main merge or publish occurred.

Deployment order: (1) sync the complete schema inventory, adding UserPrivacyRequest and PrivacyRecoveryReceipt with all direct policies false; existing schemas/policies remain. Use `node scripts/prepareSchemaStage.mjs /private/tmp/shinka-023-schema-<new-name> origin/main` after the new files are tracked if a reviewable snapshot is needed. Compare all remote entity names before any full entities push; do not push an incomplete folder. (2) Sync new `accountPrivacy`, changed `applicationSession` and **all** native entry/shared code, including userLifecycle/nativeWriteChecks/Calendar/onboarding. (3) Publish the matching frontend with `/account-privacy` and `/delete-account`. Owner owns main merge/sync/publish. No frontend-only publish.

Native readiness now checks all five operational schemas, including UserPrivacyRequest and PrivacyRecoveryReceipt, without changing native-continuation/2; it remains read-only and is no mutation proof; new privacy schema policies/readability additionally require hosted owner acceptance. Use separate disposable owner-selected accounts for withdrawal and account deletion. Account erasure is broader than admin test deletion: personal history is removed under explicit owner authority; admin retention/self/last-admin protections otherwise remain. Permanent Base44/Apple/provider and Play external-link acceptance is separate and pending. The current erasure request stays visible as PLATFORM_PENDING after active removal; no automatic trash purge or final completion claim. [Single delivery report, matrix and five acceptance steps](reports/SHINKA_PRIVACY_023.md).


## You native continuation — 022

Schema delta: **none**; keep the complete existing inventory. Owner's normal Git flow: merge Test when ready, wait for Base44 Git sync, confirm new `you/entry.ts`, shared `youOperation`, `youRepository`, `profileInput` plus updated onboarding/shared native entries/applicationSession are synced together, then matching frontend assets and Publish. Do not publish frontend-only against an older backend. No CLI deploy/entity push, live invocation, live Full Health, user mutation or main update is performed by this delivery.

Pattern 021 remains intact. You uses native single-owner updateMany predicates/count/readback with observable conflicts and same-desired-state recovery, not native CAS/transactions. Current write wrapper and reset/deletion guards remain. User-owned hosted acceptance includes profile reopen, optional NULL/GeoNames, language across routes, original snapshots unchanged, current admin role and unknown retry. Physical devices and original ON-05 same-account closure remain separate. [You delivery](reports/SHINKA_YOU_022.md).

## Pattern native continuation — 021

Pattern is a read-only native feature. Reuse the existing 24-schema inventory; this package has **no schema delta**. In the owner's normal Git→Base44 flow, sync the complete shared backend plus new `pattern/entry.ts` and updated Home comparator, applicationSession and other native entries together, then frontend/route assets. A frontend-only publish cannot supply the new pattern function. Main merge/publish remains owner-owned; this delivery performs no hosted call, Full Health, import or user mutation.

Actual backend tests use SDK-shaped isolated fixtures, successful HTTP responses and negative/lifecycle/timeout paths. They do not attest hosted identity, installed function version or physical devices. Existing original ON-05, concurrent writes/reset/removal and Health history acceptance remain unchanged. After sync/publish use the five in-app steps in [Pattern delivery](reports/SHINKA_PATTERN_021.md); no terminal or test-data creation is required for normal Health.

## 020 targeted completion clarification

No architecture/schema/retention change. All four Test Tools actions use the same fresh completion verifier; current active User or operational rows prevent a success result. This verifies active-store absence only, not Base44 Recently deleted/physical erasure. SDK and dashboard distinctions, the stale UserProfile UI observation, readiness boolean fix and remaining acceptance are in the [020 handoff](reports/SHINKA_TARGETED_CLOSURE_020.md). Main/publish and live Health remain user-run; this package performs no live mutation.

## 019 active continuation — Audit + Fix

This section records the 019 delivery; the 023 privacy contract above governs self-service erasure and withdrawal. Base44 remains the sole data/identity authority. The approved existing app/prod is shared, not an isolated Test database. No schema change, external service, import, live reset/delete/resume or hosted Full Health is part of 019. User performs main merge/sync/publish and application acceptance. Reference import was verified in 016 (6 categories, 240 mappings, 260 pairs; Moon coverage through 2028-11-02), not newly measured or reloaded here.

Current deletion UX: enter ID → fetch target → inspect one explicit confirmation → visible progress → verified result. Acknowledged partial passes may continue the **same** authorized operation automatically, bounded to 12 requests / 60 seconds between request starts. An unknown response ends writes and allows at most two read-only status checks; reload only looks up the retained operation. Limits leave a visible same-operation Continue action, never a new deletion. Actor/target/self/last-admin/open-job checks remain fresh around each mutation. Final native User and operational-data absence, retained notification disposition, final audit and status readback are all required. Checkpoints record earlier progress but do not exempt a scope from reconciliation. No operator terminal, global drain or JSON step is required.

Fresh limited read-only observation, 2026-10-20T21:01:36.454Z: the existing DELETE_USER is RUNNING at **user_preferences**, seven checkpoints, no safe error code/completion timestamp, native User still present. Bounded logs returned no matching rows. This disproves the assumption that it is still at user_cycle_prediction; it does **not** identify the SDK call or prove function termination/timeouts. New per-stage duration/call counts and sanitized SDK failures provide that evidence after publish. The source-proven generic-error loss, repeated read/checkpoint cost and whole-collection cleanup scans are corrected and tested locally. Live deletion is still MANUAL_USER_VALIDATION_PENDING.

Publish the Test changes through the existing user workflow: schema delta **none** (keep existing 017+ inventory), then sync/deploy the current backend entries **with all shared modules**, then publish the matching frontend. applicationSession/native identity boundary remains in force. Do not publish frontend-only Health against older report-validation code. Current report and acceptance: [Audit + Fix 019](reports/SHINKA_AUDIT_FIX_019.md).

## 018 active continuation

The approved shared Base44 app/prod remains the only target; no new service/schema is needed in 018. The 017 terminal/JSON Health prerequisite is superseded: browser regressions are local and normal Health is in-app, with a separate acceptance list. User merges/syncs/publishes backend/shared and frontend together, then uses the application screens. Current operational contract and short acceptance: [018 handoff](reports/SHINKA_HEALTH_USABILITY_018.md).

Existing deletion was observed unfinished; the diagnostic is read-only and does not authorize a new operation. Result recovery uses its same operation ID, shows partial/unknown truthfully and never infers deletion from failed login. Retained histories remain unchanged. Local code delivery is MANUAL_USER_VALIDATION_PENDING; do not repeat live Full Health to close it.

## Active 017 override — user-approved target lifecycle

The 017 request replaces only mandatory deletion maintenance/drain and routine live Health. Shared app/prod authority remains. No global write pause, operator/window/drain ACK or second typed ID is required. Existing three configured Test Tools settings remain; no routine secret change is needed.

Admin lookup/preview shows current ID/name/email and retained/deleted scope; one explicit button submits true confirmation with a server-signed actor/target/action/app/scope token. Before destruction, the native journal persists and reads back a target DELETE operation/start audit. Current actor and target protections are rechecked; normal and service-role target writes consult the durable lifecycle. Other users stay available. Cleanup allows at most 100 destructive writes per invocation; partial work stays RETRY_REQUIRED and target-blocked. Resume repeats the same operation and reconciles all stages, including old checkpoints. Final absence, notification disposition, audit and status are verified. Completed operations can also recheck late residuals; the tombstone is permanent. No transaction/rollback/distributed fence or defense against privileged out-of-band writes is claimed.

App User removal uses documented service-role User.delete plus absence readback. Protected consent/event/daily/protection/audit retention stays. Reset and withdrawal remain separate. No hosted deletion performed in 017. Explicit disposable-target acceptance is manual. No routine hosted Full Health: use user-supplied HC-016.1 evidence; local code delivery is MANUAL_USER_VALIDATION_PENDING. [017 handoff](reports/SHINKA_HEALTH_RECOVERY_017.md).

## Historical 016 architecture and measurements

The following records describe the delivered 016 state. Its operator maintenance requirements are superseded above; original failures/measurements are retained.

## Decision and checked starting state

**016 hosted continuation (2026-10-20):** The user subsequently authorized reference import and synthetic tests on the existing shared app `6ad5190f4845d4e3af03b420`, data environment `prod`. This is explicit target authorization, **not database isolation**. Main/Test and Preview labels do not change that. The user separately approved the three persistent Test Tools settings (app binding, TEST label and private preview signing key); maintenance/drain/deletion remains excluded. Current measured evidence and the schema → backend → frontend runbook are in [hosted closure](reports/SHINKA_HOSTED_CLOSURE_016.md). Historical measurements below are retained, not current failure claims.

The latest user instruction supersedes the PostgreSQL direction. Base44 remains the sole application data and identity authority. Existing OAuth/User IDs and native User admin role remain. There is no SQL read/write/fallback path, second identity, admin bootstrap or required SQL secret. SQL runtime, driver, migration, executable scripts and SQL-specific Health cases were removed selectively. Historical 014/015 reports are preserved, marked superseded; unrelated 015 fixes (unused auth template removal, current-session PageNotFound, closed InternalHealthRun policies) remain.

Preflight: clean Test/local/origin at `704cf7997bd41145cfdd3b76dd8094cc7c5d1b5d`; main `c9a0fc3c2a975ff0843174fb811de7577f1fc37e`, Test two commits ahead, no local-only commit. No branch reconciliation was needed. Current user confirmation says no SQL installation or transfer occurred. Independent read-only CLI checks of known Base44 app `6ad5190f4845d4e3af03b420` on 2026-10-20 found eight deployed functions (no applicationSession/applicationAdmin SQL endpoints), only the secret name GEONAMES_USERNAME, and readable AdminTestOperation. No credentials or product rows were printed. No Supabase account inventory is available; user attestation covers that gap. These checks do not identify the deployed bundle hash or certify all remote code. The 015 report alone was not used as current-state proof. No reconciliation or resource deletion was performed.

## Chosen Base44 primitives

Installed SDK **0.8.54** was compared with [entity methods](https://docs.base44.com/developers/references/sdk/docs/type-aliases/entities) and [entity schemas](https://docs.base44.com/developers/backend/resources/entities/entity-schemas), checked 2026-10-20. `create` inserts; `update` merges; `upsert` merges matching keys and can overwrite existing snapshots. `updateMany(query, data)` returns `success`, `updated`, `has_more`; `deleteMany` returns `success`, `deleted`. Filtered update with exact previous value and count/readback narrows and detects conflicts; **it is not documented linearizable compare-and-swap**. Native UNIQUE is unsupported. No Entity multi-collection transaction, rollback, lock, visibility bound or distributed uniqueness is claimed.

[Actors](https://docs.base44.com/developers/backend/resources/actors/overview) offer actor lifecycle and persisted key/value state, but process memory resets on idle/restart and does not supply an Entity transaction. Ordinary Entities/functions were selected: fewer authorities and no actor-to-Entity commit bridge. No new generic coordinator, service or worker-local lock is presented as a distributed guarantee.

## Identity and shared boundary

Browser calls the existing Base44 functions; applicationSession returns fresh native User `{id, role, authority: BASE44_NATIVE_V1}`. The server verifies SDK authentication, then reads that exact User and lifecycle journal. UI and privileged endpoints use that same current role, independent of onboarding completeness. SQL roster/applicationAdmin endpoint is removed because native User management is the authority. The native platform's role administration can change roles; no new browser role editor exists. Last-admin protection applies to Test Tools deletion; this app does not intercept native dashboard role edits. The maintenance operator freezes that roster. A revoke denies the next backend authorization check. UI conceals protected content during refresh, on focus/visibility and periodic refresh. Already-started external calls may finish; there is no instantaneous revocation push or rollback guarantee.

Application data stays server-only with closed direct SDK policies. Per-operation owner, ACTIVE account, consent/version/event and open health-job checks remain. Native write wrapper checks fresh identity/lifecycle and SHINKA_WRITE_MODE before **and after each product SDK mutation**. This catches some in-flight changes but cannot retract an already transmitted write. Native UserCalendarAction writes also check admission explicitly. Tooling/audit writes needed for maintenance use their dedicated guarded path. Generic domainAccess returns current derived projections rather than old cached phase tables and checks target account/consent for permitted audited admin reads. A reset overrides normal completion and Calendar/domain access until its verified steps finish.

## Feature behavior

| Feature | Implemented native path | Accepted limit | Hosted acceptance still required |
|---|---|---|---|
| ON-04/ON-05 | Existing selection and sequential adapter, stable backend consent business instant, current/event/period/settings readback; null optional durations; Skip writes no health | Partial saves remain and are repaired by retry; duplicate/conflicting consent fails closed | Original partial ON-05 account saveCycle and limited record verification; do not call incident closed from fixtures |
| Home/ON-06 | Reuse valid same-day persisted snapshot before consulting new content; insert immutable candidate then read back; deterministic reconciliation | Physical duplicates possible; early response may show a candidate before an earlier candidate becomes visible | Approved content/Moon import; two signed-in clients, lost response, reopen, TR/EN snapshot readback |
| Calendar | Actual starts only; shared read-time OD-012 calculation; intent receipt and pre/post revision checks; edit keeps ID; explicit delete | No cross-request snapshot or CAS guarantee; conflicts can leave pending intent and real changes; no rollback claim | Add/edit/delete, concurrent devices, late writes, resume, refresh and readback on synced build |
| Reset | Persistent progress only at start; ordinary validated step write/readback before stage advance; prepared fingerprint enables retry; existing day reused | Concurrent different reset inputs can conflict after a write; stage does not advance; operator/user must review | Same account reload and injected interruption between normal write and progress |
| Delete | Test-only signed preview, exact typed ID, durable stages/audits and retry; preserved histories; final verification | Operator-maintained pause/drain, not an automated distributed fence; same initiating admin resumes | Explicitly authorized synthetic target, stopped ingress/jobs/editors, interrupted stage and native User absence/readback |

### Home reconciliation

Every candidate must validate owner, local day, persisted business `generated_at`, pair/category IDs and current linked Pair text (045; not stored on the candidate). Sort by parsed generated_at ascending, then codepoint ID ascending; choose first. Identical or conflicting rows are **retained**. If assigned category/pair differ, the backend retains its reconciliation notice; main e602a65 hides technical notice copy. Legacy text differences do not conflict (045). No category re-assignment, history deletion or text overwrite occurs. A late-visible earlier candidate can change the selected snapshot on refresh; with the same observed candidate set the winner is stable. This is the explicit relaxation of one physical row per user/day, not a seed-based promise. A fixed seed would not freeze changed profile/catalog inputs. All candidates, including losers that might have been shown, count in the 40-day exclusion window. Existing fallback chain and day-41 eligibility remain. Bounded pagination rejects >4000 candidate rows rather than using truncated history. Reference readiness failure is independent from persistence capability.

### Calendar receipts and recovery

Backend-only UserCalendarAction stores owner/action ID, canonical intent fingerprint, base/result revision, operation, target period ID, desired/previous dates, initial_grant, persisted grant_at, status and started_at. It contains **health data**, not audit metadata; direct CRUD is false. Same action with different input rejects. 038 UI reload uses the original saved action ID/base revision for a unique pending intent. The existing single-fingerprint fallback remains for older submitted requests; it is not used to mint a new UI retry ID. New requests compare the displayed revision. Edit/delete include exact previous date in the filter and require a one-row result; readback verifies the outcome. Losing response after mutation leaves the receipt pending; retry verifies already-saved desired state before advancing it, rather than applying the mutation again.

Initial explicit add+consent persists a grant intent time before current consent/event/period. Subsequent retries reuse this time and verify the matching current grant. Missing event after current consent is recoverable: read returns a limited recovery view, with no predictions/health history presented as complete; the user's Retry sends the owner-scoped receipt ID and resumes. No new consent instant, fabricated grant or auto-grant on selection occurs. A withdrawn grant still requires valid completed deletion, matching withdrawal evidence and no residual health state. Ordinary dates remain YYYY-MM-DD; >60-day actual intervals are preserved under OD-012. No physical UserCyclePrediction/UserCyclePhaseDay writes occur; old caches are ignored, retained until approved cleanup. Receipts must also be removed by future health-withdrawal cleanup (that workflow is not implemented here).

038: a unique pending add/edit/delete intent offers one explicit same-ID resume after reload; confirmed data and original grant time are preserved. Visible competing intents suppress predictions and require review. Bulk acknowledge/“clear pending attempts” is removed from both UI and backend; no automatic deletion or cancellation unlocks the screen. A transmitted SDK call cannot be recalled. A subsequent read detects pending/invalid actual state; revision detection cannot prove that no undetectable race occurred. Conflicting intents retain previous/desired dates for authorized recovery. Duplicate actual-date rows or invalid spacing remain a hard conflict: an operator reviews owner-scoped receipts and actual IDs with the user under a maintenance window, preserves evidence, and makes only an explicitly approved correction. There is no arbitrary deletion or automatic date clamping.

### Legacy receipt continuation only (064; no admin preparation)

AdminTestOperation gains optional `step_fingerprints` (hashes only). Historical preparation wrote RESET_ACTIVE/PROFILE without changing product rows; that writer is retired in 064. Normal onboarding input uses its usual validation and persistence; then verified progress goes PROFILE → CYCLE → FIRST_SHINKA → DONE. If progress fails after a normal write, the input fingerprint and saved record remain; retry with identical input validates it and advances. Different input is rejected while that step is pending. Reset Cycle may confirm matching existing period/settings; it cannot edit historic dates or create a fresh grant over existing history. Use Skip to preserve history, or finish and use Calendar for a date change. Same-day ON-06 reuses the saved daily snapshot. Final audit is verified before terminal progress. No profile/health request bodies are placed in AdminTestOperation.

### Controlled deletion runbook

1. Explicitly select the **isolated Test app and synthetic target**; branch/Preview labels are not database isolation. Set backend ADMIN_TEST_TOOLS_APP_ID to the actual app ID, ADMIN_TEST_TOOLS_ENVIRONMENT to TEST/PREVIEW and a private ADMIN_TEST_TOOLS_PREVIEW_KEY. These settings do not re-enable retired admin reset. Never put values in frontend/report.
2. Operator stops incoming mutation traffic, schedulers, queued integrations and other privileged editors, including native User role changes. Set SHINKA_WRITE_MODE=PAUSED. Wait for and verify completion/termination of all already-started writers using actual execution status; **no fixed sleep is treated as a drain guarantee**. If the operator cannot establish this, do not delete.
3. Set ADMIN_TEST_TOOLS_OPERATOR_ID to the initiating native admin ID, a unique 16–100-character ADMIN_TEST_TOOLS_WINDOW_ID, and ADMIN_TEST_TOOLS_DRAIN_ACK to `window-id:operator-id` only after step 2. These are an explicit operational attestation, not measured backend fencing. Keep the roster stable; recheck fresh role/target/last-admin before each stage. Self-delete and last-admin deletion remain denied.
4. Refresh lookup/preview, review counts and retention, type exact target ID, execute once. Job and start audit are read back before destructive stages. Stop pending/failed notifications, remove only scoped operational product rows and UserCalendarAction, delete native User, verify all deleted collections empty, verify native absence and final audit/status. Consent/event, protection/deletion evidence, daily snapshots and approved histories remain under existing retention scope.
5. On error, keep the window closed; use the same initiating current admin and operation ID to resume. Restarted functions read persisted checkpoints. VERIFY always reruns, even if it had a prior checkpoint. Failure to verify is RETRY_REQUIRED, not SUCCESS. A revoked/missing initiating admin requires a separately reviewed operator recovery; no unaudited actor takeover endpoint exists.
6. After final verification, independently inspect counts, retained histories and old-token denial. Only then clear the acknowledgment/window and restore ingress/write mode. A detected late residual write blocks completion; if its cleanup stage was checkpointed, operator must review and explicitly repair that residual under the same window before retry. Do not clear job/tombstone to unblock it. No live deletion/reset was performed in this package.

## Remaining risk register

| Trigger | Impact | Detection | Recovery |
|---|---|---|---|
| Independent Home creates / delayed visibility | More than one snapshot; first displayed winner may later change | All owner/day rows, deterministic comparison, conflict notice | Refresh; retain all rows and apply recorded ordering; review malformed rows explicitly |
| Profile/catalog changes before competing first saves | Different snapshot candidates | Four snapshot/category/pair comparison | Same reconciliation; no seed-based immutability claim |
| Duplicate calendar intent/period rows | Save cannot be confirmed, predictions hidden or hard conflict | Bounded receipt lookup, actual validation, pending review | Retry same intent where unique; otherwise authorized reviewed correction, no arbitrary deletion |
| Distinct edits or late outbound write after revision/cancel check | Actual date may change despite an error or a prior refresh | Pending receipts, desired/previous dates, subsequent revision/readback | Close other clients, refresh, inspect actual dates; explicit correction. No rollback/CAS promise |
| Grant succeeds but event/period fails | Incomplete calendar/onboarding state | Exact grant/event/readback + stored intent | Retry same intent, preserve persisted time; conflicts stop |
| Normal reset write succeeds but progress fails | New saved input with old step | Fingerprint, normal record readback and job stage | Identical retry; changed input requires review, not silent overwrite |
| Role revoked or account/job changes during outbound write | Sent write may finish before post-check rejects | Fresh pre/post checks and lifecycle journal | Keep target blocked, inspect result; maintenance drain for destruction |
| Writer/privileged editor runs during deletion despite attestation | Residual health/operational rows possible | Post-write denial and final empty/native verification | Keep pause, re-establish drain, explicit residual repair and resume; do not declare done |
| Lost audit/job acknowledgment or duplicate journals | Job remains uncertain/blocked | Exact lookup/readback; duplicate operations/audits rejected | Resume same ID; ambiguous duplicate requires operator review, never success by assumption |
| Reference tables empty or Moon horizon absent | ON-06 cannot generate new snapshot | Separate content/Moon verify | Approved reviewed batches and exact readback; do not change persistence platform |
| Slow hosted Entity calls / client timeout while backend continues | Unconfirmed save may later persist | Timeout and next receipt/actual readback | Retry the same intent or refresh/review; hosted latency must be measured, not inferred from local browser timings |
| Native schema not synced or SDK result shape differs | Fail closed / action unconfirmed | Readiness and per-call count/readback checks | Sync required schema/functions, run hosted synthetic acceptance, inspect metadata only |

Web remains available. App-only would not solve server races and would add distribution/support cost; no restriction or second app project was introduced.

## Reference readiness — independently measured

Read-only `contentLibrary verify` and `moonDryRun`, measured **2026-10-20T17:02:37.305Z**: PRE_IMPORT, missing 6 categories / 260 pairs / 240 mappings; identical=0, conflicts=0. Canonical SHA-256 `83ec8ad248483ef31c996b0f0782a2ce419de7d4d186590ce03b47c30cfd9a91`. Moon: 103 missing, identical=0/conflicts=0, planned UTC coverage 2026-10-03T13:25:33.710Z → 2028-11-02T09:17:57.674Z. This is **planned**, not stored coverage. A second read-only check at **2026-10-20T17:43:40.836Z** returned the same reference counts/coverage, AdminTestOperation READABLE, UserCalendarAction UNAVAILABLE and nativeReadiness UNAVAILABLE. This does not identify the deployed bundle hash, and no new native deployment is claimed. No reference import was performed; the known app was not assumed to be an isolated Test database. Existing dryRun → reviewed digest → bounded applyBatch → full verify remains available, with pinned astronomy and the approved exact crosswalk/text. Content import must be serialized by the operator; native upsert does not establish cross-worker uniqueness. Import cannot be triggered by Home/read-only Health.

## Health and evidence reconciliation

HC-016.0 advances once. Retire SQL-specific H04-016/H04-017/H07-014/H09-005/H08-007/H12-032: they require a removed SQL authority, not a failing product behavior to hide. Historical 015 reports remain evidence for that obsolete implementation. Replace with H04-018/H04-019 (native identity/admission and read-only schemas), H07-015 (partial grant continuation), H09-006 (immutable candidates), H08-008 (actual dates/receipts/conflicts), H12-033 (reset/deletion maintenance). PG01–04/10/19/23/24 authority/reference concerns continue in native identity/manifest/source tests; PG05–07/20–22 consent/onboarding in existing P/O regressions plus NA14–15/24; PG08/13/15 daily in NA02–07; PG09/16 Calendar in NA08–16; PG11–12/17–18/25 lifecycle in NA17–23. SQL transaction rollback expectations are explicitly replaced with verified partial-progress/retry behavior.

H08-005/H12-031/H09-004 now check read-only native prerequisites, not impossible global atomicity prerequisites. They do not certify mutation, maintenance drain or hosted recovery. New NA tests run the actual native modules over ordinary SDK-shaped CRUD with fault injection, independent clients, persistent-row reconstruction and no serialized transaction model. Legacy D/CA/AT protocol tests remain clearly labeled synthetic specification tests, never deployment capability evidence. Original ON-05 timestamp/null/Skip regressions remain. H08-901/H09-901/H12-902, actual deployed Full Health history and Android/iOS physical acceptance remain open. Internal Build retains only 012–016; user/audit records and Git history are not pruned.

## Sync and live acceptance handoff

No deploy/publish is part of this delivery. A complete 24-schema snapshot and reviewed schema-only patch were prepared at `/private/tmp/shinka-016-schema`; the portable hash manifest is `reports/base44-016/schema-stage.json`. Preparation performs no deployment. Entity push synchronizes the whole schema inventory, so compare the actual remote inventory before using it. After the owner syncs the Test backend, verify all schema policies including UserCalendarAction, AdminTestOperation.step_fingerprints and closed InternalHealthRun, and deploy applicationSession with the other native entries as one consistent build. A frontend-only sync cannot enable a missing backend function. Confirm nativeReadiness strategy version and deployed bundle identity, login and admin/user denial before data writes. Verify applicationAdmin SQL endpoint is absent/removed if it existed elsewhere.

On a confirmed isolated Test app, import approved content and Moon via dry-run/reviewed batches; verify exact counts/hash/coverage. Use explicit synthetic accounts for two-client and interruption cases described above. Keep actual old ON-05 partial-account verification separate: sign in with the same account, leave optional durations blank, retry saveCycle with explicit consent; confirm 2xx and current grant time equals the event time, one matching initial period, absent/null optional durations, and completion only after readback. Inspect minimal fields/counts; never log tokens/full health records. If rows conflict, retain them and report the conflict; do not ask the user to delete/restart. Save/list/read back current-marker Full Health. Finally test Android/iOS physical layout/OAuth/reopen; browser WebKit is not a physical iPhone result.

Local verification results are recorded in SHINKA_DEVELOPMENT_NOTES and the compact `reports/base44-016/verification.json` artifact with completed local checks. Hosted and device acceptance are not inferred from that artifact.
