# SHINKA — Code Standards

**Document:** SHINKA_CODE_STANDARDS.md
**Status:** ACTIVE — enforceable
**Current BuildMarker:** Buildmarker-159
**Last Updated:** 2026-12-30
**Authoritative Source References:** SRC-04 §14, SRC-05 §2
**Purpose:** Engineering rules every package must satisfy.
**Scope:** All source (client, backend, internal tooling).

- **A. Single authority:** one implementation per engine (date, cycle, content, consent). Shared backend logic lives in `base44/shared/`. No forks.
- **B. Backend authority:** client input is not trusted for ownership/security; owner = authenticated user.
- **C. UI separation:** no business logic in JSX/pages; UI calls services/hooks (H03-006 enforces for internal UI).
- **D. Validation:** server-side mandatory; client validation is UX only.
- **E. Idempotency:** retryable create/update needs deterministic keys (user+local day, message+type). For daily assignment use the bound native ID and current empty-state predicate. Never clear a binding on timeout. Keep authorized mutation distinct from passive status reads.
- **Receipt verification.** A passive read can expose a result digest. Only a fresh, guarded operation may complete the original receipt after repeated verification. Never use that digest as authorization. Keep hosted functional proof and cleanup out of synthetic and read-only verdicts.
- **F. Error taxonomy:** machine codes internally (`src/foundation/errors.js`), safe localized copy externally, no raw provider errors.
- **G. Secrets:** none in client code or logs; no hardcoded credentials; no personal-email privilege (H03-003/004).
- **H. Time:** Date, UTC DateTime, local Time and IANA timezone stay distinct types.
- **I. Optional values:** never persist a calculation default as user input (birth_time NULL, 5/28 calculation-only).
- **J. Localization:** TR/EN strings centralized; business enums locale-independent.
- **K. Maintainability:** remove obsolete code, no hidden mutable globals, small focused modules, no copy/paste engines.
- **L. Tests:** contract-changing code requires tests; Health is not a substitute for tests.
- **M. Legacy firewall:** no legacy Shinka import (H03-001). The canonical Acorn/JSX syntax scanner reads static imports/re-exports and literal dynamic `import()` (including constant templates); comments/string/template fixture text is data, not an import. Synthetic legacy fixtures are passed to `findLegacyImports` as isolated in-memory modules; no path or specifier is whitelisted.
- **N. Internal-page probe:** every internal page renders through `PageContainer` (`[data-probe-root]`) on first paint; optional data loads afterward. Probe result: MEASURED | TIMEOUT (`PROBE_ROOT_NOT_RENDERED`, landedPath) | ERROR (`FRAME_INACCESSIBLE`); unmeasured results carry `scrollWidth: null` and never PASS.
- **O. Health history:** `buildHistoryRecord` maps a completed run; full redacted report → private file (`report_file_uri`), `report_json` = compact case index. Persistence failure → `HEALTH_HISTORY_PERSIST_FAILED`; the completed result stays displayed.

- **P. Execution integrity:** current PASS requires attempted=true, executed=true and complete valid evidence. Never derive READY from the status label alone. H16-003 and T56–T60 enforce the same contract.
- **Q. Static evidence:** do not import raw source/docs into frontend assets. Build-time metadata must state its scope and external source provenance honestly.
- **R. Validation commands:** `npm ci`, `npm ls --all`, `npm audit --json`, `npm run security:deps`, `npm run typecheck`, `npm run test:foundation`, `npm run lint`, `npm run build`. Type checking remains enabled; Foundation, application entry, services and imported shared modules are checked. Lint includes Foundation, auth/internal code, backend JS/TS and scripts (generic generated UI is excluded).
- **S. Security closure:** Critical/High advisories have no waiver. An unresolved High keeps repository Foundation OPEN even if regression and browser Health pass. Moderate/Low disposition must identify affected paths and actual application exposure.

- **T. CSS pipeline:** native Tailwind 4 through `@tailwindcss/vite` in both application and canonical test harness. Theme mappings live in `src/styles/theme.css`; explicit content sources and the light-only scheme live in `src/index.css`. Keep Shinka tokens exact and test computed styles, dimensions and small-screen overflow when changing CSS. No duplicate PostCSS pipeline or legacy JS config.
- **U. Dependency guard:** `npm run security:deps` invokes `npm audit --audit-level=high --include=dev`; use native npm failure semantics, no suppression or arbitrary override. A registry/audit failure is not a clean result. Document each remaining Moderate/Low advisory with exposure and fix path.

- **V. Domain authority:** new worker code must reuse `domainSchemas`, `domainValidation`, `domainSecurity`, `domainAtomic` and `domainAudit`. Do not accept body user_id/role/process as authority. Never add a direct service-role CRUD endpoint or relax RLS to bypass ACTIVE/consent/audit checks.
- **W. Capability honesty:** schema text is not live enforcement. Do not add ignored unique_fields/index/FK declarations, simulate transactions with check-then-insert, or label a local mutex as distributed atomicity. Unsupported guarantees must not be claimed; use the explicitly approved native reconciliation/retry contract. Add exact source-field and negative-access regressions to the existing test runner and H04/H12.
- **X. Repository data health:** run `npm run health:repo` along with existing required checks. Preserve the 16 persisted product contracts and separate private operational schemas, one logical/physical mapping, only explicitly allowlisted guarded content-import writers and no duplicate timestamp fields. Synthetic fixtures must remain isolated and must not write live product rows.

## Adjacent native operations

Share an authorization boundary only when the next operation performs its own fresh check with no unrelated awaited work between the two. Preserve operation-specific predicates and independent readback. Keep projections and timing budgets tied to the actual SDK path. [158 evidence](reports/SHINKA_ARCHITECTURE_158.md) supersedes earlier cost baselines.

## Evidence for changing workflows

Use a synthetic transport around the real operation, component or entry under test. Exercise both the verified result and an ambiguous reply. Assert the original owner, request identity, expected fields and independent readback. Check the exact number and type of subsequent calls. A canceled client wait cannot roll back a remote write. Status reads must remain read-only.

For time-dependent UI, install test clocks before mount, hold a specific dispatch and measure the boundary before and after the deadline. Wait for route motion to settle before comparing focus geometry. Keep locale, accessibility, late settlement and privacy assertions. A screenshot or source match alone cannot establish backend success.

[Change map and execution evidence](reports/SHINKA_HEALTH_ALIGNMENT_152.md)

> Numbered package entries below preserve the decisions and evidence of each build. Later approved changes take precedence for the affected behavior.

## 120 — Reuse same-phase You data

