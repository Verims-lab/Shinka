# SHINKA — Business Flow Contracts

**Document:** SHINKA_BUSINESS_FLOW.md
**Status:** ACTIVE — contract summary with scoped implementation
**Current BuildMarker:** Buildmarker-159
**Last Updated:** 2026-12-30
**Authoritative Source References:** SRC-01 İş Analizi v2.5 (primary), SRC-02 Use Case v1.4
**Purpose:** Translate binding business behavior into implementation contracts.
**Scope:** Account, Onboarding, Home, Calendar, Pattern, You, Health Consent, Daily Content, Notifications, Data Protection.
**Implemented:** Data/security foundation plus authentication/onboarding screens and guarded contracts; approved Sun/TR/consent/durable-route decisions are implemented; CLOSED_PENDING_BASE44_VERIFICATION.
**Not Implemented:** Hosted acceptance for native daily/Calendar/Pattern/You/privacy flows, permanent platform/provider erasure and production notification binding/device delivery (029).
**Open Decisions:** OD-002 resolved by explicit user approval, 2026-10-20 (OD-003 repository auth policy implemented; live provider proof remains external)

## Current journey and recovery

1. Introduction → Welcome. Both 18+ and Terms start unchecked. After both are checked, a ready policy and prepared handoff enable Apple/Google. Verify the returned identity and current acceptance before routing to personal progress. Returning users resume the first incomplete step. A missing current acceptance needs verified completion or the legal gate.
2. Name is optional. Profile requires adult date of birth. Optional time and selected birthplace can be cleared. Progress after initialization follows a verified preference write and a final profile check. A concurrent profile requires fresh progress.
3. Cycle is optional. Skipping without health input creates no consent or period. Supplied health data needs explicit `health-consent-v1.0`. Reconcile an uncertain save against the original cycle intent, checking grant, event, period and the expected settings or their absence. Keep the draft while unresolved.
4. Preparation may dispatch one initial assignment. For an admitted owner and eligible server progress, a transient or uncertain result can show temporary Home. The first read-only check waits for both five minutes and any longer server delay. A verified daily record replaces it. Access denial stops the path. A permanent content or schema failure stops the temporary pair even on a late reply or an existing-day check. It cannot trigger another write. After a permanent stop, reloading the same tab at FIRST_SHINKA_DEPENDENCY shows the existing localized empty state without a daily request. A fresh ACTIVE_EXISTING_USER snapshot retains navigation and can recover through `existing` while the stop flag remains. See [content](SHINKA_CONTENT_MODEL.md).
5. Home, Calendar and Pattern are retained tabs. Calendar selects one day and offers eligible start-date actions. A move keeps the period ID. Never infer a second save from a timeout. Pattern reads themes and lunar data independently and creates no daily record. Profile (`/you`) preserves hidden notification fields when language or appearance changes.
6. A granted owner can enter withdrawal from Profile. `/account-privacy?intent=withdraw` opens the guarded confirmation and hides deletion in that flow. Only explicit approval starts the request. Account erasure is a distinct process. Reopening or checking status cannot authorize another request.

A new daily assignment requires a single ACTIVE profile. The worker allocates an empty row, binds its ID to the server-local day and conditionally fills that ID. A fresh authenticated hydrate can return `pendingDaily` with `FIRST_SHINKA_DEPENDENCY` after a skipped cycle. This permits a new preparation attempt after any server cooldown. Preserve permanent stops. Reopening Home normally uses `today`. On a waiting card, passive checks use `existing` and an explicit pull after the wait can use `resume` for an already bound day. No binding means no write by `resume`. After a server-observed unbound state, a deliberate user pull can start `today` under fresh admission and the same conditional binding checks. Absence never schedules a new write. A prior verified daily still establishes prior progress. Recheck eligibility and the current consent before selection. Only a verified assignment can replace the temporary pair. The [storage rules](SHINKA_DATA_MODEL.md) apply to Home and the inactive scheduler.

[153 changes and evidence](reports/SHINKA_TARGETED_FIXES_153.md) · [152 change map](reports/SHINKA_HEALTH_ALIGNMENT_152.md)

### Calendar after skipping cycle setup

The first start requires the user’s explicit health choice. The server records one intent, the active grant and its event, and the period. Existing consent skips the grant writes. Each add, move or confirmed delete requires a verified result for the exact operation. A move retains the native ID.

If the change is visible but the receipt is still pending, Calendar can complete that receipt separately on the active screen or after a fresh opening. It sends no second period change. The server must verify the same native result, access and active consent again. A missing period after add, competing receipt, inconsistent event or withdrawal prevents confirmation. The user can browse while uncertain. There is no technical continuation button and no automatic replay.

### Returning to a retained screen

On a same-day, same-zone return, Home coalesces passive events within one second of the last request. A later reveal resolves the current MessagePair text for the saved assignment. Hidden tabs do not launch a reveal request. A new context bypasses this shortcut. Pull to refresh and access-loss handling remain separate. Completion still requires a persisted daily ID. A Calendar edit conflict requires a fresh view and the current revision for a new intent. An unsent move or deletion may be withdrawn only by its original issuer on a proven conflict. Refresh before a new intent. Preserve the original receipt for an uncertain outcome. A continuation must protect its receipt before dispatching an unfinished change. A passive read never completes a save.

> Numbered package entries below preserve the decisions and evidence of each build. Later approved changes take precedence for the affected behavior.

## 120 — Profile and preference saves

An unchanged profile closes without a save. A changed profile, language or appearance is shown as saved after server verification. You leaves the account's existing notification choice and schedule intact. A failed or uncertain request keeps the applicable draft and the verified prior values. [120 measurements and tests](reports/SHINKA_YOU_SAVES_120.md).

## 112 · Daily write certainty and Calendar read presentation

Keep Calendar transport failures in the read channel, including first load and offline. A verified view can stay visible and stale, without mutation authority. Owner/privacy/consent denial and actual mutation outcomes remain separate. Home reserves `today` before dispatch. A settled backend 429 that explicitly proves it has not entered daily persistence allows one visible, paced automatic `today` attempt under the server wait. An unmarked or ambiguous failure, transport timeout and `NO_CURRENT_DAILY` alone cannot reopen the same-context write fence. `existing` does not create or sync preferences. First Shinka keeps its separate existing readback rules.

## 111 · Welcome and quiet refresh

Both age and Terms declarations with a usable current policy are required before issuing a single Apple or Google intent. They do not certify Terms acceptance; the server still checks current version, verified identity and its recorded acceptance. An already admitted account resumes normally. The ordinary initial/new-day Home assignment is distinct from same-day recovery. Background/foreground, tab and pull normally use existing-day reads without a timezone write or mutation replay. The 112 exception allows a paced new attempt only after the server conclusively rejected the previous call before any write; an uncertain first dispatch is verified only by reading. Calendar shares fresh and in-flight projections, honors cooldown and recovers via existing pull/foreground/reconnect/tab reads. Neither read path advances a pending Calendar operation; success needs matched durable proof. Session/owner/Terms/health loss clears protected data, and unverified Calendar projections never authorize a write.

## 108 — Late daily assignment and verified greeting

While the first assignment invocation is unresolved, preparation can inspect admitted progress but cannot submit another assignment. A late settlement can trigger a second read after the server wait. On an admitted Home, the greeting uses a newly verified Profile name or clear while an older daily result is retained. A later verified daily read can update the name again. The greeting never changes the daily pair or exposes a name after access loss. [108 evidence and acceptance](reports/SHINKA_RELEASE_READINESS_108.md).

## 106 — Onboarding and First Shinka recovery

