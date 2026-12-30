# SHINKA — Technical Architecture

**Document:** SHINKA_TECHNICAL_ARCHITECTURE.md
**Status:** ACTIVE — native Base44 operations and Health framework
**Current BuildMarker:** Buildmarker-159
**Last Updated:** 2026-12-30
**Authoritative Source References:** SRC-04 Teknik Analiz v1.1, SRC-05 DB v1.2
**Purpose:** Define responsibilities and boundaries on Base44.
**Scope:** Client, backend, data, integrations, internal tooling, Health framework.
**Implemented:** Governance modules, Health framework, internal routes, `validateContentArtifacts` and `internalHealth` backend functions, `InternalHealthRun` internal storage, UI contract (`src/foundation/uiContract.js`), localization infra (`src/foundation/i18n/strings.js`), logical/physical source integrity (`src/foundation/inspection/sourceIntegrity.js`).
**Not Implemented:** permanent platform/provider erasure and production notification scheduler/push bindings (local core implemented in 029). Native daily/Calendar had partial hosted 016 evidence; current-build acceptance remains separate.
**External Verification Required:** Every item marked UNVERIFIED_PLATFORM_CAPABILITY.

## Active request boundaries

### Calendar and Health in 159

`calendarOperation` can include a digest alongside a single recoverable PENDING intent when the authorized physical change is observed. A status read or a fresh owner read remains side-effect free. `useCalendar` schedules a distinct `finalize` call using the original action ID, base revision and observed result revision. The server reconstructs the operation from the original receipt and checks the fingerprint. A fresh admitted observation must match the digest, including native period identity. After a repeat observation the standard result verifier checks the base-to-result transition, active grant and event, intent and competing history. Only the exact receipt can be updated. Confirm its saved revision independently before returning a verified projection. No missing change is dispatched on this path.