Use the active profile already returned by the current domain guard. Verify the owner and affected row at each required write boundary. Keep the self-service mutation allowlist narrow and the revision predicate intact. Compare normalized profile draft fields before invocation, and keep hidden notification fields out of preference assignments. [120 measurements and tests](reports/SHINKA_YOU_SAVES_120.md).

## 106 — Onboarding and First Shinka recovery

Keep the saved cycle payload and action identity until authoritative verification or a session boundary. Never infer persistence from HTTP success, a timeout, or unrelated profile data. Preserve guarded consent/event/period writes and the first grant timestamp. Log safe stages, status and request IDs only. Use the existing native history and owner boundaries for preparation and session retry. [106 evidence and verification](reports/SHINKA_ONBOARDING_LIVE_RECOVERY_106.md).

## 105 — Calendar action boundaries

The Calendar page calls mutations only from its ordinary save, move or delete confirmation. Its single feedback selection owns general refresh and uncertain-write messaging. Keep the original intent independent of the inspected date. Admission-stage 429 is definitive only before the action handler. Preserve grant substages as potentially durable. Use the existing read guard and Retry-After for the one-shot follow-up. [105 verification](reports/SHINKA_CALENDAR_USER_FLOW_105.md).

## 104 — Calendar first-grant read budget

Reuse admitted Calendar observations only to select the planned consent/event/period path. The request-local writer must still re-admit before and after each physical write and verify owner, privacy and domain/receipt predicates at dispatch. A missing or invalid event cannot authorize consent creation. Recheck its absence with the current grant before appending. The no-consent shortcut applies only with an explicit timezone and a fresh response or receipt domain confirmation. Both post-period observations and final readback remain independent. [104 implementation and execution](reports/SHINKA_CALENDAR_FIRST_READS_104.md).

## 103 — Calendar confirmation and refresh feedback

Keep Calendar receipt outcome separate from month-view freshness. Only verified receipt/result evidence produces success. Presentation timers expire after 4 seconds, cancel on replacement/privacy/dispose and never dispatch IO. A stale view cannot authorize a new mutation, even when its retained snapshot formerly said writable; only a fresh server projection unlocks it. Do not copy shared RefreshControl behavior or alter other screens: Calendar owns its single primary notice while retaining the existing passive gesture observer. [103 investigation, execution and acceptance](reports/SHINKA_CALENDAR_FEEDBACK_103.md).

## 102 — First health grant and Calendar recovery

Measure raw SDK HTTP attempts below security wrappers, separating auth and filter calls, with fixed-source comparison and an explicit fixture scope. Reduce a repeated admission only when the same physical write's pre/post guard covers it; never cache owner, current Terms, privacy or consent across requests/writes. Place receipt/rival and grant/event absence checks after asynchronous Terms admission. Preserve independent final observations, original IDs/timestamps, read-only Check and GET-only retry budgets. CG01–CG06 and D22 protect those boundaries. [102](reports/SHINKA_CALENDAR_FIRST_GRANT_102.md).

## 094 — Verify data projections and optional UI

Request only the fields needed for the decision. Count and measure transport calls within each authorization boundary. Test the installed SDK transport before adopting new API shapes. Check dynamic imports, external platform contracts and test/Health callers before retiring unused modules. [094 audit and execution](reports/SHINKA_CORE_AUDIT_094.md).

## 093 — Calendar retry boundary

Keep transport retry below authorization wrappers and strictly limited to filter/auth.me GETs rejected with HTTP429. Do not retry create/update/updateMany/delete/deleteMany or the encompassing Calendar action. Keep all confirmation passes independent and revalidate receipt signature/status/result. Use owner/id/original-intent/status predicates and readback, without claiming linearizable CAS. Sanitized substage and entity/method failures must identify readback versus receipt finish. [093 implementation, evidence and rollout](reports/SHINKA_CALENDAR_READBACK_093.md).

## 092 — Conservative presentation and local draft retention

Use exact server booleans to gate empty presentation; never derive empty history from monthly starts or infer onboarding skip. Reuse one approved checkbox element and current state.consent without new storage or service calls. The only controller change retains the local checkbox through unchanged admitted reads; existing hide/invalidate/confirmed-save resets and mutation/recovery implementation stay intact. CU14/CU15 and RC16 cover zero-write reads, first-save event uniqueness, server revision/restrictions and privacy resets. Extend the existing App Calendar matrix with CLI-only native consent fixtures. [092](reports/SHINKA_CALENDAR_CONSENT_092.md)

## 091 — Preserve meaningful feedback

Keep message removal in CalendarDayDetails and its localized copy only. Retain a hidden empty status target for aria-describedby when no informational status is needed. CU13 verifies exact date-heading/save-only content, initial empty prompt, consent and confirmed-save feedback in both locales; CU12 preserves unresolved intent checks without requiring redundant absence copy. Extend the existing 40-case App Calendar matrix rather than add a parallel harness. [091](reports/SHINKA_CALENDAR_MESSAGES_091.md)

## 090 — Browsable reconciliation regression

Keep original intent private and its published view immutable. Selection never clears it or grants write authority. Preserve owner/consent/session invalidation and receipt readback. RC13–RC15/CU12 bring canonical tests to 828. checkCalendarRecovery joins default/Calendar gates with 20 matched spacing/protected-geometry cases. Preserve existing Calendar/nav/mobile and quality/performance assertions, unsupported-capability disclosure and failed attempts. [090](reports/SHINKA_CALENDAR_RECOVERY_090.md)

## 089 — Calendar safety and regression

Keep monthly day classification in one pure presentation helper; do not treat starts as complete history or infer predicted starts. Use existing calendarService/native contracts unchanged. Keep date selection/preview separate from mutation and confirmation; no storage or new health model. Preserve unknown intents when status reads fail and validate receipts before clearing warnings. RC11 reproduces the old rejected/ABSENT continuation defect; RC12 checks conflicting receipt cleanup; RC08 prevents replacement writes after failed checks. Retain CU01–CU11/FX02 and actual-App Calendar/mobile matrices. Contrast uses actual direct text ranges, excluding hanging whitespace, rather than transparent control padding; strict AA thresholds stay unchanged. Preserve historical failures, 083/087/088 and all byte budgets. [089](reports/SHINKA_CALENDAR_SIMPLIFICATION_089.md)

## 088 — Suggestion presentation boundary