A failed acknowledgement is distinct from a failed write. ON-05 uses an admitted comparison of the requested date and settings against the owner's saved consent, event and period. A partial match preserves the original grant time and data. Only an explicit Finish may retry a safely returned, checked request with the same input and ID. Optional Skip remains session-only until a daily record establishes completion. [106 evidence and verification](reports/SHINKA_ONBOARDING_LIVE_RECOVERY_106.md).

## 105 — Period changes in Calendar

Only explicit save, move and confirmed delete can change periods. When the result is uncertain, the user can browse and refresh. Confirmation requires the current server projection and matching original receipt. An explicit admission 429 before dispatch can unlock ordinary actions after a verified, writable read with no pending work. A missing receipt after a lost response does not prove that a request failed. Durable incomplete operations remain protected until authoritative resolution. [105 decision](reports/SHINKA_CALENDAR_USER_FLOW_105.md).

## 103 — Calendar confirmation and refresh feedback

A confirmed Calendar write remains confirmed if a later month refresh fails. That failure is a read/view problem, not a reason to repeat the write. Browsing retained data stays available; new add/change/delete actions wait for an authorized fresh projection. PENDING, uncertain, consent or access failures never produce success. Original read-only Check and explicit same-operation Continue remain distinct. [103 investigation, execution and acceptance](reports/SHINKA_CALENDAR_FEEDBACK_103.md).

## 102 — First health grant and Calendar recovery

An explicit first period save may persist consent before its event or period. PENDING is not failure evidence. Read-only Check preserves the intent; a separate explicit Continue after the server wait can complete that same receipt once, using the original grant instant. Changed owner, current Terms, withdrawal, deletion, mismatched revision/result or a competitor blocks continuation. There is no automatic live resume. [102](reports/SHINKA_CALENDAR_FIRST_GRANT_102.md).

## 097 — Rate-limited Calendar recovery

If the service returns HTTP 429 and a waiting period for an unresolved change, retain its receipt. Check and Continue become available after the specified wait. A user must still select the recovery action. Focus and polling events during a status request or mutation do not start a competing read.

## 096 — Explicit continuation after a fresh Check

After the user checks the exact action and the server returns PENDING, the explicit Continue may consume that result once within the existing 20-second freshness window. The backend revalidates the immutable receipt, current owner, access, consent, competitors and period on every resume. An absent or expired result needs another read. Reopening, changing identity or losing the validated view invalidates the shortcut. [096 delivery](reports/SHINKA_HOSTED_FOLLOWUP_096.md).

## 095 — Continuing a Calendar change

After a failure at or after receipt creation, keep the original Calendar action available for a read-only status check. When the backend proves that the original intent can continue, the user explicitly resumes that same action. A calendar read and an HTTP success alone cannot confirm a period change. [095 evidence](reports/SHINKA_CONTENT_CALENDAR_095.md)

## 094 — Verified and uncertain Calendar actions

Calendar keeps the original action ID through status reads and explicit continuation. A throttled read or a temporarily unavailable database can leave an action unconfirmed. Only the supported readback can advance the UI to a saved result. The audit exercised the published admin preference recovery and restored the initial preference. [094 audit and execution](reports/SHINKA_CORE_AUDIT_094.md).

## 090 — Inspection never replaces a pending write

A recovery date is not selection or a recorded start. Actual starts require confirmed month record evidence; RECOVERY_REQUIRED does not establish absence. Preserve original ID/revision/payload, owner/consent/readback safeguards across date/month/tab changes and refresh. Unknown plus ABSENT is not rollback; PENDING is not APPLIED. Only positive matching evidence retires uncertainty. Persistent pending/conflicting native state remains a real blocker; explicit continuation rereads before using the same intent. [090](reports/SHINKA_CALENDAR_RECOVERY_090.md)

## 089 — Calendar record and interval semantics

The existing backend exposes starts only for the requested month: these are actual record IDs/dates. recordedDays expands saved starts using the configured/default 1–10-day display duration; it does not record observed bleeding on each day. predictedDays contains PREDICTED/MENSTRUAL phase days after excluding recorded intervals; it is not a predicted-start list. The UI never invents an interval start or changes these contracts. Server validation still checks complete history, both neighbours/minimum 15, owner today, consent, ACTIVE/lifecycle, revision, original action ID and readback. Normal inspection clears on changing month because projections are month-scoped; explicit unsaved moves retain their original ID/target across month/year/tab navigation in memory. No persisted draft/health field is added. [089](reports/SHINKA_CALENDAR_SIMPLIFICATION_089.md)

## 087 — Profile entry position only

The same verified ProfileAccess link/menu opens You with the existing locale, including the current self-link on You. Only visual placement changes. Authenticated progress, owner data, privacy actions, account state, Back/history and optional fields are unchanged. The position wrapper performs no reads, writes or authorization. [087](reports/SHINKA_PROFILE_POSITION_087.md)

## 086 — Home presentation amendment

The fixed localized greeting, optional verified name, source text, daily ID/Pair selection, foreground refresh, error/Retry, privacy clearing and profile navigation are unchanged. Only Home spacing/type and two outer reading surfaces change. The 055 transparent Home appearance is superseded; preparation and every other screen are preserved. [086](reports/SHINKA_HOME_REFINEMENT_086.md)

## 085 — Administrator visual test journey

Admin Panel → Test Tools → Onboarding'i Test Et opens fictional ON-01–05 and preparation. Explicit local declarations and fake Apple/Google responses advance the new-user fixture; optional name and cycle remain optional. Previous screen and Restart apply only to the simulation. Exit returns to Test Tools with the real account unchanged. This rehearsal neither resets real onboarding nor verifies existing-account/OAuth/server-progress behavior; production 071/074/076 rules still apply. [085](reports/SHINKA_ONBOARDING_TEST_MODE_085.md)

## 076 — Unified authentication and verified progress