The hosted functional plan uses separate admin and user contexts. A headed Playwright process drives a fixed sequence of product screens. `internalHealth` only authorizes, inspects and removes proven test rows. It cannot create the product result for a test. See [scope and release gates](SHINKA_RELEASE_HEALTH_CHECK.md#hosted-functional-health).

### Request boundaries retained from 158

`admitJourney` authenticates the caller, verifies the expected owner when supplied, checks persisted identity and policy and observes owner restrictions after Terms. For the self daily writer the server decides whether this observation also has to reject health withdrawal. Independent writers still authorize their own access. An explicit valid zone on an existing daily hit avoids a preference lookup.

Calendar's uninterrupted first add can share a new receipt → consent → event → period boundary only for the adjacent creates. The next preflight validates the preceding result and current admission. There is no reusable permission object. Ambiguity, standalone writes, recovery and final confirmation keep separate checks. Onboarding Cycle shares the same admission implementation and re-admits each waiting caller before readback.

`internalHealth` dispatches `readEvidence` for the Health client. One run shares the promise for its selected sources. Cancellation and later runs cannot inherit its evidence. Keep the independent admin probe and external checks separate. [Concurrent clients and measurement](reports/SHINKA_ARCHITECTURE_158.md)

### Overlapping moves and deletes

For a new action with an existing grant, the period writer re-admits immediately after receipt acknowledgement, repeats the observation and matches the complete server intent and peers. A worker-local overlap check avoids two unnecessary receipts for the same app, owner and period. Two separate workers can still issue receipts. Only the issuer that has yet to send a period write may withdraw its own new edit/delete after a conflict. It must match the exact pending receipt with `recovery_started=false` and verify CANCELLED. A competing continuation needs the opposite transition on the same ID before period dispatch. Once true the original issuer can no longer cancel. Legacy or uncertain results are never cancelled by age. Adds, grant completion and read-only status do not use this path. No transaction spans receipts and periods. See the [race evidence and limits](reports/SHINKA_ARCHITECTURE_158.md).

### Storage and projections

The daily assignment contract continues in 158. As before, the profile binds a private neutral daily row ID, a conditional assignment stores the six business fields and removes the row's allocation key, and status stays read-only. `OwnerRestriction` is the only restriction store. There is no deployable migration adapter or second writer in current source. Historical reset receipts remain readable as restrictions but have no progression writer. SDK performance measurements use local wrappers only; no runtime opt-in or logging hook remains. [Evidence and deployment boundary](reports/SHINKA_FINAL_STORAGE_156.md).

155 keeps native User as identity and role authority. One owner-scoped query after Terms validates privacy and lifecycle rows. No permission token survives a mutation or retry. Pattern and You use the same persisted-owner guard. You still checks its target, current profile and open deletion jobs on writes. Account privacy has a distinct recovery entry that can observe a blocked request. The application never copies health, legal or admin state onto native User.

Calendar derives forecast and phases from periods and settings. Pattern derives themes from daily history. Neither uses an SDK cache entity. Daily and scheduled generation share `dailySlotWriter`. Allocate a neutral row, compare and set the profile binding, then compare and set the empty bound ID. A later authorized worker can fill that same ID. There is no cross-row transaction. See the [failure analysis](reports/SHINKA_DAILY_RECOVERY_155.md). Readback and historical duplicate handling remain independent. See the [relationship model](reports/SHINKA_DB_AUDIT_FIX_154.md).

| Boundary | Contract in the reviewed tree |
|---|---|
| Welcome | `SignIn` / `useWelcomeIntent` stage a short-lived receipt. `authService` targets `/auth-return/<receipt>?terms_intent=<receipt>` for the ordinary provider path. `useProviderReturn` verifies return context. The normal destination is `/login` after handoff. A bare URL grants nothing. `termsAcceptance` separates policy, stageWelcome, cancelWelcome, completeWelcome and persisted acceptance. |
| Progress | `applicationSession` supplies current admission. `onboarding.initialize` can reuse the verified preferences only after rechecking admission and absence of a profile. Otherwise hydrate fresh progress or deny. `saveProfile` resolves the selected place on the server. `saveCycle` and `hydrate` with `cycle_intent` separate writes from evidence after timeout. |
| Daily | `dailyMessage.today` may create. `existing` is read-only. `FirstShinka` reserves a same-tab owner fence before dispatch. Passive Home checks only read. A user pull with no confirmed card can use `resume` to finish a current binding without insertion or preference changes. After an explicit unbound response only a user pull can request a fresh `today` within this waiting session. A fresh server-confirmed pending hydrate can re-enter preparation. `retryDailyReadback` retries the final read once on eligible 429/503, waiting 1–2 seconds within deadline, never shortening a longer hint. Re-admit and read the durable winner. |
| Calendar | `calendarController` retains the original action and revision. `useCalendar` schedules up to two status-only observations for an uncertain in-memory save, honoring cooldown. A restored PENDING alone starts no retry. Positive evidence permits up to two receipt-only attempts for the action in this controller, each requiring a new observation. `nativeCalendarGrant` and `nativeCalendarPersistence` verify intent, peers, owner, consent event, period and projection. Status reads cannot finalize a receipt. |
| Access | `journeyAdmission` performs a fresh actor and native User check, verifies Terms, then reads both lifecycle and privacy from OwnerRestriction. The entry dispatch consumes the same lifecycle observation once. A new admission runs on each side of a normal local profile, preference, daily or Calendar write. Generic and reset paths keep `nativeWriteChecks`. Calendar binds the owner and independently verifies the receipt and health data. Natural-key queries still need duplicate detection. No consolidated User authority is deployed. |

The initial profile and preferences can plan local setup within one request. GeoNames resolution and historical reset flows keep their independent reads. Initialization verifies the saved preferences and the current profile before returning a snapshot. Daily checks the winner, re-admits for allocation, binding and assignment, validates active status and any current health grant and event, then verifies storage and re-admits before disclosure. Calendar uses the fresh read entry only for the immediately following observation. Two data observations and final owner access remain independent. No permission result crosses an SDK mutation or a request.

Calendar traces mutation stages separately. Journey cost counters run locally. See [data ownership](SHINKA_DATA_MODEL.md) and [security](SHINKA_SECURITY_PRIVACY.md).

[153 changes and evidence](reports/SHINKA_TARGETED_FIXES_153.md) · [152 change map](reports/SHINKA_HEALTH_ALIGNMENT_152.md)

> Numbered package entries below preserve the decisions and evidence of each build. Later approved changes take precedence for the affected behavior.

## 128 — Calendar save and readback

New add/edit requests include the action ID across revisions in the existing bounded owner query for pending actions and revision peers. Discovery projects only opaque journal evidence. Any existing intent still requires a full exact lookup. Resume, post-create verification, health admission, rival checks and independent readback remain mandatory.

A verified result satisfies a queued browse for that month and refreshes passive-read timing. A different visible month keeps its own inspection and requires a read. Each uncertain submission can schedule one read of its original intent after cooldown. A failed read cannot create a new submission. See [Calendar saves](reports/SHINKA_CALENDAR_SAVES_128.md).

## 123 — Closed Cycle submissions

A signed-in Cycle submission with an explicit grant and start date checks the durable daily marker before reading preferences. Open submissions keep the later in-gate check immediately before health inventory. Cycle storage proofs project the native ID and every domain field, including consent business timestamps. [123 evidence](reports/SHINKA_FOUNDATION_CYCLE_123.md).

## 122 — Cycle save and response boundaries

For normal onboarding, the server admits a single identified owner immediately before and after each of the four allowed Cycle writes. The admission checks native identity, the current User, Terms, lifecycle and health privacy. The domain check also reads the ACTIVE profile, deletion job, durable daily marker and applicable grant before writing. Initial inventory reads can overlap after admission. Each SDK write returns a native row ID. An independent store read must match that identity and the expected fields. A malformed write acknowledgement leaves the outcome unconfirmed. Final persisted period, event, optional settings and grant proofs precede the response. Each caller gets its own response admission and durable readback. On the same worker, a different intent for the owner must wait until every caller has finished that verification. The final daily observation supplies the route. Legacy reset and other native writers use their existing boundaries. [122 measurements and execution](reports/SHINKA_ONBOARDING_CYCLE_READS_122.md).

## 120 — Verified You saves

The native You write path is self-service and scopes its conditional SDK update to UserProfile or UserPreferences. One fresh actor-and-target admission immediately precedes the physical update. Fresh post-write admission, exact readback and independent final admission remain. The profile read from the domain guard supplies the same-phase snapshot and profile readback. The ordinary preference payload excludes notification fields, and the revision predicate and readback protect them. SDK pressure and timing evidence comes from matched loopback fixtures. [120 measurements and tests](reports/SHINKA_YOU_SAVES_120.md).

## 118 — Pattern admission and bounded reads

Themes and lunar stay separate request and response paths. Each performs fresh SDK identity, Terms, privacy, lifecycle, persisted user-role and ACTIVE profile checks before data and after its section read. The prior duplicate guard within each admission is consolidated. Use a validated supplied IANA timezone, otherwise read the owner's existing preference. Themes reads history and earliest day in order to limit concurrent SDK calls. [118 evidence](reports/SHINKA_PATTERN_READS_118.md).

## 117 — Calendar passive request sharing

Use the existing single in-flight read and per-controller owner-scoped month cache for passive returns. The five-second fresh-view shortcut retains its scope. Valid inspection views can reuse the bounded 30-second projection without extending its timestamp or carrying write authority. Headerless 429/503 defer passive refresh for 30 seconds without scheduling work. Keep explicit reads, queued month choices, the visible polling cadence and authoritative Retry-After behavior. [117 evidence and execution](reports/SHINKA_CALENDAR_REPEAT_READS_117.md).

## 116 — Calendar forecast horizon and admitted first read

Calendar display computes six future cycles with the existing estimate and real-record priority. The existing derived-row persistence and Daily input keep their original scope. For an ordinary native read with a confirmed grant, the middle observation uses its admitted grant timestamp to query the fresh event window alongside unfinished deletion jobs. It reads the exact consent after the event query and compares all access fields before the second health observation. Check the pending journal and fresh actor, Terms and health admission before returning data. Keep the bounded 115 memory, cooldown and receipt paths. [116 evidence and execution](reports/SHINKA_CALENDAR_FORECAST_FIRST_READ_116.md).

## 115 — Calendar read windows

A successful ordinary native read carries the verified projection owner plus up to two nearest projections sharing one revision, date and zone. Compute complete-history cycle estimates and generate phase days only within the requested window. Keep two independent observations, a pending-journal read and final admission. The controller holds up to nine months with a 30-second reuse window and preserves 113/114 debounce, cooldown, timeout and selection ordering. [115 evidence and execution](reports/SHINKA_CALENDAR_READ_PERFORMANCE_115.md).

## 114 — Calendar queue and read outcome

Keep the pending month choice until it dispatches, a valid matching response satisfies it, or the account/access boundary invalidates it. The failure of a prior read still applies provider cooldown. A terminal failure leaves the read slot clear and waits for the ordinary lifecycle triggers or a new user request. The 150 ms debounce, 20-second deadline, scoped receipt and async health authority remain. [114 investigation and tests](reports/SHINKA_CALENDAR_MONTH_READ_114.md).

## 113 — Calendar month choice and read admission

A relative month choice updates local inspection synchronously. A 150 ms trailing debounce retains one explicit request target behind the active read. Retry-After applies to the owner even for a superseded month, and expiry services only a queued first read. A hidden or offline Calendar defers the read. Obsolete results cannot replace a newer selection. Privacy sealing still clears the data, queued work and old response generations. [113 evidence and execution](reports/SHINKA_CALENDAR_MONTH_BROWSING_113.md).

## 112 · Home admission proof and quiet Calendar reads

A daily failure can carry the server-only `assignment_not_attempted` flag, set only when the settled rate-limited `today` request has crossed neither the timezone update nor daily persistence boundary. Transport status, diagnostic stage or a missing row alone is not proof. The Home controller reserves the write before dispatch, honors Retry-After and schedules at most one visible recovery per context on proof. After an ambiguous failure, later `existing` calls can show a confirmed assignment but cannot reopen the write path. This does not add distributed uniqueness, persistence across browser sessions, or a change to First Shinka. Calendar transports keep diagnostic failures outside the domain/write error channel; stale Calendar is read-only. [Execution](SHINKA_DEVELOPMENT_NOTES.md#112--calendar-opening-and-home-429-recovery).

## 109 — Bounded reads and retained-screen lifecycle

The Daily persistence boundary traverses owner/date projections by ascending native ID with a one-row overflow probe, using the positional SDK without offset shifts. It does not promise a read snapshot or distributed serialization. Pattern keeps its controller and cards when hidden; the effective visibility event stops/restarts only its poll timer and uses the established coalesced read. The session boundary compares owner/Terms/privacy once and emits one invalidation for each verified scope transition. [Architecture review and measurements](reports/SHINKA_MOBILE_RELEASE_AUDIT_109.md).

## 107 — Existing-account read boundaries

The You read reuses the full row from the first ACTIVE guard and compares it with the independent final guard. Identity, Terms, lifecycle and privacy are rechecked on both sides. The owner-scoped reader shares in-flight work only, uses one bounded readonly retry for transient 429/503 or known connection errors, and retains the maximum applicable Retry-After. Calendar retains its native snapshots and write safeguards. A same-month return within five seconds of a fresh read avoids a duplicate; stale, explicit, reconnect and uncertain flows still use the admitted read. [107 evidence and execution](reports/SHINKA_EXISTING_ACCOUNT_READS_107.md).

## 106 — Onboarding and First Shinka recovery

The existing onset request has one 15-second browser deadline. A deadline does not cancel SDK IO. The client follows Retry-After and uses hydrate with a closed cycle intent to verify durable values without replay. A late settlement permits one further read. The server repeats admission around verification and returns a sanitized stage and request ID for cycle and daily errors. First Shinka verifies uncertain assignment results by hydrate, with no passive today dispatch after a failure. [106 evidence and verification](reports/SHINKA_ONBOARDING_LIVE_RECOVERY_106.md).

## 105 — Calendar read-only verification in the user flow

Full month reads carry the original action ID and revision while in memory. The Calendar hook schedules one prompt read for a newly uncertain response after its cooldown, then uses existing focus, tab, reconnect and polling behavior. Refresh uses the same read path. P1's guarded native write and recovery contracts are preserved. An admitted APPLIED result must match the original operation and observed records. Missing or competing evidence keeps the necessary write fence. [105 state and limitations](reports/SHINKA_CALENDAR_USER_FLOW_105.md).

## 104 — Calendar first-grant read budget

An ordinary native Calendar read with absent consent and an explicit timezone has no authorized period/settings projection to compare. Its final ownerAccess is the separate confirmation of profile, consent, jobs and events. For a first add with explicit consent, the guarded receipt create performs that confirmation at the physical boundary instead. The grant helper plans from the admitted observation and rechecks each write with fresh admission and receipt/domain evidence. Missing-event recovery can plan only the append for the original grant. The first of the existing two period readback observations now also verifies the exact grant after post-write admission. [104 implementation and execution](reports/SHINKA_CALENDAR_FIRST_READS_104.md).

## 103 — Calendar confirmation and refresh feedback

Calendar controller adds account-scoped in-memory viewStale independently of outcome/pendingOperation. Cross-month APPLIED responses retain the inspected month and read it separately. Failed reads preserve the verified mutation outcome but mark the grid stale and clear the transient announcement. Successful reads replace the projection and clear refresh feedback without reannouncing old success. UI and controller both block new stale-view writes. Existing service admission, immutable intent, receipt verification, cooldowns and backend/model remain unchanged. [103 investigation, execution and acceptance](reports/SHINKA_CALENDAR_FEEDBACK_103.md).

## 102 — First health grant and Calendar recovery

Calendar's specialized writer retains fresh pre/post owner/current Terms/lifecycle/privacy admission. Its invocation-local domain callback verifies profile, deletion jobs and the immutable receipt before each consent/event/period mutation. An immediate post-write domain read reuses only that just-completed admission, never a cached security result. Independent final health/result snapshots stay intact. Same-receipt missing grant-event recovery retains grant_at and checks for existing results before create. Raw GET-only retries and server cooldowns remain shared and bounded; no uncertain write retry or transaction is claimed. Allowlisted grant consent/event/period substages identify physical IO without health payloads. [102 proof and counts](reports/SHINKA_CALENDAR_FIRST_GRANT_102.md).

## 101 — Startup admission and read failures

The session endpoint hashes the same owner-bound privacy rows that authorized that request. Hydrate separately authenticates the current owner, enforces the current Terms and rechecks lifecycle and privacy before personal reads. A deletion observed at the second lifecycle check seals access. For an admitted active profile, independent preferences and previous-daily reads can overlap. Missing or failed evidence cannot route a completed account into blank onboarding.

A hydrate failure carries an allowlisted stage, upstream status, bounded duration and request ID. Capture the outer HTTP status separately. A failed Terms read keeps admission closed. A scope change invalidates old controllers, while a change to the diagnostic request ID alone preserves the same legal state. A server-directed delay gates explicit Retry. Pattern coalesces foreground events across the outstanding paired section reads. [Evidence and release](reports/SHINKA_STARTUP_READS_101.md)

## 100 — Calendar reads across consecutive changes

A full native month read validates two independent period/settings observations and compares the privacy, profile, consent, grant event and deletion-job state at final owner admission. After a successful slow read, a passive focus event for the same month uses the existing one-second debounce from settlement. Explicit refresh and session invalidation retain their existing behavior.

The native full response advertises optional `supportsCheckedAbsence`. Only a client that saw that capability may request `checked_absence:true` with a read-only explicit Check. When the named receipt is absent, no competing receipt is pending and the admitted current revision matches the local intent, Calendar can return the checked action and revision without rebuilding the month. Older clients receive the full response on ABSENT. The controller can use the compact observation once, on an explicit Continue for the original local payload. A receipt discovered from the server cannot be recreated from an ABSENT response. The native write rechecks admission and journal history.

A server retry deadline also applies to fresh writes against a retained view. At expiry the user may Check or Continue. The expiry timer only updates controls. [Execution and release](reports/SHINKA_CALENDAR_CONTINUOUS_100.md)

## 099 — Calendar owner admission and receipt checks

Each Calendar request binds its authenticated native User ID. Both sides of a physical write independently read the current session, native User, privacy requests, lifecycle operations and Terms. Calendar permits only its own four entity write targets with an explicit owner. A target ID is required on updates and deletes. Account switching or revoked access stops the request. Other functions retain their own write policy.

An explicit Check can request `read` with `status_only:true`, the action ID and the original revision. For a verified PENDING intent it reads the admitted period history and settings once to check the receipt's frozen revision or the reconstructed result. Its bounded journal query includes competing pending work. It returns receipt evidence after a fresh owner, profile, consent, grant-event and deletion-job check. The client keeps its inspected month. Ordinary reads and full terminal results compare two data observations. Partial first grants follow their existing restricted recovery path.

The native writer inspects receipt identity, competing history and the base/result revision across write boundaries. After a period write it reads the stored result, conditionally updates the original journal row and verifies that row again. Only an explicit Check or Continue can advance the UI. These reads detect specific races. Base44 isolation, atomicity and a numeric hosted quota are unverified. [Measured operation budgets](reports/SHINKA_CALENDAR_RECOVERY_099.md)

## 098 — Calendar native read admission

During a Calendar invocation, eligible entity reads share the maximum outstanding Retry-After deadline. A later 429 may extend it. New reads and retries recheck that deadline before dispatch and remain bounded by the request’s existing time and retry budgets. An explicit continuation still uses the original owner, operation and period and verifies its result by reading the stored data. [Calendar recovery evidence](reports/SHINKA_CALENDAR_QUOTA_098.md)

## 094 — Request budgets and mobile startup

Calendar marks handled errors with its backend retry scope. Within a request, eligible raw reads share the existing deadline and retry tokens. The frontend respects that ownership. A pre-function read failure can use the existing client budget. Only HTTP 429 and documented HTTP 503 with database_unavailable qualify for the Calendar retry policy. Mutations require explicit intent and readback. The toast presenter loads on first use. Its bounded exit queue releases dismissed items after the animation and clears on session end, health-access change and unmount. [094 audit and execution](reports/SHINKA_CORE_AUDIT_094.md).

## 093 — Bounded Calendar GET recovery

Calendar alone installs a request-local SDK boundary below lifecycle/Terms/write guards. Only completed raw HTTP429 filter/auth.me rejections can retry once, with at most two extra GETs per request, minimum 500ms, Retry-After respected and an 18s retry-dispatch budget reserving 1s; no new request after budget/closure. This cannot cancel an in-flight SDK call or guarantee a total network deadline. Mutations and composite persistence routines are never automatically repeated. Two independent snapshot passes, preflight, postwrite readback and fresh security guards remain uncached. Only the duplicate initial resume receipt read and the unnecessary grant-completion path for an already verified result are removed. Narrow receipt updateMany + readback is not native CAS, a transaction or cross-worker serialization. [093 implementation, evidence and rollout](reports/SHINKA_CALENDAR_READBACK_093.md).

## 092 — Shared Calendar consent presentation

CalendarDayDetails gates the optional empty invitation from existing verified server fields and renders one reused approved checkbox. The read controller retains only unsaved consent intent on unchanged admitted CONSENT_REQUIRED revisions; it does not retain authorization. Native read/save DTOs, persistence, ownership, deletion/regrant/recovery guards and onboarding implementation are unchanged. Test fixtures remain CLI-only; no production test bypass. [092](reports/SHINKA_CALENDAR_CONSENT_092.md)

## 090 — Independent inspection and operation lifetimes

Private retry data and immutable pendingOperation are separate from selected/month. Read generations supersede stale month reads; account generation invalidates all old IO. Browsing does not cancel original operation identity. Check responses never replace a newer inspected month. Original-month confirmation refreshes the inspected month by read, without local data projection or repeat mutation. Transport deadlines and native/schema/service implementations are unchanged. CLI-only native fixtures model November 11 with no hosted IO. [090](reports/SHINKA_CALENDAR_RECOVERY_090.md)

## 089 — Calendar presentation and recovery boundary

CalendarDayDetails/calendarSelection replace CalendarEditor/calendarDraft. The controller uses an explicit moving intent, leaving the SDK service and every native operation/schema/calculation unchanged. Day flags are derived from the admitted month snapshot, never from selection. A known rejection is retired only after its original receipt is verified ABSENT without another pending review. A matched CONFLICT clears obsolete continuation; failed/mismatched checks preserve a genuine unknown lock. APPLIED still requires the existing receipt/readback validation. Read-only checks never write; explicit continuation rereads and reuses original ID/revision/payload. UI focus returns to grid on move/cancel and to the delete trigger on modal cancel. [089](reports/SHINKA_CALENDAR_SIMPLIFICATION_089.md)

## 087 — Presentation-only profile slot

One ProfileLogoSlot and its scoped stylesheet position existing profile children; four product page roots become relative anchors. No new provider, portal, route, auth decision, business hook or dependency is introduced. Existing links/menu props remain verbatim. Retained hidden/inert page ownership and current admission guards remain effective because the control stays in the page DOM. The 44px flow slot preserves existing content geometry. Global backdrop/navigation styles and 083 viewport code are byte-identical. [087](reports/SHINKA_PROFILE_POSITION_087.md)

## 086 — Home-only component composition

Home.jsx owns the refinement. Reposition the existing injected ProfileAccess without changing it, and wrap existing plain ShinkaCards in two token-colored rounded divs. Reuse existing typography/spacing/radius tokens and the reference onboarding RGB-alpha pattern. No shared component, stylesheet, background, navigation, request/hook, backend or dependency change. Keep 083 viewport/inset ownership byte-identical. [086](reports/SHINKA_HOME_REFINEMENT_086.md)

## 085 — In-memory visual rehearsal

Test Tools navigates to a separate lazy admin route, unmounting its existing real operation hook. OnboardingTest renders the real OnboardingScreen, SignIn, LegalDeclarations, profile/cycle forms and FirstShinka through a private createOnboardingSimulation instance. All service seams are explicitly injected. The real AuthProvider, current Terms gate and AdminGate stay outside the simulation. Only local UI state advances; completion stays inside the tool instead of loading real product pages. No backend model, SDK integration or persistence path changes. [085](reports/SHINKA_ONBOARDING_TEST_MODE_085.md)

## 084 — Restricted privacy routing

AuthContext keeps deletion restriction distinct from an anonymous session. AccountPrivacy uses that distinction to select a request-scoped controller without granting product authentication. The controller reads owner status through accountPrivacy, offers explicit same-request continuation after verification and uses a bounded receipt for read-only recovery if native removal has already ended authentication. [084 investigation and operator procedure](reports/SHINKA_DELETION_REAUTHENTICATION_084.md)

## 076 — Shared provider validation

[076](reports/SHINKA_UNIFIED_AUTHENTICATION_076.md) retired account-mode selection. The 111 decision superseded age-only dispatch. Require both declarations and the ready policy. The staged return and fresh authenticated admission are described in the [current contract](SHINKA_SOURCE_OF_TRUTH.md#decision-precedence-at-152).

## 075 — Bounded legal recovery on the existing boundary

termsService retains the SDK transport with a 15s bounded wait and AbortSignal for scope cleanup (not a claim of network/server cancellation). TermsGate coalesces local actions, retains unknown intent, clears drafts on confirmed version changes, and reads on external-document return. After verified acceptance it rechecks the existing AuthProvider session without resetting/remounting the application; contradictory old session evidence stays gated. termsAcceptance preserves safe transport distinctions on read failures; lifecycle, owner, append/readback, native secret API and current-version write guards are unchanged. [075 evidence and execution](reports/SHINKA_ONBOARDING_RECOVERY_075.md).


## 074 — Historical Legal admission boundary

App lazily mounts TermsGate before any authenticated product/admin route unless applicationSession verifies CURRENT Terms. Owner privacy routes stay independent. Native identity/lifecycle is established before legal history lookup; createNativeClient adds fresh legal admission inside per-write guards. Session and narrow termsAcceptance are intentional authentication-only exceptions; internal Health/Test Tools also enforce legal admission. The disabled notification entry stays disabled. termsAcceptance exposes only public policy metadata and authenticated owner status/append. Runtime SHINKA_TERMS_VERSION has no default; one-use OAuth version/nonce intent is not authority. Server timestamp/history/readback and 15s client unknown-outcome/status/same-intent handling preserve Base44 as the only backend. No dependency is added. [074 contract, source review and execution](reports/SHINKA_ONBOARDING_TERMS_074.md).

## 065 — Shared backdrop ownership

`App.jsx` mounts one `AppBackdrop` alongside `RouteMotion`, covering user-facing loading and error states as well as completed routes. `sectionBackground.css` owns the asset URL, proportional viewport fit, fallback and navigation paint. The 046 per-section CDN mapping is retired. The backend and the saved account theme resolver retain their existing contracts.


## 064 — Admin reset retirement and selected-user removal (2026-11-11)

adminTestPolicy separates writable commands from readable historical operation types. Both admin adapters and executeTestJob reject retired reset writes; native responses explicitly disable reset resume. TestTools/catalog/useTestTools/ImpactPreview contain only deletion controls. Existing lifecycle/resetRoute/nativeResetStep remains narrowly necessary for two observed active receipts and ordinary owner continuation; removing it now would strand or misroute those accounts. No schema, dependency or second architecture layer is added.

nativeReadiness now declares native-continuation/3 and reset:LEGACY_PROGRESS_ONLY; strict frontend Health expectations match. hostedMutationVerified remains false. Publish matching shared modules and native entries (including adminTestTools, onboarding/dailyMessage and internalHealth) before the frontend, through the owner's existing workflow. Historical reset enums are not a command capability.

[064 delivery and execution](reports/SHINKA_ADMIN_RESET_RETIREMENT_064.md).


## 061 — Authentication before personal onboarding (2026-11-09)

Keep the existing App → AuthProvider/applicationSession → ProtectedRoute → Onboarding/hydrate chain. Neutral wait precedes personal forms; the resolver returns AUTHENTICATED_NAME_REQUIRED only for authenticated absent profiles. Validate the read envelope before showing any onboarding state; failed/unknown responses retain Retry. No new identity system, schema, dependency or client progress cache.

Remove the unowned pre-auth pendingName helper. The authenticated component holds the draft, then the existing saveProfile adapter validates and reads it back with birth details. Existing generation/owner checks reject old responses. Explicit session-ended admission also invalidates the page snapshot through an epoch, including same-owner synchronous React-batched refresh, so sealed product controllers are remounted only after fresh hydration. Privacy restrictions use the established route without writes/resume. Main’s Base44 MFA templates remain disconnected from Shinka routing; unsupported generic password/SSO/provider controls are removed to satisfy the unchanged Apple/Google policy.

[061 implementation and execution](reports/SHINKA_AUTH_FIRST_ONBOARDING_061.md).

## 060 — Bounded privacy status transport

AccountPrivacy remains a public shell over the existing closed accountPrivacy backend. PrivacyActions/controller coalesces one request, uses a 20-second service deadline and an AbortSignal for local timer/listener cleanup, and seals old generations on disposal/session end. It never cancels already transmitted SDK work or automatically resumes cleanup. Status result publication is independent of provider logout completion. Central TR/EN copy reflects verified state and classified failures.

For an expired receipt, the backend can use the existing raw native owner session only after fresh owner/User/lifecycle/admin admission, and only if the hashed receipt resolves to that same owner's original request. Product applicationSession fencing remains intact; no second identity or general auth fallback is introduced. Anonymous expiry still fails; no receipt renewal, request replacement or schema change. [060 execution](reports/SHINKA_PRIVACY_STATUS_060.md).

## 059 — Single Pattern theme, Lunar Timeline and navigation evidence (2026-11-09)

Reuses the 021 `calculateLunarTimeline` projection and LunarTimeline component in place of the superseded 038 LunarSummary. Backend selects one category for presentation while preserving summary validation; client validates exact primary association, five ordered boundaries, numeric ratios, active interval and state. JSX formats validated UTC instants in the provided IANA zone; it never estimates phases or uses the device clock to place Today. Pattern controller/transport/session boundaries are unchanged. Navigation stays in document flow; additional ancestor/footer checks do not modify layout ownership. [059 implementation, measurements and acceptance](reports/SHINKA_PATTERN_NAVIGATION_059.md)


## 058 — Narrow core closure (2026-11-01)

`inspectMoonImport` keeps the existing generator/digest/batch authority and adds bounded reference metadata: expected and actual coverage, monthly horizon/required end, count, current phase/coverage and strictly next FULL. `moonReadinessEvidence` projects only safe counts, canonical UTC instants and known versions/phases into H09; raw rows, conflict values and digest are excluded. Older deployed summaries remain readable with absent details explicitly null; present incompatible metadata fails. No new cache, writer, scheduler or product layer. Test Function is preview-version execution against the shared real data store; it does not prove byte equality with every published backend bundle. Frontend 057, editor targeted source, live behavior and full-export proofs are recorded separately. [058 evidence](reports/SHINKA_CORE_CLOSURE_058.md).


## 057 — Shared navigation and reopen recovery (2026-11-01)

Daily uses the existing productTransport cancellation/deadline primitive with readOnly:false: today can assign content, so it has no automatic transport retry. Its hook coalesces visible focus/online/tab-return work, respects numeric Retry-After, retires an expired 20s local wait by aborting its timer/listener and discards old-generation results. SDK remote work is not claimed cancelled. Existing 30s day check is unchanged; hidden tabs skip calls. New daily attempts are admitted by the unchanged backend owner/ACTIVE/onam/lifecycle guards.

Cold checkAppState and persisted pageshow seal old product consumers via the existing session-ended signal before new admission, without SDK logout. Different-user passive response also seals the previous scope. Settings/session remain parallel with independent 15s bounds and existing settings-transient fallback. Session keeps at most two 700/1400ms retries, paced by Retry-After and remaining budget; 401/403/invalid authority do not retry. Safe diagnostics distinguish PUBLIC_SETTINGS, SESSION_AUTH_LIFECYCLE, nested LIFECYCLE_USER/PRIVACY/OPERATION_READ, ONBOARDING_HYDRATE, DAILY_REQUEST/domain stages, CALENDAR and PATTERN. Daily no longer overwrites nested lifecycle stage; applicationSession returns a validated numeric retry hint. No raw payload/header/exception telemetry is added. Publish matching entries/shared/frontend together; no schema change.

## 056 — Focused Calendar corrections (2026-11-01)

Calendar read accepts an optional paired action_id/revision. calendarActionStatus returns a closed ABSENT/PENDING/APPLIED/CONFLICT projection from the authenticated owner's receipt plus the freshly confirmed snapshot; it never writes. The existing native persistence path handles explicit same-ID continuation. The controller retains transient intent in memory only; full reload uses durable PENDING recovery. No additional storage, polling loop, automatic write retry or transaction guarantee is introduced.

Safe diagnostics distinguish admission, snapshot, receipt read/create/finish, grant, preflight, period write and readback. Failure logs contain only operation ID, closed error/diagnostic code, HTTP status, phase, duration and request UUID; no dates, user identifiers, SDK exception, headers or body. Official entity docs and loopback tests of backend-pinned SDK 0.8.54 and installed SDK agree on updateMany {success,updated,has_more} and deleteMany {success,deleted}; this proves transport shape, not hosted mutation success. Publish entry/shared/frontend together.


## 055 — Narrow onboarding correction boundaries

`birthDateFeedback` reuses shared validation and trusted hydrate.today; ProfileForm owns inline feedback, while OnboardingScreen focuses the DOB alert on rejected submit. Shared BirthTime/Place opt into the scoped framed-input style. ShinkaCard's default is unchanged; only preparation/Home request a transparent surface. No new persistence/cache layer or dependency on device time.

The existing shared quota algorithm, CAS acknowledgement and admission ordering are unchanged. `createDailyQuota` now preserves typed GeoNamesError for missing/invalid state and read/reservation failure, preventing the adapter's transport catch from recategorizing quota setup as FETCH/UNKNOWN. Backend onboarding/You emit closed diagnostic envelopes with request UUID and elapsed milliseconds; services sanitize them again and transient birthplace search state retains them. Response HTTP status and upstream HTTP status are separate. No raw Error, query, place, user, credential or headers are serialized. Normal Health GQ10/GQ11 use fixtures through the real quota→guard→adapter→handler→service chain, never the live quota.

Editor source parity is not deployed-runtime equality. 2026-11-01 web evidence shows the 053 quota schema and zero rows, visible 054 frontend, and one failed search; exact published backend hash and successful provider search remain unverified. [Evidence and rollout](reports/SHINKA_ONBOARDING_FIX_055.md).


## 054 — Onboarding illustration ownership

SectionBackdrop and its existing ::before image remain the only bitmap composition on every numbered onboarding screen. OnboardingScreen reserves the old 240px-square flow area with an empty CSS layout box; OnboardingIntro now owns only paragraph, three icon rows and Begin. Removed IntroArt/INTRO_ART and the unused blend rule. No new overlay, background asset, global border/focus override, theme resolver or data path. PageContainer, sectionBackgrounds and sectionBackground.css are unchanged.

checkOnboardingPresentation includes checkOnboardingLayers against the complete real App with synthetic SDK transport. Public artwork/fonts are loaded only for explicit visual captures, with hashes recorded; normal offline regression blocks all external requests. The isolated test transport reuses onboardingFixture/onboardingOperation for profile-to-cycle progression. Local image/scroll evidence cannot certify a physical WebView.


## 053 — Shared GeoNames credits and endpoint classification (2026-10-30)

The existing GeoNames guard delegates uncached search/page/get requests to the existing shared quota module. One projected two-row lookup and one conditional single-ID update replace check-then-unconditional-increment; only success:true/updated:1/has_more:false permits fetch. Zero matches waits for explicit retry; unknown acknowledgement fails closed and is not automatically retried. Worker burst slots are reserved before async IO; abort is checked again before provider dispatch. Cache/coalescing stays worker-local and spends no credits.

App thresholds are 8,000 credits/trailing 24h and 800/trailing hour, using 25/2 UTC-hour buckets conservatively (up to 25h/2h retention). UTC is not claimed to match the provider's reset. Only reviewed searchJSON/getJSON cost one credit; new endpoint costs need review. Request-time create/upsert is removed because uniqueness is unproven. A single operator-prepared counter is required; none/duplicates/corruption deny. SDK 0.8.54/0.8.57 transport tests are local, without SDK upgrade; Deno and hosted conditional-write enforcement remain NOT_RUN. No worker mutex or transaction guarantee is introduced.


## 052 — Calendar and Pattern read recovery (2026-10-30)

Calendar and Pattern now share a narrow product read transport boundary: original 20s total deadline, at most one retry of a completed 429/503, minimum 500ms and parsed Retry-After within the budget (250ms reserve). Auth/domain/shape errors, timeout/network and all Calendar mutations are never automatically retried. Safe backend diagnostics retain the original admission/read stage/status and generated or validated request ID; no raw error, header or personal data. Expired read slots can release local waiters on return; late SDK responses are ignored, not claimed cancelled remotely. One-second background coalescing, offline pause and session-end sealing preserve draft/owner isolation and existing polling intervals. No guard, authority, native persistence or notification change.

[Findings, execution and APK acceptance](reports/SHINKA_CALENDAR_PATTERN_052.md).


## 051 targeted Health read closure — HC-050.2 (2026-10-30)

The supplied published HC-050.1 run `3df95c72-c24a-4d18-aa36-4067758e4a1a` remains **157 PASS / 0 FAIL / 2 BLOCKED**. H05-009 encountered HTTP429/RATE_LIMITED during LIFECYCLE_READ, request `9b688272-cd41-4202-ade3-9b1ff83ae1f0`, 2026-10-29 20:54:19–20Z; H09-004 discarded the associated read errors. The specific historical lifecycle subquery/quota cause is unproven, as is any relationship to the earlier Home HTTP500. [Targeted evidence and execution](reports/SHINKA_CORE_RELIABILITY_051.md#051-targeted-health-read-closure).

Health's run memo retains both successful and rejected promises. The first consumer supplies its remaining case time and AbortSignal. Allowlisted readonly reads may retry once only after a completed HTTP429 rejection; waiting and both attempts fit the original 18s total and the current 20s case budget (250ms reserved to render evidence). Retry-After seconds/explicit GMT date is respected with minimum 500ms wait and at least 1s remaining for the second attempt. No timeout/network/auth/malformed-response retry; no mutation retry. A cancelled/pending SDK call may settle remotely, but cannot trigger another call or replace the rejected shared result. New runs have new memo state.

contentLibrary verify/moonDryRun reuse only the current request's server-minted, admin-checked principal after complete lifecycle admission. Direct callers authenticate; mutations retain existing checks; each retry is a new admitted request. No cross-request authority cache. Lifecycle stages now separate User, privacy, and operation reads, forwarding only a parsed Retry-After header for 429. The inventory probe keeps every entity with at most three concurrent reads instead of one burst across all entities. Native readiness's existing sequential per-schema contract is preserved; successful responses are not blindly retried.


## 051 continuation — verified maintenance and measured performance

The owner accepts published 051 / HC-050.0 functional and Full Health evidence (159 PASS, zero FAIL/BLOCKED). Preserve that acceptance and historical failures. This continuation retains Buildmarker-051 and active packages 047–051; HC-050.1 identifies changed assertions without creating a new product package. Live Full Health/Security scan and main/publish were not run. Detailed dated receipts and separate hosted/local limits: [051 continuation](reports/SHINKA_CORE_RELIABILITY_051.md#051-continuation).

A real published Calendar request took 7645.8 ms, with loading feedback/ready filmstrip at 53.7/7706.0 ms. Independent awaits in calendarReader are now overlapped within the same request: consent/open-job reads (maximum two), then preferences/period pagination/settings (maximum three) only after admission. Profile/ACTIVE/privacy/grant/event gates, owner projection, sequential pagination, final access equality and both confirmed snapshots remain. CA24 uses controlled Promise gates, actual authenticated principal and withdrawal during IO; no timers, cached authority or claimed native snapshot isolation. Hosted speed-up of this unpublished code is not yet measured.

Health recent-list projection now includes the stored health_catalog_version (12 required fields); HR07 verifies different saved versions and the unchanged payload bound. No full report JSON moves into the recent list. Final schema stage current/final copies the same 27 checked-in schemas; retired daily-compat mode rejects. Generation never deploys or asserts fresh hosted evidence.

## 051 — Core Reliability & Performance

healthRetention is a separate bounded operator module behind internalHealth, current native admin/ACTIVE/lifecycle/app admission. Its full projected keyset inventory is separate from the recent Health card list, which now selects only 12 used fields. Apply rechecks admission, target fingerprint and latest-five eligibility before each native-ID delete, then verifies absence independently. Lost acknowledgements reconcile; no transaction, distributed lock or rollback claim. Pattern reuses its existing controller/lifecycle; no new cache/database/service layer.

051 removes the unreferenced generated sidebar (626 lines), its sole use-mobile hook (19 lines), and obsolete Tailwind exclusion after importer/production-graph review. No initial-bundle speed gain is attributed to files already absent from that graph. Platform auth template slots remain. internalHealth metadata maintenance has a separate closed authorization boundary; normal product handlers retain native write checks. The completed-deletion four-field maintenance exception never changes a tombstone or daily assignment.

## 050 — Mobile interaction closure

PreferenceSheet adds transient local radio navigation; it still uses useModalSurface/useLayerHistory, with no native bridge/listener or new history manager. You controller remains the authority for confirmed value, preference/profile drafts and pending intent. Calendar adds presentation-only status/aria-busy derived from the existing controller; no persistence/controller/retry algorithm change. ProductTabs memory and single inset ownership stay intact. Real App Chromium/WebKit use only isolated SDK transport; native CU08 separately verifies lost response and identical action replay. 049 opening, diagnostics and admin migration dispatch are unchanged; cleanup is a separate pending task.

WebKit regression also reproduced lost trigger focus after dismissal. PreferencePicker now explicitly focuses its activating button before opening, so the shared modal captures the correct return target. Calendar pending status sits outside the aria-busy form to avoid deferring the announcement.

## 049 — Startup waits, safe stages and narrow maintenance

AuthProvider uses boundedSessionRead for parallel settings and the complete session retry sequence, each bounded to 15 seconds. Abort/disposal removes local deadlines and stops retry dispatch; it cannot cancel an already transmitted SDK request. Coalescer finally releases failed work; generations reject late identities. Home foreground recovery observes failed state as well as day changes. Existing 15-second onboarding and 20-second daily budgets are unchanged. Daily retries still read/reconcile the durable day and recheck before create; no cross-instance uniqueness or cancellation guarantee is added. Session, hydrate and daily failures expose only allowlisted code/stage/request ID/duration diagnostics. Daily stages distinguish profile, existing assignment, reference resolution, selection, persistence and final readback; HTTP transport class does not prove a corrupt reference. No shared content/auth cache is added.

The existing internalHealth dispatcher gains only dailyReferenceMigration with a closed nested request (dryRun/applyBatch/verify). It reuses the 045 module and fresh native-admin/ACTIVE/privacy/lifecycle guards, pins app ID 6ad5190f4845d4e3af03b420, and accepts no table/patch/role/key. Browser Test Function can invoke it after owner publication; no extra frontend privilege or new endpoint. Assignment and paginated NotificationDelivery-link digests support full operator pre/post comparison. No automatic scheduling.

## 048 — Verified manual theme boundary

`appTheme.js` remains the single resolver/DOM writer. It exposes the last accepted input (or unresolved null) per Document for independent Health expectations; this is transient inspection state, not persisted preferences or another owner store. Only the existing current-owner ACTIVE snapshot/verified You callbacks choose light/dark. AuthProvider clears through that resolver on session/privacy invalidation or unverified auth, including routes without Onboarding mounted. Generation/disposal guards reject old account work. H13-010 observes DOM independently; H13-006 uses the expected palette, never `.dark` as its authority. No OS listener, browser storage theme override, new provider or backend preference-storage change. Embedded Health admin-navigation fixtures inject a detached theme Document and EventTarget into the same provider; production defaults remain the actual document/window. This avoids overwriting the current theme or blindly restoring an old preference after a real logout.

The 045 logical ID model and compatible physical schema remain distinct. Final removal requires hosted all-page absence plus unchanged assignments/notification references, not a synthetic migration PASS; the current execution record is linked from [045](reports/SHINKA_ID_MODEL_045.md).

## Historical 046 — Section backdrop ownership (superseded by 065)
`sectionBackgrounds.js` maps five logical sections to two CDN assets; `SectionBackdrop` is the single fixed layer per section, styled in `sectionBackground.css`. `PageContainer` and section roots are transparent. Health H13-020 verifies mapping and single ownership.

## 045 — ID reads, projections and maintenance boundary

`dailySelectionLibrary` reads bounded category/mapping and Pair ID/category/eligibility metadata, independently of the admin exact-source import receipt. `dailyContent` resolves unique Pair IDs in batches of 100 (4000 IDs max), projects id + four text fields and rejects duplicate/missing/malformed links. Cache scope is one request only; new persisted daily rows are assignment-only. The checked-in physical schema now excludes all four legacy fields after the 051 full hosted cleanup receipt; both schemas reject new text writes. Live schema deployment is separate from stored-field cleanup. `nativeDailyPersistence` projects assignment fields for reuse/repeat checks; Pattern's existing six-field history projection is unchanged. No N+1 text loading. The fixed fixture measures one additional SDK read on generation/reopen; response text bytes remain necessary. No hosted latency/physical storage/credit claims.

`dailyReferenceMigration` is operator-only behind the closed `internalHealth` action introduced in 049, and uses current native admin/ACTIVE admission, lifecycle/privacy checks, reviewed digest, <=25-row keyset pages, literal-ID/assignment predicates and `$unset` readback. Partial/lost responses are verified from durable field absence, with a fresh dry-run before retry. It does not grant general update rights or claim multi-record transactions; single operator and old-writer drain are rollout prerequisites. Native updated_date may change on cleanup; generated_at/native ID/assignment cannot. Scope excludes workflow, provider and scheduler enablement.


## 044 — Historical Reuse of You and notification boundaries

`You`/`NotificationStatus` render saved preference, draft/busy/unknown and localized phone/settings guidance using the existing `youController` → `youService` → `youOperation`/repository path. Controller/backend contracts are unchanged: VERIFIED readback alone accepts a save, check/retry retains the same revision and payload, and generation invalidation blocks obsolete responses. Error/recovery and success for preferences now sit beside that form. No new bridge, provider access or browser Notification API is added; production device observation remains UNKNOWN.

Main-043's transient session retries are preserved with an injected abortable wait, allowing controlled tests without 25+ seconds of real waits. `AuthProvider` aborts pending wait work at identity/lifecycle boundaries and checks generation before another invocation; in-flight network cancellation is not implied. The native-admin/strict acceptance contract in 042 and actual `notificationSchedule` enabled:false remain unchanged. [044 test/report](reports/SHINKA_NOTIFICATION_PREFERENCES_044.md).


## 042 — current startup/admission and notification binding

Base44's dailyMessage/You same-request entry-principal reuse and parallel settings/applicationSession reads are preserved. Every later admission, mutation/readback and reset boundary retains fresh identity, ACTIVE, privacy/lifecycle and relevant consent gates. Real App route tests cover both startup completion orders, obsolete account results and logout; startup SS11 replaces the colliding newly added SS10 identifier, while readiness SS10 remains unchanged.

The disabled notification entry uses only the shared current-native-admin guard; unused `notificationMachineAuth`/admitMachine and its test/measurement scaffolding are removed. Installed SDK integration results are unwrapped JSON, unlike function invocation responses. The strict sent envelope maps to ACCEPTED, channel contents stay opaque, and UNKNOWN/IN_FLIGHT prevent blind resend. Eligibility observation NOT_EXPOSED carries UNKNOWN permission/support without a remote API. Native configuration remains owner acceptance. No schema, shared content or daily engine redesign. [042 contract and runbook](reports/core-audit-042/support-contract.md) supersedes 033's active design; its evidence remains historical.


## 040 — deletion pass boundaries

`testDeletionPass` owns invocation-local budget/progress; `adminTestExecution` sequences durable admission, forward cleanup, VERIFY checkpoint and finalization; native journal owns merged checkpoint/readback/audit; repository owns paged scoped deletion and exact notification/User readback. Every individual mutation retains fresh pre/post actor, target lifecycle, open privacy/health-job and last/self-admin checks. Missing target User does not skip open-job guards. Status validates the current target journal, then fresh User/manifest absence; duplicate receipts fail closed. A foreign actor may inspect but receives no resume permission.

The 8-second budget starts after admission and is checked between work units, not a hard abort of an SDK call. The service keeps 30 seconds; a slower provider can still outlive it. Admission/checkpoint/audit/readback overhead is explicitly measured. UI requires acknowledged progress before its next paced pass; unknown requests reconcile only via status. Timeout clears its local timer but does not cancel the remote mutation. No authorization cache, new queue, schema or transaction primitive. Actual TS entry plus real service/HTTP/native fixture, fault matrix and controlled UI clocks are verified separately from hosted acceptance. [040 measurements](reports/SHINKA_TEST_DELETION_STABILIZATION_040.md).

## 039 — small responsibility changes

`domainReadPage` owns bounded projection, sentinel/completeness and malformed/duplicate row checks; `domainAccess` keeps principal/owner/ACTIVE/consent/lifecycle/audit admission. No cross-request data/auth cache. `youController` owns the pending intent lock and preserves uncertainty after failed verification; the page reflects that lock. `dailyMessageService` owns closed safe access-error classification; the hook clears state/stops ended sessions and Home suppresses its stale hydrated-name fallback. Existing generation tickets still reject late responses; SDK calls are not claimed cancelled.

Health probes now reject duplicate helper groups before execution. `auditHealthCatalog` joins each case's actual evidence to canonical helper outcomes and source locations; heavyweight screen/performance checks remain local. `measureCoreData` instruments only synthetic SDK transport and can run the identical fixture on the archived baseline checkout; it does not call hosted Base44. [039 scope, measured costs and acceptance](reports/SHINKA_CORE_QUALITY_MILESTONE_039.md).

## 038 — Calendar recovery projection and request ownership

`nativeCalendarRecovery` owns bounded pending receipt projection/validation; `calendarOperation` exposes one eligible original intent (operation/date/period ID/action ID/base revision). No recovery health fields are returned after withdrawal. `nativeCalendarPersistence` alone resumes/finishes; it preserves business grant time and verifies real desired state, receipt and readback. The obsolete bulk acknowledge branch is removed. Pending competitors cannot produce mutationConfirmed success.

Calendar controller owns explicit retry and task identity. Read coalescing uses the requested month; retry supersedes passive reads, generation checks drop late completions, and an old mutation finally cannot clear a new request's busy state. SDK deadlines remain 20 seconds, with timer cleanup and injected test scheduler; SDK invoke has no assumed AbortSignal/cancellation guarantee. The existing AuthProvider passive session refresh does not set initial loading; ProtectedRoute retains verified session children, and stable product routes are not keyed to every session read. Privacy revision/account change and genuine route remount remain separate, intentional invalidation boundaries.

## 037 — focused UI and date boundaries

Historical 037 implementation (theme-only rule superseded by 048): removed systemTheme.js/SystemThemeBinding and the former OS dark overrides. Pre-React defaults light; the current verified appTheme boundary may apply the manual dark palette. Preserve central light accessibility tokens and watercolor styles. RefreshControl.showButton defaults true; Home sets false while keeping passive touch listeners/coalescing/cleanup. Home error Retry is independent of its normal controls.

validatePeriodDate is the shared date-only validation. nativeCalendarPersistence resolves server day using independently owner-scoped preferences before PENDING grant recovery and APPLIED/same-result shortcuts; completeCalendarGrant repeats this guard at each health write boundary. Normal/atomic-model changes reuse it; no Base44 transaction promise. Only the named CALENDAR_FUTURE_RECORD calculation error returns recoverable raw observations with predictions withheld; malformed data and other conflicts still fail. calendarRequest/controller assert mutation confirmation and the requested observation within the returned month; no optimistic saved label. Schema/entity/contracts and the 12 deferred backend findings are unchanged.

## 036 — focused onboarding implementation

resolveLanguage(saved, locale) is the shared pure TR/EN authority; Onboarding initialization uses the stored preference when present. Screen presentation uses that prop directly, with no manual toggle state. Authenticated welcome is a local view in the existing screen map; server resolver/owner/adult/completed-account guards are unchanged.

BirthTimeField owns only visibility; parent owns committed time. The modal's disposable uncontrolled hour/minute draft cannot persist until explicit Set, and is rendered through a same-document portal outside the outer form. useModalSurface includes input/select focus and consumes its history entry before explicit dismissal, preventing rapid reopen from racing cleanup. Daily service keeps its 20s budget, injectable fixture timers, cleared deadlines and fresh retries. Safe codes are allowlisted; raw provider exceptions remain hidden. Existing hook generation/owner mounting protects late responses; no global cache or transaction claim. Full backend shared graph (including HC plan) must sync before the matching frontend; no schema push required. [036 single delivery report](reports/SHINKA_ONBOARDING_CLOSURE_036.md).

## Historical onboarding architecture — 035

Onboarding.jsx retains AuthProvider/router hydration and owner-bound snapshots; it checks the generation again after initialization. OnboardingScreen retains the sole form state, serializes actions, validates explicit progress envelopes and discards completion after unmount/session end. SignIn keeps a pending lock, disables Back via its parent and sanitizes cancellation/failure. No parallel onboarding state framework is added. FieldError is a small shared presentation module, removing the Forms↔FramedDateField import cycle.

Backend onboardingOperations rejects completed-owner saveProfile/saveCycle before provider/write work; the persistence adapter rechecks durable completion at write admission. Existing native reset override remains guarded. Frontend deadlines do not cancel dispatched SDK work; same action IDs and backend readback handle uncertainty without promising rollback. [035 audit, execution and evidence](reports/SHINKA_ONBOARDING_AUDIT_035.md).

## 034 — stabilization locally verified

AuthProvider session/account boundaries invalidate pending coalescer generations; transient errors do not grant admin. Test Tools cancels continuation on session/account/privacy invalidation and rechecks its start budget after the 1.5 s wait. The 60 s limit and nativeReadiness retry budget are not hard cancellation of in-flight SDK reads. Four readiness cases keep one per-run memoized source. Fresh Node 9/9 and both full browser runs 649/649 verify these scopes; hosted/device acceptance remains separate. This continuation corrects test types/timing/provenance and an unused import, preserving runtime guards and dependency lock. [034 results and evidence](reports/SHINKA_STABILIZATION_034.md).

Push source distinction: official documentation confirms 100/500/50 character limits, optional action/link and Home default; user-relayed support confirms exact field names and silent unknown-field discard. Full wire types/nullability/Unicode counting and native recipient/response/workflow/device contracts remain open. Strict local validation and UNKNOWN output policy are unchanged; actual entry disabled.

## Historical 033 — separate prepared machine admission

handleNotificationSchedule accepts an optional trusted server-only admitMachine callback; default null follows the unchanged current-native-admin path. A configured callback must succeed before SDK construction, then repeats through the existing tick/owner/write/send admissions. Machine work uses the raw service-role client after verification, never a forged User/admin or replaced auth.me. Recipient guards and narrow POST/{action:tick}/512-byte body remain.

notificationMachineAuth is a small server-only node:crypto comparator with request-time readers. It accepts only the Shinka 64-lowercase-hex format and returns no principal. It is deliberately absent from the real entry/import graph; no Base44 runtime secret binding or transport parser is installed. No schema/dependency/UI change. New Node comparator checks and browser orchestration fixtures have distinct scopes. The provider still returns UNKNOWN for fulfilled results/errors; acceptance wire semantics and eligibility/idempotency remain unresolved. [033 report](reports/SHINKA_SCHEDULER_AUTHORIZATION_033.md).

## 032 — native preparation with unchanged runtime

The scoped review found no runtime defect requiring a new implementation: NotificationStatus reports the persisted preference separately from unknown support/permission and pending setup; no native bridge or settings button exists. The server adapter remains UNKNOWN and the real schedule entry enabled:false. Current Home/onboarding/session guards, neutral copy, preference readback and all 031 fresh-admission/read budgets remain byte-identical. No schema/dependency/native framework/device registry is added.

Native credentials and push-bearing binaries are owner-controlled platform preparation; Firebase is only Base44's Android push transport configuration. Device permission/recipient lifecycle is not available through a verified JavaScript interface in the inspected SDK/docs. Secure automatic invocation and provider recipient/result/error/no-device/eligibility/idempotency contracts still gate activation. Manual admin equivalence is acceptable. The [032 report](reports/SHINKA_NATIVE_NOTIFICATION_READINESS_032.md) is the single setup/device plan; the existing mobile report remains the UI compatibility authority.

## 031 — same-phase notification admission reuse

The measured notification path now removes two duplicate admissions: the daily engine invokes initial owner admission once and uses that fresh state for both window calculation and daily computation; the tick owns the post-body caller guard before BUSY/provider construction/work, replacing the adjacent handler/tick pair. notificationOwner returns the freshly read profile and preferences. produceDailyForOwner normalizes and checks owner/ACTIVE state from those records in that same phase instead of immediately querying them again. Later return/write guards always call admission again. Home callbacks return no records and keep the existing store-read path. userLifecycle, internalAuthorization and privacyPolicy are unchanged.

No admission/result cache or TTL is added. A record returned by one callback invocation is not reused for another invocation, owner, write boundary or request. The notification write facade retains independent pre/post admission even when called directly; daily persistence/readback and post-IN_FLIGHT pre-send admission remain. Completed/uncertain deliveries still admit the owner and validate bounded rows, then return before device eligibility because no send can start. Pending dispatch retains all three device checks. Preference-page queries select only id/user_id; checkpoint, owner/profile/preference, delivery and ownership-check queries use required fields with unchanged limits. No wider query or parallelization is credited as count reduction.

Same-fixture SDK counts: preparation 84→69 reads, dispatch 119→104, settled pass 61→46; writes 4/4/2 unchanged; auth.me 14→12, 17→15, 11→9. [Focused measurement, traces and limits](reports/SHINKA_NOTIFICATION_PERFORMANCE_031.md). Existing ≤25 rows/20-second between-owner budget and native race limitations are retained. Production enabled:false and platform blockers are unchanged.

## 030 — one scheduler path, shared engine and provider boundary

**033 scope amendment:** the following 030 description remains the manual/unbound-entry baseline; its keyless/session-only assumption is superseded for the prepared scheduler machine path by §033. General admin guards are unchanged.

Read-only Base44 CLI workflows list returned an empty supported list on 2026-10-22; the UI also exposes Workflows. Choose Workflows only. Do not add function.jsonc automations: current documentation rejects those on workflow apps. No remote workflow is created, activated or executed by this package. Intended owner-configured cadence is every five minutes in UTC, one scheduled function, no frontend polling. Configuration/activation remains blocked by the missing verified authentication and push binding, in addition to mobile setup.

notificationScheduler bounds each pass to 25 preferences sorted by ID and a 20-second between-owner admission budget. NotificationSchedule stores one durable lexical cursor with per-owner progress; duplicate checkpoints block. A single slow SDK request can exceed that admission budget (no artificial cancellation claim). Production function timeout remains the platform limit. Only current-day delivery rows (maximum ten competing candidates) and the existing bounded daily history are read; no all-delivery-history scan. Global cursor concurrency may repeat/skip a page until the next sweep; it is not a lock. Restart resumes the last saved cursor, and end-of-sweep resets it. Jobs with a newer ID enter a later page/sweep.

produceDailyForOwner is the single algorithm used by Home and scheduler, with fresh admission callbacks. notificationOwner checks native User, ACTIVE/complete profile, existing first daily, privacy and admin lifecycle; it permits only daily create and delivery create/update with pre/post checks. No fake auth.me principal is minted. notificationDelivery uses persisted intent/readback, candidate ordering and a worker-local map; IN_FLIGHT or unknown outcomes suppress retry. Cross-worker final-read/send races and in-flight revocation remain residual risks. Conditional Home timezone update is read back, not claimed as CAS.

base44PushProvider is backend-only, with a narrow ReportedPushInput/Promise<unknown> type matching the user-relayed schema: required user_id/title/content, optional action_label/action_url. It validates 100/500/50 Unicode-code-point limits and uses only server-derived neutral TR/EN copy. The optional destination is omitted; app validation allows only Home if supplied internally. No SDK upgrade or global any augmentation. Resolved output and caught errors both produce UNKNOWN; no response fields or definite no-send meaning are inferred. Eligibility remains UNKNOWN.

notificationSchedule authenticates before constructing a service-role lifecycle repository, then uses the existing shared requireAdmin with a fresh native User/lifecycle lookup and unchanged-principal check. It repeats admission at work/write/send boundaries; anonymous, normal, demoted or deleted identities cannot reach job data or provider creation. Enabled synthetic tests exercise direct admin ticks. The actual entry is enabled:false: authorized calls return DISABLED, zero work. Workflow auth.me identity and creator lifecycle are unverified, not unsupported; no null-auth system fallback, secret/header workaround or beta Run API authentication. NS01–09 execute the actual TS entry/shared guard with substituted SDK transport; NC01–09 exercise enabled policy/adapter locally. Neither proves a hosted scheduler.

## 028 — shared security modules (ACTIVE)

- `base44/shared/boundedJson.js`: single streaming body reader; callers pass their own safe `fail(code,status)` so error types stay per domain.
- `base44/shared/geonamesGuard.js`: one guard instance per worker in each of the `onboarding` and `you` entries (separate counters per function; not shared between them); exports `isGuardRateLimit(error)`, which the adapter uses so only guard-created limit errors bypass its network-error wrapping; `forOwner(owner, createAdapter)` returns the same five adapter methods, counting app requests and the adapter's real fetches through an injected fetcher. Existing adapter transport, timeout, redirect and pagination handling and the admin `geoNamesTransportProbe` (internalHealth) are unchanged and not routed through the guard.
- `nativeClient.ts`/`nativeWriteChecks.js`: no global pause dependency; per-owner checks only.
- Client: `GEONAMES_RATE_LIMITED` is a central onboarding copy key (TR/EN); the current birthplace search keeps its query and the code, the You controller keeps the profile draft, and nothing retries automatically (SC10/SC11 controller tests; 035 OU06 separately exercises the rendered error/retry state).

## 027 — navigation and report lifetime

All six product/entry routes use the same `ProductRoute → ProtectedRoute → Onboarding` tree. The resolver's existing owner-bound in-memory snapshot survives product tab changes; screen reads still run on entry through current backend admission. No global/persistent profile cache, auth cache, data prefetch or write prefetch is added. Logout, owner change and privacy signals invalidate the resolver; a fresh document hydrates again. Onboarding/auth forms load lazily only when needed, keeping returning-user entry within the unchanged bundle budgets after the Router security update.

Onboarding authenticates once in the public dispatcher and passes that non-serializable trusted principal to its private operation for the same request. Fresh lifecycle/privacy and per-write checks remain; subsequent requests authenticate again. This is neither cached authorization nor transaction isolation. Health list/report reads use the existing 30-second store deadline. Report opening reserves an isolated blank window in the user gesture, cancels it on unmount/session/privacy invalidation, and navigates only to a validated HTTPS signed target. No late result may open a private report after disposal. Actual SDK invocations are not claimed to be physically aborted.

## Mobile web responsibilities — 026

`features/mobile` owns passive RefreshControl (037 light policy is static CSS, no binding), layer/modal focus-history and RouteMotion. No backend data authority is moved to the browser. RouteMotion animates an existing container after navigation without holding the old page; guarded owner keys/invalidation remain. AuthProvider also clears private cached UI before checking a persisted pageshow restoration. No undocumented native bridge is used.

BirthplaceList selects presentation from its own window's media query; lazy BirthplaceSheet reuses useModalSurface and the existing paged controller. Hierarchy/selected-ID resolution stays in the existing provider/backend. Calendar controller separates read coalescing, draft, confirmed value, mutation intent and outcome. Refresh never dispatches mutation or clears an unknown receipt; another mutation is refused until same-intent retry resolves. Definite rejections retain editable draft; unknown responses retain prior verified value. Ordinary network failure retains the view, but explicit session/consent events, privacy denial and disposal invalidate generations. Home reuses the existing today operation and immutable server snapshot selection; refreshing does not clear a same-context snapshot. SDK requests already sent are not claimed canceled.

No schema delta. HC-026.0 and H08-007 server plan require matching shared backend/frontend publication through the owner's existing flow. 025 timers/helper budgets/progress/abort and all previous evidence are unchanged. Lazy sheet/motion are excluded from the initial dependency closure; unused generated sidebar classes are excluded from Tailwind source scanning while the module has no importer. Keep measured byte budgets unchanged.


## Health execution lifetime — 025

`runner.executeCase` owns the case AbortController, monotonic remaining budget and closed `testProgress` projection. `syntheticProbe` runs helpers sequentially through `executeTest` with min(5s, remaining budget); only a completed successful result enters the per-run context cache. A case timeout preserves completed helper IDs and last active ID/stage/elapsed time, then closes publication and aborts owned resources before the next dispatch. Parent cancellation also stops a case immediately. Timers cannot guarantee execution while an event loop is suspended; elapsed-time checks reject late over-budget completion when it resumes. Arbitrary non-cooperative promises cannot be forcibly killed; their late continuations have no progress/cache authority and fixtures own no shared persistent state.

The GeoNames adapter receives an optional timer dependency with exactly the prior native defaults; destination, redirect, validation, provider timeouts and normal transport behavior are unchanged. Timed fixtures inject their own scheduler and fetcher, keeping actual AbortController, Response/stream cancellation and unhandled-rejection assertions. Runtime-probe fixtures already support timer/clock injection. Each scheduler wakes on actual pending-work settlement or deadline registration, with abortable MessageChannel turns, and clears its private jobs on disposal. Admin navigation observes DOM changes and disposes its React root/waiters; it no longer relies on repeated short sleeps. Fault-injected global timer clamping exists only in `scripts/testHarness/healthTiming.js`, not the published graph.

No schema, identity, data contract, content or authorization change belongs to this fix. HC-025.0 frontend and shared backend catalog identity must be synced together for report save; normal owner main/sync/publish remains unchanged. Previous successful readiness/content evidence is retained. [Evidence and limits](reports/SHINKA_HEALTH_TIMING_025.md).

## Health read failure boundaries — 024

`healthReadDiagnostics.js` is the dependency-free closed diagnostic contract. Readiness returns a verified 0/1 sample size or `readable:false` plus a safe diagnostic; count failures retain `count:null`. SDK method absence and malformed successful responses are distinct from HTTP 400/422, 401/403, 404, 429, timeout, 5xx and unknown failures. A 404 alone is NOT_FOUND, not proof of a missing schema. No fallback query is added. The original 024 path had no retry; the HC-050.2 readonly 429 exception and total deadline are defined above.

`contentArtifactOperation.ts` separates download (including response body), XLSX parsing and validator execution. Validly parsed inconsistent content still reaches the unchanged H05 FAIL predicates. Unavailable invocation/session/lifecycle evidence stays BLOCKED with diagnostics; explicit authorization, malformed response and proven content/schema failures remain FAIL. `invokeHealthRead` supports Base44Error data and Axios response/originalError envelopes without retaining their bodies; its 18s local deadline precedes the 20s case deadline so timeout evidence survives. This bounds waiting, not remote cancellation. Run-context memoization caches successful and rejected promises once per source. All three artifact fetches remain fixed and bounded at 15s each.

## Privacy responsibilities — 023

`privacyOperation` owns authentication, closed dispatch, confirmation, admission and outcome projection. `privacyRepository` owns bounded SDK queries, receipts, exact writes/readback and cleanup; `privacyWithdrawal` owns consent/event/job sequencing; `privacyAccountDeletion` owns personal-scope/native identity removal; `privacyPolicy` owns explicit scopes and common admission. `ownedCleanup` is shared with existing admin cleanup for delete + verified scoped absence; there is no second generic CRUD endpoint or database.

The worker uses first-page batches (20 rows; at most 40 cleanup deletes and eight seconds of admission per request), then returns acknowledged partial state. It rereads every scope on explicit Continue. Request reads cap at 50 owner privacy requests and fail rather than truncate; receipts cap at five per request. These are bounded ordinary SDK operations, not native transaction/unique/locking guarantees. Already-sent calls may finish later; final and subsequent status verification detect observed residuals. Ambiguous independent-worker requests fail closed. Identity removal has a persisted pre-removal stage and a separate read-only capability so a missing native user is not falsely classified from auth failure.

Frontend privacyService owns response/deadline/recovery transport, privacyController owns confirmation/pending/unknown state, PrivacyActions/Dialog render scope/progress/focus, and AccountPrivacy supplies session/navigation. Normal sign-out/session switching invalidates personal state. Cross-tab nonce and opaque session privacy revision trigger invalidation; periodic checks are bounded, not realtime revocation. The external deletion entry reuses existing OAuth. No password, scheduler, new push/service or undocumented purge/token-revocation endpoint is added.


## You responsibilities — 022

`you/entry.ts` creates the existing native client and request-scoped GeoNames adapter. `youOperation` owns closed actions, current identity/ACTIVE/reset/deletion/complete-profile+daily admission, shared validation and safe response; `youRepository` owns singleton projection, revision, filtered update/count/readback. `profileInput` is shared with onboarding: one DOB/name/time/Sun/place rule. The ready-profile guard in the onboarding adapter remains intact.

The existing picker/controller/cache/list files move unchanged to `features/profile/`, shared by ON-04 and You, with all imports updated; no second provider/search adapter. `youService` owns response shape/deadline and unknown outcome; `youController` owns draft, section result, pending intent, duplicate suppression and disposal; `useYou` owns lifecycle/focus; `ProfileEditor` and lazy `You` render only. Onboarding preserves its resolver, keys product pages by current owner and refuses an old-owner hydrate snapshot. Header language changes use the same closed preference backend. No personal persistent cache or browser CRUD is introduced.

SDK invocation already sent cannot be canceled. In-memory generations prevent obsolete UI completion after logout/unmount/session switch; server guards remain authoritative. Field revision/predicate/readback is best-effort conflict detection, not transaction, distributed exclusion, rollback or guaranteed unique update. A verified read is an observation at that instant. Protected snapshots/history are outside all You write paths.

## Pattern responsibility boundary — 021

Native generic domainAccess also returns this same calculated summary; recordId-based owner/admin reads refuse with DERIVED_PATTERN_READ_REQUIRED rather than exposing an obsolete physical cache. Generic mutations remain denied.

`pattern/entry.ts` uses createNativeClient and the common lifecycle wrapper. `patternOperation` admits the current owner and dispatches only themes/lunar, performs fresh post-read admission and returns safe error codes. `patternReader` owns bounded projected SDK reads; `patternCalculation` is the single theme/lunar selection and validated timezone authority; `dailyCandidateSelection` is shared with Home. `patternService` owns deadline/strict response validation, controller owns independent section generations and privacy invalidation, hook owns lifecycle events, and lazy Pattern/LunarTimeline own presentation only.

No server cache, parallel summary model, direct browser CRUD, new transaction coordinator or external database is introduced. API calls already sent cannot be canceled by the SDK; timeout/unmount/refresh generations discard obsolete completions. Memory is component-scoped; no personal storage/URL/report/log data. 038 separates refresh from invalidation: independent in-flight sections coalesce, retain values/errors and refresh every five visible minutes; focus/online/visibility bursts share requests and a one-second burst window. Privacy/access clears before a fresh read; session end clears and stops future refreshes. The lifecycle binding injects a fixture-local scheduler for tests, never patches globals. A language switch needs no request. Local process restart simply rereads authority, with no persistent summary cache to recover.

## 019 corrective boundaries

Deletion diagnostics are request-local in adminTestDiagnostics; they retain stage, operationId, safe SDK method/error code, elapsed time and call/write counts only. Repository owns bounded first-page cleanup and verified missing-row handling; executor owns stage reconciliation/journal outcomes; hook owns limited acknowledged continuation and read-only unknown-result recovery. Independent authorization reads run concurrently but finish before mutation; current actor/target guards remain before and after writes. Function execution limit, 8-second cleanup admission budget, 12-request/60-second UI continuation limit, and client request timeout are separate. None aborts an already-issued SDK write or proves transaction/rollback/fencing.

Health's runtime catalog dispatches only executable current in-app cases. Future/external/local IDs remain in a separate acceptance registry. Shared healthExecutionEvidence validates evaluated assertions, measurements and build identity; healthPlan is the backend's closed case inventory and H16 checks it against the real catalog. Current persisted reports cannot shrink their own plan. Historical reports keep their original results. Static checks prove source/config properties; synthetic ordinary-CRUD handlers prove local fault behavior; neither proves hosted deletion. No Health import/terminal prerequisite returns. [Measured audit](reports/SHINKA_AUDIT_FIX_019.md).

## 018 execution locations and operation outcomes

HEALTH_CASES retains the catalog; IN_APP_HEALTH_CASES now excludes all non-current requirements and documented LOCAL_BROWSER cases (019). Reports add IN_APP_HEALTH and canonical transfer metadata. Local regressions and real viewport measurements run through existing Playwright; no external test service. In-app current-viewport DOM checks and pure synthetic/backend prerequisites keep their original evidence classifications. No local result is represented as deployed enforcement.

Admin tools separate command submission from read-only outcome reconciliation. A pending target/operation pointer survives tab reload; no auth tokens or health data are stored. status/lookup recheck native User plus all operational scopes for a completed delete; a residual means PARTIAL without silent mutation. Resuming reuses that operation. Guarded SDK writes still revalidate actor and target. Existing stage/audit checkpoints are read rather than redundantly rewritten. The first cleanup-write budget and per-stage elapsed yield bound admission, not server execution time or transaction semantics. Health saveStatus validates the same report digest and reads metadata only; saved vs unknown is visible separately from history loading.

## Historical corrective responsibilities — 017

`healthPersistence` owns normalized report digest, existing-run lookup, private upload capability, row creation and readback. `internalAuthorization` adds safe stage/request identity; lifecycle failure is separate from upload/save. `useHealthRunner` retains report/recovery state and provides retrySave without run; per-run AbortController/generation prevents obsolete UI progress. Completed records are immutable. Optional InternalHealthRun.report_digest is the sole schema addition; closed CRUD policies remain. Existing server preview key signs upload receipts with a distinct health-upload namespace and 24h TTL; preview tokens retain 5min. No key in browser source or reports; recovery capability stays in caller memory.

`browserEvidence` owns build/origin/environment/freshness binding for local regressions; `inspectAuthShell` is reused by Playwright and component fixtures. `browserMeasurements.mjs` opens real top-level pages and closes every page in finally, including timeout. The local canonical runner supplies the bundle. The former hosted measurement script/import UI was removed in 018. H03-007's comprehensive coverage runs locally; normal Health does not start its iframe fixtures. Nested fixture waits observe cancellation and clean up; already-transmitted SDK calls are not claimed cancelled.

`nativeWriteChecks` distinguishes current actor from each record's user_id, including service-role create/upsert/update/delete and UserCalendarAction. Unscoped bulk/import paths are refused; update/delete resolve existing ownership and owner reassignment is forbidden. Pre/post target lifecycle checks narrow but cannot close a native in-flight race. Deletion has a separate guarded cleanup path; `nativeTestJournal` persists/readbacks target operation before destructive work. `adminTestRepository` bounds cleanup to 100 writes and an 8s admission budget from the first cleanup write per invocation, validates owners/references and returns retry when more remains. Executor reconciles all stages on resume regardless of old checkpoints, verifies User/operational absence and retained notification state, then verifies final audit/status. No global pause requirement, transaction, native unique key or distributed lock claim.

## Historical execution architecture — Base44 016

Browser → existing Base44 functions → native SDK authentication + current User/lifecycle → service-role Entity readers/writers. applicationSession and internal routes share fresh native User.role; applicationAdmin SQL role writer is removed. No SQL secret, connection, external auth or fallback. The native write boundary checks pause/identity/lifecycle before and after each product SDK mutation, without claiming recall of an in-flight write.

Responsibilities: nativeDailyPersistence (bounded immutable-candidate reconciliation), nativeCalendarPersistence/Grant/Recovery (intent, actual dates, consent repair), shared calendarCalculation (read-time projections), nativeResetStep (normal write then verified progress), nativeTestJournal/nativeAdminTestOperation (guarded maintenance stages). NativeReadiness is read-only strategy/schema metadata. Legacy atomic helpers remain executable historical protocol fixtures, never a deployed coordinator. SDK result counts/readback detect conflicts but do not prove linearizable CAS. Actors were evaluated and are unnecessary; no new distributed component. [Continuation decision](SHINKA_BASE44_CONTINUATION.md) records options, limits and rollout.

## Responsibilities
- **Client (React):** presentation, local UX validation only, device IANA timezone detection. No business engine in JSX.
- **Backend (Base44 functions):** all calculation engines, validation, ownership from authenticated context (never from client-supplied ids), idempotency.
- **Data (Base44 entities)** — 16 domain and eight operational schemas plus native User. Verify deployed state separately.

## Boundaries
| Boundary | Current location or limitation | Notes |
|---|---|---|
| Auth | Native Apple/Google identity and server Terms gate | Both declarations before dispatch, backend DOB and fresh owner checks. |
| GeoNames | authenticated searchPlaces + request-scoped secret | Own-name literal A/P search, 50 candidates/page and at most 200 candidates, explicit selected-ID resolve; old list actions are rejected. |
| Moon reference | Stored UTC intervals | Verify coverage separately. Monthly maintenance is owner-controlled. |
| Scheduler / jobs | Disabled production entry | Isolated scheduling logic only. |
| Content engine | single backend module | Pair selection + immutable assignment/current text. |
| Cycle engine | shared pure backend module | Current native actual-date/read-time OD-012 projection; historical atomic protocol is not a native guarantee. |
| Notification | Hidden settings and synthetic SDK checks | No active push binding or proven provider idempotency. |
| Internal tooling | `src/foundation/**`, `src/services/internal/**`, `/internal/*`, `Internal*` entities | Admin-only. |

## Health framework
`src/foundation/health/` defines 17 suites, local and in-app cases, external requirements, evidence and the bounded runner. `base44/shared/healthPlan.js` defines server membership. `healthExecutionScope.js` lists local requirements. The saved report keeps both execution and separate evidence requirements. See [Release Health](SHINKA_RELEASE_HEALTH_CHECK.md).

## Error / logging
Use localized messages for stable error codes. Approved failure envelopes can also include a safe diagnostic stage, HTTP status, request identifier, retry information and explicit pre-write evidence. Never expose credentials, raw exceptions, identity, payloads or free-form product data in diagnostics.

## Base44 capability register
Canonical list: `src/foundation/capabilityRegister.js` (24 items after Buildmarker-007). Historical counts at Buildmarker-001: VERIFIED 1 (backend function execution), PARTIALLY_VERIFIED 4 (field types, auth providers, RLS, admin role), UNVERIFIED 15, UNSUPPORTED 0. Items: field types, UNIQUE, compound UNIQUE, indexes, FK, transaction/rollback, conditional update, concurrency, auth providers, row/owner security, admin role, backend execution, scheduler, secrets, GeoNames proxy, Astronomy library, push, backup, restore, deployment rollback.

## Implementation boundaries
H04/H12 foundation and H06/H07 onboarding contracts are present; GeoNames and onboarding consent are scoped current work. H08 Calendar and H09 content/Home are implemented under native continuation. H11 withdrawal/account is implemented in 023; H14 local notification core in 029, with production binding pending. H15 executable resilience is active in 019; field performance remains external. Live verification remains separate.

## Repository hardening boundaries
- `scripts/staticEvidence.mjs` reads repository files only during Vite build/dev on the host. The virtual module exports safe findings, counts, paths and SHA-256 hashes. Raw source and canonical document bodies are not imported with `?raw` or shipped as a source/document registry. H01/H02/H03/H04/H13 declare build-time inspection, not live server inspection.
- Canonical gate/evidence/constants, report privacy/history validation and internal authorization live in `base44/shared/`; frontend Foundation modules re-export shared contracts. H05 and tests call the same content validator/decision helpers.
- Both internal backend entries create the SDK client from the incoming request and call `auth.me()` before operations. Anonymous → 401; non-admin (including forged body roles) → 403. Only the authenticated admin operation can access `asServiceRole`.
- `internalHealth` owns list, save, saveStatus, report and probe operations. All direct InternalHealthRun CRUD is denied. Authorized administrators read through the backend. Product entity probes return presence metadata only. Artifact validation remains read-only.
- Health save recomputes summary/gate, redacts the report, uploads a private JSON artifact, then stores a bounded compact index. Report readback selects the URI from the stored record and issues a 300-second signed link. Synthetic tests prove repository behavior; deployed RLS/functions/private-file enforcement requires live two-user verification.
- The CLI builds an isolated temporary harness using actual internal/auth components and canonical tests. Only its test configuration substitutes the SDK; network requests outside loopback are blocked. This is not the Base44 deployment or an authenticated live session.

## CSS architecture — Buildmarker-006
Tailwind 3.4.19/PostCSS migrated to Tailwind 4.3.3 and `@tailwindcss/vite` 4.3.3. Application and isolated CLI builds use the same Vite plugin. `src/index.css` imports Tailwind with automatic scanning disabled, explicitly scans `src/` and root `index.html`, and imports native `@theme` mappings from `src/styles/theme.css`. CSS files now participate in static source hashes. `designTokens.js` remains the design authority; runtime RGB variables remain unchanged.

The used `tailwindcss-animate` 1.0.7 plugin is retained via supported `@plugin` and moved to devDependencies; its peer range accepts Tailwind 4. No `@config` bridge or second pipeline remains. Removed root `postcss.config.js`, `tailwind.config.js`, direct PostCSS/Autoprefixer and the obsolete direct Chokidar 4 optional-peer workaround. PostCSS can remain transitively required by Vite.

Ported custom colors/fonts/radii/typography/shadow/keyframes exactly. Used neutral/status palette values and fixed inherited standard line heights are explicit to avoid new defaults changing existing components. Utility changes preserve old shadow/outline behavior and replace CSS-variable shorthand, gradient and shrink aliases. Explicit desktop PageHeader line height preserves 40px. Generic dark variants require an explicit `.dark` ancestor; OS dark preference does not activate them.

The migration follows the [official Vite integration](https://tailwindcss.com/docs/installation/using-vite) and [upgrade guide](https://tailwindcss.com/docs/upgrade-guide). Tailwind 4 targets Safari 16.4+, Chrome 111+ and Firefox 128+; supported device/browser proof, real hosted font loading and Base44 deployment remain external verification. No product/browser support beyond those targets is claimed.

## Historical checkpoint — Data/security foundation — Buildmarker-007
`domainSchemas.js` owns the 20 field contracts and emits the equivalent JSONC structures checked by `scripts/domainEvidence.mjs`. PascalCase filenames match physical names. `domainSourceReceipt.js` is an independent field-name extraction from the primary workbook, not generated from schemas. `domainValidation.js` owns wire/null/time/enum/range checks; `domainSecurity.js` owns the full access matrix and worker grants; `domainAtomic.js` owns canonical unique keys, create-if-absent/CAS protocol, safe readback and reference prechecks. Native unsupported uniqueness is never declared as a fake schema constraint.

`domainAccess` creates the SDK from its incoming request, authenticates through the common guard, then performs only scoped reads or audited admin reads. Private reads are capped at 100, admin reads require an exact id. Generic product mutation workflows remain disabled; the specific onboarding endpoint now uses its request-scoped production SDK adapter and confirmed readback. A future paginated product read API must retain owner predicates and active/consent checks for every page.

There is no production atomic adapter and no implied transaction rollback. Future adapters must atomically check reference ownership, active account/consent/deletion predicates and unique keys across instances, use compare-and-set revisions and prove crash/retry behavior. Completing deletion cannot rely on a user-supplied status or unverified count. Schema-only null adaptation and timestamp aliases remain capability evidence boundaries, detailed in DATA_MODEL.

`npm run health:repo` checks physical schemas, access policies, docs/marker/ledger and safe source findings. H04/H12 execute the same pure/backend contracts as the canonical browser runner; no second test framework or live test seed is introduced. All new shared backend modules are imported by typechecked tests. Current capability counts are derived from capabilityRegister.js (24 entries); detailed statuses in DATA_MODEL/RELEASE_HEALTH_CHECK.

## Authentication/onboarding architecture

`src/pages/Onboarding.jsx` coordinates existing AuthContext hydration, preferences initialization and state presentation. `onboardingRoute.js` is the canonical eight-state resolver; private backend state is authoritative. `OnboardingScreen` uses shared primitives, centralized copy and bounded services. `authService.beginProviderAuth` checks an explicit true 18+ flag before any provider call; provider initiation is not successful authentication. AuthContext still hydrates the canonical Base44 user.

The `onboarding` backend entry creates a request-scoped SDK client, uses shared authenticated ownership guards and a closed action/field allowlist. Hydration uses owner-filtered queries, singleton duplicate detection and normalized projections. `onboardingValidation.js` shares date-only, age, time, name and cycle validation with UX; server date is calculated from server clock in persisted IANA timezone. The backend revalidates DOB even when client validation is bypassed.

GeoNames uses the server-owned `https://secure.geonames.org/searchJSON` and `/getJSON` endpoints. The onboarding default handler reads `secrets.get('GEONAMES_USERNAME')` from `base44:runtime` inside each request. It no longer captures `Deno.env.get()` at module load. This follows the [current Base44 runtime contract](https://docs.base44.com/developers/backend/resources/backend-functions/overview#read-secrets); a configured secret and a reachable provider are separate facts. The runtime value is trimmed, and missing/blank values fail explicitly before outbound fetch. No Node/Vite environment or credential fallback is used.

`BirthplaceCombobox` calls onboardingRequest(searchPlaces) through the existing authenticated SDK POST. The old listPlaceCountries/listPlaceRegions/listPlaceSettlements actions and hierarchy/cache modules are retired. Owner/ACTIVE/duplicate guards precede read-only search; profile/preferences writes still use explicit operations. Only saveProfile sends the selected ID for independent getJSON resolution and five-field readback.

Search normalizes/encodes 3–80-character queries, requests 50 A/P candidates with q + isNameRequired=true, lang en/tr and style FULL, and filters the returned displayed name by literal case-insensitive substring. The server owns username and paging (four pages, startRow 0/50/100/150). This application bound is below provider limits and never proves global completeness. An 8-second deadline covers fetch, body read and unused-body cleanup, aborts the fetch and rejects even a stalled transport. The shared request path uses redirect:manual and rejects all 300–399 statuses and opaqueredirect responses before body parsing. It never reads/follows Location or falls back to follow/default. Redirect rejection uses the existing GEONAMES_UNAVAILABLE/502 boundary with GEONAMES_HTTP_ERROR, RESPONSE_VALIDATION and REDIRECT_REJECTION; an opaque status projects to null. Unread unlocked bodies are cancelled on rejection and late responses are discarded unread. Cancellation errors are consumed without replacing the primary failure; stalled cleanup remains deadline-bounded. A non-compliant transport that ignores abort cannot be claimed physically cancelled. Search responses use a bounded 1 MiB stream; selected-ID responses retain 100,000 UTF-8 bytes. Saved projection remains the five approved fields; place_kind/place_path are transient search presentation only. Editing/clearing invalidates selection and stale results; empty save clears all five fields. No credential, raw query/history, arbitrary provider payload or geolocation reaches persistent product data.

`geonamesDiagnostics.js` separates missing secret, deadline, network failure, HTTP failure, provider rejection and invalid response. The public error_code remains GEONAMES_UNAVAILABLE, with only an allowlisted diagnostic code, numeric HTTP/provider status and provider class. Provider JSON status is examined even on non-2xx HTTP. Code 10 is AUTHORIZATION, 18/19/20 QUOTA, and service statuses stay distinguishable; no raw message is forwarded. Successful empty arrays and successful search status 15 return `{places:[]}`, while status 15 for a selected-ID lookup is rejected. Frontend copy remains the approved generic retry/empty state. [GeoNames status reference](https://www.geonames.org/export/webservice-exception.html). The user reports Preview searchPlaces HTTP 200 with eight places. Current search/resolve/save and readback remain pending hosted verification; synthetic tests cannot close H10-004.

The fetch-failure continuation adds only `failure_stage` and `transport_class` to this existing diagnostic. Stages are CONFIGURATION, FETCH, RESPONSE_BODY, RESPONSE_VALIDATION or UNKNOWN. A network exception is classified as DNS, TLS_CERTIFICATE, CONNECTION, REDIRECT_REJECTION, INVOCATION_INPUT, TIMEOUT or UNKNOWN from explicit allowlisted runtime codes/names or narrowly recognized Deno/Undici messages. Non-transport failures use null, except explicit manual redirect rejection uses REDIRECT_REJECTION. At most four error/cause nodes are inspected transiently; ambiguous/conflicting evidence stays UNKNOWN. Generic TypeError is not a DNS/TLS diagnosis. An adapter deadline retains GEONAMES_REQUEST_TIMEOUT/504; a runtime timeout before that deadline retains GEONAMES_NETWORK_ERROR/503 with transport_class TIMEOUT. No exception fields are exported. URL-object input, detached fetch call and HTTPS host are retained. The subsequent redirect-policy continuation changes only the redirect option to manual with explicit rejection and cleanup. Generic TypeError remains UNKNOWN; the observed compatibility association is not proof of runtime identity or deployed product success.

For the reported FETCH/UNKNOWN result, the existing admin-only `internalHealth` function exposes a temporary manual action `geoNamesTransportProbe`. It reuses handleInternalRequest/requireInternalAdmin and reads the runtime secret only after authorization and strict payload validation. No new endpoint, auth system or UI action is added. The probe runs in that function's hosted app/deployment context; it is a separate invocation/bundle from onboarding, not evidence that the onboarding invocation itself succeeded. Normal onboarding and automated Full Health never invoke it.

The current probe version is geonames-redirect-policy-v2. It uses four sequential credentialed samples ERROR_1 / MANUAL_1 / ERROR_2 / MANUAL_2 on the same fixed GeoNames search URL, server-owned query and backend secret. One captured detached fetch, URL-object form, parameters and fresh AbortSignal policy are identical; only redirect:error versus redirect:manual changes. It does not adapt on HTTP success, so both pairs run unless a safety limit or cancellation stops the plan. There is no third-party control or credential-free variant in v2. Unlike normal onboarding's 8-second deadline, every diagnostic sample has a uniform 3-second deadline. The existing ceiling of 8 requests / 30 seconds and 250 ms cancellation grace is retained; this plan needs only 4 requests. Unread streams are cancelled and no body/header/Location is inspected. Output remains fixed technical projections, with scope TRANSPORT_ONLY_NOT_PROVIDER_SUCCESS. Even HTTP 200 does not establish provider-authorized search because bodies are not parsed. The user-supplied v1 preview/internalHealth D1/F1 result supports the redirect-policy compatibility hypothesis, pending repeated hosted v2 comparison and normal onboarding verification.

A warm-worker gate rejects concurrent probes and enforces 60 seconds between completed sessions. It is not a distributed rate limit across serverless workers. Unconfirmed abort settlement stops the plan and blocks that worker until the pending operation settles; no background task or automatic retry is scheduled. Removal condition: after hosted normal search, selection and save succeed and any proven fix is recorded, remove this temporary action and entry wiring. Manual use/interpretation is specified in Development Notes.

`base44OnboardingAdapter.js` is the production persistence path. It reuses branded authentication, owner, ACTIVE and protected-record grants from 007. The installed `@base44/sdk` 0.8.54 `entities.types.d.ts` and `entities.js` expose `upsert(records, { key })`, `updateMany(query, { $set })` and filtered reads. Singleton inserts use `user_id`; existing profile/preferences updates include owner/id/native updated-date predicates, and profile updates also require ACTIVE. Explicit NULLs clear the complete optional birthplace group. Create relies on the schema ACTIVE default; no upsert sends account_status to reactivate an existing row. Every write is followed by owner-filtered, field-by-field readback. Duplicate or mismatched state fails closed. This is the strongest SDK-keyed equivalent implemented here, not a native UNIQUE or transaction guarantee.

The canonical `resolveSunSign(birth_date)` uses the approved fixed tropical table. No time/place/fallback is passed. Profile readiness validates existing domain data, adult DOB and the derived sign; incomplete profiles return to ON-04. Approved profile persistence progresses to ON-05 with `completionReady: false` until an actual daily record exists. Skip writes no health data and reaches the finite First Shinka dependency screen. Reload deterministically inspects persisted profile/preferences/consent/period/daily state; no durable skip marker was invented.

The production consent version is exactly `health-consent-v1.0`; the previous missing-source blocker is resolved. The default production adapter path is tested with this exact version against an isolated SDK transport, separately from retained synthetic missing-source negative tests. It verifies current consent, immutable event payload, optional settings, then writes the period last as completion evidence. The event key contains every approved domain field (owner/type/version/time). Its timestamp is the validated, durable `user_health_consent.granted_at`, generated on the authenticated backend for the initial explicit grant. Native `created_date` is not a consent clock. The former native-clock rewrite and `NATIVE_CONSENT_TIMESTAMP_REQUIRED` branch were removed in the ON-05 correction. Missing/invalid business time fails `CONSENT_TIMESTAMP_INVALID`; no timezone is guessed. Existing valid time is preserved byte-for-byte. No event update/delete API exists; identical keyed event/period writes may still affect native updated timestamps under cross-worker races, requiring live verification.

Partial failures can leave earlier writes durable; errors never claim rollback or final completion. Retry reads and reconciles confirmed state. Cross-instance keyed uniqueness, conditional update enforcement, explicit NULL clearing, native metadata and concurrent account/consent/deletion changes remain live verification obligations. The generic `domainAtomic.commitOwnerAction` transaction/receipt contract is unchanged and remains unavailable in production; its original synthetic tests are retained separately.

## Historical cascading GeoNames protocol — superseded by 035

This removed cascade architecture is retained as historical context. Current search/limits/selection are defined above; it is not an active runtime contract.

`geonamesHierarchy.js` extends the same adapter/request path. countryInfoJSON supplies the bounded country list. For a selected parent, getJSON validates positive ID, country, featureClass A and ADM1…ADM5; hierarchyJSON verifies country ancestry and compatible administrative codes. Missing required codes/ancestry yields PLACE_HIERARCHY_INCOMPLETE rather than a fabricated location. Filtered searchJSON requests only the next nonempty ADM level, or featureClass P settlements within the chosen country/admin codes. Every returned row is checked against that scope, type and ID. Final getJSON rejects non-P records, including a same-name administrative record.

Official references: [countryInfo/get services](https://www.geonames.org/export/web-services.html), [hierarchy service](https://www.geonames.org/export/place-hierarchy.html), [search filters and limits](https://www.geonames.org/export/geonames-search.html). searchJSON uses server-owned q=country code plus country/adminCode1…5/featureClass/featureCode filters; the country-code query pattern is confirmed by the [GeoNames maintainer](https://forum.geonames.org/gforum/posts/list/607.page). No user text query or caller-chosen endpoint/provider parameters is accepted. No childrenJSON call or undocumented childrenJSON paging is assumed.

Pages contain at most 100 options, using documented startRow offsets 0…5000 (free-service window; at most 5,100 accessible records). Each response includes total, offset, next/previous offsets and a limited flag; a larger total triggers an explicit narrowing notice. There is no eight-result list limit. Returned page length must match the expected total/window; missing totals, short pages and duplicate IDs fail safely. Alphabetical ordering is within each provider page, not promised globally. If the provider has no suitable deeper region and the accessible window is exhausted, the UI cannot expose the remaining records: it reports the limit and permits clearing, never pretends completeness.

Only the chosen scope is loaded; the bounded per-picker cache below avoids repeat reads without downloading a whole-country tree. Missing intermediate ADM levels are skipped to the next nonempty level (up to ADM5). No further regions is an explicit successful state; settlements can still be selected at the current scope. Incomplete parent data, zero settlements and provider failure are distinct states.

Country payload cap: 512 KiB / at most 300 country rows. List-page cap: 1 MiB / at most 100 rows. Parent/hierarchy/legacy search/resolve retain 100,000-byte caps. New larger envelopes use bounded streaming reads. Each list action has a monotonic 20-second aggregate budget, per-provider request at most 8 seconds, client list deadline 30 seconds. Manual redirects, pre-parse 3xx/opaque rejection, abort, late-response disposal and unused-body cleanup all remain shared. No retry loop or new transport path is introduced.

`birthplaceSelection.js` owns transient country/path/resources, one generation plus per-resource tickets, and explicit user-triggered loads/retries. Parent changes, Clear and dispose invalidate pending responses; language changes reload the current path under a new generation. Selected saved data is preserved without rebuilding hierarchy. React renders through BirthplacePicker/ShinkaSelect; it stores no path in entities. Client partial-path validation supplements the unchanged server resolve → normalize → five-field persist/readback boundary.

## Maintenance responsibilities and loading

`App` retains routing/auth policy, using lazy BuildEnvironment, HealthCenter and AuthShellProbe with a localized Suspense/error/reload boundary. `authProbeRoute` is the tiny eager exact-path contract; DOM readiness machinery loads with its probe. The canonical comprehensive runner is invoked by local tooling; the in-app TestsPanel was removed in 018. No authorization boundary moved to the lazy child and no new SDK client/transport exists. Static and resolved Vite graphs show no cycles or backend→frontend dependency.

`OnboardingScreen` coordinates state, errors, action idempotency and routing; `OnboardingForms` groups the profile/cycle field presentation and shared validation. `BirthplaceCombobox` bridges birthplaceSearch to React; BirthplaceResults owns accessible list/status/actions. The controller owns debounce, generation invalidation, deduplicated append and explicit next-page retry. There is no per-picker hierarchy cache; the existing worker public-place cache remains separately bounded. SDK invoke has no AbortSignal option; client deadlines and generation checks reject/discard late results, while backend provider deadlines still abort their supported fetch. This is not proof that an already-started hosted invocation stops.

List actions perform one owner-profile query instead of profile+preferences, preserve strict action/field allowlists and do not write. Save still resolves the selected A/P place ID independently on the server and verifies all structured persisted fields. No entity/field, transport redirect rule, secret scope or transaction claim changed.

Internal Build obtains its five packages from `buildLedgerData` through `buildLedger`; no server history query or full archive is shipped and then sliced. `recordBuild.mjs` atomically computes the intended bounded set before writing source, canonical marker/doc headers and generated Markdown; `--check`, Repo Health and H01-006 catch mismatches. File writes themselves are normal sequential repository writes, not a filesystem transaction. Latest Health remains a separately bounded 20-row admin read and is not purged by package retention.

Health runner now locks a run through report persistence and ignores stale history completions/unmounted state updates. Clipboard timer and in-app test runner cleanup are explicit. The unused generated OAuthConsent page and its sole AuthLayout dependency were removed after checking routes, dynamic registrations, tests and the emitted production graph. They were not in the baseline bundle, so their removal is maintainability cleanup rather than claimed byte savings. Temporary admin GeoNames transport probe remains registered only for unresolved hosted verification; its existing removal condition still applies. No new probe invocation or deployment occurred.

## ON-05 corrective persistence responsibilities

`onboardingCyclePersistence` owns preflight/reconciliation; `onboardingConsent` validates the existing UTC business grant using domainValidation and derives its event. `base44OnboardingAdapter` remains the single SDK/owner/protected-mutation boundary. New consent and settings use insert-only create, so a competing write cannot overwrite an existing grant time or silently edit settings. Event/period retain their full immutable natural keys. The bounded owner read detects more than one row and refuses ambiguity. All existing event history is examined (at most two rows), rather than filtering away a contradictory timestamp. Onboarding is not a regrant/history-editing workflow.

`onboardingCycleGate` coalesces identical pending requests for an owner in one warm worker; different payloads fail ACTION_CONFLICT. It holds at most 256 pending entries, releases on success/error, stores nothing durably, and does not time out/release a still-running write. It is explicitly not a distributed lock. Other workers can race between read/create: duplicate current-consent rows then fail closed without overwriting either time. There is no native unique constraint, cross-record transaction, rollback or proven cross-instance serializability. The independent-worker regression demonstrates this limitation instead of claiming convergence.

Preflight rejects conflicting consent/event/settings/period before mutations. Each subsequent health write rechecks ACTIVE, no open deletion job and the same GRANTED consent id/version/time with withdrawn_at NULL. The final success re-verifies event, settings (including absence), period and consent. Hydration verifies a matching event and valid settings/period before accepting persisted cycle completion; a period without its event returns to ON-05 for recovery. Skip retains its explicit no-write, session-only transition. No new entity, field, receipt, automatic retry or repair endpoint was added.

## Historical checkpoint — Admin navigation and session lifecycle — Buildmarker-010

`ProfileMenu` owns the small controlled menu, keyboard/focus and outside dismissal; `ProfileAccess` consumes the single `AuthContext.isAdmin` decision. The old onboarding presentation slot is removed with its header menu; Home/You retain ProfileAccess and direct routes retain their authorization. `internalNavigation.js` owns the three fixed internal destinations and locale validation. Lazy `AdminPanel` renders two cards; `InternalNav` connects the existing tools and app entry. Internal data operations remain in their existing services/backend guards.

`ProtectedRoute` handles authentication; `AdminGate` awaits fresh SDK identity on internal pathname changes. AuthContext derives privilege only from successful `auth.me()` with an id and exact admin role. Refresh occurs on window focus/visible-tab return, internal navigation and every 60 seconds for visible admin sessions. Pending checks hide/inert the already-authorized same-route tool without discarding an active Health run; initial checks never mount it. A denied role or session removes it. Refresh does not unmount onboarding or clear its unsaved form. Generation tickets ignore obsolete responses; logout immediately invalidates identity and pending results, even when transport fails. No platform push/instant remote revocation guarantee is claimed; each backend operation independently checks the current authenticated admin.

CLI-only SDK controls live under `scripts/testHarness` and are substituted only by isolated build configuration. Production contains neither fixture query authority nor those controls. Canonical tests inject fake clients and cannot contact the live SDK. Existing lazy-route/byte budgets and backend-to-frontend boundaries remain enforced.


## Historical checkpoint — First Shinka / Home responsibilities — Buildmarker-011

`dailyCycle` implements the approved current-day phase lookup and last-three observed intervals (single outlier exclusion, half-up mean). No real start → UNKNOWN; NULL settings use 28/5 in computation only. It does not write Calendar predictions/phase caches. `moonIntervals` generates and validates Astronomy Engine 2.1.19 UTC intervals, NEW/WAXING/FULL/WANING, [start,end), contiguous and ordered. The admin Moon importer prepares at least two future years with a stable next-month horizon and exact event timestamps. DM09 compares the first January 2026 full moon with the USNO 10:03 UT reference within a declared 120-second sample tolerance; this is not universal astronomical certification. Rolling automatic renewal is not scheduled in this scope; gaps/expired coverage fail, and the controlled admin mechanism can extend it.

`dailyMessageOperation` derives owner from auth.me(), validates ACTIVE/profile/preferences, computes the day from backend time plus validated device IANA or stored fallback, and returns an existing validated daily row first. It never accepts a client date, owner, category, pair or phase. New generation requires an injected verified durable adapter; the production entry currently supplies none and returns DAILY_ATOMIC_CAPABILITY_REQUIRED before content/health loading. The pure pipeline is implemented and executed with isolated adapters; no hosted first generation is claimed.

For new generation, source-verified content is bounded to this manifest; Moon lookup is bounded to 1,200 rows; at most four latest actual starts yield the last three completed cycles; daily history is at most 40 dates plus one overflow sentinel. No owner cache is introduced and no full-history query exists. Consent/current event and no open deletion job precede health reads; absent/withdrawn consent selects UNKNOWN without reading settings/periods. Malformed grants/events, provider/storage failure or invalid cycles throw explicit errors. Atomic requirements carry the exact health-input grant identity/time/version for the adapter to recheck, alongside owner/account/references. Return rechecks active and consent/deletion state. Calendar writes, scheduler and push remain absent.

`contentImportPlan` owns source-to-schema planning and conflict detection; `base44ContentLibrary` owns bounded SDK reads and full-value insert-or-identical batches; `contentLibraryOperation` owns strict admin dispatch/audit. `dailySelection` owns 40-day selection and assignment construction; `domainAtomic.createOnce` remains the sole daily commit/readback protocol. Official Base44 schemas explicitly exclude UNIQUE, and installed SDK 0.8.54 upsert merges matching records without a documented cross-instance create-if-absent guarantee. Neither upsert nor Actors' storage examples prove an atomic Entity insertion or crash-safe cross-store commit. No new speculative storage backend is connected.

`dailyMessageService` has a 20-second client deadline and safe error projection. `useDailyMessage` discards late results, prevents duplicate pending UI requests and checks local date/timezone changes every 30 seconds while visible plus focus/visibility return. The local clock only triggers refresh; it never determines the saved day. ON-06 advances only on persisted/readback success. Home renders two current Pair-derived text fields, changes language locally without a generation request and preserves admin access during failures. No new completion flag is stored. Existing durable daily history routes to Home before any cycle hydration, so today's engine failure cannot restart onboarding.

Source manifest and astronomy runtime stay backend-only; Astronomy in the internal test suite loads only when its test executes. They do not enter the normal application entry bundle. Existing byte budgets remain unchanged.


## Historical checkpoint — Calendar responsibilities and limits — Buildmarker-012

`calendarCalculation` owns strict date/neighbor validation, complete-history phase projection, traceable observation/estimate separation and month projection. It reuses `dailyCycle.cycleEstimate`/`cyclePhaseAtDay`; no engine runs inside JSX. `calendarState` owns guarded pure replacement and commit verification. `base44CalendarReader` is read-only, bounded and owner-scoped. `calendarOperation` authenticates and dispatches closed read/add/edit/delete actions; `domainAtomic.commitCalendarAction` owns the unavailable durable transaction boundary. Production `calendar/entry.ts` passes no adapter and cannot execute mutations. No SDK write tripwire allowance is added.

`calendarService` uses the existing SDK with a 20-second deadline, strict response shape and safe errors. `calendarController` separates selected date, editing ID, confirmation, in-flight action receipt and confirmed data; the hook handles disposal/privacy invalidation. Retry reuses the same action ID/payload/revision; an expired revision requires refresh. Requests are not claimed canceled. Calendar stays lazy behind the existing auth/onboarding resolver; shared `ProductNavigation` enables Home/Calendar and enables Pattern in 021. Locale-only query values select display language, not authority.

Owner data is memory-only, no persistent browser cache. Every month read fetches bounded complete observations, never one request per day. Two passes detect changing observations/access, with explicit conflict instead of mixed publication; no native snapshot isolation is claimed. Pure recomputation is bounded by 2,500 starts/40,000 days. Unchanged derived rows use indexed reuse rather than quadratic scans. The read response contains only the requested month. Rolling projection refresh is on reads/mutations; autonomous scheduler remains deferred and persisted-cache renewal cannot be claimed while writes are blocked.

The main fast-forward introduced five unreachable generic auth templates; route/import inspection found no application registrations. AuthLayout, Register, ForgotPassword, ResetPassword and OAuthConsent were removed together. Their password/registration surfaces conflicted with the existing Apple/Google contract and reintroduced type errors. Active auth behavior is unchanged.

## Historical checkpoint — Admin Test Tools boundaries — 013

Lazy `TestTools` page → `useTestTools` → one narrow service → `adminTestTools` function. Catalog/copy, preview UI, strict request policy, metadata-only paginated repository, HMAC preview signer, job executor and lifecycle/reset integration have separate modules. No client entity name, role, owner authority or environment override is accepted. SDK 0.8.54 supports the positional filter pagination and service-role User.delete(id) used by the repository. No cascade, token revocation or transaction is inferred.

All seven existing function entries and the new entry wrap the request-scoped SDK with `withUserLifecycle`. Authentication rereads the existing User/role and target operation metadata; absent users or deletion tombstones deny access. This is an early admission check, **not an in-flight write fence**. An active reset overrides onboarding hydration and blocks Calendar; normal profile/cycle validation is reused, with a coordinator-supplied persistence context. Reset step commit and daily completion use a separate transaction port; the sequential onboarding SDK adapter is not that implementation.

`shinka.target-lifecycle/1` requires durable target exclusion shared by every current/future product writer (including notifications/import-triggered work), global admin-roster exclusion, unique operation/receipt keys, persisted start audit, resumable checkpoints and verified final audit. Worker restart must preserve receipts/fences; failed operations keep their fence. The repository has **no production implementation**. The entry always supplies no coordinator: configuring environment/signing secrets cannot unlock it. The in-memory two-worker fixture is only an executable model. See [adapter and rollout contract](reports/SHINKA_ADMIN_TEST_TOOLS.md).


## Historical checkpoint — Production closure investigation — 014

Reviewed SDK 0.8.54 and current official Entity/Actor/CLI documentation. Entity UNIQUE is explicitly unsupported; reviewed APIs do not establish immutable conditional create, CAS publication or a cross-Entity transaction. A single owner aggregate/read-time derived projection reduces Calendar coordination, but without verified conditional replacement still loses concurrent writes. Moving every owner operation into Actor storage would change authority and still requires verified storage/interleaving/retry/roster semantics; it is not enabled on the strength of persistent storage alone.

> Historical contract (superseded by the current 016 native contract above):
> [Decision 014](reports/SHINKA_PERSISTENCE_DECISION_014.md) specifies the recommended PostgreSQL authority, Base44 identity bridge, distinct Home transaction/Calendar snapshot/Admin saga mechanisms, migration and rollback. It awaits user approval; no new interface is represented as its implementation. Actual entry wiring remains unchanged and all three writers stay independently blocked. Existing onboarding sequential persistence and its known limitations remain visible.

OD-012 is implemented once in `dailyCycle`, consumed by Home and `calendarCalculation`. Window selection precedes filtering. Calendar returns `calculationNotice=CYCLE_ESTIMATE_UNAVAILABLE` separately from technical `calculationError`; its service rejects contradictory notice/predicted-day responses. Missing schema never bypasses lifecycle checks. `prepareSchemaStage.mjs` produces a full hashed schema inventory and a schema-only delta; `base44ReleaseReadiness.ts` is a read-only official-CLI operator script. Neither introduces a product endpoint or starts deployment.

## Current birthplace search (2026-10-26, supersedes hierarchy picker notes above)
`BirthplaceCombobox` and `birthplaceSearch.js` issue `onboarding.searchPlaces` after three characters with debounce, stale-response rejection and bounded paging. The GeoNames adapter requests population order, filters A/P records by their own names and prioritizes exact settlement matches. Selection supplies a numeric ID to the profile save. Resolution is internal. There is no public `resolvePlace` action or country → region → settlement cascade.

## Mobile navigation and back (2026-10-28)
- The bottom tabs are flat routes (`/`, `/calendar`, `/pattern`). `ProductTabs` keeps visited tabs mounted (scroll position, Calendar month, drafts and pending operations survive). Re-pressing the active tab (`reselectTab`) scrolls to the top without pushing history. No sub-routes or second router were added.
- `useLayerHistory` pushes one same-URL entry per open layer, so web back (popstate) closes the top sheet/dialog before the page navigates. The You preference sheet reuses it.
- Android hardware back: Base44's published app-store documentation does not document a JS `backbutton` event or a wrapper contract, so no listener was added. Web history is correct. Forwarding the hardware back key to WebView history (`canGoBack/goBack`) is the native wrapper's responsibility and must be confirmed on a physical device or with Base44 support.
- Theme: `appTheme.js` remains the only writer of `.dark`, root `color-scheme` and `meta[name=color-scheme]`. `index.html` keeps `content="light"` (the resolved default), so form controls follow the resolved app theme.