Keep the change inside Home's existing suggestion ShinkaCard; do not change shared card defaults, fonts, global styles, localization, hooks or data fields. Keep semantic h2 and p; a decorative CSS border is not a blockquote or new interactive element. Extend checkHomePresentation rather than create a parallel UI harness. Require all 80 current baseline rows before comparison. Compare Your Shinka HTML/style/geometry plus greeting/profile/nav/art exactly; allow only the suggestion's approved inner style and natural height to change. Long cases select actual source copy in CLI fixtures only. No completion state or reserved space. [088](reports/SHINKA_SUGGESTION_NOTE_088.md)

## 087 — Profile placement boundary

Keep positioning in one small component/scoped CSS. Preserve the actual link/menu, aria label, focus style, circular border and dimensions. Use the existing artwork clearance rather than guessed offsets or JS viewport listeners. Retain a noninteractive flow footprint, without aria-hiding its real interactive descendant. No portal may escape hidden/inert tab or auth ownership. checkProfilePosition joins the mandatory Foundation runner; FOUNDATION_PROFILE_POSITION_ONLY=1 runs the focused matrix. Baseline capture is measurement only; comparisons require all 112 cases. Home's 086 test now checks logo-corner placement instead of greeting alignment. [087](reports/SHINKA_PROFILE_POSITION_087.md)

## 086 — Scoped Home styling and regression

Use Home-only composition and existing design tokens. Do not change a shared card or add global CSS for this refinement. Keep complete text wrapping, one h1, two matching h2 headings, existing profile semantics and 44px targets. checkHomePresentation joins the mandatory Foundation runner; FOUNDATION_HOME_ONLY=1 also runs existing checkDailyFlow. Optional baseline/comparison paths stay CLI-only. Compare computed navigation/profile styles and art geometry against pre-change captures and verify protected files by hash. [086](reports/SHINKA_HOME_REFINEMENT_086.md)

## 085 — Simulation dependency boundary

H03-006 / HB01–HB02 require exact file-specific presentation imports and a pure-validation-only adapter. Do not exempt the feature directory. Keep the negative SDK, unknown import and browser IO/storage fixtures. All internal route denial fixtures must include nested simulation routes. The preview's Sign out resets only its local fixture; the real logout remains unreachable.

Keep the preview route lazy under ProtectedRoute/AdminGate; do not add a public flag, fake AuthProvider, SDK monkeypatch or production test branch. The simulation adapter imports only shared pure validation and supplies all four existing UI seams: onboarding request, provider authentication, legal policy and first-daily request. Unknown actions and disposed adapters reject. No production fallback, real identity input, browser persistence, URL draft or telemetry is permitted. Dispose on exit, restart and unmount; real role loss removes the route. Optional heading/back/legal-link/auth-completion presentation props retain their production defaults. Test dispatch, storage and real identity independently of visible UI. [085](reports/SHINKA_ONBOARDING_TEST_MODE_085.md)

## 083 — Scoped viewport compatibility policy

Read the painted/dock bounds and applied bottom before temporarily measuring the native CSS bottom:0 anchor. Android identity is only a platform guard: require top-level browser mode, scale 1, portrait/full-width screen, matching client/native/visible bounds, available-screen exclusion matching the whole inset, and the same inset visible in CSS and both bar/dock geometry with zero dock padding. Use no production 48px constant. Explicit native declarations win. Keep the confirmed profile only in App memory across reduced keyboard/toolbars; reset on screen/width/DPR/inset/mode/zoom changes or a larger native anchor. Unknowns fall back to the original safe inset. Diagnostics distinguish viewport-applied consumption from native declarations; no native verification is fabricated. [083 correction and execution](reports/SHINKA_ANDROID_POSITION_083.md)

## 082 — Direct references and measurement lifecycle

Use an App-scoped element registry with deterministic register/unregister and subscription cleanup, not global selector discovery or user state. The opt-in diagnostic follows mount/unmount, active retained elements, owner layout, scroll and viewport events. Coalesce sampling to animation frames and compare snapshots before updating. Keep the fixed geometry/build whitelist, no SDK/storage/network/clipboard data access, explicit waiting state and null unmeasured dimensions. Do not change navigation styles or zero Android safe areas from the 48px value alone. [082 investigation and execution](reports/SHINKA_NAVIGATION_DIAGNOSTICS_082.md)

## 081 — Safe-area ownership and diagnostic isolation

Dock padding stays zero; its border box and the painted bar coincide. Apply only the remaining unconsumed inset to position and derive flow reservation from measured bar height plus actual viewport clearance. Observe the inset separately because moving a bar does not resize its border box. Keep 080 native-bottom calibration and zoom behavior. --shinka-native-consumed-bottom is a host integration contract, not an automatically detected value; never set it from a user-agent or guessed screen offset. The navDiagnostics=1 diagnostic is opt-in, lazily loaded and local/read-only, with a fixed geometry/build whitelist and no SDK, identity, storage, clipboard or network access. [081 evidence and limitations](reports/SHINKA_NAVIGATION_SAFE_AREA_081.md)

## 080 — Independent viewport geometry

Use actual native CSS dock geometry for residual positioning. Use the document's client viewport for content occlusion; innerHeight is diagnostic input, not the positioning authority. Keep the safe-inset calculation separate from the residual offset and re-align when a retained dock becomes visible. Regression oracles must independently vary real CSS viewport size and exposed JavaScript metrics, rather than repeating the application formula. Preserve observer cleanup, focus and zoom behavior. [080 diagnosis and acceptance](reports/SHINKA_ANDROID_VIEWPORT_080.md)

## 079 — Fixed navigation layout

Measure the shared dock's real border-box height before paint and on size changes; reserve that height plus any occluded viewport region in flow so the last content can scroll above a keyboard. Retained hidden tabs keep their last reservation for scroll restoration. Derive vertical occlusion from visual viewport metrics, with window resize fallback; the dock reserves only the unoccluded system inset. Never transform an ancestor of a fixed product bar. Keep original control type/icon/gap and keyboard indicators. Regress position during scroll and route motion, content clearance and dynamic text height. [079 fixed navigation](reports/SHINKA_FIXED_NAVIGATION_079.md)

## 078 — Navigation geometry

Keep system-safe padding in the shared navigation's transparent outer container. The painted nav contains only its border and auto-growing control row. Regressions must compare the complete icon/label group with the visible row center and verify touch targets remain above the reserved inset. Measure footer/ancestor ownership separately and reject duplicate inset, margin and content overlap. [078 navigation alignment](reports/SHINKA_NAVIGATION_ALIGNMENT_078.md)

## 076 — Provider and product admission boundaries