[076](reports/SHINKA_UNIFIED_AUTHENTICATION_076.md) retired account-mode selection. The 111 decision superseded age-only dispatch. Require both declarations and the ready policy. The staged return and fresh authenticated admission are described in the [current contract](SHINKA_SOURCE_OF_TRUTH.md#decision-precedence-at-152).

## 075 — Approved policy and admission recovery

The owner approved the current https://shinkadaily.com/terms/ document as `terms-v1.0` on 2026-11-20. This is product-owner approval, not evidence of independent legal review. Readiness requires the server setting; HTTP 200, checkbox state and public URLs are not acceptance. Identity → ready current version → explicit owner acceptance/readback → fresh applicationSession → existing first-incomplete-step/Home remains mandatory. External-return/status reads never automatically accept; the existing one-use matching OAuth declaration is the only previously explicit intent carried across login. Old-version drafts clear. Unknown writes are reconciled before same-intent retry. A lagging session after saved acceptance shows check-again without re-writing or a remount loop. [075 evidence and execution](reports/SHINKA_ONBOARDING_RECOVERY_075.md).


## 074 — Historical Authentication and legal admission

New-user provider initiation requires separate unchecked age and Terms confirmations; Privacy is informational. Returning-login mode still requires age and checks actual owner/version evidence after Apple/Google. Current acceptance resumes the verified existing form/Home without rewriting its time. Missing, outdated, failed or unknown evidence grants no product/admin access. An explicit owner/version acceptance appends server-time history and requires readback plus fresh applicationSession before personal hydration. A failed status check never replays an uncertain write; a separate same-intent retry needs verified absence. Health consent, DOB validation and five numbered steps remain independent. [074 contract, source review and execution](reports/SHINKA_ONBOARDING_TERMS_074.md).

## 064 — Admin reset retirement and selected-user removal (2026-11-11)

Admin onboarding restart is retired. New RESET_ONBOARDING preview/execute and admin resume of an old reset are rejected without writes. User removal keeps the existing guarded preview → same-operation cleanup → fresh residual verification contract and retention scope.

Read-only inventory on 2026-11-11 found two RESET_ACTIVE/PROFILE receipts, not failed deletion jobs. Existing owners may complete their ordinary onboarding steps under the saved operation ID and existing write/readback checks; this is limited compatibility, not a new reset command. Until verified DONE/COMPLETED, deletion remains TEST_TARGET_BUSY. Other unfinished legacy states remain fenced for explicit review; no silent completion, abandoned receipt, direct DB edit or new operation replaces them. New/partial/completed ordinary users continue through the existing fresh server routing.

[064 delivery and execution](reports/SHINKA_ADMIN_RESET_RETIREMENT_064.md).


## 062 — Historical Direct start-date management

Keep explicit single-operation saves, the native period ID on move, owner-local today, minimum 15-day spacing and the OD-012 decision. Select the day directly. The former status/continuation buttons no longer apply. Uncertain actions stay fenced until independent verification.

## 071 — Direct authenticated onboarding flow

Anonymous visitors follow Introduction → both declarations and ready policy → Apple/Google. After authentication, verified server progress opens the next incomplete form or preparation. Durable completion opens Home. A missing or inconsistent read stays in loading or Retry. Back follows the 071 session-scoped UX rules. Saved optional choices and server-owned lifecycle restrictions apply across reopen. [071 delivery](reports/SHINKA_AUTHENTICATED_ONBOARDING_071.md)

## 061 — Authentication before personal onboarding (2026-11-09)

Fresh applicationSession followed by onboarding hydrate decides the branch: absent profile → authenticated name; existing incomplete profile → profile completion; ready profile without completed cycle/daily → cycle; verified cycle → preparation; ready profile/preferences plus actual owner daily record → Home. Existing NULL display_name is a completed choice. A native User account alone is not onboarding completion. Errors/unknown envelopes do not open blank onboarding.

Reset stage remains authoritative and keeps preserved name/profile values; a reset PROFILE confirmation is not a new name request. INACTIVE remains denied. Open deletion/health cleanup uses the existing privacy flow. Name is a mounted draft until the existing combined saveProfile readback; reopen before that save can return to name because no choice has yet been persisted. No new durable name/Skip/completion flag or schema. Back never writes or logs out.

[061 implementation and execution](reports/SHINKA_AUTH_FIRST_ONBOARDING_061.md).

## 060 — Account & Privacy status and confirmation

The approved confirmation says account and personal information will be removed from the app, access stops, and permanent deletion awaits verification. It supersedes the long technical 023 confirmation text, not its erasure mechanism. Cancel sends nothing; duplicate confirm shares one dispatch/recovery intent.

Check status only reads the same request. Display verified IN_PROGRESS, verified active removal with permanent erasure pending, unconfirmed result, temporary unavailability/time limit, or required sign-in distinctly. A read failure offers another read. Explicit Continue requires a verified resumable view and fresh native authority. Apple/Google return for a deletion-restricted account opens Account & Privacy and reads the existing request for the native owner. This view offers Check status and, after owner verification, Continue. Onboarding, Terms acceptance and new privacy actions stay closed. A saved receipt still supports minimal read-only status after native removal. An expired receipt requires the original native owner for its request-bound read. [060 evidence](reports/SHINKA_PRIVACY_STATUS_060.md).


## 059 — Single Pattern theme, Lunar Timeline and navigation evidence (2026-11-09)

Current themes response exposes only the summary's primary category. Secondary ranking fields remain internal read-only projection metadata, not a second displayed theme; no schema/history rewrite. Count and latest-day ties, daily-candidate reconciliation and max(first day,today−29)…today window are unchanged.

The lunar read returns the cycle containing server now, bounded by previous and next NEW. Validated WAXING/FULL/WANING starts are the existing lookup quarter transitions, not fabricated intermediate dates. READY requires all four contiguous phase intervals; PARTIAL preserves only provable current phase and no completed timeline. The old strictly-next-Full-only UI is superseded. Entry, refresh, retries and locale formatting remain read-only, with fresh owner/lifecycle admission and immediate privacy/account invalidation. [059 implementation, measurements and acceptance](reports/SHINKA_PATTERN_NAVIGATION_059.md)


## 058 — Narrow core closure (2026-11-01)

A missing forward Moon maintenance tail can block H09-004 while today's phase and next Full Moon remain available. Health must expose that distinction without changing Home/Pattern selection or shortening coverage. 058 repaired only the approved reference tail. Calendar's two foreign-owner PENDING intents stay behind the owner check: their owners use the existing “Check / try the same action” control, preserving action IDs; an admin must not impersonate them or erase receipts. Profile search diagnosis was cancelled without saving profile, preferences or health data. [Acceptance ledger](reports/SHINKA_CORE_CLOSURE_058.md).


## 057 — Shared navigation and reopen recovery (2026-11-01)

Cold/re-admission waits for current settings and session boundaries before mounting product flows; seal the old rendered scope immediately without sending logout. Passive same-session transient verification retains the ordinary view while disabling unverified admin privileges. Real 401/403 ends access. Retry-After applies to automatic and explicit session retries within the unchanged 15s total deadline; no unbounded retry.

TEST_LIFECYCLE_UNAVAILABLE means admission could not be read, not proven logout/withdrawal. Home shows an initial or retained-view failure accordingly; explicit/paced foreground recovery reuses the normal immutable daily flow. A stale local pending wait may be retired after 20s; an obsolete response cannot restore a different session. Calendar PENDING is a separate saved intent: passive read only; no new ID, period write/delete or receipt cleanup. Tab scroll/month/drafts and theme remain unchanged.

## 056 — Focused Calendar corrections (2026-11-01)

Calendar recovery first reads the owner-scoped action receipt and current admitted snapshot. APPLIED requires exact result revision and matching period outcome; it confirms without another mutation. PENDING/ABSENT may continue only from the user's explicit action, keeping the original intent. Passive/foreground reads never write. Status check and at most one continuation share the existing 20-second total budget; exhausted/unavailable checks remain unresolved. Changed revisions/competing intent/validation are explicit conflict/field outcomes, not automatic rollback, a new ID or silent receipt cancellation.

Reload finds durable PENDING through the existing recovery projection. Completed receipts reopen as ordinary confirmed Calendar data; no old success is inferred from an absent receipt. Initial consent time/event recovery and withdrawn/ACTIVE/owner/deletion guards remain. Future dates, >=15-day spacing and OD-012 are unchanged.


## 055 — Focused onboarding continuation

Complete-date client feedback uses trusted server today and the same ageOnDate/validateBirthDate rule as submit/backend. Underage, future or invalid complete dates cannot save; partial editing is silent. Correcting the date restores the unchanged verified save/readback progression. Error focus goes to the adjacent DOB explanation, never programmatically reopens the picker. Consent, optional NULL fields, Back/drafts and account isolation are unchanged.

Missing/invalid APP_CREDITS_V1 produces GEONAMES_QUOTA_NOT_READY, distinct from quota/collision waits and provider failure. Queries are retained only in transient UI state; optional-clear can continue. No request-time provisioning, quota reset or retry of unknown reservation. Preparation/Home transparency is presentation-only; daily generation, ID selection, persistence and onReady timing are unchanged. [055 findings](reports/SHINKA_ONBOARDING_FIX_055.md).


## 053 — Shared GeoNames credits and endpoint classification (2026-10-30)

Birthplace remains optional. Onboarding and You use the same shared credit scope across search, pagination and selected-ID resolution. Cache hits are free. Daily/hourly/collision waits retain selections, query and profile draft; TR/EN says temporarily limited and try later, without a misleading one-minute or midnight promise. Backend Retry-After seconds survive service normalization; only explicit user retry runs again. Account/lifecycle/consent rules are unchanged. Missing quota provisioning blocks provider-dependent work rather than granting uncounted traffic; it does not invent a birthplace or rewrite an existing selection.


## 052 — Calendar and Pattern read recovery (2026-10-30)

Calendar/Pattern tab return, focus, visible and online events share bounded read admission. Offline events pause read attempts until online; logout seals the old controller. Retry is a fresh read after a completed failure, coalesces while active, respects Retry-After and can retire an expired pending slot. It never generates daily content or automatically replays a Calendar mutation. Unknown save remains the existing same action ID/revision/payload flow; response validation remains mandatory. No ownership, onam, reset/deletion gate is relaxed.

[Findings, execution and APK acceptance](reports/SHINKA_CALENDAR_PATTERN_052.md).


## 051 — Core Reliability & Performance

Onboarding → persisted first Shinka → Home and the existing Calendar same-intent/unknown-result flow remain authoritative. Returning to Pattern refreshes both read-only sections without generating an assignment. Confirmed content may remain visible during refresh; retained visibility and freshly confirmed content are distinct measurement milestones. Health maintenance is not a product/user deletion flow.

051 ordinary user flow and preferences remain unchanged. Retained Pattern becomes fresh on tab return without clearing confirmed cards. Historical daily-field maintenance is not account deletion and cannot unblock an active deletion/reset. Completed deletion permits maintenance only after native identity absence; retained assignments and tombstones survive. Health INCOMPLETE/recovery runs stay protected.

## 046 — Section backgrounds
Visual-only change. No flow, data, consent or navigation behavior changes; the backdrop follows the rendered section and never blocks interaction.

## 045 — Daily assignment and display

ON-06 creates a daily assignment without duplicated text; success returns its verified ID and current linked MessagePair TR/EN content. Reopen reuses the assignment and reads current text, including when the Pair is now Inactive. Missing/bad links keep the friendly retry/error flow and safe reference-stage/ID diagnostics; they never trigger reassignment. Daily duplicate selection still uses generated_at then ID, keeps every candidate and counts all candidates for repeat exclusion. Only category/pair differences constitute assignment conflicts; stale legacy text differences do not. Home tab return refreshes current content while preserving the main branch's kept-mounted/scroll behavior. Profile/locale/reset/withdrawal do not edit assignments or shared content. No notification is generated by the migration or display change.


## 044 — Historical Notification preference step 1

120 removed the visible notification editor. Preserve existing values during unrelated writes. Consent and product access stay separate from notification settings. The disabled scheduler supplies no delivery proof.

## 042 — current disabled notification preparation

Use current native-admin admission for manual/workflow ticks; platform, not Shinka, supplies creator→owner fallback. Creator role removal does not stop the workflow. Future workflow args must be `{action:"tick"}`; no workflow is created/enabled here. Required app preference/owner/ACTIVE/lifecycle and health-consent checks remain. Device permission/token are UNKNOWN and unobservable via the platform API; missing eligibility API is not a mandatory query gate or permission grant. Only the configured, separately enabled entry can dispatch. Strict sent envelope means provider acceptance; 502/UNKNOWN never blindly retry. See [042 contract/runbook](reports/core-audit-042/support-contract.md); 033 below is superseded history.

Home, Calendar and Pattern have no TR/EN header buttons; persisted Profile/You preference remains the language authority. Parallel startup must keep membership refusal authoritative and block actual product/admin routes and data work until admission. Principal reuse is same request/first admission only; exactly two auth checks is a measured Home-reopen/You-read regression, not a general mutation budget.


## 041 — Home language

Home has no language-change path; it renders the saved Profile/You language. Preference save/readback, reopen and persistence are unchanged. A language change never re-requests or reselects the daily item; the stored TR/EN snapshots of the same record are shown.

## 040 — resumable Test Tools removal

One confirmed preview creates/readbacks the target receipt and start audit before destruction. Its acknowledged START can continue under the same operation ID. Each cleanup pass advances forward checkpoints, at most 100 data-write attempts and an 8-second between-work budget; shrinking pages restart at offset zero. Empty completed scopes are recorded together. A verified scope checkpoint and final audit/COMPLETED write use separate acknowledged passes. Existing valid incomplete receipts resume; existing COMPLETED receipts must pass fresh active User and full manifest absence checks. Residuals rewind to their earliest affected stage rather than creating another operation or silently accepting old completion. Conflicting receipts/actors/open jobs remain blockers.

Automatic continuation requires acknowledged progress, the same ID, current server permission and the existing 12-pass/60-second UI limit with 1.5-second pacing. Unknown results trigger only bounded status reads. No progress stops automatic work with visible stage/reason; explicit same-operation Resume is the next action. Auth/account/unmount invalidation suppresses later UI work, not already-dispatched remote work. Success reads “Kullanıcı silindi.” with scope/retention separately explained; old target identity is cleared. No physical-erasure guarantee. [040 report](reports/SHINKA_TEST_DELETION_STABILIZATION_040.md).

## 039 — uncertain preferences and access-loss behavior

A You preferences save with a lost/ambiguous reply retains its original section, payload and revision. Edit, cancel, fresh save and load cannot discard that pending outcome; read-only verification failure keeps it unknown. Only verified result or the same explicit retry reconciles it; access denial clears the view. UI and controller enforce the same lock. Reopening the route reads persisted state rather than claiming rollback or durable client-draft persistence.

Home retains a confirmed day on ordinary network/content errors, but clears cards and hydrated name on explicit account/owner/profile/consent/lifecycle denial. Session end prevents further automatic/manual hook requests for that lifetime and drops late results; a fresh authenticated mount can load normally. No daily timestamp/content/onam change. [039 evidence](reports/SHINKA_CORE_QUALITY_MILESTONE_039.md).

## 038 — Calendar result and retry semantics

A rejected invalid/future/duplicate/too-close date creates no new receipt/period. Transport failure can mean no write, saved write with lost reply, or partial write: the UI shows unknown and retains the same payload/action ID. Reopen reads a unique pending receipt and reconstructs explicit resume, including add/edit/delete and initial grant. Resume checks current guards, expected state and readback before APPLIED/visible success; pending/error paths never auto-delete/cancel. Saving/resuming a past date selects its month for visible confirmation. A passive read can be superseded by explicit retry, and its late response is ignored. Multiple intents/stale revision remain conflicts with existing records intact; native SDK is not a transaction or distributed lock. Existing OD-012 outlier and future-date protections remain. No reset/new account is required for a recoverable unique intent.

## 037 — correction and observation semantics

ON-02 Continue preserves normalized name; filled Skip cannot erase it through click/keyboard/stale event. Blank/whitespace Skip, reopen/session draft and auth-return save are covered without backfilling old blank accounts. ON-05 remains explicit separate health consent, with privacy under You/direct guarded routes.

Calendar uses backend now + validated request IANA/persisted fallback, never body.today. Check future intent before native recovery (including persisted initial grant), APPLIED receipt replay and immediately before writes; existing grant timestamps remain. Native writes are not transactional: a time boundary during the operation can leave a PENDING receipt, which remains reviewable. Legacy future observations are returned as actual rows with CALENDAR_FUTURE_RECORD and no predictions, never clamped/deleted automatically; explicit edit/delete repairs them. Server readback plus requested visible observation establishes success, not transport completion. Read-only future browsing remains available. Home refresh reuses the immutable day and retains the last verified content on ordinary errors.

## 036 — language, optional profile and preparation

Saved preference is resolved on hydrate/reopen/reset; absent preference initializes from the browser language (TR/EN variants, otherwise EN). Old URL/transient language hints are ignored. ON-04 needs only valid adult DOB; blank time/place remain NULL, no GeoNames call/secret construction. Unselected typed place and partial time remain validation errors with clear/cancel paths.

Preparation stays in the admitted flow under 071. Retry starts a fresh bounded service invocation and rereads today's stored candidate before generating. A verified persistent daily result opens Home. Existing consent and same-day readback rules apply. [036 single delivery report](reports/SHINKA_ONBOARDING_CLOSURE_036.md)

## Historical onboarding flow and mutation boundary — 036

ON-01→02→03→04→05→unnumbered ON-06→Home. Intro/Name/Back do not call auth or save. Name is optional, trimmed and ≤50 Unicode code points; explicit omission clears its transient value. 18+ is separate from health consent. ON-04 Back returns to a welcome view that retains the authenticated session and offers Continue back to the in-memory profile draft; it never invokes OAuth/logout. ON-05 Back edits only the unfinished profile and retains in-memory cycle input. Verified profile readback precedes ON-05; fulfilled/ambiguous responses cannot advance. UI state is never backend authority.

Hydration resolves persistent owner records. Skip creates/revokes/deletes nothing and may return to ON-05 on reopen before a real daily record. Completed owners cannot use onboarding saveProfile/saveCycle even when their profile is damaged; You/Calendar remain the editing boundaries. Partial cycle retries reuse persisted matching consent/event/period data; no rollback or distributed serialization is promised. Session end/unmount discards late UI completion; already-issued backend IO is not claimed cancelled.

Birthplace is the 035 A/P combobox contract: ≥3 characters, own-name literal substring, no free text or edited-label/stale-ID save. More/Retry is explicit; an empty filtered page can have a next page. Owner/auth/secret/rate-limit checks remain. [035 audit, execution and evidence](reports/SHINKA_ONBOARDING_AUDIT_035.md).

## Historical 033 — scheduler machine identity and push acceptance

Manual invocation still requires a current native admin. The approved shared secret may authorize only the bounded daily-notification scheduler, without a user session; it grants no account/role/admin-tool authority or caller-selected recipients/content/dates. The real entry remains disabled and unbound until registration and safe workflow transport are demonstrated. Recipient account/lifecycle/preferences/consent and daily independence stay unchanged.

Support describes successful push as provider acceptance only. Until the concrete response is verified, fulfilled promises/2xx remain UNKNOWN; no blind retry or alternate-channel fallback. Missing eligibility/idempotency may be an explicit platform limitation if support confirms it, but alternative behavior requires an explicit risk/product decision. No UNKNOWN-as-allowed shortcut. [033 technical handoff](reports/SHINKA_SCHEDULER_AUTHORIZATION_033.md).

## 032 — preparation and delivery are separate

The app opt-in records the owner's preference; it does not grant OS permission, register a recipient or activate sending. Existing unknown device/support and setup-pending presentation remains truthful; no concrete runtime correction was needed. Daily generation stays independent of permission and opt-in, with unchanged 06:00–12:00/window/retry/UNKNOWN rules and guarded Home opening. No new URL protocol or notification navigation handler is introduced.

The owner may prepare platform accounts/configuration and the correct native build independently of the pending technical response. Actual sending still requires both safe platform contracts and explicit controlled-test approval. Service-role access or absent auth is never caller proof; manual calls by the same authorized admin need not be distinguishable from automatic calls. See [032 setup and acceptance](reports/SHINKA_NATIVE_NOTIFICATION_READINESS_032.md); all physical execution is NOT_RUN.

## 030 — daily notification behavior and current boundary

UC-10/20, KK-13/24: the shared daily engine is callable by authenticated Home and a separately admitted scheduler owner. The local scheduler processes completed ACTIVE accounts in bounded pages at/after local 06:00, produces/reconciles today's immutable daily message first, then evaluates notification preference and verified device eligibility. No permitted health input means UNKNOWN-cycle generation, using the existing algorithm. Preference off or OS denial does not suppress content. Home saves a newly detected valid IANA zone with readback; invalid detection retains the saved zone, never rewriting historical snapshots.

New 029 decisions (not claimed as original-source rules): send only during the current local day, 06:00 inclusive to 12:00 exclusive; late runs/new opt-ins/zone changes receive at most the current day's opportunity, never a backlog. First delivery intent settles until the next scheduler pass (minimum one minute), then at most three attempts; definite transient rejection backs off 5 then 15 minutes. Uncertain response/in-flight crash never automatically resends. A timezone change cancels the old in-flight admission; normal next traversal evaluates the new local day. Same-day terminal delivery suppresses another delivery even if canonical daily reconciliation changes the winning candidate. Native uniqueness remains unproven.

**Historical repository boundary (030; superseded by 042):** manual calls use the shared backend guard and fresh native admin role. A verified admin receives DISABLED with zero job/provider work while the real entry remains disabled; unauthorized callers are rejected. The independently tested enabled handler can run the bounded job directly for an admin. Workflow identity is unverified, never inferred from missing auth or service-role access. The input adapter now follows the user-relayed schema, but response/recipient/device semantics remain unverified; every actual adapter result stays UNKNOWN. No workflow was created. Home/You and 029 policy remain implemented. Central neutral copy maps to title/content; optional destination is omitted for the documented default app opening through guarded Home. No historical date is transmitted. [Current delivery and retained 029 evidence](reports/SHINKA_NOTIFICATIONS_029.md).

## Birthplace request limit and deletion flow — 028 (ACTIVE)

If birthplace lookups exceed the limit, onboarding and You show the approved message (“Çok fazla yer isteği yapıldı…” / “Too many place requests…”), keep the selected place or typed query and every unsaved field, and wait for the user to try again; there is no automatic retry. This message now also appears when the limit is reached on provider calls (not only on app requests); before the fix those cases showed the generic “place service unavailable” message. Limits are counted separately for onboarding and You. Admin test deletion and owner privacy flows no longer require pausing the whole app; they rely on per-user lifecycle, consent and tombstone checks.

## Refresh and dismissal contract — 026

Home refresh rereads the backend's current-day result without changing a confirmed day's pair/snapshots. Day/timezone changes invalidate the old context; refresh errors retain the last same-context view with retry. Calendar refresh reads only: it preserves selected date/editing ID, consent draft and unknown pending intent. A successful ordinary read does not certify that a previous write succeeded. Only existing mutation/readback verification confirms a save. Unknown response keeps the same action_id/revision/payload on retry and blocks a new edit intent; definite rejection leaves draft and confirmed dates visible. No local rollback claim is made.

Closing a drawer/dialog or browser Back is not consent, save, cancellation of a dispatched write, deletion or reset. Pending mutation remains guarded and recoverable. Known withdrawal/session loss clears personal screens before late responses can apply. Auth/onboarding/owner guards still resolve route entry after Back/Forward; no previous-user exit-animation tree remains. All existing security/NULL-duration/content contracts are preserved.


## Historical owner privacy flow — 023

You → Account & Privacy exposes Withdraw my health data consent and Delete my account separately. Each shows scope → one explicit confirmation → progress → verified result or Check status / Continue. Opening, cancelling, closing or reloading never starts cleanup. Incomplete accounts retain direct protected `/account-privacy` access without profile/daily completion; the onboarding header entry was removed in 035. `/delete-account` provides the external web entry and existing Apple/Google sign-in, with the same confirmation and owner-only backend.

Withdrawal persists a target health-processing fence before changing consent. The original grant timestamp/version remain; a stable backend request instant becomes withdrawn_at and the immutable withdrawal event instant. HealthDataDeletionJob/DataProtectionEvent track cleanup. The original five-scope model was superseded in 154. UserCalendarAction, UserPeriodRecord and UserCycleSettings must all reread empty before the UI confirms active cleanup. Forecasts and cycle phases disappear with their inputs. A failed cleanup never grants consent back. Account/profile and approved daily/consent history remain; no health calculation is reconstructed from them. Regrant is the existing explicit Calendar add+consent only after completed verified cleanup and no residuals; old data never returns. An unfinished onboarding account can skip cycle without a new grant and later use Calendar.

Account deletion takes precedence over an unfinished owner withdrawal and removes its health/job data under the same account fence. New normal writes/readbacks are denied; admin reset/delete refuse an active privacy request. The normal self-service route never exposes Admin Test Tools. Current native admins are protected because the available native role cannot distinguish the app owner; the existing admin self/last-admin rules stay unchanged. Other users and shared content/Moon are untouched.

Each Continue starts at the first bounded page of every scope, not blindly after old checkpoints. Native User is last. A separate random, expiring receipt can only read a non-identifying outcome after identity removal. Successful HTTP, INACTIVE, failed login, or an old checkpoint never proves removal. The final active-store scope reread plus native absence can produce PLATFORM_PENDING, never “permanently deleted”. Cleanup errors and ambiguous duplicate requests remain visible and fail closed. [Scope and recovery details](reports/SHINKA_PRIVACY_023.md).


## Implemented You flow — 022

Completed owners open `/you` from the top-right profile icon. Bottom navigation remains Home · Calendar · Pattern. Incomplete onboarding keeps its server-derived route without the former header menu; it does not enter You (direct admin routes retain their verified-role guards). The same fresh native admin role controls the You Admin Panel link and backend access; checking/stale/denied role is insufficient.

My Profile edits name (trimmed, optional, ≤50 Unicode characters), required adult date, optional genuine HH:mm and the shared single-search A/P birthplace combobox (035). Saved place is displayed without reconstructing hierarchy. Unchanged ID preserves its validated five fields despite a provider outage; a changed ID resolves again on the server; Clear sends NULL for all five. Sun is recomputed by the existing birth-date-only server authority, shown read-only and updated only with verified save. Blank time stays NULL. Cancel discards an unsent draft; validation/failure preserves it, with field focus.

Profile and preferences save separately, with section-specific verified success. Only current owner rows are updated; no onboarding initialize/reset, consent/event/cycle or daily/Pattern writes. Language and notification opt-in persist in existing UserPreferences; notification_time stays 06:00, automatic device IANA falls back to last valid saved zone. 029 adds the independently tested scheduler/delivery core and honest device-status UI; production bindings remain blocked and no permission bridge is invented. No product header offers a language change (2026-10-28); Profile/You is the only language-change path and never triggers new daily generation. Saved language propagates through Home/Calendar/Pattern/You/menu navigation. Existing daily bilingual snapshots and category history remain unchanged; Home reads the updated name; a verified NULL name never falls back to an older hydrated name.

Each editor retains its base revision and intended values in memory. Timeout/lost response is unconfirmed, never a success or rollback claim. Read-only Check verifies the desired state; explicit retry reuses the same intent. Matching saved values return verified without another update. A different observed revision refuses overwrite and asks the user to reopen saved values; the draft remains until that explicit action. Reload only reads current authority, never resubmits. Profile/consent data is not kept in storage/URL. Logout/session replacement disposes pending UI generations.

Account & Privacy displays current GRANTED/WITHDRAWN/NOT_GIVEN consent without mutation, unpublished legal-content status where no approved destination exists, Sign Out and current admin entry. The current 023 privacy contract above governs implemented withdrawal and account erasure. Existing admin reset/removal remains separate and unchanged.

## Historical Pattern flow — 021

Home · Calendar · Pattern share navigation and the existing authenticated/onboarding resolver. Pattern never calls daily generation. Backend derives owner from the current session, requires ACTIVE and checks reset/deletion lifecycle before and after reads.

Themes use saved `UserDailyMessage.category_id` and saved local `shinka_date`. The effective start is max(first recorded day, today−29), end today inclusive. Thus first 1–29 calendar days use existing history, then a rolling 30-day window; gaps do not pull older messages forward. Query only that window plus one earliest-date metadata row. Each day uses Home's generated_at ascending / codepoint ID ascending winner; losing physical candidates remain untouched. Count assigned categories, sort count descending then latest assigned day descending, return exactly one primary approved lookup name when history is nonempty. No history is EMPTY; malformed rows, missing lookup and service failures are errors.

Historical 038 Moon summary (superseded by 059 above) uses continuous validated NEW→WAXING→FULL→WANING intervals and backend now. Current uses start ≤ now < end; next is the earliest FULL start > now, including when current is FULL. Return only the selected intervals and next IANA-local date, never a guessed cycle. Insufficient future coverage keeps current phase and a null next field; without current coverage neither field is inferred. Device IANA timezone falls back to saved preference, without rewriting history. Theme counts remain calculation inputs only. Ordinary refresh/section errors preserve verified content; five-minute visible refresh and focus/online/visible return coalesce. Access/session/account change clears immediately; entry and retries are read-only.

## Historical implemented flow — 019

Onboarding preserves optional birthplace/period durations and backend-persisted consent time. ON-06/Home and Calendar use the approved native 016 continuation contract: persisted immutable daily candidates with deterministic reconciliation; actual period dates with read-time OD-012 calculations and durable intent recovery. Old atomic-capability refusals below describe historical packages, not current admission. The original partial ON-05 account still needs its own normal save/readback acceptance; recreating it is not closure.

Admin deletion continues only acknowledged partial progress for the same confirmed operation (maximum 12 requests, 60s between starts). Unknown responses stop writes and query status at most twice. Reload does not execute. Continue uses the stored operation ID; two clicks in one UI do not submit twice. Only verified final absence/audit/status displays Completed; blocked access is not deletion. First-page bounded cleanup and fresh pre/post authorization preserve other owners and retained histories. Reset retains product/consent/daily data and advances only after ordinary validated writes/readback. No new product feature is introduced.

## 018 admin recovery flow

Normal Health runs from Health Center without browser measurement import. Result scope is in-app; separate local and physical acceptance stays visible. Saved, failed and unknown persistence states are distinct; check/retry the same runId without rerunning.

Delete remains find target → inspect scope → one confirm. Show progress immediately. Timeout/lost response triggers at most two read-only status requests for the same operation; only acknowledged partial responses permit bounded same-operation continuation under 019. Partial cleanup exposes Continue. Reload can recover the pending operation. Missing User plus pending/completed journal remains discoverable; missing User without any operation is Not found, while read/permission errors remain errors. Verified completion checks all deletion scopes. Retention, consent withdrawal and onboarding reset remain distinct.

## Historical corrective behavior — 017

Admin Test Tools: enter User ID → lookup current ID/name/email/role/account state → inspect deleted/retained scope → one explicit “Kullanıcıyı sil” confirmation → persisted result. No second typed ID or operator/window/drain steps. Signed preview remains bound to actor/target/action/app/scope. Self-delete/last-admin removal/open health job are refused. Deletion journal is durable and read back before cleanup; target app writes are denied while others continue. Partial deletion remains blocked for target and resumes the same operation. A repeated/completed operation rechecks scopes and removes late residual rows before verified success; retained consent/events/daily/protection/audit histories are unchanged. This is app User removal with operational cleanup, not provider-account deletion, withdrawal or normal self-service deactivation. Reset retains its existing verified-step semantics.

## Historical Base44 behavior — 016

Home reuses valid saved daily content. Competing physical candidates are retained and reconciled by persisted generated_at then ID; the backend still returns `DAILY_DUPLICATE_RECONCILED`, but Home shows no user-facing notice (2026-10-28). All candidates count in the 40-day history. Late visibility can change the chosen display on refresh; no random deletion or snapshot update.

Calendar persists actual starts and owner/action receipts; derives phases/predictions on read with OD-012. Same intent retries recover from partial writes; stale/competing intent requires refresh/review. Pending conflict hides predictions. Explicit partial grant resumes with its original persisted business time. No transaction/rollback promise. Reset starts progress only, then verifies normal writes before advancing; same-day ON-06 reuses its snapshot. Delete requires Test preview/typed confirmation and operator-controlled write pause/drain, persistent stages, audit/readback and final verification. Exact limits and recovery: [continuation](SHINKA_BASE44_CONTINUATION.md).

## Account / Authentication (UC-01, KK-01)
Apple and Google only. No Shinka password. Both declarations, policy readiness and the staged handoff precede OAuth. Verify age again from birth date on the backend. Sign Out leaves the account status unchanged.

## Onboarding (UC-02…06)
Introduction → Welcome and legal admission → optional trimmed name (≤50) → adult birth date with optional 24-hour time and GeoNames selection → optional cycle and separate health consent → unnumbered preparation → Home. The Sun calculation uses only the birth date. Missing time stays NULL. See [current journey](#current-journey-and-recovery) for recovery and skip behavior.

## Home (UC-11, KK-11/14)
For a verified assignment show the local-day pair and saved-language Hello / Merhaba with the optional name. Reopen, language switches and profile updates reuse that assignment. Temporary first content has no Pair ID and cannot establish completion.

## Calendar (UC-12/13/15/27, KK-15…20, 29/30)
Only distinguishes recorded vs predicted period days. Selecting a date never saves. "Mark period start" creates; selecting an existing start + new date updates the same ID. Delete requires confirmation. ≥15 days between distinct starts. Recalculation derives from confirmed actual dates on read; unconfirmed writes stay protected while the client verifies the original change by read. The user can browse or refresh. Last start deleted ⇒ predictions/phases removed, settings kept, messages use UNKNOWN.

## Pattern (UC-16/17, KK-21/22/34)
Recurring Themes uses assigned categories from up to 30 recent days. The most recently seen category breaks a tie. Lunar Timeline shows the current phase and three following phases using verified UTC intervals and localized times. Either section can fail or recover independently. Pattern creates no daily assignment or summary cache.

## You (UC-18…24)
Edit name, birth date, time and selected birthplace. Sun sign is read-only. Preferences expose TR/EN and light/dark appearance. The Account section links the legal documents, shows health consent, offers Sign Out and separates guarded withdrawal from confirmed account erasure. Admin access depends on current role.

## Health Consent (UC-05/22, KK-25/26/36)
Explicit separate consent with version + time. Withdrawal: warning + confirmation → processing stops immediately → settings, records, predictions, phase days and UserCalendarAction deleted and verified → success only after verification; uncertain results use read-only Check, then explicit same-request Continue (023); one open job per user; re-consent only after completion; deleted data never returns.

## Daily Content (UC-09, KK-10…14, 31/32)
Reuse the local-day assignment. For a new assignment, use the 240 mappings and the [selection rules](SHINKA_CONTENT_MODEL.md#selection-rules-implemented-h09-native-acceptance-evidence-bounded-above). Store the actual category and pair IDs. Resolve current bilingual text by exact pair ID. Response fields ending in `_snapshot` do not imply new persisted text columns.

## Notifications (UC-10/20, KK-13/24)
Delivery is disabled. The stored 06:00 preference and the isolated scheduling engine remain for compatibility. There is no visible notification switch, permission bridge or production delivery promise.

## Data Protection (KK-35/37)
Delete Account ⇒ owner-confirmed erasure request + blocked target activity + verified active removal + platform erasure pending (023). Admin cannot modify/delete daily message history, consent events, protection events, audit log; deletion job status backend-only.

> Historical contract (superseded by the current 016 native contract above):
> ## Historical checkpoint — Foundation readiness — Buildmarker-007
> All 20 physical schemas now represent these contracts. Backend read boundaries derive owner from auth.me().id and check ACTIVE/consent state; protected mutations are denied. At the 007 checkpoint no Calendar, onboarding, Home, Pattern, daily-generation, scheduler, push or deletion execution flow had begun; the current onboarding implementation is described below. Future Calendar mutations still require ≥15-day inter-record validation and atomic derived-state replacement; future withdrawal must stop processing first, create minimal protection/job metadata, verify physical deletion and permit re-consent only after completion. Historical 007 deactivation retained records; owner erasure in 023 supersedes that product behavior. No current schema or synthetic test constitutes implementation of those business flows.

## Authentication/onboarding implementation boundary — package 008 checkpoint

Historical 008–060 order (superseded by 061 above): ON-01 Introduction → ON-02 optional trimmed name → ON-03 Apple/Google with a separate unchecked 18+ declaration → ON-04 required adult DOB / optional time / optional structured birthplace → ON-05 optional cycle and independent explicit health consent → ON-06 finite dependency shell. Main steps are counted 1–5; ON-06 is unnumbered. Back (2026-10-26) is a local view change on ON-02→ON-01 and ON-03→ON-02 only; it never logs out, restarts OAuth or writes. ON-05→ON-04 back is also local; a changed ON-04 re-save updates the profile only while onboarding is unfinished (no daily message). At the 035 checkpoint ON-04 had no back; 036 supersedes that decision with authenticated welcome/Continue (see current contract above). The shared server resolver denies INACTIVE, returns incomplete profiles to ON-04 and only returns Home when ready profile/preferences and actual owner daily data exist.

Historical 008–060: pre-auth name used same-tab session storage. 061 removes this helper and authenticates first; name stays in owner-scoped memory until existing profile readback. No pre-auth profile/identity is created. Identity comes from auth.me(). Approved fixed-date Sun and EN/TR copy are integrated. Profile/preferences persist through the production SDK adapter; readback must succeed before progression. Restarted partial profiles retain existing optional birthplace/name/time while finishing their derived Sun.

Valid cycle data and explicit consent persist health-consent-v1.0 to current consent and immutable event, optional settings and the actual period start. Missing settings remain NULL; no fabricated 5/28. Skip/empty input creates no health records. Approved restart behavior may return skipped users to ON-05 until their first real user_daily_message exists; no Skip flag is added. The daily record is the final durable completion marker.

FIRST_SHINKA_ENGINE_REQUIRED remains YES. UC-06 generation, imports, engines, Calendar, Pattern, scheduler, push and withdrawal are outside 008. Package: CLOSED_PENDING_BASE44_VERIFICATION.

## Historical ON-04 cascade decision — superseded by 035

Country is chosen by the user, then available administrative levels narrow the settlement list. TR targets country → province → district → settlement; other countries can skip absent levels or have none. Any explicit valid populated-place selection completes birthplace without forcing deeper regions. Country/administrative selection alone never becomes a birthplace or supplies center coordinates. Lists are authenticated and read-only; only Continue invokes existing saveProfile with a selected numeric ID resolved again on the backend.

Changing a parent clears its descendants and final selection. Partial paths require completion or explicit clearing. Empty and service-error states permit Clear / Leave empty for now, which saves all five optional fields as NULL. Existing saved birthplace survives initial display, missing hierarchy and beginning an edit until the user actually replaces/clears it. DOB/time/name, Sun, cycle/consent and durable onboarding routing are unchanged. User-reported Preview search success is historical connection evidence; new hosted selection → save → readback remains required.

## Historical maintenance preservation — 009 cascade, superseded by 035

Package 009 preserves ON-04 country→region→settlement selection, explicit Clear, optional NULL behavior, TR/EN copy, backend selected-ID resolution and durable onboarding decisions. Short-lived cached public lists can satisfy repeated selections; expiry or explicit Retry reads the provider again. No inferred selection, new product flow, content import or successful First Shinka state is introduced. See [mobile validation](reports/SHINKA_ANDROID_IOS_COMPATIBILITY.md) for browser versus device evidence.

## ON-05 partial-write recovery

An existing valid consent without its event/period is a resumable partial operation. Continue with the same intended inputs keeps the saved consent time and creates only missing matching records after verification. Retry/reload/double tap in one worker does not issue another grant time; confirmed matching rows are not written again. Conflicting settings, period start, version/history or withdrawn consent is refused; onboarding cannot silently become a health editing/regrant flow. All required records must be read back before Continue succeeds. Reload cannot infer cycle completion from period alone when its consent event is absent. Skip writes nothing, including when an earlier failed attempt left consent behind; it neither revokes nor deletes that consent. Live success with the same partial account remains required.

## Historical checkpoint — Admin access during onboarding — Buildmarker-010

A verified Base44 admin may open top-right Profile/You → Admin Panel → Health Center / Build & Environment while onboarding is incomplete, ready or loading/failed. This is independent of product onboarding completion. Ordinary users keep their existing onboarding flow and cannot enter internal routes.

Menu/panel/tool navigation invokes no product mutation, consent grant, period save, Skip, completion flag or daily engine. Return goes to `/`, which rehydrates through the existing backend resolver (and retains existing first-login preferences initialization when needed). Navigation adds no initialization or write path of its own. A stale hydrate result after leaving onboarding cannot start a later initialization; an already-issued backend operation is not claimed canceled. Incomplete users return to the server-resolved onboarding state; only existing durable data can resolve Home. No new storage/entity or full You workflow is introduced.


## Historical checkpoint — First Shinka and Home — Buildmarker-011

ON-06 invokes today's guarded backend operation and opens Home only after a real validated persisted result. Failure remains an explicit retryable state with approved preparation copy; no arbitrary pair/completion flag is synthesized. Once any real daily row exists, hydration stays on Home; missing today's content shows Home loading/not-ready/failure and Retry, rather than returning to onboarding. Reopen, Retry, language and profile changes preserve an existing day's pair and both immutable snapshots.

Absent/withdrawn health consent or no real start follows UNKNOWN without fabricating health data. Valid consent requires its persisted business time/version and matching history; open deletion or malformed/inconsistent inputs fail rather than masquerading as UNKNOWN. Optional 5/28 are computation-only. Existing ON-05 recovery, no-write Skip and GeoNames flows remain unchanged. Production daily creation is explicitly blocked until the durable adapter is verified, while existing valid daily rows can be read. No live creation/import is recorded in this package.


## Historical checkpoint — Calendar implementation — Buildmarker-012

Calendar is reachable from Home's shared three-item bottom navigation; completed users retain Profile/admin access and return to the same saved Home snapshot. Direct Calendar entry still passes the authenticated onboarding resolver. Pattern was outside 012; it is implemented in 021. Full You/withdrawal/notification workflows remain outside scope.

Selecting a date never writes. Selecting an actual start establishes the editing ID independently of the new date; month navigation retains that draft. Explicit Mark period start adds or updates that same ID. Only the selected actual start exposes deletion, with date, consequence, Cancel and busy protection. Backend rechecks valid local date, not-future, duplicate, both neighbors across complete history, ≥15 days and owner/ACTIVE/consent/no-open-job.

Pure replacement computes affected history and a rolling three-future-cycle window; unchanged derived rows keep identity/time. Removing the last start removes predictions and phase days, preserves settings/consent, and future ungenerated daily selection uses UNKNOWN. Existing daily snapshots are never inputs or outputs of Calendar mutation. NULL inputs remain NULL; 28/5 are calculation-only.

**Production mutations are blocked** by CALENDAR_ATOMIC_CAPABILITY_REQUIRED. All-or-nothing publication and durable action receipt/revision behavior exist as a protocol with isolated tests, not a Base44 transaction implementation. UI clearly disables saving/deleting/reconsent while this capability is absent; reads and month selection work. A read-time projection is not reported as a persisted phase cache. OD-012 is resolved by the later 014 product decision below; >60-day observations no longer block calculation planning.

> Historical contract (superseded by the current 016 native contract above):
> For onboarding skippers, the approved separate checkbox starts unchecked. Entry/selection grant nothing. New explicit add+consent is one proposed atomic operation; existing valid time is preserved. Regrant requires a valid WITHDRAWN record/event, a completed deletion job requested no earlier than that withdrawal, and zero remaining health rows inside the same transaction. No reactivation during deletion or restoration of prior data is allowed. Production regrant remains blocked with the other mutations.

## Historical checkpoint — Admin Test Tools (013; reset creation retired in 064)

Profile/You → Admin Panel → Test Tools adds two closed operations. Admin lookup returns only target ID, role/account state and operational state. Preview names the SDK destination app/server and a server-configured environment label; a branch or Preview is not a separate database. Typed exact ID + fresh actor/target/action/app/scope-bound confirmation precedes execution. A role or target change is rechecked under the required coordinator. Self-delete and last-admin removal are denied. A different target invalidates all UI approval state.

Deletion is a separate admin test workflow, not normal Delete Account → INACTIVE. It preserves protected history and declares that retention. A partial operation retains its completed checkpoints and target fence, resumes the same receipt and reports success only after absence/readback and result audit. Reset keeps User/provider/role/profile/cycle/history intact; backend restart state wins over old daily completion on hydrate, login and another device. Existing authenticated sessions enter ON-04 without another OAuth step, then ON-05 and ON-06. Skip advances only restart progress, never health deletion or consent withdrawal. Final daily verification completes the restart; an existing same-day record is reused. INACTIVE and open health-deletion targets cannot reset. Admin self-reset retains the Admin Panel entry.

> Historical contract (superseded by the current 016 native contract above):
> Both production mutations remain disabled pending the durable shared-writer coordinator. Read-only lookup/preview is usable after schema/function sync. No live account was changed during development.


## Historical checkpoint — OD-012 behavior and production closure — 014

Real starts remain ≥15 days apart. Longer than 60 days is not a validation error: keep the exact dates. Determine the last three completed intervals first; use only 15–60 values within that window, without reaching farther back. Existing outlier/average/half-up rules apply to the remaining values. No supported completed sample gives no estimate/current phase; no completed intervals retains initial/28 behavior. Completed >60 intervals have no derived phase rows. Supported historical intervals can retain their historical phases even when no current estimate exists.

A successful Calendar plan replaces all obsolete current predictions/phases and returns a central TR/EN information status, not a failed-save message. The production transaction remains blocked, so this is enabled calculation/reader behavior plus isolated mutation evidence, not a hosted save. New Home generation uses the same rule and UNKNOWN only for unavailable phase; existing daily snapshots remain immutable. Missing consent/deletion/account guards and technical/data errors never become UNKNOWN.

Home → Calendar → reset → delete is the proposed enablement order after the independent prerequisites in the [architecture decision](reports/SHINKA_PERSISTENCE_DECISION_014.md). No feature is declared live-complete in 014.
