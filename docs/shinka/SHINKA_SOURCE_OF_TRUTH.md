# SHINKA — Source of Truth

**Document:** SHINKA_SOURCE_OF_TRUTH.md
**Status:** ACTIVE — governance
**Current BuildMarker:** Buildmarker-159
**Last Updated:** 2026-12-30
**Authoritative Source References:** All 10 registered LOGICAL sources (below)
**Purpose:** Define which document governs which domain, how split documents are counted, and how conflicts are handled.
**Scope:** Whole Shinka project (greenfield). Does not replace the uploaded source files.
**Decision register:** OD-001 … OD-012. OD-004 and OD-009 still require external verification.
**External Verification Required:** Live sign-in, deployed enforcement and device evidence. See the [release scope](SHINKA_RELEASE_HEALTH_CHECK.md).

## Decision precedence at 159

The [Calendar incident and release evidence](reports/SHINKA_CALENDAR_FUNCTIONAL_159.md) implement the owner’s request to recover a verified physical change after interrupted readback and to demonstrate real product flows separately. Only an explicit user action authorizes a period change. A read may discover an exact result. A separate guarded request may close its original receipt. Never infer consent, insert a missing period or declare success from an observation alone. The [functional plan](SHINKA_RELEASE_HEALTH_CHECK.md#hosted-functional-health) requires an empty dedicated user and independent evidence. Ordinary Health results cannot satisfy it.

The owner confirms publication and Full Health acceptance for 157. Keep the single `readEvidence` path and both onboarding reset regressions. The [158 review](reports/SHINKA_ARCHITECTURE_158.md) authorizes simpler request boundaries, measured costs and removal of unreachable code. Only adjacent checks with no intervening I/O can share a boundary. Every operation remains bound to its authenticated principal, current authorization and verified persistent outcome. The 90-read target applies to all calls in the same window and remains open. The only schema delta is optional `UserCalendarAction.recovery_started` for mutually exclusive cancellation and takeover of an unsent move/delete. No live mutation or deployment is part of this delivery.

The [156 storage receipt](reports/SHINKA_FINAL_STORAGE_156.md) replaces the unfinished 155 transition instructions, not the 155 daily assignment contract. `OwnerRestriction` is the only owner restriction authority in current source. Historical reset receipts can only fence access or be read by authorized status tools; neither Onboarding nor First Shinka can advance them. Local SDK counters replace phone opt-in instrumentation. Schema visibility, active stored keys, physical deletion and published runtime each require their own evidence.

The ten logical sources and decision register remain in force. Apply the latest approved decision for the specific surface. Use the [152 change map](reports/SHINKA_HEALTH_ALIGNMENT_152.md) and [153 corrections](reports/SHINKA_TARGETED_FIXES_153.md) for implementation and evidence. A passing fixture cannot approve a new product rule.

| Topic | Governing decision and limit |
|---|---|
| Entry | 076 keeps one shared provider entry. 111 supersedes its age-only start. 121 and 124–130 refine the presentation and bind the return to the staged declaration. Native identity and current legal acceptance still precede personal data. |
| Health | Opt-in is separate from Terms. Saving health data requires versioned consent. The Profile withdrawal shortcut opens confirmation only. Calendar keeps one start record per operation and the existing spacing and OD-012 rules. |
| Completion | 140 permits temporary display after transient or uncertain first assignment. It does not authorize saving the fallback or declaring onboarding complete. Permanent mapping, schema and content failures keep a safe code and stage and stop temporary display. The 153 implementation retains the scope of 140. |
| Recovery | 128/141/147/149 require independent verification of the original action. A receipt, acknowledgement, timeout or pending projection alone cannot establish success. |
| Storage | The owner authorized the 154 Base44 redesign. The [data dictionary](SHINKA_DATA_MODEL.md) and [154 DB review](reports/SHINKA_DB_AUDIT_FIX_154.md) supersede earlier physical counts, stored projections and separate lifecycle journals. The [155 recovery decision](reports/SHINKA_DAILY_RECOVERY_155.md) supersedes the single-use dispatch gate. Bind one existing row per profile and day. Only its verified assignment proves completion. Preserve historical candidates. |
| Retirements | 064 and 145 retain deletion fences for historical resets. 120 hides notification controls. 142/143 leave consolidated User state blocked. OD-008 governs the corrected source edition. OD-004 and OD-009 remain open. |

Historical authorizations apply to their named operations only. Current acceptance requires separate local, hosted and device evidence.

> Numbered package entries below preserve the decisions and evidence of each build. Later approved changes take precedence for the affected behavior.

## 140 — First Shinka temporary fallback

A static bilingual pair may be displayed to an admitted owner while first daily assignment is unresolved. It is not one of the 260 content pairs, not persisted and not evidence of completed onboarding. Keep it at least five minutes and replace it only after a fresh verified read. [140 report](reports/SHINKA_FIRST_FALLBACK_140.md).

## 128 — Calendar save confirmation

For adds and moves, show the verified start and actions on the selected date as soon as its month is confirmed. Keep the four-second success notification separate. A timeout, rate limit, unavailable service or contradictory month cannot establish success. Verify the same action before any user-requested continuation. Never replay a write on a timer.

## 122 — Authority for Cycle completion

Finish with health inputs can advance from the cycle form when the server verifies the persisted grant, grant event, requested settings or their absence, and period for the authenticated owner. Leaving all health inputs empty advances with `persisted:false` and creates no consent or period. A complete matching replay before the first daily record needs no additional writes. Read-only recovery uses the same frozen intent. The stored daily record continues to close the onboarding writer. [122 measurements and execution](reports/SHINKA_ONBOARDING_CYCLE_READS_122.md).

## 121 — Anonymous Welcome presentation

The Welcome screen shares the introduction's responsive heading clearance and first-content gap. The heading is centered and the Privacy caption is left-aligned below the providers. Both declarations and current policy still gate OAuth. [121 scope and evidence](reports/SHINKA_ONBOARDING_WELCOME_LAYOUT_121.md).

## 120 — You package 1

You shows profile, language, appearance and account controls. Stored notification preferences remain in place while the notification section and technical permission, schedule and delivery copy are absent. A future notification control can be a simple on/off toggle. Saving an unchanged profile closes the editor without dispatching a request. Real edits continue to need verified server persistence and revision checks. [120 measurements and tests](reports/SHINKA_YOU_SAVES_120.md).

## 118 — Independent Pattern reads

Keep the approved Pattern name in TR/EN, the single dominant assigned category and the verified Lunar Timeline. Empty history is an admitted empty result. Show a verified current phase even if the full cycle is unavailable. A complete timeline requires a contiguous cycle. Access changes clear both panels. [118 evidence](reports/SHINKA_PATTERN_READS_118.md).

## 117 — Calendar passive reads

On a retained Calendar tab, passive return and foreground events can reuse an unexpired owner-verified month for inspection. The original 30-second window applies. Verified writes still require server authority, and selecting an eligible day from the reused view revalidates. Empty/consent, drafts, access restrictions and unresolved writes keep their own behavior. Reuse stays quiet in TR/EN. [117 evidence and execution](reports/SHINKA_CALENDAR_REPEAT_READS_117.md).

## 116 — Calendar forecasts and quiet month views

Calendar displays six future cycles when an estimate is available. It derives the estimate from the latest real start and complete verified history. Real records take priority. Recalculate after a confirmed record change and retain an unavailable estimate for unsupported history. Reuse the owner-verified month window silently. Keep one plain read failure and a safe reload when the requested month or a selected eligible date is blocked, plus the separate warning for unconfirmed changes. [116 evidence and execution](reports/SHINKA_CALENDAR_FORECAST_FIRST_READ_116.md).

## 115 — Calendar month projection reuse

The admitted Calendar read can return the current and most immediate neighboring month projections from the same complete-history observation. The unchanged provider guards still apply on a cache miss or prior to an edit. Use bounded read-only same-owner memory, and label a preview as the last verified view. [115 evidence and execution](reports/SHINKA_CALENDAR_READ_PERFORMANCE_115.md).

## 114 — Calendar month read completion

A queued revisit survives failure of an earlier read. The latest choice gets one authorized read when admission permits it, and a valid matching success can satisfy that choice. Distinguish a read failure from a verified empty history. A safe reload is available for the selected month when its projection is unavailable. [114 investigation and tests](reports/SHINKA_CALENDAR_MONTH_READ_114.md).

## 113 — Calendar month browsing

The user's month choice controls the header and date grid immediately. A matching, verified owner projection controls recorded and estimated markers, consent and writes. Keep the quiet read feedback and original mutation receipt from the preceding packages. [113 evidence and execution](reports/SHINKA_CALENDAR_MONTH_BROWSING_113.md).

## 109 — Mobile audit boundaries

No new product or schema decision. Native assignment reconciliation keeps the same IDs, date window and guard rules, using a bounded ID keyset. Pattern stops polling timers while hidden or sealed; account/Terms changes outrank simultaneous health invalidation. The package-specific main exception does not change the standing branch rules or owner release gates. [Audit evidence and retained decisions](reports/SHINKA_MOBILE_RELEASE_AUDIT_109.md).

## 108 — Late preparation and Health evidence

An unreturned First Shinka assignment does not authorize a second write. The admitted preparation screen verifies by read while the invocation is pending, and can verify once more when it settles. A Health report acknowledgement must identify the exact submitted run. History after reopening observes stored evidence independently and does not complete a write. No new product, legal, account or data-model decision. [Evidence and release boundaries](reports/SHINKA_RELEASE_READINESS_108.md).

## 107 — Existing-account reads and legal links

For admitted existing accounts, Profile uses a fresh read per completed visit and coalesces overlapping reopen requests for the same owner. Calendar may retain a just-verified same month for a short in-app return. Preserve P1, P3 and 106. The public Profile links use the published destinations already approved in 074/075. Separate the evidence in the video from reproduced transport and read behavior. [107 evidence and execution](reports/SHINKA_EXISTING_ACCOUNT_READS_107.md).

## 106 — Onboarding and First Shinka recovery

When a cycle save is uncertain, verify the authenticated owner's period, current grant, matching grant event and requested optional settings by read. Keep an unresolved draft in its current session and preserve stored values. Advance to preparation or Home only with verified progress. Ambiguous session responses require fresh admission while product data is sealed. First Shinka can independently be unavailable. [106 evidence and verification](reports/SHINKA_ONBOARDING_LIVE_RECOVERY_106.md).

## 105 — Calendar actions and feedback

Calendar presents normal date browsing, save, move, confirmed deletion and required health consent. Verified saves show a four-second confirmation. While a change cannot be confirmed, the grid remains available with one TR/EN notice and a normal read-only Calendar refresh. The original receipt still gates writes. A durable incomplete operation cannot be finalized by a month read. The user is never asked to manage that operation or its receipt. [105 decision and evidence](reports/SHINKA_CALENDAR_USER_FLOW_105.md).

## 104 — Calendar first-grant read budget

First Calendar entry and first-grant recovery use fewer SDK reads through the same fresh admission and result checks. A prior observation selects the next planned action. The physical write guard still verifies the current actor, Terms, privacy, active profile, deletion state, grant and receipt evidence. The original grant instant and receipt remain authoritative. [104 implementation and execution](reports/SHINKA_CALENDAR_FIRST_READS_104.md).

## 103 — Calendar confirmation and refresh feedback

A verified APPLIED Calendar receipt and the freshness of the displayed month are independent facts. A later failed read must not undo a confirmed operation or imply that retained data is current. Show one primary localized notice; keep recovery, consent, privacy and write admission intact. No backend/model change or hosted acceptance is part of this UI package. [103 investigation, execution and acceptance](reports/SHINKA_CALENDAR_FEEDBACK_103.md).

## 102 — First health grant and Calendar recovery

An incomplete Calendar grant retains the original owner receipt, consent instant and health authority. GRANTED alone does not prove its event/period completed. Recovery requires fresh current Terms/lifecycle/privacy/health and peer/revision evidence; a read-only Check never writes. The 102 implementation reduces proven redundant admission reads and remains unverified on Base44 until separately synchronized/published. [102 implementation, measurements and acceptance](reports/SHINKA_CALENDAR_FIRST_GRANT_102.md).

## 097 — Published acceptance of OD-008

The owner's published 096 report accepted the approved SHF-002 edition in H05-009 and H09-004. It verified the original and effective SHA-256 receipts, all six categories, 240 mappings and 260 native pairs, with zero missing and zero conflicting records. H09-004 also passed Moon readiness. H02-006 separately failed because the resolved OD-008 registry entry lacked its resolution rule. The authority for this single-cell correction is the product owner's explicit decision of 30 November 2026. [Published run and follow-up](reports/SHINKA_PUBLISHED_ACCEPTANCE_097.md)

The published 097 report subsequently recorded an executed H02-006 PASS with all three decision-error lists empty. [097 published decision evidence](reports/SHINKA_CALENDAR_QUOTA_098.md)

## 095 — SHF-002 source review

On 29 November verification found one source difference. The original SRC-08 workbook spells a word in `SHF-002.message_tr` as “dakikeleri”. The native pair contained “dakikaları” in that cell. On 30 November the product owner approved “dakikaları” for that cell alone and resolved OD-008. The three workbook file receipts and the original logical extraction remain the provenance record. The approved effective edition has its own SHA-256. See the [content contract](SHINKA_CONTENT_MODEL.md) and [095 evidence](reports/SHINKA_CONTENT_CALENDAR_095.md).

## 094 — Release evidence and authority

The audit uses main ca8b9ca as its source and Test for delivery. Base44 native identity and the approved 076/085/089–093 product contracts govern admission, simulation and Calendar recovery. The published Build screen identified 093 and the hosted Calendar function identified calendar-readback/093. Release of 094 and physical-device acceptance remain separate. [094 audit and execution](reports/SHINKA_CORE_AUDIT_094.md).

## 093 — Calendar receipt recovery and throttle classification

An existing owner-scoped matching period is not recreated to finish a PENDING receipt. Fresh confirmed health/access, original immutable intent, base/result revision and competing work checks decide receipt-only completion. Complete initial grants use their original timestamp/event and unique first record; partial grants keep their explicit guarded recovery path. Authentication, Terms, privacy and deletion remain mandatory. Read-only status never completes a receipt; continuation remains an explicit same-ID action. [093 implementation, evidence and rollout](reports/SHINKA_CALENDAR_READBACK_093.md).

## 092 — Optional Calendar empty-state invitation

The current request supersedes 091 only for a genuinely unselected, server-projected empty and unrestricted Calendar. Show the exact optional Turkish invitation and equivalent English. Use strict server hasPeriods=false and confirmed read state, not an empty monthly starts array or an invented onboarding-skip flag. Keep recorded/selected/restricted/recovery notices separate. Valid GRANTED consent is not requested again; other permitted first saves require explicit approved consent. [092](reports/SHINKA_CALENDAR_CONSENT_092.md)

## 091 — Calendar message simplification

The current request supersedes only redundant no-record/no-prediction copy in Calendar. With an eligible unrecorded date selected, show its heading and Save as period start. Keep consent, validation, saved/derived/predicted dates, future restrictions, saving and unresolved-write feedback. Selection, mutations, backend data, 090 recovery and protected artwork/profile/navigation are unchanged. [091](reports/SHINKA_CALENDAR_MESSAGES_091.md)

## 090 — Browsable Calendar recovery

The current request supersedes only the 089 unknown-state navigation lock and Calendar top gap. Keep inspected date/month separate from original action/date/revision/receipt. Never infer a saved start from recovery. Permit read-only browsing, but block new writes until positively reconciled; Check is read-only and original continuation explicit. Do not invent backend success or erase pending receipts. Preserve artwork/logo/profile 087, navigation 083, Home and all other screens. [090](reports/SHINKA_CALENDAR_RECOVERY_090.md)

## 089 — Calendar selected-day interaction

The 27 November 2026 owner request supersedes 062's global Edit dates button and implicit delete/move drafts. Selecting a day only inspects it below the grid. A saved start offers Change date/Delete record; an eligible empty past/today date offers Save as period start. Move is explicit and saved once against the original native ID; deletion retains confirmation. Future dates remain inspectable but cannot be saved. No duration/end/batch model or new health field. Retain source image/logo, profile 087, navigation 083, Home 088, all other screens and backend guards. [089](reports/SHINKA_CALENDAR_SIMPLIFICATION_089.md)

## 088 — Today's Suggestion editorial note

The owner's current request supersedes only 086's equal heading/body treatment for Today's Suggestion. Keep its rounded 80% token-white outer surface, but use a slightly smaller heading, readable italic body and subtle plum left rule. Your Shinka and all other Home layout, 087 profile placement, background/logo, 083 navigation and atomic-pair/content behavior remain unchanged. A possible future Done checkbox is not approved for this package: no control, empty reservation, completion state or schema. [088](reports/SHINKA_SUGGESTION_NOTE_088.md)

## 087 — Profile control in the logo corner

The current owner request supersedes only 086's inline profile position. Across Home, Calendar, Pattern and You, move each existing control into the upper-right artwork area. Preserve its design, size, access/routing and DOM ownership. Do not add an icon where none existed. Freeze background/image/logo geometry, bottom navigation and 083 correction, plus Home 086 greeting/card type, surfaces and flow. No account/data/auth change. [087](reports/SHINKA_PROFILE_POSITION_087.md)

## 086 — Home-only visual refinement

The 2026-11-26 owner request supersedes only the Home portion of 055's transparent daily presentation. Add two separate 80% token-white rounded surfaces for Your Shinka and Today's Suggestion. Keep preparation plain. Bring Home greeting/profile into one content-aligned row below the unchanged logo; use existing smaller greeting/body tokens and matching section headings. PNG bytes, composition, colors, transparency and position, plus every bottom-navigation property and 083 policy, are frozen. No content/selection/auth/data change. [086](reports/SHINKA_HOME_REFINEMENT_086.md)

## 085 — Admin-only onboarding simulation

The 2026-11-26 owner request adds an isolated visual rehearsal, not onboarding reset or real account admission. Only the existing verified admin and current Terms boundary admits /internal/test-tools/onboarding. Reuse numbered ON-01–05 and unnumbered preparation with in-memory fictional provider/policy/profile/cycle/daily responses. Production 071/074/076 routing, legal/age requirements, optional fields and the retired reset boundary remain unchanged. No test state may reach Base44, real OAuth, storage, logs or URL payloads. [085 contract and verification](reports/SHINKA_ONBOARDING_TEST_MODE_085.md)

## 083 — Owner-confirmed usable viewport boundary

The current instruction explicitly identifies 724px as the usable Android viewport bottom and the 676px bar/dock bottom as a confirmed 48px positioning error, with zero padding and occlusion. This is new owner evidence beyond the incomplete 081/082 screenshots; their pending statuses remain historical. Correct the bounded matching browser behavior using independent viewport/screen and painted-box measurements, not safeBottom or a user-agent alone. Do not require a new native bridge for the recorded case, hardcode a device size/offset, or remove genuine global safe areas. The local replay validates the correction; physical 083 after-verification remains pending. [083 correction and execution](reports/SHINKA_ANDROID_POSITION_083.md)

## 082 — Physical screenshot evidence and diagnostic authority

The current owner supplies Android screenshots with safeBottom=48, no consumption declaration and null bar/dock measurements. This proves a failed diagnostic snapshot and reports a visible gap, not native system ownership. A zero declaration is absence of a contract, not proof that native consumed zero. Fix the mounted-reference measurement lifecycle first, preserve navigation dimensions and safely verified inset handling, and keep physical positioning closure pending missing usable-viewport/native geometry. No universal screen-size or user-agent zero-inset rule is authorized. [082 investigation and execution](reports/SHINKA_NAVIGATION_DIAGNOSTICS_082.md)

## 081 — Position-only navigation correction

The current instruction freezes navigation height, internal padding, icons, labels and alignment: only the whole-bar position may change. Measure the painted navigation and outer dock separately. A nonzero reported safe inset must not be added twice when the host has already consumed it, and genuine system overlap must stay protected. Native window bounds are not observable from web metrics alone. Preserve default protection until the host supplies measured consumption or zeros forwarded insets; do not claim physical Android resolution from an injected contract or browser emulation. [081 evidence and limitations](reports/SHINKA_NAVIGATION_SAFE_AREA_081.md)

## 080 — Android viewport correction

The current request requires removing unintended viewport compensation while preserving 079's fixed bar, content reachability, safe areas and 12px spacing. Native CSS position is measured before any residual correction. Local source and public static assets can verify the code path; neither screenshots nor emulation establish the exact installed Android bundle, native inset ownership or physical resolution. Keep those acceptance results explicitly NOT_RUN until measured on the device. [080 diagnosis and acceptance](reports/SHINKA_ANDROID_VIEWPORT_080.md)

## 079 — Fixed product navigation

The owner requires viewport-anchored Home/Calendar/Pattern navigation while document content scrolls, balanced 12px internal padding and content-safe measured reservation. System safe space remains outside the painted bar and is not added again when already occluded by a reduced visual viewport. This supersedes the older static-footer policy. Shared You navigation follows the same behavior; product logic, copy, colors and icons remain unchanged. [079 fixed navigation](reports/SHINKA_FIXED_NAVIGATION_079.md)

## 078 — Shared navigation alignment

The owner's requested vertical alignment applies to Home, Calendar and Pattern. The visible painted row centers the icon and label as one group. Its single bottom system inset belongs to a transparent outer container, with controls above the gesture region. Preserve the existing icon/type/color, 44px minimum targets, equal thirds and total footer height. The older 057/059 placement of the inset inside the painted row is superseded. [078 navigation alignment](reports/SHINKA_NAVIGATION_ALIGNMENT_078.md)

## 077 — Announced onboarding headings

All programmatically focused onboarding headings use the existing unframed title style. Preserve the h1 role, tabindex -1 and focus call on entry. Keep visible keyboard indicators on inputs, checkboxes, links and buttons. [077 focus regression](reports/SHINKA_ONBOARDING_FOCUS_077.md)

## 076 — Unified provider entry, 2026-11-22

The owner's current request removes the new/existing account selector from ON-02. Both providers share one entry. Require age before OAuth. A checked Terms declaration carries the existing version-bound intent. An unchecked declaration permits identity verification, then fresh server acceptance determines whether explicit legal confirmation is required before any personal route. Current owner/version acceptance is reused. Verified server onboarding progress selects name, profile, cycle, preparation or Home. The 071 optional-field and saved NULL-name rules apply. Privacy information reuses checkbox typography in both languages. [076 implementation and execution](reports/SHINKA_UNIFIED_AUTHENTICATION_076.md)

## 075 — Product-owner legal version decision, 2026-11-20

The user's explicit reply approves the currently published https://shinkadaily.com/terms/ text under identifier `terms-v1.0`. This resolves 074's missing **product decision**, not deployment, legal-review, user-acceptance or physical-device evidence. No independent legal review or effective date was supplied/asserted. The identifier is public document metadata, not a credential; no secret file/value is embedded in application code. Runtime authority remains the server `SHINKA_TERMS_VERSION` read through Base44 `secrets.get`. Do not add a default or infer approval from a page date. The 2026-11-20 public policy read returned CONFIGURATION_REQUIRED/version null; management access was unavailable, so server configuration remains unverified/not applied in this work. Existing acceptance history is never bulk edited. [075 evidence and execution](reports/SHINKA_ONBOARDING_RECOVERY_075.md).


## 074 — ON-02 declarations and versioned legal admission

The owner's current ON-02 request adds exact localized Terms of Use acceptance and informational Privacy links, shared pre-provider new-user age/Terms validation and server-owned version/time history. Authentication alone does not admit a user without verified current acceptance. Returning users may authenticate with a fresh age declaration, then reuse valid current evidence; absent/old/unknown evidence stays behind the legal gate. 061/071's five-step authenticated progress remains unchanged. At the 074 checkpoint no approved legal version or new ON-02 asset was supplied. The 075 owner decision above now supplies the version identifier; server configuration remains separately required and 073's PNG is preserved. This supersedes the original legal terminology within the newly specified screen; original sources are not retrospectively approved. [074 contract, source review and execution](reports/SHINKA_ONBOARDING_TERMS_074.md).

## 073 — Original centered-logo backdrop

The owner's Backround.png supersedes the earlier artwork on user-facing screens. Use the supplied bytes as one contained image with its centered top logo at the document start, within the safe area. Reserve the logo height before the foreground content. Place the ON-02–05 counter and session-scoped Back beside the logo in the upper-left area. ON-01 and preparation keep their existing numbering policy. Dark content surfaces provide readable contrast and the visible artwork retains its original pixels. [073 delivery](reports/SHINKA_CENTERED_BACKGROUND_073.md)

## Historical 072 — Shared onboarding artwork and progress row

The owner’s comparison of ON-01 and ON-02 sets ON-01 as the artwork reference for the numbered steps and follow-ups rendered in the same shell. Use the original fixed PNG and its safe top-left fit. ON-02 through ON-05 place the localized counter and Back together below the embedded logo. Back is enabled when the current session has a valid prior step under 071. Preparation keeps the shared artwork and remains unnumbered. [072 delivery](reports/SHINKA_ONBOARDING_BACKDROP_072.md)

## 071 — Direct resumption after verified sign-in

The owner's authenticated onboarding navigation request supersedes the signed-in Welcome and Continue behavior described in 061 and 068–070. ON-01 and ON-02 are anonymous entry screens. After admission, wait for verified owner progress and open ON-03, ON-04, ON-05, preparation or Home directly. Unavailable or inconsistent progress shows the existing Retry state. Lifecycle and privacy restrictions keep their existing routes.

Back stays within the admitted form. ON-04 can return to a name draft from the current unsaved form. ON-05 can return to ON-04 for a profile correction. Direct ON-03, saved or reset ON-04 and preparation have no earlier form destination. A persisted NULL name counts as a completed choice. Cycle Skip reaches preparation for the current session. The verified first daily record remains the durable completion boundary. [071 delivery](reports/SHINKA_AUTHENTICATED_ONBOARDING_071.md)

## Historical 069 — Welcome authentication states and release evidence

On anonymous ON-02, Begin opens the 18+ declaration with Apple and Google. On authenticated Welcome, Continue resumes the admitted user's onboarding. The supplied Base44 Preview image shows the authenticated Continue screen. Record published visibility with the expected Buildmarker and a fresh anonymous session. The physical-device and real provider callback checks remain external. [069 investigation](reports/SHINKA_ONBOARDING_AUTH_069.md)

## 068 — Mobile sign-in visibility

ON-02 after Begin displays the initially unchecked 18+ declaration and Apple and Google sign-in actions to anonymous users. The 072 logo clearance supersedes the empty artwork slot. Direct authenticated resumption follows 071 above. [068 delivery](reports/SHINKA_ONBOARDING_SIGN_IN_068.md)

## 067 — First onboarding spacing

The owner's current ON-01 request removes the intro counter. Scale the heading offset and copy gap to the safe viewport above Begin. Increase the two gaps between rows and the gap before Begin from 8px to 12px. Give the full intro and Begin priority on the shortest portrait viewports by limiting the heading offset to the space available. [067 delivery](reports/SHINKA_ONBOARDING_SPACING_067.md)

## Historical 066 — Compact first onboarding screen

The 066 ON-01 package preserves the embedded PNG logo in its original colors at the top-left safe area. ON-01 drops the separate Shinka wordmark and the 240px square slot. Show the heading, intro, three descriptions and Begin together on the initial common portrait viewport. Use the three icons, approved TR/EN copy and auth-first transition. ON-02 through ON-05 retain their existing artwork position, wordmarks and square slots. [066 delivery](reports/SHINKA_ONBOARDING_INTRO_066.md)

## Historical 065 — Shared branded screen background (2026-11-11)

The owner's “Replace All Shinka Screen Backgrounds” request and the attached “Şinka Logolu Zarif Pembe Botanik Zemin.png” supersede 046's per-section assets and the image choice in 054. The supplied PNG is the sole decorative bitmap for all user-facing routes. Its original bytes, proportions and artwork are the source. Retain the existing UI wordmarks and report their coexistence with the embedded logo. The 054 onboarding spacing and 048 saved-theme authority still apply. [065 delivery](reports/SHINKA_APP_BACKGROUND_065.md)


## 064 — Admin reset retirement and selected-user removal (2026-11-11)

Authority: the user's 2026-11-11 request `5d8b90ac-b7fc-4c24-bbe5-76024cb6048f/Pasted text.txt`. It retires the admin reset feature and supersedes the 013/016 permission to start new resets. Historical receipts and prior evidence remain authoritative history, not current feature instructions. Only the two explicitly supplied native IDs were authorized for removal; an email is not a replacement identity. Current read-only evidence found both still ACTIVE and blocked by existing reset receipts. No deletion success or platform erasure is inferred. Native identity, server onboarding progress, lifecycle/privacy and saved NULL-name decisions remain the routing authority.

[064 delivery and execution](reports/SHINKA_ADMIN_RESET_RETIREMENT_064.md).


## 062 — Calendar interaction decision

Authority: owner's request `910759d8-ea01-47b8-b282-eafb2cba2c1a/Pasted text.txt` and Gizem 17 interaction reference, inspected at 0/8/16/24/32 seconds. The reference's multi-day period model and visual design are not Shinka requirements. The approved implementation is one start-date intent per save on existing Calendar cells, without a separate date form. Native server snapshot/owner today, original action ID/revision, readback, existing consent/lifecycle and OD-012 are unchanged authorities. New scoped TR/EN editing/status helpers are centralized in calendarCopy; they are implementation copy for this user decision, not attributed to older source documents. Read-only Check status and separate explicit same-intent continuation supersede the older combined action. No schema, identity, duration, batch or cache authority is introduced.

## 061 — Authentication before personal onboarding (2026-11-09)

Authority: the owner’s current 2026-11-09 request authenticates Apple/Google before any name/personal screen, superseding the 035–060 name-before-sign-in order. Current mapping is ON-01 intro, ON-02 sign-in, ON-03 optional name, ON-04 profile, ON-05 cycle and unnumbered preparation.

Native identity plus fresh server profile/preferences, verified daily/cycle records and lifecycle/reset state remain the only routing authorities. No email, provider name, localStorage or account-exists inference. A saved NULL name is valid. The existing combined name+birth-details save is unchanged; unsaved mounted name drafts are not durable progress. Historical source documents/receipts are not relabeled as containing this later decision.

[061 implementation and execution](reports/SHINKA_AUTH_FIRST_ONBOARDING_061.md).

## 060 — Explicit confirmation-copy decision

On 2026-11-09 the user approved the proposed TR/EN alternative describing active account/personal-data removal and pending verified permanent erasure, with Cancel / Delete Account and Vazgeç / Hesabımı Sil. The initially proposed “information will be retained” sentence conflicts with implemented 023 erasure and is not adopted. The exact approved text is in UI_UX_STANDARDS and privacyCopy; no retention/deletion authorization or provider rule changed. [060 evidence](reports/SHINKA_PRIVACY_STATUS_060.md).


## 059 — Single Pattern theme, Lunar Timeline and navigation evidence (2026-11-09)

Explicit owner request `489e4d36-bf08-407b-a8b2-199e33542580/Pasted text.txt` and its attached UX reference authorize **one dominant theme** and **graphical Lunar Timeline**, superseding the two-theme limit and 038 summary-only Moon presentation. The reference's two example theme cards and dates are illustrative, not data. The 30-calendar-day window, actual category IDs, approved six names and original tie rule remain unchanged.

SRC-03 part 3 was reread directly from the recorded public source: §6.1 provides names only; §6.2/6.3 explicitly define real five-node phase transitions and local dd.MM HH:mm. No standalone category illustrations, mapping or approved TR/EN explanation sentences were found in code/canonical/source text. The mockup is a whole screen, not a six-category asset library. All six explanation pairs and illustration mappings remain SOURCE_REQUIRED; no invented copy, cropped sample art or inferred mapping is promoted to authority. The new screenshot does not replace the approved watercolor background. [059 implementation, measurements and acceptance](reports/SHINKA_PATTERN_NAVIGATION_059.md)


## 058 — Narrow core closure (2026-11-01)

Authority: user request `d5197f00-a659-4c09-9460-023ffb478956/Pasted text.txt`. This is one narrow closure, not a new feature/general audit. Authorized: genuinely missing approved Moon references through reviewed batches, absent-only conservative GeoNames bootstrap after writer verification, and existing Calendar intent reconciliation only in its owner's session. Preserve sariverim native identity/role/business data, prior deletion/045/051 acceptance, manual theme and all 052–057 corrections. Security OK is user acceptance, not npm audit evidence. No automatic Full Health/scan, cleanup/reset, notification, main merge or publish. [Dated results and open ledger](reports/SHINKA_CORE_CLOSURE_058.md).


## 055 — Scoped user design and diagnostic decision (2026-11-01)

The four-item onboarding request authorizes the single outer focus treatment, complete-DOB inline feedback with alert focus, and transparent preparation/Home text blocks. Its scope also authorizes a narrow existing-web-session GeoNames diagnosis and truthful localized setup-vs-rate feedback; it does not authorize runtime provisioning, counter reset, live cleanup or publication. The new setup explanation is request-scoped product copy, not text attributed to original SRC documents. Age/date, optional fields, content IDs, lifecycle, manual theme and 052–054 behavior retain their canonical authority. [Evidence](reports/SHINKA_ONBOARDING_FIX_055.md).


## 051 — Core Reliability & Performance

User-authorized 051 Core Reliability & Performance Milestone supersedes the earlier package-only no-maintenance restriction for targeted web diagnostics and reviewed historical cleanup in the existing app/prod data area. Main merge/publish remains owner-controlled; Test/Preview is not an isolated database. The new five-completed-Health-report policy is separate from five active build packages and excludes active recovery/incomplete records and all product/tombstone/shared data. Earlier failure and NOT_RUN evidence is retained. No OS theme tracking, notification enablement, new DB or blanket security closure.

051 evidence authority: hosted 050 and local 051 are separate. Actual backend receipts establish 12 clean/6 blocked daily rows, not 045 completion. Dashboard aggregate counts and complete 53-run Health inventory do not prove row-level validity of every product table. No private-file deletion method is assumed from newer docs. The current maintenance and publication sequence is in reports/SHINKA_CORE_RELIABILITY_051.md.

## 050 — Owner mobile follow-up decision

Authority: the owner’s 2026-10-28 mobile verification request. Preserve Base44 preference sheets, 049 opening/cleanup integration, manual verified light/dark choice and all light assets/colors. Complete keyboard/cancel/draft/state feedback and real App browser checks; physical/native acceptance remains open. This task does not authorize running the deferred DB cleanup, live Full Health/Security scan or publishing. New Calendar helper copy is scoped to the requested unsaved/pending feedback; no source content or business validation changed.

## 049 scope decision — existing web session and four-field cleanup

The owner's current request authorizes normal app observation and the existing 045 four-field maintenance through the Base44 web session. This supersedes the prior CLI-only execution/owner-deferred access instruction, not ID immutability, content text, retention, permissions or publication ownership. A missing deployed dispatcher is handled by a narrow Test preparation; successful local tests do not authorize final schema removal without hosted full verify. No new service, database or product decision.

## 048 — Theme alignment and narrowly authorized 045 cleanup

Authority: explicit owner request `582ce6cd-b188-4c15-b51d-a745ecbea5d0/Pasted text.txt` (2026-10-28). Default light; verified account-owned light/dark You preference; no OS control. Unverified/onboarding remains light; drafts/unknown results cannot change accepted theme. This supersedes only the 037–039 light-only clauses and the older 026 system-theme rule; all other decisions and historical receipts remain.

The request authorizes removing exactly four legacy daily text fields in app `6ad5190f4845d4e3af03b420`, existing `prod` environment, after read-only app/admin/published compatibility/drain checks. No deletion/recreation/text edit or new data authority. Native daily/owner/day/timezone/category/pair/generated_at and NotificationDelivery links must match before/after. Full paginated verify is mandatory before final schema preparation; updated_date may change separately. CLI access and hosted proof are not inferred from Git, fixtures or user-reported login. Current execution is recorded in the existing [045 report](reports/SHINKA_ID_MODEL_045.md) and [048 report](reports/SHINKA_THEME_CLEANUP_048.md).

## Historical 046 — Section background decision (superseded by 065)
Owner-provided reference PNGs are the authority: one watercolor image for Home/Calendar/Pattern/You, one moon image for Onboarding. Originals stay unchanged; only optimized native-size derivatives ship.

## 045 — Approved ID-based daily content decision

Owner request `1afa5342-b0b0-457c-85c0-8e385ead8c5b/Pasted text.txt` (2026-10-28) explicitly makes **MessagePair the sole text authority**. A daily assignment preserves native ID, owner, local day, timezone, category, message_pair_id and generated_at; displayed TR/EN message/suggestion resolve the current linked Pair on every backend read. Historical display changing after a Pair edit is accepted. No version/archive/snapshot table. New rows omit the four `_snapshot` fields; those response names remain compatibility projections only. The owner’s 045 continuation explicitly requires those same four fields to remain optional in the committed physical schema during migration, without returning them to the domain/write contract. The 051 continuation verifies all 18 hosted rows clean with unchanged assignments/links and prepares the final physical schema in Test. Live final schema publication remains owner-controlled; original compatibility-stage receipts below remain historical. Inactive excludes new selection, not historical reading. Missing/bad links fail safely without reassignment. This supersedes historical immutable-text statements below, SRC-05/07's original four-field contract and earlier versioning proposals; original source receipt/files remain untouched. It is a user decision, not retroactively attributed to the source documents. Source import remains exact and conflict-refusing; no content is edited in this package.


## 044 — Notification preference and copy decision

The owner's 2026-10-28 notification step-1 request authorizes short TR/EN Profile guidance and explicit draft/confirmed/unknown states. `notificationCopy` is the canonical scoped copy; this request supersedes the old technical native-support display and exact denial wording, without altering source notification content or other product copy. New users default off, existing values persist, local 06:00/timezone policy stays. No source document is claimed to contain these new helper strings.

The [042 user-relayed Support contract](reports/core-audit-042/support-contract.md) remains authoritative over 029/033 secret assumptions. No secret/header workflow transport, native permission bridge, browser/native equivalence or device acceptance is invented. H14-901/H16-901 remain external. The owner retains main/publish and next-stage native acceptance; sending remains disabled. The explicit 044 package retains exact staged content verification (6/240/260 and source hash); unapproved 045 still blocks. No import runs.


## 042 — audit closure and written Support decision

The 2026-10-28 user request relays Fode/Base44 Support, recorded in [042 support contract](reports/core-audit-042/support-contract.md). This is WRITTEN_SUPPORT_RELAY, not published documentation or hosted acceptance. It supersedes 033 secret/machine preparation: workflow identity is a native admin creator or platform owner fallback, no secret/custom header support; service-role push has native User.id and sent/channel-field acceptance semantics, no eligibility API or idempotency. The complete mapping, unknown outcomes and remaining physical/workflow acceptance are recorded there. Earlier 029–034 statements below remain historical. Sending stays disabled. The user's successful deletion and reported live Health acceptance remain accepted with their original provenance, not independently repeated here.


## 041 — Home language control removal

Explicit user decision (2026-10-27): remove TR/EN buttons from the Home header only. Language preference is owned by Profile/You and persisted per owner; Home consumes it. Daily content ID, selected content and snapshots are unaffected. Extended by explicit user decision (2026-10-28): Calendar and Pattern headers also drop TR/EN buttons; language changes only in Profile/You → Preferences.

## 040 — deletion stabilization and scoped cleanup authority

Authority: explicit user request `a2e85156-40d3-4d49-b203-2ee57cc0cc2c/Pasted text.txt`, 2026-10-27. Preserve audit 039; one Buildmarker-040 / HC-040.0 package. This request exceptionally authorizes sequential removal of the initially enumerated existing users except the exact protected native admin designated in the private request. The identifier/email is not a code privilege or public report field. Before any live deletion: match tested published backend/shared/frontend, verify actual SDK app/environment, unique exact protected identity/current admin/session, freeze paginated explicit target IDs and protect that ID at every action. First target/readback/protected-data comparison precedes the rest. No new targets are inferred; conflicts stop the sequence. Same receipt resumes; no direct DB cleanup. Main merge/publish remain owner actions; authorization continues after publication without another deletion approval. Shared references, Health history and canonical retained records stay intact. Routine live Health/security scans, notification/scheduler changes and 12 deferred findings remain outside scope. [040 evidence and publication dependency](reports/SHINKA_TEST_DELETION_STABILIZATION_040.md).

## 039 — core quality milestone authority

Authority: explicit user request `a52b553b-3741-4bc1-93d0-7e6b0300526c/Pasted text.txt` (2026-10-27). One 039 package audits and fixes existing behavior; Historical 039 decision (theme-only portion superseded by 048): 036–038 decisions included light-only UI, automatic onboarding locale, You preference authority, A/P single search, count-free themes/current Moon/next Full date. No new feature/service/data authority or live operation is authorized. Twelve deferred backend findings remain OPEN / USER-DEFERRED. Main merge/publish and hosted Full Health belong to the owner. [Single milestone report](reports/SHINKA_CORE_QUALITY_MILESTONE_039.md) separates fresh local results, historical incidents and external acceptance.

## Historical 038 — Calendar recovery and Pattern presentation decision (Pattern superseded by 059)

Authority: explicit user request `95da1b20-7fd7-4762-9684-53257241899e/Pasted text.txt`, SHA-256 `5c78316a4200f752235cfc8156d60342d493da77a5a1823abd8e89a46d453f43` (2026-10-27). The completed 036/037 packages remain intact. The supplied dark screenshots differ from current 037 light-only source; their deployed version and Calendar write outcome are unverified.

This decision supersedes the original five-node Lunar Timeline presentation: show only current Moon phase and the first FULL start strictly after backend now, as an IANA-local TR/EN date without time/zone/graph. At the exact FULL start, next means the following lunation. Partial coverage preserves the provable current phase; no inferred future date. Theme names/order and all count/ranking fields remain, but no visible day counters. Scoped new labels and error copy live in patternCopy; original source tables remain historical provenance.

Ordinary Pattern refresh retains verified sections, with five-minute visible freshness and coalesced return/online events. Privacy/account/logout invalidates immediately. Calendar recovers a unique saved intent for add/edit/delete using its original action ID after reload; no bulk cancellation or health-data deletion to unlock the screen. Conflicts remain explicit. Owner/ACTIVE/consent/lifecycle, future/minimum-15-day/duplicate/OD-012 rules are unchanged. [038 implementation, evidence and remaining owner acceptance](reports/SHINKA_CALENDAR_PATTERN_038.md).

## Historical 037 — five corrections; theme portion superseded by 048

Authority: user request `929ca633-808a-4368-8e13-3259d8212be9/Pasted text.txt`, SHA-256 `a7307d8bbde75c7df95414d1a516be789c08e62f19dfadaf271ae128c5e156f3`. This supersedes the 026 system-theme decision: Shinka always uses the approved light palette, even at dark OS startup or preference changes. No setting or second theme source. ON-02 nonblank trimmed names disable Skip and its handler; blank/whitespace may skip. ON-05 has no Account & Privacy header (already implemented in 035/036); You/direct routes and guards stay. Calendar future browsing/predictions remain, future actual add/edit/resume are rejected by server time + validated IANA zone; old future rows remain visible for explicit correction/delete. Home loses only the normal Refresh button, retaining pull/automatic load and error Retry. The 036 six fixes and historical failures remain. [Single 037 report](reports/SHINKA_ADDITIONAL_FIXES_037.md).

## 036 — explicit six-item onboarding decision, 2026-10-27

Authority: user request `9b08acc7-f978-4827-acc3-e29781663998/Pasted text.txt`, including three incident screenshots. These are the current user decisions, not claims that the original sources contained them. Preserve 035 visual concept, five main steps, unnumbered preparation and A/P single-search birthplace. Saved UserPreferences language wins; otherwise device TR/EN variant, unsupported→EN. No manual onboarding language controls or URL/storage override. Only valid adult DOB is required; time and all five place fields may be NULL. ON-04 Back now returns to an authenticated welcome with Continue and no OAuth/logout, superseding the 035 no-Back decision. ON-02/03/05 retain Back. Preparation Back hides the pending view and resumes preparation via welcome; it does not undo a server write. Birth time accepts keyboard HH:mm and an app-owned modal with explicit Set/Cancel/Clear, no timezone/default time.

The screenshots show the historical six-step/header/hierarchy variant, unlike current source. They do not identify the published asset/function/shared hashes or establish a live error code. Read-only daily log diagnosis returned API_ERROR/401; exact published cause remains unresolved. No live generation, Health, mutation/reset/delete/import/push or publish is authorized. 12 deferred backend findings remain unchanged. [036 single delivery report](reports/SHINKA_ONBOARDING_CLOSURE_036.md).

## Birthplace authority introduced in 035; navigation amended in 036

The owner’s audit/fix request (attachment 53e55c57-8889-48fd-aec8-94d443b8e4f8) adopts **Shinka_GeoNames_Birthplace_Arama_Kurallari_v1.0.docx**, SHA-256 `b2bcd76b7524831c42f7918518ab2d36777b8f69de427863337f229832beaa63`, as the current birthplace behavior. The attached document is requirements evidence; execution authorization comes from the request. This replaces the 008 country cascade / P-only selection and 026 birthplace sheet; their decisions and observations below are historical. It does not alter the original ten-source inventory, the five stored fields or existing consent/content decisions.

Historical 035–060 sequence (superseded by 061 above): ON-01 Introduction → ON-02 optional name → ON-03 Apple/Google + separate unchecked 18+ → ON-04 profile → ON-05 optional cycle + explicit health consent → unnumbered ON-06 verified preparation → Home. Only ON-01–05 count. Back is local ON-02→01, ON-03→02, ON-05→04; ON-04 now returns to authenticated welcome/Continue under 036; the original no-Back decision is superseded. No logout/OAuth restart or automatic write is attached to Back. Same mounted screen keeps cycle drafts; durable records govern reopen. There is no new draft persistence/rollback guarantee.

One combobox searches after three characters and 350 ms debounce. Own displayed name must contain the case-insensitive literal query; no accent folding/fuzzy/parent-name-only match. A and P may be selected; typing invalidates the old ID. Server resolves that ID and saves all five canonical fields or all NULL. Four pages × 50 candidates is Shinka’s bound, not GeoNames’s provider maximum or global completeness. Errors, filtered empty pages and local limits remain distinct. [035 audit, execution and evidence](reports/SHINKA_ONBOARDING_AUDIT_035.md).

Main f52b1c3 is the preserved Base44 baseline. 034's old 649/649 evidence does not validate these changes. No live provider/OAuth/device acceptance is inferred. Onboarding header privacy access is removed; /you links and direct /account-privacy authorization remain.

## 034 — support-confirmed push field names (2026-10-26)

Evidence: the owner relayed **Dmytro / Base44 Support** in this continuation; no support ticket was independently retrieved and no hosted call was made. Alongside the earlier Base44 AI relay, this confirms only the names `user_id`, `title`, `content`, `action_label`, `action_url`. Support also warns that unknown/misnamed fields can be silently discarded while a success response is returned; success proves neither intended processing of every field nor device display.

Separately, [official built-in integration documentation](https://docs.base44.com/Integrations/built-in-integrations#sending-push-notifications), checked 2026-10-26, confirms title/message/action-label limits of 100/500/50 characters, an optional action label and in-app link, and Home opening when the link is omitted. These are documentation-level facts, not AI-only assumptions or device proof.

The full wire types/requiredness/nullability/Unicode counting, `user_id` → native User.id mapping and concrete acceptance/error/no-device JSON remain unverified. Existing narrow types/validation are retained local rules, not a newly verified platform schema. Workflow secret registration/reference/header transport, native eligibility, idempotency and logout/account rebinding remain open. The adapter stays UNKNOWN and the actual entry `enabled:false`; H14-901/H16-901 remain external. Historical 030/033 statements below must be read with this documentation/support distinction. [034 evidence and remaining acceptance](reports/SHINKA_STABILIZATION_034.md).

## Historical 033 — accepted scheduler credential boundary

The owner relayed a new Base44 support answer and explicitly accepts a narrowly scoped scheduler shared secret (attachment e9324e5d-cdc7-4cd6-9c29-58313afe379e, reviewed 2026-10-23). This supersedes keyless/admin-session-only scheduler assumptions and any earlier rejection of a shared secret. It does not restore SHINKA_WRITE_MODE or grant general admin access. Manual calls retain fresh native-admin checks; machine calls require explicit credential verification, never null auth or service-role possession.

Support says push success means acceptance, not physical display; its exact wire representation and earlier AI-relayed input remain unverified. Official secret lifecycle documentation, relayed support, local fixture proof and missing hosted/device evidence are separately recorded in [033 delivery](reports/SHINKA_SCHEDULER_AUTHORIZATION_033.md). Real registration/transport remains unbound and entry enabled:false.

## 032 — native preparation authority (2026-10-22)

The explicit native-readiness request (attachment 2c2d181c-0497-4b43-9fa7-c587979a7202) permits independent setup guidance before the technical contracts arrive. Firebase is permitted only as the owner's Base44 Android push configuration; it is not a new Shinka identity, database or backend. This supersedes any reading of earlier “no external service” or “contracts before setup” wording that would block this preparation. The agent creates no accounts/projects/keys, starts no native build, and changes no dashboard configuration. Main merge/publish, credential entry and device actions belong to the owner.

A safe automatic caller contract is required; distinguishing the same authorized admin's manual call from a workflow is not a product requirement. Missing auth or available service-role access never establishes system authority. Existing 029 product rules/031 read budgets remain. Browser/PWA permission is not native permission, and provider acceptance is not device display. The [032 report](reports/SHINKA_NATIVE_NOTIFICATION_READINESS_032.md) separates observed non-secret settings, verified local absence and unknown platform state; all physical steps remain NOT_RUN. No new application behavior was necessary after the scoped review.

## 030 — user-relayed support correction (2026-10-22)

The continuation attachment explicitly permits direct current-native-admin starts and supersedes any workflow-only identity requirement. It relays Base44 support, not an independently retrieved support ticket: workflow auth.me identity/creator lifecycle and a verifiable workflow caller mechanism are undocumented. The earlier AI creator-admin claim is unverified; documentation gaps are not UNSUPPORTED evidence. Beta Run APIs do not authenticate incoming calls.

The same attachment relays SendPushNotification input schema (user_id/title/content, optional nullable action_label/action_url; 100/500/50 character limits), implemented with a narrow type and local validation. It supplies no verified response, recipient-ID mapping, no-device behavior or idempotency contract. These remain unknown. All original 029 product decisions and source receipts below remain authoritative within their recorded scope. The 030 report distinguishes this user-relayed input from official documentation, synthetic execution and unperformed physical acceptance.

## 029 — direct notification source reconciliation

Read the originals from the owner's Downloads on 2026-10-22: SRC-01 İş Analizi v2.5 §7.4/KK-13/14/24, SRC-02 Use Case v1.4 UC-10/20, SRC-03 UI/UX v1.1 §7.2 and error copy (also Part 3/4 and the machine-readable companion), SRC-04 Teknik Analiz v1.1 notification/retry section, SRC-05 Veritabanı Tasarımı v1.2 §4.2/7.1. Their common contract is fixed local 06:00, detected IANA zone, unchanged daily pair, app preference separate from OS permission, existing delivery row retry, ACTIVE account, and SENT not guaranteed device display. Original physical atomic/unique expectations remain superseded by the explicitly accepted 016 native limitations, not magically proven in 029. Original INACTIVE-only account deletion was already superseded by 023 owner erasure.

New scoped 029 decisions: neutral bilingual lock-screen copy, 06:00–12:00 same-day window, next-pass intent settlement, three attempts with 5/15-minute delays, uncertain-result suppression and five optional delivery fields plus a global checkpoint. These are implementation/product decisions authorized by this request, not quotations from original documents. Missing authoritative platform integration/authentication contracts are recorded openly; no fabricated SDK/bridge is added.

## 027 user-authorized quality milestone

The user's 2026-10-22 “Bildirim Öncesi Kalite Milestone’u” request authorizes the current audit/fixes and reviewed Router major upgrade. It does not alter approved content, category decisions, date/consent authority, Base44 data authority or notification scope. The repository started clean at 1cd93e1; main's two-commit lead was fast-forwarded into Test before work, yielding baseline 860c2d74e48e399e30d0448a998b637a3644314f. Only Test receives this delivery. Local synthetic/browser evidence, prior user-reported live success and outstanding hosted/device acceptance remain distinct; [027 report](reports/SHINKA_PRE_NOTIFICATION_QUALITY_027.md).

## Mobile interaction and theme decision — 026, 2026-10-21

Authority: explicit user request in attachment `d425bafc-2da2-4a48-9edc-a7e39dc561da/Pasted text.txt`; SHA-256 `c19174f7d4d5539a4506248b2bf0124de4c607dd25f9e8c0deba175a2bf35942`. Historical 026 decision (its system-theme portion superseded by 037 above) replaced the then-current light-only and mobile native-select presentation decisions, including those historical statements below. It is not an eleventh logical source. System light/dark, mobile birthplace bottom sheet, safe-area/scroll ownership, browser layer/back behavior, short reduced-motion-aware transitions and guarded Home/Calendar refresh are authorized. New helper copy is centralized in `mobileCopy.js`; source content, exact consent copy, five birthplace fields and backend authority are unchanged.

The light brand remains; secondary text darkens from #87757D to #77636C and interactive boundaries use #95848D for contrast. Separate dark semantic values live in designTokens/dark.css; primary labels have their own on-primary token. No notification delivery, new theme setting, external infrastructure, native project or store build is authorized. Existing 025 timeout/cancellation/progress behavior remains. [Single mobile evidence report](reports/SHINKA_ANDROID_IOS_COMPATIBILITY.md) separates executed browser evidence from native/device acceptance.


## Historical privacy decision — 023 (2026-10-21)

The explicit owner request (attachment `ea5c5169-9fba-4e63-9d4e-527f9f20dca9`, SHA-256 `e256b56eac98d7ef50010c63eff06284fdd9dfea7652a2af90fec343cbcf565c`) supersedes the original SRC-01/SRC-03 **Delete Account → INACTIVE with all records retained** product decision. Self-service Delete Account now means a durable owner-confirmed request, denial of new target activity, bounded removal of active personal records and native User, followed by separately pending platform/provider erasure. INACTIVE alone is never completion. Historical source text and delivery evidence are preserved below; their deactivation and admin-test retention descriptions do not govern the new self-service flow.

Withdrawal is now implemented, including health-bearing Calendar receipts, stable server time/events, verified cleanup and fresh explicit Calendar regrant. Existing account/profile/daily history retention applies only to withdrawal, not owner account erasure. Legal destinations remain unpublished by the user's explicit 022 reply. New scoped privacy TR/EN copy comes from this requested implementation, not from original source tables; old deactivation copy remains historical and unused by erasure.

No approved legal retention period exists for owner-related audit, consent or erasure metadata. Account erasure removes associated active product/audit records; the minimal current erasure request and hashed recovery receipts remain visibly pending for platform work, not granted indefinite legal retention. See [the complete matrix and open decisions](reports/SHINKA_PRIVACY_023.md). Base44 remains the only identity/data authority. No live user mutation, live Full Health, external service, main merge or publish is authorized in 023.


## You/Profile authority — 022

User request `3dd6f189-011e-4fc0-865c-12957dad45a1/Pasted text.txt`, SHA-256 `3be20ad4c06ef0bb1d79040b06d57b43105e84bb7dd3787567e94886225761b8`, authorizes You/profile/preferences, read-only consent status, approved legal destinations, Sign Out and current native-admin entry. It explicitly excludes new withdrawal, deactivation, notification delivery/scheduler, live Health/user writes and main publish. Pattern 021 remains implemented. No schema, content, Sun, consent version or identity authority changes.

Original EN success/error/cancel strings are imported from `uiuxTables.APPROVED_COPY.you`; shared onboarding validation/copy remains canonical. New scoped labels/status and TR translations live in `youCopy` and are attributed to this implementation request, not original-source verbatim text. Terms of Service remains untranslated. No approved Privacy Policy/Terms destination or body was found in repository sources; the UI presents unpublished status, with no invented URL, legal text or empty button. Owner-provided approved destinations remain a content acceptance item.

## Pattern authority — 021

User request `37ea216e-3297-448f-bd6c-9d783b518ece/Pasted text.txt` authorizes Pattern backend/calculation/UI/local tests/Health/docs with Test-only delivery. UC-16/17 and KK-21/22/34 remain the rules. The request explicitly clarifies **30 calendar days**, one logical day selected by the current Home reconciliation, independent section errors and no generation/snapshot changes on entry. No new content/category/psychological interpretation or external service is authorized.

Implementation decision: use the existing UserPatternSummary field contract as a freshly calculated read-only projection. Stored summaries are not a second authority and are neither read nor written by Pattern; no new schema/cache is added. Original EN state strings come verbatim from `uiuxTables.APPROVED_COPY.pattern`; approved category TR/EN names remain OD-002. Scoped TR state translations and phase/section labels are centralized in `patternCopy`, attributable to this feature implementation, not claimed verbatim original-source text. Historical SQL/atomic-only prerequisites and future Pattern labels below describe earlier checkpoints; current native Pattern supersedes them. Hosted/device/ON-05 acceptance stays open.

## 020 user instruction and evidence provenance

The 2026-10-21 request (attachment 36363fdb-e3c6-4b3d-a8e2-95777d79bc1e) authorizes only the readiness type correction and removal/result consistency fix with selected-target read-only diagnosis. It authorizes accurate TR/EN removal copy, not a retention change or permanent erasure workflow. Published HC-019.0 133/4/0 is user-supplied evidence; local RG/RM/AU regressions and the scoped live query are separate. The target ID exists only in private diagnostic input, never source or fixtures. Official SDK and dashboard wording are distinguished in the [020 report](reports/SHINKA_TARGETED_CLOSURE_020.md).

## 019 authority and evidence provenance

User request `c5b380d7-656a-4a92-a6d6-3151cc35bb8a/Pasted text.txt` authorizes audit/fixes of implemented features, bounded same-operation continuation, executable Health scope, local mobile/performance checks, and Test-only delivery. It prohibits live deletion/reset/resume/new operation and routine hosted Full Health in this task. This changes no content, Moon, Sun, consent, OD-012 or retention decision.

The user-supplied published 018 run `780aebf1-ff0b-4a6d-8c20-12b746509d53` remains **131 PASS / 1 FAIL / 0 BLOCKED / 19 NOT_APPLICABLE, 5250 ms**; H03-008 failed. This later observation supersedes the earlier PASS observation for current status without rewriting it. Git `68efa0c` shows Base44 bot auth-template regeneration after the prior fix. The reintroduction trigger is unproven. A fresh read-only Dashboard → Settings → Authentication inspection on 2026-10-21 observed Google/Apple ON and email/password/Microsoft/Facebook OFF. No settings were changed; this is configuration evidence, not provider-login proof. Reserved Register/ForgotPassword/ResetPassword modules now forward to the approved onboarding page, contain no password UI/operation, and are not registered routes. Unreferenced OAuthConsent/AuthLayout were removed. The unchanged H03-008 scanner still rejects password code even in reserved files; future platform overwrite remains detectable.

Current source-to-case and runtime evidence mapping is [019 case audit](reports/audit-019/case-audit.md). Historical package descriptions below are evidence of those deliveries, not current release instructions.

## 018 explicit product decision provenance

User attachment f9781bea-8339-4732-8f2e-aabb006cd97b/Pasted text.txt approves the separation of local browser regressions from normal in-app Health, removes terminal/JSON prerequisites, and requires visible confirmed/partial/unknown deletion and save outcomes. This is a new product operation decision, not text attributed to original source documents. Existing content and Moon approvals remain unchanged; H03-008/H09-004 are user-reported PASS. Exact case migration and diagnostic boundaries are in reports/SHINKA_HEALTH_USABILITY_018.md.

## Authoritative corrective decision — 017

The user's request `32a2a68b-8223-45ea-8285-56d4e91cafdb/Pasted text.txt` supersedes operator-maintenance deletion and routine agent-run hosted Health. Base44 sole authority, approved shared app/prod, content/Moon/OD-012 and retention stay. Test is code, not a separate database. New active contract: explicit target preview + single confirmation, durable target tombstone, bounded resumable cleanup; unrelated users remain admitted. Existing per-operation owner/ACTIVE/consent/open-job validation remains mandatory. Manual hosted acceptance does not block Test delivery. See DEVELOPMENT_RULES and [017 delivery](reports/SHINKA_HEALTH_RECOVERY_017.md).

Git proves password templates were reintroduced by `base44-builder[bot]` in `ac3e7e9` (2026-10-20T18:58:47Z, “chore: add boilerplate auth templates”) after prior removal. No active route/import registers these files. Removal retains the unmodified auth scanner and Apple/Google policy. This demonstrates regeneration occurred, but not which platform event/settings caused it. No fresh Authentication dashboard observation was made; OD-003's old timestamp is unchanged. User must inspect the next synced diff and current platform provider settings; no claim that deleting files permanently disables platform template generation.

## Historical authority — Base44 continuation (016)

The latest user instruction replaces the 015 SQL approval. Base44 is the sole product/identity/admin authority; existing OAuth/User IDs stay. The user explicitly confirmed no SQL installation or transfer occurred. Independent read-only inspection found no SQL secrets or SQL session/admin endpoints in the known Base44 app; account-wide Supabase inspection was unavailable. No reconciliation, remote deletion, provisioning or migration occurred. Historical 014/015 decisions are superseded, not erased.

The user approves simpler Entity workflows: immutable Home candidates with explicit reconciliation; actual Calendar dates plus read-time calculation and retry; verified-step reset; operator-maintenance deletion. These replace the old universal atomicity prerequisites, not owner/ACTIVE/consent/retention controls. [Current decision, evidence and recovery contract](SHINKA_BASE44_CONTINUATION.md) governs conflicts with historical package descriptions below. No main merge/publish, live user destruction, external service or spend. Approved category/text/Moon and OD-012 decisions remain unchanged.

## 1. Logical vs physical sources
- A **logical source** is one authoritative document (one version, one domain authority).
- A **physical attachment** is an uploaded file. A logical source may be transported in several physical parts **only** because of the Base44 attachment size limit (5 MB). The split is transport-only: parts never create separate domains, design systems, document records, rules or precedence.
- **Authoritative logical source count: 10.** Physical artifacts: **14**, validated by role (UI/UX = 4 transport parts + 1 machine-readable table companion; the other nine = 1 file each).
- A **supporting artifact** (e.g. the machine-readable companion) mirrors a logical source for ingestion only; it is never a new source.

## 2. Registered logical sources (set `SRC-2026-10-18`)

| ID | Logical file | Version | Date | Domain | Authority | Physical files | Status |
|---|---|---|---|---|---|---|---|
| SRC-01 | Shinka_Is_Analizi_v2.5_Tutarli.docx | 2.5 | 2026-10-18 | Business behavior | PRIMARY | 1 | READ |
| SRC-02 | Shinka_Use_Case_v1.4_Tutarli.docx | 1.4 | 2026-10-18 | User/system flows | PRIMARY | 1 | READ |
| SRC-03 | Shinka_UI_UX_Tasarim_v1.1_Tutarli.docx | 1.1 | 2026-10-18 | UI/UX/copy/design | PRIMARY | 4 (split) | READ |
| SRC-04 | Shinka_Teknik_Analiz_v1.1_Tutarli.docx | 1.1 | 2026-10-18 | Technical architecture | PRIMARY | 1 | READ |
| SRC-05 | Shinka_Veritabani_Tasarim_v1.2_Tutarli.docx | 1.2 | 2026-10-18 | Data model | PRIMARY | 1 | READ |
| SRC-06 | Shinka_DB_v1_1.docx | 1.1 | 2026-10-18 | Data model | SUPPORTING — superseded by SRC-05 | 1 | READ |
| SRC-07 | Shinka_Veritabani_Entity_Iliskiler_v1.2.xlsx | 1.2 | 2026-10-18 | Data model | PRIMARY | 1 | READ |
| SRC-08 | Shinka_Free_260_YS_Suggestion_TR_EN.xlsx | — | 2026-10-18 | Content copy | PRIMARY | 1 | READ |
| SRC-09 | Shinka_Free_240_Eslestirme_40Gun_Test_Sade.xlsx | — | 2026-10-18 | Content mapping | PRIMARY | 1 | READ |
| SRC-10 | Shinka_Free_192_Kategori_Eslestirme.xlsx | — | 2026-10-18 | Content mapping | SUPPORTING (subset of SRC-09) | 1 | READ |

### SRC-03 — split logical source
**Logical Source:** Shinka_UI_UX_Tasarim_v1.1_Tutarli.docx (v1.1, 18 October 2026)
**Logical source count:** 1
**Physical attachments:** 4 (transport-only, Base44 attachment-size constraint)

| Part | Physical file | Original pages | First section | Last section | Status |
|---|---|---|---|---|---|
| 1 of 4 | Shinka_UI_UX_v1.1_Part_1_of_4.docx | 1–5 | Title, usage note, ToC, §1, §2, §3 | ON-02 | READ |
| 2 of 4 | Shinka_UI_UX_v1.1_Part_2_of_4.docx | 6–9 | ON-03 | ON-06 | READ |
| 3 of 4 | Shinka_UI_UX_v1.1_Part_3_of_4.docx | 10–16 | §4 Home | §7.3 Account & Privacy | READ |
| 4 of 4 | Shinka_UI_UX_v1.1_Part_4_of_4.docx | 17–21 | §7.4 Withdraw consent | §9 Checklist | READ |

Continuity (read in order 1→2→3→4): P1 ends ON-02 → P2 starts ON-03; P2 ends ON-06 → P3 starts §4; P3 ends §7.3 → P4 starts §7.4. No duplicated or missing section; sections 1–9 all present. Tables/visual-reference notes are exposed by the supporting artifact **Shinka_UI_UX_v1.1_Machine_Readable_Tables_Companion.docx** (mirrors SRC-03; all 11 tables read; no conflict with the written parts) → OD-010 resolved.

## 3. Domain precedence

| Domain | Primary Source | Supporting Source | Implementation Notes |
|---|---|---|---|
| Business behavior | SRC-01 | — | İK/KK codes are binding acceptance criteria. |
| User / system flows | SRC-02 | SRC-01 | UC-01…UC-27. |
| UI / UX / copy / design | SRC-03 (combined Part 1–4) | — | Screen inventory, navigation, visible copy, tokens, typography, icons, spacing, components, interaction, loading/error/empty/validation states, accessibility, EN/TR UI behavior. |
| Technical architecture | SRC-04 | SRC-05 | DOĞRULANACAK → UNVERIFIED_PLATFORM_CAPABILITY. |
| Data model | SRC-05 + SRC-07 | SRC-06 | v1.2 wins over v1.1 on conflict. |
| Content copy | SRC-08 | — | Exact repository manifest; approved 016 hosted import verified 260 pairs (historical receipt). No 019 import. |
| Content mapping | SRC-09 + SRC-10 | — | 240 = 192 + 48 UNKNOWN; approved 016 exact import verification retained; new deployment checks remain separate. |

Illustrative UI mockups never override written business/data rules; the written UI specification overrides mockups.

## 4. Rules
- **Legacy firewall:** NO LEGACY SHINKA CONTRACT MAY ENTER THIS PROJECT WITHOUT AN EXPLICIT CHANGE REQUEST.
- **Conflict handling:** contradictions become OPEN_DECISION entries; never silently reconciled.
- **RESOLVED_*** statuses must cite a resolution rule.

## 5. OPEN_DECISION register (mirror of `src/foundation/openDecisions.js`)
| ID | Status | Summary |
|---|---|---|
| OD-001 | RESOLVED_BY_SOURCE_RECEIPT | UI/UX v1.1 received as 4 transport parts; continuity verified; tokens reconciled. |
| OD-002 | RESOLVED_BY_PRODUCT_DECISION | User approval in this conversation, 2026-10-20: six codes and EN names approved exactly; source TR names preserved. No mapping/copy changes or live closure. |
| OD-003 | RESOLVED_BY_REPOSITORY_POLICY | Apple/Google-only repository surface implemented; historical platform snapshot preserved. Current dashboard configuration observed in 019; live provider sign-in remains external verification. |
| OD-004 | PARTIALLY_VERIFIED — EXTERNAL_RELEASE | Native created_date/updated_date observed read-only; aliases implemented without duplicate fields. UTC/update/immutable behavior remains unverified. |
| OD-005 | NOTED | "Büyüyen Ay (Hilal)" label mapped to WAXING; UI/UX v1.1 does not redefine it. |
| OD-006 | RESOLVED_BY_PRECEDENCE | notification_delivery uniqueness → DB v1.2. |
| OD-007 | NOTED | Stale version references (Use Case v1.4, Teknik v1.1, UI/UX v1.1 header cites Teknik/DB v1.0). |
| OD-008 | RESOLVED_BY_PRODUCT_DECISION | Product owner approved “dakikaları” in SHF-002.message_tr on 2026-11-30. SRC-08 contains the original “dakikeleri”. |
| OD-009 | PARTIALLY_VERIFIED — EXTERNAL_RELEASE | RLS and shared protected guards implemented with synthetic negative tests; deployed multi-identity enforcement required (H12-901). |
| OD-010 | RESOLVED_BY_SOURCE_RECEIPT | Machine-readable companion exposes all 11 UI/UX tables. |
| OD-012 | RESOLVED_BY_PRODUCT_DECISION | Explicit closure request, 2026-10-20: supported observations within the last-three window; no backfill/clamping; unavailable phase is distinct from missing history. |
| OD-011 | NOTED | Onboarding step names (§3 "Welcome/Login", "Cycle Details") vs screen titles; screen titles canonical. |

## Evidence provenance
Inventory READ/continuity/table records mean **SOURCE_RECEIVED_AND_RECORDED**. The original DOCX/XLSX artifacts are external and are not versioned/hash-verified in this repository. This package does not claim **SOURCE_ARTIFACT_HASH_VERIFIED_IN_REPO**. Build-time SHA-256 values cover current repository code/config/canonical Markdown only; they do not authenticate original external files. External artifact hashing is not an additional Foundation blocker.

OD-003 closes repository policy implementation only. The 019 panel inspection updates configuration evidence but proves no successful Apple/Google sign-in. OD-002 is RESOLVED_BY_PRODUCT_DECISION by the separately recorded user approval below. OD-004 and OD-009 are PARTIALLY_VERIFIED — EXTERNAL_RELEASE; neither is resolved.

## Historical checkpoint — Data-model source receipt — Buildmarker-007
SRC-05 v1.2 and SRC-07 v1.2 were reread directly from the supplied local DOCX/XLSX bytes. The backend source-field receipt contains all 20 exact entity field lists from SRC-07 entity sheets. SRC-06 remains subordinate. Business/technical/use-case text was inspected for ownership, nulls, protected records and future workflow boundaries. Attached documents provide source facts; task/implementation instructions come from the user's pasted request.

SHA-256 receipts (2026-10-19): SRC-05 `2e9a99d21309999641d246b0a66bad6c90570ce50afdfd03beb3ee154db94a29`; SRC-07 `db4348c165d61c20527a3dc2903e623486f788f383bcce85196e7aed213bdd69`. This scoped receipt does not change the global original-artifact verification flag: all ten source originals are not versioned/hash-verified in Git. No source count or precedence changed and no content workbook rows were imported.

## Authentication/onboarding approved product decisions — current package

Authority: the user's explicit “Shinka Greenfield — Buildmarker-008 Final Closure” request, followed by the approved helper-copy reply. These decisions supersede the earlier missing-source findings and conflicting Sun-time fallback in SRC-03; they do not add an eleventh source document to the original inventory. Request SHA-256: `a00eee2a8e22e74a1dc645e342b6baca7bd7ed17b6006520faa160cd8c2bedf2`. An independent copy receipt is stored in `src/foundation/tests/onboardingCopyReceipt.json`; approved runtime copy remains centralized in `onboardingCopy.js`.

| Previous finding | Current resolution |
|---|---|
| SUN_SIGN_CALCULATION_RULE_SOURCE_GAP | RESOLVED_BY_PRODUCT_DECISION |
| TR_ONBOARDING_COPY_SOURCE_GAP | RESOLVED_BY_PRODUCT_DECISION |
| HEALTH_CONSENT_VERSION_SOURCE_GAP | RESOLVED_BY_PRODUCT_DECISION |
| ONBOARDING_DURABLE_COMPLETION_MARKER_SOURCE_GAP | RESOLVED_BY_PRODUCT_DECISION |

The canonical pure backend Sun resolver is `base44/shared/sunSign.js`. It uses birth_date alone, independent of locale/timezone/time/place, with no API or UNCERTAIN. Missing birth_time remains NULL; the previous 00:00 Sun-calculation fallback is explicitly superseded. Other future astrology calculations require a separate decision.

| Sun code | Inclusive birth-date range |
|---|---|
| CAPRICORN | 22 December – 19 January |
| AQUARIUS | 20 January – 18 February |
| PISCES | 19 February – 20 March |
| ARIES | 21 March – 19 April |
| TAURUS | 20 April – 20 May |
| GEMINI | 21 May – 20 June |
| CANCER | 21 June – 22 July |
| LEO | 23 July – 22 August |
| VIRGO | 23 August – 22 September |
| LIBRA | 23 September – 22 October |
| SCORPIO | 23 October – 21 November |
| SAGITTARIUS | 22 November – 21 December |

Durable completion is the authenticated owner's first REAL user_daily_message, alongside a valid ACTIVE profile. Profile readiness requires adult valid DOB, the derived Sun, optional valid time/structured place and initialized preferences. Before that daily record exists, Skip can reach ON-06 for the current session and restart may safely return to ON-05. No extra product entity/field/flag is authorized; existing records determine state. Package 008 did not generate daily messages; current implementation and remaining production blockers are documented in the 011 section.

TR onboarding catalog status is APPROVED_PRODUCT_COPY. Exact EN/TR values, including the separately approved helper strings, are recorded in UI_UX_STANDARDS and tested against the independent receipt. Terms of Service is intentionally untranslated in both languages. Existing EN validation text retains its original short-copy punctuation; only explicitly approved title, age, consent and helper replacements change onboarding EN.

Canonical consent version: `health-consent-v1.0`. EN: “I consent to Shinka processing my cycle data to provide cycle-based features and personalization.” TR: “Shinka’nın döngü verilerimi döngüye dayalı özellikler ve kişiselleştirme sunmak amacıyla işlemesine açık rıza veriyorum”. The checkbox is explicit, unchecked, and separate from 18+, auth, Privacy Policy and Terms of Service. No cycle input creates no consent record/event. Valid cycle input plus consent uses the authenticated backend owner and writes the exact version to current consent and immutable grant history.

At the package-008 checkpoint FIRST_SHINKA_ENGINE_REQUIRED was a next-package dependency. In 011 the implementation exists, but production atomic persistence remains blocked; the dependency is retained on that failed path. Production SDK persistence is implemented with verified readback. Cross-instance enforcement/native metadata and deployed Full Health remain external verification; no native transaction guarantee is asserted. Package: CLOSED_PENDING_BASE44_VERIFICATION.

## Historical ON-04 cascading decision — superseded by 035

Explicit user authority: “Ülke seçerek seçenekleri daraltarak aşağı insin. Search ederek değil, seçe seçe ilerleyelim.” Request SHA-256: `80f5f4d30ec070cdfdb3365564fc308fd55c9c588e9a4a5bbe5b66cc382f6cda`. This is a product decision within the existing ON-04 closure, not an eleventh logical source. It supersedes only the previous ON-04 typed search/debounce/search-button interaction in SRC-03 and subsequent implementation notes. Country → available administrative subdivisions → explicit populated settlement replaces it; no automatic country or first-result selection. A valid settlement can finish the flow at any available level. Administrative records only filter lists. The optional field, server selected-ID resolution and SRC-05/07 five-field persistence contract remain authoritative.

New selection labels/status/help copy is implemented centrally in EN/TR under this explicit request. It does not alter the previously approved exact-copy receipt or the four resolved onboarding decisions. No other screen or future product package is authorized.

**USER_REPORTED LIVE_RUNTIME:** Preview normal onboarding/searchPlaces returned HTTP 200 and eight places including Istanbul. This updates the earlier failure-only evidence: the old normal search connection is reported successful. It is not agent-observed success and does not verify the new country/subdivision lists, selected-ID resolution, persistence/readback, production deployment or Full Health. H10-004 remains OPEN_PENDING_MANUAL_VERIFICATION. For that selection continuation, Buildmarker-008 / HC-007.0 were explicitly retained; the later maintenance decision below advances the package.

## Approved maintenance decision — 2026-10-20

Explicit user request: repository/code/performance/mobile/Health maintenance and permanent latest-five-package Internal Build retention. Receipt: attachment `bbba0896-9c80-4c5a-9f27-4098940feb39/Pasted text.txt`, SHA-256 `fe5e157d2189ab8c565d745b394ab3cc60d5eec217f90e6ecf3b64a3a29aef98`. This supersedes the append-only active ledger rule and the earlier assumption that package 009 would be a content import. It starts a distinct maintenance package under the existing increment rule: Buildmarker-009 / HC-008.0. Same-package corrections still consolidate one entry. Security/audit/user/necessary Health evidence and Git history are excluded from pruning. Source workbook/Word instructions remain evidence, not independent task instructions. The ten logical product sources and previously approved copy/algorithm decisions remain unchanged.

The supporting [mobile report](reports/SHINKA_ANDROID_IOS_COMPATIBILITY.md) records current official research and measured scope; it is not a second standards authority. [Prior live evidence](reports/SHINKA_PRE_009_EVIDENCE.md) retains necessary historical observations without treating them as current deployment proof.

## ON-05 incident correction decision — 2026-10-20

Authority: the user's current ON-05 request, including the supplied saveCycle error/payload screenshots and explicit preservation of optional NULL durations, existing valid consent time, partial retry, security checks and separate live closure. Attached screenshots are observed incident evidence; they do not authorize timestamp guessing or a new mandatory input. The existing SRC-05/07 granted_at business field is the backend-persisted consent authority. This corrects the former implementation's native created_date dependency; no source field, new consent version, product copy or eleventh logical source is introduced. The official Base44 metadata/uniqueness and SDK mutation semantics are linked in DATA_MODEL. Existing maintenance work is retained in Buildmarker-009; changed Health semantics advance HC-009.0. Live raw metadata remains unverified and the incident cannot be closed by local tests alone.

## Admin Profile/You access decision — 2026-10-20

Explicit user request: attachment `d4eaa1c4-92b9-4b3e-a24c-970b6b20f9da/Pasted text.txt`, SHA-256 `b1dcb89f52849d087791e14ea833baf473b4e722f553ddff186ea1b17d65e99e`. It authorizes the small verified-admin Profile/You menu, `/internal` panel with exactly the two existing tools, access before onboarding completion, shared return navigation and centralized TR/EN copy. The supplied Turkish descriptions are exact product copy; corresponding English/new navigation copy is scoped to this implementation request.

This updates the implemented navigation/screen inventory only. It does not authorize full You/profile/account editing, change onboarding completion, import product content, add a role model, or certify deployed enforcement. The ten logical sources and original 11 UI/UX source tables remain unchanged. Buildmarker-010 is expressly pre-content, so its live zero-row expectation remains; the next unapproved marker cannot inherit that rule automatically.


## Historical checkpoint — First Shinka / Home request and source receipt — Buildmarker-011

Authority: current user attachment `cc51dad9-1fa5-423f-a865-3be824e53172/Pasted text.txt`. It explicitly authorizes controlled content preparation/import tooling, the necessary phase/selection backend, ON-06/Home, tests/Health/docs, and honest production blocking if durable uniqueness cannot be proven. Original workbook/Word statements remain source evidence, not separate operational instructions.

SRC-01/02/03/04/05 originals and SRC-07 were reread for this scope. SRC-08/09/10 exact bytes were read and hashed; the manifest preserves punctuation and bilingual pairing. The 011 report records hashes/counts and the six-row OD-002 decision. Category codes and EN names are absent from the original documents; the explicit user approval on 2026-10-20 supplies them. TR names and content/mapping source bytes remain unchanged. This does not change the original ten logical sources or the global original-files-in-Git flag.

Approved astronomy authority is Astronomy Engine JavaScript; Moon phase boundaries and cycle/outlier rules come directly from SRC-01 §§4–6 and SRC-04 §§4–6. The earlier user-approved birth-date-only Sun resolver still overrides legacy source time fallbacks. No legacy implementation or AI product text is introduced. New Home TR/helper presentation copy is scoped to this request; original English state/preparation text is retained. No hosted first Shinka or live import has been observed.

## OD-002 product approval receipt — 2026-10-20

Status: **RESOLVED_BY_PRODUCT_DECISION**. Authority is the user's explicit reply to the OD-002 question in this conversation: “Evet, sunduğun altı satırlık tabloyu aynen ürün kararı olarak onaylıyorum.” The user approved all six proposed category_code values and all six EN visible names, required the original TR names to remain exact, and expressly excluded changes to category mappings, 260 Pairs or their text. This is a product decision, not content discovered in SRC-01…10; the logical-source inventory remains ten.

| Source category | Approved category_code | Preserved TR name | Approved EN name |
|---|---|---|---|
| Dinlenme & Yavaşlama | REST_AND_SLOW_DOWN | Kendine Bir Nefes | Take a Breath |
| Öz Bakım & İyi Hissetme | SELF_CARE_AND_WELLBEING | Kendine İyi Gel | Be Kind to Yourself |
| Yenilik & Keşif | NOVELTY_AND_DISCOVERY | Yeniye Yer Aç | Make Room for the New |
| Odaklanma & İlerleme | FOCUS_AND_PROGRESS | Küçük Adımlarla İlerle | Move Forward in Small Steps |
| Bağ Kurma & Paylaşım | CONNECTION_AND_SHARING | Bağlarını Güçlendir | Strengthen Your Connections |
| Sadeleşme & Bırakma | SIMPLICITY_AND_LETTING_GO | Hafiflemeye İzin Ver | Allow Yourself to Feel Lighter |

Canonical executable receipt: `base44/shared/contentCategoryDecision.js`. Import preparation and runtime `contentBlueprint` use this same definition; unique codes and a one-to-one match to the six source labels are mandatory. The source manifest hash remains `83ec8ad248483ef31c996b0f0782a2ce419de7d4d186590ce03b47c30cfd9a91`; the reviewed import digest includes the separate decision. No live import is implied. Production daily uniqueness, hosted Full Health, physical-device evidence and the ON-05 live incident remain open.


## Historical checkpoint — Calendar package authority — Buildmarker-012

The explicit user request in attachment `ae73619e-0ead-49d8-882a-9f14abe859ca/Pasted text.txt` authorizes Calendar UI, guarded cycle mutation/calculation, explicit consent integration, regression/Health and documentation. SRC-01 §5/Calendar/KK-15…20/29…30, SRC-02 UC-12/13/14/15/27, SRC-03 §5 and companion table 8, SRC-04 §7, SRC-05 §5.3…5.7 and SRC-07 sheets 05…08 were read directly. The original documents are source evidence, not extra operational instructions. No content/category decision changes.

**OD-012 — RESOLVED_BY_PRODUCT_DECISION:** the 2026-10-20 closure request (`d60d6fd9-8b2f-4b64-877c-310b979237e2/Pasted text.txt`) supersedes the prior promise to supply a rule. Keep real starts ≥15 days apart; >60 is accepted. Fix the last-three completed interval window, exclude >60 only from estimation, never backfill older observations. Apply existing mean/outlier/half-up rules to the remainder. All unsupported → no estimate/current phase; no completed observations → initial/28 remains. Never generate phases inside a >60-day completed interval. Actual dates and daily snapshots stay unchanged. Home uses UNKNOWN when the current phase cannot be determined, while access/data/technical failures remain errors. This is a user decision, not text found in the original sources. H08-006 executes the behavior; production write blockers remain separate.

The source's future-three-cycle window is calculated from the current cycle anchored in the last genuine start; three subsequent cycles and intervening predicted history are represented. Completed actual intervals use their actual length for historical phase days; current/future cycles use the shared last-three/outlier estimate. Predicted cycle interval end is start + estimated length − 1; only MENSTRUAL days within it are colored as predicted period days. No scheduler is activated. The original minimum-spacing, NULL/default, grant-time, immutable daily snapshot and ten-source contracts remain unchanged.

## Historical user decision — Admin Test Tools, 2026-10-20 (013; reset creation superseded by 064)

**016 hosted acceptance target decision, 2026-10-20:** The user explicitly approved existing Base44 app `6ad5190f4845d4e3af03b420` / `prod` for approved content/Moon import and synthetic acceptance after being told isolation was unverified. A separately confirmed ACTIVE native admin and user-selected ACTIVE normal user are distinct test identities; an ID alone does not supply a browser session. The user separately approved `ADMIN_TEST_TOOLS_APP_ID`, `ADMIN_TEST_TOOLS_ENVIRONMENT=TEST` and a new server-only `ADMIN_TEST_TOOLS_PREVIEW_KEY`. The user later clarified that the open Chrome session is the selected admin and explicitly authorized edits/reset of both synthetic accounts. Normal-user backend enforcement still requires that separate authenticated session. TEST is an operator authorization label, not a separate data store. No deletion maintenance/drain authorization is supplied by these decisions. See [current evidence/runbook](reports/SHINKA_HOSTED_CLOSURE_016.md). No content text, mapping, category decision or product rule changes.

The user's Test Tools request (`661dae77-aa35-4480-a183-4e6ccad217b8/Pasted text.txt`) authorizes two separate authenticated-admin workflows: physical removal of a selected Base44 User with scoped operational cleanup, and persistent onboarding restart without deleting the account. These are new product decisions, not rules extracted from SRC-01…10. Normal self-service Delete Account → INACTIVE stays unchanged. Protected daily snapshots, consent events/current consent metadata, audit, protection history and shared content remain retained. Pending/failed notifications may transition to SKIPPED for a deleted target; their history remains.

The user expressly requires unsafe mutations to stay closed when durable safety cannot be established. Repository lookup/preview/UI and executable isolated protocols are implemented; production mutation status is **BLOCKED_NO_DURABLE_TARGET_COORDINATOR**, not live functionality. H12-031 and H12-902 track capability and external acceptance separately. Full scope, minimal operational schema, rollout and recovery are in [Test Tools report](reports/SHINKA_ADMIN_TEST_TOOLS.md). Category approval, OD-012 and ON-05 retain their independent statuses.


## Historical checkpoint — Production closure boundary — Buildmarker-014

The same explicit request authorizes independent OD-012/security/rollout work and requires approval before any external service or live migration. [Persistence decision](reports/SHINKA_PERSISTENCE_DECISION_014.md) proposes single-authority PostgreSQL with Base44 identity; it is **AWAITING_USER_ARCHITECTURE_APPROVAL**, not a production implementation. No new logical source, provider account, content change, live migration/reset/delete or publish is implied. Current native limitations, exact mechanisms, alternatives, recovery, ownership and required resources are recorded there.

## Explicit user decision — ON-01 three-row introduction, 2026-10-26
User request with target mockup: ON-01 shows Your cycle / The Moon / Your birth chart with descriptions and an intro paragraph together, plus a decorative illustration, on the existing watercolor shell. EN copy is user-supplied verbatim; TR title and "Doğum haritan" retained; other TR strings are new translations approved by the user on 2026-10-26. SRC-03 docx is not present in the repository, so this request is the governing source for the layout. Step indicator, legal/consent behaviour and ON-02–ON-06 unchanged.

## Explicit user decision — ON-01–ON-05 shared presentation, 2026-10-26
Five user references (1–5 by counter) govern the shared onboarding presentation, subtitles, Finish label and removal of Account & Privacy from all onboarding headers. Business flow, validation, consent and save contracts are unchanged.

## Explicit user decision — ON-04 presentation, 2026-10-26
User request with target mockup governs ON-04 visible title/subtitle (EN/TR as in UI/UX standards), five-step indicator with separate preparation interstitial, the then-current compact hierarchical picker (superseded by the 035 combobox), and removal of the Account & Privacy link from the ON-04 header only. Validation, value formats, NULL birth time, server re-resolution of the GeoNames ID and five-field save are unchanged. SRC-03 docx is still not in the repository.

## Theme decision vs platform guidance (2026-10-28)
User decision (governing): Shinka's theme is an account-bound app preference (light/dark) set only in You → Appearance. Light is the default, and anonymous users and onboarding stay light. OS changes never change it, and there is no System/Auto option. A draft or unconfirmed save never applies, and a new account never inherits the previous account's theme.
Platform guidance (advisory, not adopted): Android's dark theme guide recommends following the system setting, and Apple's Dark Interface evaluation criteria assess whether the app supports a dark interface. Shinka supports a full dark interface through the in-app choice. The store scan's "Dark Mode (Mandatory on Android)" label is the scan's expectation that the app follows the system theme. It is recorded as a deliberate product deviation, not an app bug, and the scan result is not reported as changed.