[076](reports/SHINKA_UNIFIED_AUTHENTICATION_076.md) retired account-mode selection. The 111 decision superseded age-only dispatch. Require both declarations and the ready policy. The staged return and fresh authenticated admission are described in the [current contract](SHINKA_SOURCE_OF_TRUTH.md#decision-precedence-at-152).

## 065 — Shared backdrop

Mount one decorative `AppBackdrop` outside the animated route tree. Keep its asset in the application bundle and use CSS to fit it proportionally within the fixed large viewport. Page shells and navigation reveal the same layer. Preserve the existing theme authority and scope paint overrides to user-facing routes. The real-App regression verifies decoded dimensions, local asset origin, stable layer identity, safe-area paint and no document overflow. The isolated onboarding tests retain their no-extra-bitmap and layout assertions.


## 064 — Admin reset retirement and selected-user removal (2026-11-11)

Keep historical receipt parsing distinct from write admission. A retired command must fail before journal.begin and before any product/audit mutation; test the real TS entry as well as shared handlers. Seed old receipts only in isolated fixtures, never via a now-retired production action. Preserve valid history/owner progress and lifecycle fences; removing a product UI is not authority to migrate or erase old operations. Synthetic zero-write and deletion regressions do not establish hosted removal or permanent erasure.

[064 delivery and execution](reports/SHINKA_ADMIN_RESET_RETIREMENT_064.md).


## 058 — Narrow core closure (2026-11-01)

Read-only Moon evidence uses a closed projection of non-sensitive counts, canonical UTC instants and known versions/phases. Distinguish actual coverage/current phase from the monthly expected tail. Do not copy conflicts/records/digests into Health, claim attempted import as durable success, or infer complete deployed graph parity from editor/marker labels. Preserve strict conflict validation, bounded reviewed import and independent full verification. Serialized scope-transfer descriptions must be updated alongside case descriptions (058 fixes H07/H12 drift). See [058](reports/SHINKA_CORE_CLOSURE_058.md).


## 057 — Shared navigation and reopen recovery (2026-11-01)

Reuse productTransport for local deadlines/cancellation, explicitly set readOnly:false for daily today, and never turn a timeout into success or remote cancellation. Retain safe nested diagnostics; typed status must override a misleading transient body on authorization failure. Explicit new admission seals old consumers rather than emitting a signal that reloads the previous owner. Inject clocks for timeout/Retry-After regressions and use condition-based React waits. Navigation dimensions are measured on the shared component; env inset and synthetic 0/34px are separate from physical evidence.

## 056 — Focused Calendar corrections (2026-11-01)

Keep recovery inspection separate from native writes. A read status must not mutate a receipt, accept counts alone, or infer an operation's success from another intent. Preserve original payload and caller generation; stale account/read results cannot settle a new session. Read reconciliation and explicit continuation share one bounded budget. Synthetic tests must exercise real native handler/guards, failures before/after period writes, PENDING/APPLIED, and actual SDK HTTP envelopes. Native date fixes are selector-scoped, never global outline/border removal or overflow hiding.


## 053 — Shared GeoNames credits and endpoint classification (2026-10-30)

For this quota only, the current official Base44 single-ID conditional-update contract and installed SDK transport support ID/revision reservation with exact updated acknowledgement. This is not blanket transaction/CAS certification for existing product workflows; historical "never describe updateMany as CAS" advice must not obscure the scoped documented primitive or turn local fixtures into hosted proof. Do not create/upsert a singleton on the request path, infer missing counters as zero, retry unknown writes, weaken policies or bypass failure via cache authority. Test two independent workers against shared conditional state and actual TS entry negatives; normal Health uses isolated counters only.


## 052 — Calendar and Pattern read recovery (2026-10-30)

Use productReadTransport for the two affected read boundaries; preserve service response validation and controller ownership. Only allowlisted safe diagnostic metadata reaches state. Controlled clock tests must cover suspended deadline/late response, listener/timer cleanup, read pressure and mutation non-retry. Browser/server fixture success is not physical APK or deployed-source acceptance.

[Findings, execution and APK acceptance](reports/SHINKA_CALENDAR_PATTERN_052.md).


## 051 continuation — verified maintenance and measured performance

The owner accepts published 051 / HC-050.0 functional and Full Health evidence (159 PASS, zero FAIL/BLOCKED). Preserve that acceptance and historical failures. This continuation retains Buildmarker-051 and active packages 047–051; HC-050.1 identifies changed assertions without creating a new product package. Live Full Health/Security scan and main/publish were not run. Detailed dated receipts and separate hosted/local limits: [051 continuation](reports/SHINKA_CORE_RELIABILITY_051.md#051-continuation).

D23 now enforces absence of all four legacy physical fields after the separate full hosted cleanup receipt; do not restore the optional compatibility overlay. Keep original source provenance and migration absence checks. For overlapping reads, first mint the authenticated principal through auth.me and pass admission before scheduling health reads; wait for all fixture work in cleanup. Controlled IO ordering is a regression assertion, not a hosted duration claim.

## 051 — Core Reliability & Performance

051 separates Health retention policy/inventory/guarded apply from dispatch. Maintenance output contains safe IDs/counts/reasons/digests, never full reports or private file URIs. Queries select required fields; keyset loops reject repeated or unordered IDs and explicit overflow. Timing evidence distinguishes retained paint, fresh IO settlement and actual content readiness; RPC roundtrip bounds are not browser render metrics. No assertion relaxation, fake PASS or silent timer fallback.

051 supersedes the old sidebar CSS exclusion rule: the unused sidebar and its sole hook are removed, so the exclusion is removed too. New usage would require an explicit component implementation/review. Retention treats INCOMPLETE+completed_at as protected; report time/ID ambiguity is protected and native timezone ambiguity is never repaired with Z. Do not replace the matched lab result with a speed-up claim: no meaningful core-screen latency improvement was measured.

## 050 — Sheet and feedback regression scope

Keep sheet navigation local until explicit option activation. Radio keyboard behavior, selected semantics and modal focus/history must be exercised in real browsers. Do not clear unrelated parent drafts on dismissal. Derive Calendar feedback from actual operation state; selected is not persisted and local timeout is not rollback. checkPreferenceSheets/checkCalendarContinuity and CU08 are executable checks; they cannot certify physical back, keyboard or native safe areas.

## 049 — Bounded waits and maintenance evidence

One total session deadline covers the existing retry sequence; do not multiply the startup budget per attempt. Dispose local timers/listeners and invalidate stale results without claiming physical SDK cancellation. Use deterministic fixture clocks, retain before-fix failures and test real React providers plus native Request/Response handlers. Safe diagnostics use the existing closed healthReadDiagnostic vocabulary; never log arbitrary SDK error.code/message/body/headers. The daily transport diagnostic is not a user-facing technical label. Maintenance stays the fixed 045 four-field operation: bounded ID pages, reviewed digest, fresh guards, sequential literal-ID update/readback and assignment/link receipts; no generic CRUD endpoint or direct browser service role.

## 048 — Theme verification integrity

Use the existing appTheme resolver, not a second theme source or OS listener. Its explicit transient accepted-input inspection state supports Health without reading `.dark` as the expected answer. Verify both themes and deliberately corrupt class/scheme to prove failure; restore prior resolver input in fixture cleanup. Auth/session invalidation must clear theme even outside product routes. Preserve unknown-save intent and late-response cancellation. Dark CSS tokens must outrank base defaults, with text/non-text contrast measured without weakening thresholds. Hosted cleanup completion requires real full-page evidence, never fixture success.

## 045 — Assignment immutability and text projections

Do not write daily text copies or introduce a replacement version/cache store. Validate native IDs/owner and all assignment fields, resolve current Pair text through bounded projected ID batches, fail closed on broken links, and preserve Pattern/history projections. Response `_snapshot` names are a transitional DTO contract only. The four physical-only optional legacy fields were the migration bridge; 051 full hosted verification now permits their removal from Test. D23 requires their absence and unchanged required fields/RLS, while D01 still compares the full generated schema. No new text writes or blanket mismatch whitelist. Use request-local reuse only. Old source receipt remains an original artifact; explicit removed-field decisions are separate. Maintenance is an offline reviewed tool, no generic update endpoint. Test legacy rows, text edits, inactive eligibility, partial/lost-response unset, exact IDs and ownership with real domain functions; synthetic SDK fixtures are not hosted enforcement. Original immutable-text instructions are superseded only for the 045 approved behavior.


## 044 — Historical Functional notification settings evidence

Use centralized scoped TR/EN notification copy, real forms and existing save controller; do not add diagnostic jargon, permission mocks as product facts or a second save/delivery route. A synthetic device prop can exercise denied/unknown rendering; production default must remain UNKNOWN without a verified bridge. Success requires backend VERIFIED, and unknown retry/check must retain the original revision/payload. Controlled wait injection tests auth retry timing and actual cleanup without reducing timeout/assertions. DOM tests wait for committed state, not merely an invoked callback. No live SDK/provider traffic in these tests.


## 042 — request admission and supported notification boundary

Keep principal reuse inside the same request's first admission; the two-check Home reopen/You read measurement is not a write budget. Revalidate identity, ACTIVE, consent and lifecycle at subsequent protected boundaries. A normal first-daily operation must stop if reset begins during SDK IO; only the coordinated reset path may continue. Test actual App routes while parallel startup reads are pending or rejected, as well as provider state. Global helper IDs must be unique; readiness SS10 remains and startup uses SS11.

The user-relayed Fode/Base44 Support contract supersedes the historical 033 machine/secret preparation below. Use the shared current-native-admin guard; never manufacture platform owner fallback. Remove unsupported machine transport code. Inspect the installed SDK's actual response envelope, accept only the reported sent envelope with both channel fields, and treat channel internals as opaque. Preserve UNKNOWN/intent readback after malformed, timeout or 502 outcomes; no fallback resend. A local wait deadline does not cancel SDK work. No unsupported eligibility query or fabricated permission is allowed. Entry remains disabled; local checks cannot certify workflow/native delivery. [042 contract and evidence](reports/SHINKA_CORE_AUDIT_042.md).

## 040 — deletion regression integrity

Exercise actual component → service → Request/Response handler → native operation/repository/journal/readback with ordinary SDK IO substituted, not a serialized fake transaction. Preserve deterministic before-fix failures and distinguish fixture scheduling corrections from product defects. Scope pass metrics to safe IDs/counts/stages/durations; report data writes and journal overhead separately. Completed metadata never replaces fresh absence checks. Failed/unknown outcomes must not become automatic destructive retries. Keep Heavy UI LOCAL_BROWSER and all normal Health deletion checks synthetic. [040 execution evidence](reports/SHINKA_TEST_DELETION_STABILIZATION_040.md).

## 039 — audit and result integrity

Bounded generic lists must expose truncation via an extra sentinel or reject overflow; never infer completeness from exactly one full page. Project requested fields, validate all returned owners (including sentinel) and reject malformed/duplicate IDs. Feature pagination and pre/post authorization cannot be removed to improve counts.

Unknown writes keep their exact intent across UI actions and failed read-only checks. Privacy/lifecycle rejection clears old rendered values and profile fallback; logout stops that component's future work as well as late completions. Test helpers must be unique within each in-app group, not only in the full local registry. Evidence joins include real canonical outcomes/source locations; static checks claim only source properties. [039 regression and measurement contract](reports/SHINKA_CORE_QUALITY_MILESTONE_039.md).

## Historical 037 — light policy superseded by 048; date validation retained

The historical 037 decision replaced the earlier system-theme requirement; 048 now permits verified manual light/dark. Bootstrap still defaults light, with no OS listener or screen-local palette. Date validation must precede recovery/replay shortcuts as well as fresh writes; partial receipts cannot bypass current server day. Preserve unknown-outcome and normal explicit repair behavior. Synthetic native CRUD tests are evidence of code paths, not distributed atomicity.

## 036 — field/modal and diagnostic boundaries

Keep one parent-owned time value and a disposable selection draft; portal dialog forms outside profile forms and stop submit bubbling. Editable modal controls participate in focus traversal; consume layer history before closing/reopening. Keep original daily deadline and generation checks; safe error codes only. Test device locale via browser context or pure resolver inputs, never invisible language buttons. No live cause inferred from generic error copy.

## Historical onboarding engineering contract — 035

Use existing OnboardingScreen form state and backend resolver; generation/session checks guard async UI completion. No new large screen/state framework. Reuse FieldError across fields without circular imports. A/P combobox replaces the historical cascade standard below; query is ≥3 characters, matching is displayed-name literal substring, and only explicit provider ID selection can save. Worker public-data guards remain; no browser hierarchy cache, fuzzy match or complete-world claim. Actual handler/component regressions and registry/Health execution are required. [035 audit, execution and evidence](reports/SHINKA_ONBOARDING_AUDIT_035.md).

## 034 — session generations and paced continuation

Keep coalescing inside a session generation; reset invalidates both in-flight ownership and the last success. Actual AuthProvider/route tests are separate from pure helpers. Controlled scheduler/wait/clock dependencies preserve production defaults; no global timer patch or longer test timeout. Recheck generation and between-request budget after every pacing wait; unknown writes reconcile by status only. Native readiness requires exact named rows and valid sample counts. The initial 034 browser attempt was NOT_RUN under its installation blocker; the resumed 034 report separately records 649/649 on both engines. Those results are historical, not 039 evidence.

## Historical 033 — machine credential scope (superseded by 042)

The scheduler-only server callback is separate from authenticated User/admin principals. Only trusted backend composition may provide it; request roles, owner IDs or workflow flags cannot choose authority. No fallback from failed machine admission to a user session. Validate before client/work/provider construction; retain fresh recipient lifecycle/preference/consent and write/send checks.

Use the platform-supported node:crypto timingSafeEqual on the fixed public 64-lowercase-hex credential format; never implement a comparison loop/crypto primitive. Each admission reads current configuration within the request; no global credential/auth cache or value logging. The real entry leaves the prepared verifier unbound. [033 scope](reports/SHINKA_SCHEDULER_AUTHORIZATION_033.md).

## 032 — native evidence and credential boundary

Native permission/registration must use a documented Base44 wrapper contract; browser Notification.permission, user-agent and PWA behavior cannot substitute. Do not invent bridges or token stores. OS permission, persisted app preference, platform recipient/device eligibility and sending activation are independent claims. Source/credential presence cannot produce native PASS. No new dependency or runtime permission UI is needed for preparation; keep unverified state honest. [032 inventory and owner plan](reports/SHINKA_NATIVE_NOTIFICATION_READINESS_032.md).

## 030 — narrow integration contracts and fresh caller admission

**Historical 033 scope amendment (superseded by 042):** the following 030 description remains the manual/unbound-entry baseline; its keyless/session-only assumption is superseded for the prepared scheduler machine path by §033. General admin guards are unchanged.

Use the existing shared native-admin guard, repeated at protected work boundaries; no scheduler-specific role shortcut. Authenticate before lifecycle service-role construction. Keep ReportedPushInput and Promise<unknown> in the backend provider boundary; do not augment the whole SDK or add project-wide any. Runtime validation precedes narrow nullable-field casts. Unknown provider results/errors never establish sent/no-send semantics. Test adapters may establish explicit synthetic acceptance; evidence must identify that substitution.

## 029 — notification boundaries

Keep time policy, owner admission, delivery state and bounded traversal in small shared modules. Platform-specific SendPushNotification encoding/decoding/eligibility and scheduler verification require authoritative contracts and backend-only bindings. Health must use a fake provider/clock; production wiring never auto-enables a workflow. New optional model fields are explicit authorized extensions to the immutable original source receipt. No distributed-lock/idempotency promise from worker memory or readback.

## 027 — measured quality closure

Use production assets plus the real SDK with synthetic HTTP interception for comparable route timing (`scripts/measureTransitions.mjs`); block external traffic and label results laboratory-only, never field INP or hosted proof. Keep cold/first destination and revisit separate; report feedback, visible, usable, call counts/bytes and long tasks with sample count. Keep the existing byte budgets. The canonical `rejects` helper must prove a rejection actually occurred even when no error code is specified; no-op success cannot pass a negative assertion. QM04 protects this rule. Heavy performance and actual-App navigation checks stay local; normal Health uses bounded synthetic helpers.

## Mobile regression and delivery — 026

Use the 037 light-only policy (superseding the original 026 system owner), semantic text/surface/on-primary/control colors and computed contrast checks. Do not add an independent theme state, global touchmove prevention, zoom lock or a retained private exit tree. Shared picker presentation must not fork business rules. A modal history entry is limited to the lifetime of its layer; no root back trap. Keep controls/text accessible with document scrolling and 200% text.

Refresh must coalesce, retain confirmed data/drafts on ordinary failure and invalidate on known privacy/session changes. Unknown writes retain one intent and cannot be silently replaced by a new action. Use controlled promises and observed DOM in new tests, not sleeps or inflated Health budgets. Run the new mobile experience matrix in both existing engines, alongside all retained regressions. H13-012 remains LOCAL_BROWSER, H13-013 remains external/manual; neither becomes a synthetic device PASS. Exclude only the verified-unused generated sidebar CSS source; adding a sidebar importer requires restoring its CSS source. Existing 500000/165000 JS and 90000/16000 CSS limits remain.


## Synthetic helper timing rule — 025

Keep controlled time fixture-local: inject scheduler dependencies, never patch production global timers. Production adapter defaults and provider policy stay unchanged. A test deadline must exercise the real abort/cleanup path; an arbitrary sleep is not evidence that cleanup occurred. Observe DOM mutations with a bounded, abortable waiter; remove observers, timers, listeners and roots on completion/abort. Fixture ownership is registered through `context.cleanup`; all registered disposers are attempted synchronously, and cleanup failure cannot cache success.

A helper's 5s bound is capped by the remaining 20s case budget; both check monotonic elapsed time so delayed timer delivery cannot accept an over-budget result. Stop dispatch on timeout/abort, close progress publication and exclude all unfinished/late work from the run cache. Only completed successful helpers are reused; a new Health context starts empty. Keep safe partial progress (IDs, closed stage codes, durations), not exceptions, request bodies, credentials or fixture data. Local scheduler fault injection does not establish background-tab behavior or provider failure. The complete local Chromium/WebKit gates must continue to assert the existing behavior.

## Targeted Health evidence rule — 024

Never collapse SDK/query/service/read errors into a claim that a schema or content is absent. Use `healthReadDiagnostics` at the server and invocation boundaries; never pass raw exceptions into Health evidence. Require array/ID shape before a readiness success and an exact nonnegative safe integer before measured count. Preserve current PASS predicates and per-run memoization. Download/parse unavailability is different from successfully evaluated content inconsistency. An 18s total invocation deadline, further bounded by remaining case time with a 250ms evidence reserve, preserves diagnostics before the 20s case deadline. HC-050.2 permits one shared readonly HTTP429 retry after a completed rejection, respecting Retry-After and reserving at least 1s for the retry. No mutation/auth/shape/timeout retry or remote cancellation guarantee.

## Privacy implementation standards — 023

Use the explicit owner-erasure scope and closed endpoint, not a new general system delete grant. Keep ordinary immutable/admin rules unchanged. Share delete/readback logic with admin cleanup; every mutation and indirect reference is scoped. Keep confirmation separate from opening/reading, persistent request separate from UI busy state, and native identity removal separate from post-removal status capability. Recovery is bounded and never blindly starts a new request. A failed verification does not certify absence or permanent erasure. Local fixture tests must include positive cleanup, partial failure, native-removal response loss, current guards, other owners and meaningful UI assertions. Future platform/device/provider evidence stays separate from active Health. No auth/health values in diagnostics.


## You implementation rules — 022

Keep shared profile input/Sun/GeoNames validation in one authority; do not unlock onboarding's ready-profile mutation guard for You. Use a purpose-specific closed update endpoint and filtered owner/previous values plus exact count/readback. Never describe native updateMany as CAS. Separate confirmed values, draft, pending intent and outcome; a timeout is unknown and late UI results must not restore a prior user. Verify same desired state before retrying a write; observable conflict needs explicit reopen/review. Keep errors/localization central and personal fields out of diagnostics and storage.

Actual YT handler/ordinary-SDK tests and YU components cover positive/negative/retry paths; current Health references those executable assertions. Shared Birthplace components live in features/profile; tests retain the same selection/cache behavior. No source-copy or security check is weakened for a green result. Physical device and deployed acceptance stay separate from Chromium/WebKit and local synthetic evidence.

## Pattern implementation rules — 021

One shared candidate comparator for Home/Pattern; one calculation module for window/rank/timeline. Keep SDK bounds and projection validation in the reader, auth/dispatch in handler, deadline/response in service, stale completion in controller and display in components. A limit sentinel/invalid row produces an error, never partial EMPTY. Never persist a summary merely from opening a read-only screen, interpret current mappings as old assignments or claim native uniqueness/transaction isolation. PT/PU and actual-App tests execute actual modules, not source-string-only behavioral assertions; published and physical acceptance stays separate.

## 019 corrective rules

Retain narrow responsibilities: diagnostics → safe metadata/counters; repository → SDK paging/ownership; executor → durable stage and result; hook → user interaction/recovery. Keep specific safe errors and stages through catch boundaries. Missing-row idempotency requires an actual successful absence read; permissions/network errors are not missing data. Page a shrinking deletion collection from offset zero and cap writes; never advance an offset through concurrently removed rows. Reconcile old checkpoints, avoid rewriting unchanged checkpoints, and never cache authorization to reduce request counts.

An evaluated boolean predicate, nonempty measured result and matching case/build/catalog/source identity are required for PASS. Empty helper sets, absent runners/no-op returns and incomplete results fail. Keep the server plan aligned with the executable catalog via H16; future/local/external requirements remain visible but undispatched. Isolated fixtures must drive actual implementation helpers, inject failure/race/loss and assert results. Native platform guarantees cannot be invented from fixtures. Use meaningful mobile text-resize/focus and performance measurements; no fixed-success Web Vitals evidence.

## 018 runtime/regression and recovery boundaries

This supersedes the 017 normal-Health JSON measurement workflow. Local tests retain the real viewport contract; no import UI or hosted measurement script remains. Shared executeTest passes a child AbortSignal, safe ID/stage and deadline; onboarding fixture waits/delays observe it, unmount and remove their frame on abort/finally. syntheticProbe propagates cancellation and memoizes helpers within one run. Do not dispatch new tests after cancellation.

Use a single deletion verification helper for executor and read-only lookup/status. Completed checkpoint/audit metadata is not rewritten on every resume, but every cleanup scope is reread for late residuals. Do not cache role/target authorization. Stage passes yield after bounded elapsed work; an in-flight SDK call is not physically aborted. Internal request errors preserve sanitized code/stage/request ID; a client timeout remains unknown. Unknown responses never trigger automatic destructive retry; only acknowledged partial progress permits bounded continuation of the same operation under 019. Normal Health report reads/writes retain immutable runId/digest behavior.

## Historical probe/history/deletion standard — 017

This section supersedes old N/O and maintenance deletion wording below. Use one browser measurement contract with actual top-level viewport, exact build/source/environment and freshness binding. Unmeasured => BLOCKED, never PASS/N/A. Do not weaken frame security or raise timeouts to hide failures. Close measurement pages in finally; abort runners at deadlines/navigation and reject stale UI completions.

Keep Health persistence separate from dispatch: validate, lookup existing run, reuse signed uploaded artifact on retry, create once where observed absent, read back exact fields/digest. No silent catch-all loss of stage/request ID, no raw provider logs, no rewrite of historical reports. Native uniqueness/upload atomicity are not inferred.

Delete target admission is distinct from actor admin admission. Keep cleanup bounded and resumable, preserve signed target/scope binding and retention, and verify actual absence after reconciling old checkpoints. Do not reintroduce mandatory operator/window/global-pause UX. Existing code-path auth/consent/ACTIVE/open-job guards stay; future background target writers must use the same lifecycle boundary before activation.

## Native persistence standards — 016

Keep mutation responsibility in narrow native modules and reuse existing validation/calculation. Ordinary Entity create/update/updateMany are not transaction/UNIQUE/CAS evidence. For immutable daily assignments use insert and deterministic reconciliation, never upsert. For date mutation bind receipt/owner/intent, compare revision, verify affected counts and reread actual state. Persist business consent time once; preserve it on retry. No fallback clock/naive-Z patch.

Normal write/readback must precede reset progress. The historical 016 operator-maintenance contract is superseded by the 017 target-scoped confirmation/lifecycle contract; pre/post admission is not distributed fencing. Tests exercise actual native handlers with ordinary SDK-shaped CRUD, faults and independent reconstructed clients; label those synthetic, separate hosted evidence. Existing historical atomic protocol fixtures do not enable production behavior. No SQL tooling/driver/CI requirement. [Current contract](SHINKA_BASE44_CONTINUATION.md).

## Onboarding boundaries and regression

Keep copy in the canonical onboarding catalog; do not invent translations or an algorithm for unresolved source rules. Keep transient name only in the bounded session helper and health form state only in memory. No URL/analytics/log payload may contain name, DOB, place query or cycle data. Never infer owner from a client field. Use the same backend validation, route resolver, shared guards and domainAtomic adapter contract rather than parallel rules or generic service-role CRUD.

`AUTH_TESTS`, `ONBOARDING_TESTS` and `ONBOARDING_UI_TESTS` join the existing canonical Foundation runner. The UI fixture injects fake provider and persistence adapters and a private in-memory name store; Health execution cannot initiate real OAuth or write product rows. Static inspection rejects duplicated approved onboarding validation copy and frontend GeoNames credential/host/geolocation use. Missing live dependencies are Health BLOCKED/external states, never green by fixture substitution.

## Historical ON-04 cascade regression — superseded by 035

The explicit 2026-10-20 product decision is recorded in SOURCE_OF_TRUTH; its new selector/help/status copy is centralized in onboardingCopy.js. Preserve the earlier exact-copy receipt. Keep provider hierarchy validation in the existing backend adapter and transient UI races in birthplaceSelection.js. Do not persist the path, infer a country, autoselect a result, accept an administrative record as a settlement, assume childrenJSON pagination, silently truncate lists or add a new UI dependency. B01…B18 and U09…U12 run through the local canonical runner; H10-003 retains only pure helper checks in 018. Fixtures remain synthetic and cannot close H10-004. Native keyboard/device observations must be recorded separately from programmatic selectOption tests.

## Maintenance regression boundaries

Internal Build/Health and probe implementations load through lazy routes after existing access guards. The exact probe route constant and lightweight AdminGate stay eager; tests/catalogs/measurement code must not enter the normal entry closure. H03-010 inspects actual static import/re-export edges, cycles and forbidden backend→frontend imports; the production measurement checks emitted bytes. Tests exercise injected bad edges as well as the real graph.

`node scripts/measureMaintenance.mjs /tmp/shinka-measure` enforces new measured regression budgets: initial production JS ≤500,000 raw / 165,000 gzip bytes; CSS ≤90,000 raw / 16,000 gzip bytes; no initial test modules, static cycles or page exceptions. These allow modest headroom over the measured fix and are not LCP/INP targets. Keep field performance separate. Preserve the shared 44px touch minimum; test Chromium and WebKit after form/layout changes. See [mobile evidence](reports/SHINKA_ANDROID_IOS_COMPATIBILITY.md).

Prefer cohesive forms, resource-list presentation and controllers; no artificial line-count cap or compressed long-line application code. Generated data and fixtures are assessed separately. List labels use one linear count pass for duplicate context, not repeated nested scans. The historical hierarchy cache (16 entries/1 MiB/60 seconds) was removed in the Base44 combobox change; birthplaceSearch retains only transient results and no cross-picker cache. Never cache owner profiles or writes. Ignore late SDK completions; do not claim invoke cancellation that its API cannot provide. User-started completed Health runs retain audit persistence after navigation, with duplicate starts and stale UI updates prevented.

Active build history obeys the permanent five-package rule in DEVELOPMENT_RULES. Run `recordBuild.mjs --check`; source and generated output must agree. H01-006 and M01…M05 cover this policy. No security or evidence check may be removed solely to make the result green.

## Consent business-clock regression

Never equate native row creation with user consent time. Preserve validated persisted UTC granted_at and reuse it for immutable history. Tests must include zone-less/missing/invalid native metadata, invalid business instants, post-write lost responses, partial recovery, conflicting rows, independent-worker limitations, consent/account/deletion changes, NULL durations and no-write Skip. Coalescing is explicit, bounded and worker-local, never described as durable atomicity. SDK mutations remain in the adapter; reconciliation and grant validation are separate responsibilities.

## Admin navigation regression boundary

Keep destination inventory/localization, role decision, menu interaction and panel presentation separate. Do not repeat `role === admin` authorization in navigation components; AuthContext exposes the derived decision while backend guards remain authoritative for operations. Never add profile-related product writes to navigation handlers. Keep the panel lazy and the single-link profile entry small; its route and lightweight entry must not eagerly load Health/tests. AN01…AN08 join the canonical runner and H12/H13; `checkAdminNavigation.mjs` exercises the real App with CLI-only SDK substitution, TR/EN, keyboard/Escape/focus, 360/1280 layout, both tools and return, denied direct routes and zero product writes. The ordinary disabled icon is intentional until the full You workflow is authorized.


## Daily implementation boundaries

> Historical contract (superseded by the current 016 native contract above):
> Keep source manifest/backend astronomy out of the initial frontend graph. Import planning, SDK batches, phase calculation, selection, persistence and UI have separate modules. The write-surface tripwire adds exactly one upsert call in base44ContentLibrary and one in moonImport, both reachable only through strict admin apply dispatch; arbitrary writers remain rejected. Dry-run and Home must never trigger import. No native atomicity can be inferred from SDK method naming, synthetic concurrency or a local lock. Tests must assert production refusal until a verified adapter is explicitly added. Preserve actual selected category, immutable daily assignment and current bilingual text, bounded history and distinction between source/technical failures and UNKNOWN.


## Historical checkpoint — Calendar engineering requirements — Buildmarker-012

Keep date selection, editing identity, validation, cycle calculation, authorized snapshot reading and transaction publication separate. Reuse the shared Home cycle engine. Dates remain YYYY-MM-DD; UTC arithmetic is only integer calendar-day arithmetic, never conversion of an entered local day. A production mutation must never be enabled merely because a method named transaction/upsert exists: verify cross-worker owner serialization, crash recovery, receipts, guards and atomic publication to every authoritative reader.

Canonical CA/CU tests cover actual lifecycle, both neighbors, 14/15, local dates/DST, full pagination, NULLs/source examples, lost response, independent workers, no-consent/regrant/deletion, stale UI, unchanged Home and live-capability refusal. H08/H11/H12/H13 execute the same isolated contracts. Native evidence remains separate. Strict typecheck/lint remain enabled; no exclusions were added for Calendar or unused auth templates.

## Historical checkpoint — Test Tools implementation rules — 013

Keep UI/catalog/authorization/preview/persistence/execution separate. Only the two declared actions reach the executor. Server-controlled persistence scans target-filtered pages with explicit metadata fields, rejects malformed/duplicate pagination and foreign indirect references, and fails rather than truncates above the bounded 20,000-row safety ceiling. Cleanup snapshots IDs before deleting so offset pagination cannot skip shrinking pages. No unbounded parallel deletes.

> Historical contract (superseded by the current 016 native contract above):
> A coordinator interface is not a production guarantee. Do not enable delete/reset with an environment flag, SDK upsert, local mutex or schema assertion. Prove shared writer/roster fencing, durable job uniqueness/receipts and crash recovery before supplying a production coordinator. No persistent job stores normal profile/cycle request bodies. Fixture-only transactions remain under the canonical test tree. Hosted function entry wiring, current-User admission, reset override, protected-history scope and both browsers are part of regression coverage.


## Historical checkpoint — OD-012 and release tooling — 014

Filter supported observations only after fixing the last-three window. Preserve valid dates and distinguish no observations from all unsupported observations; never catch general technical/access failures as UNKNOWN. Keep unavailable calculation copy central. Release scripts must produce reviewable metadata/artifacts, never automatically deploy, import, reset or delete. Entity-only full sync requires complete inventory comparison; a directory with only the new schema is unsafe. Read-only CLI evidence must omit records, credentials and raw exceptions.
