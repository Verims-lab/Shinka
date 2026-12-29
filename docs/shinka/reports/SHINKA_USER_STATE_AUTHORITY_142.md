# Buildmarker-142 — User-state authority assessment

Status: BLOCKED, assessment and acceptance gate only. No central entity, migration, policy, user-state authority or production code was implemented. Do not treat this marker as a migrated deployment. Existing operational tables and histories stay authoritative.

| State | Current authority / observation | Migration boundary |
| --- | --- | --- |
| Account | Native User plus active UserProfile; lifecycle gates | Never infer active from missing or duplicated profile. |
| Account deletion | UserPrivacyRequest and AdminTestOperation lifecycle | Preserve deletion tombstones and pending native removal; don't reopen an account. |
| Terms | UserTermsAcceptance append-only current configured version | Preserve exact version, accepted_at and legal events; missing evidence remains unknown. |
| Health consent | UserHealthConsent and UserHealthConsentEvent | Validate current grant version/timestamp and event; missing or withdrawn is never GRANTED. |
| Health deletion | UserPrivacyRequest and HealthDataDeletionJob | Pending, ambiguous or incomplete deletion fails closed. |
| Onboarding | Server resolver uses profile, preferences, owner-verified health and daily data | skipCycle is ephemeral and has no persisted skip flag. Missing health is not proof of skipping or completion. |

Technical barrier: official Base44 Entity Schemas documentation states unique constraints are unavailable, concurrent natural-key upserts can duplicate, and multi-record calls are not transactions. It now documents an atomic conditional update for an already known single plain ID; that does not solve unique owner bootstrap or atomic commit of a state record with separate historical event records. Existing source explicitly marks its transactional adapter unimplemented. An uncoordinated shadow row would be stale and could authorize after withdrawal or deletion. No provider-wide impossibility is claimed: a viable design can use a proven single-ID transition protocol with fail-closed intermediate states, an audited reconciliation scheme and a separately verified bootstrap/cutover. https://docs.base44.com/developers/backend/resources/entities/entity-schemas#concurrent-updates

Before activation: determine a single per-owner row and durable revision under proven uniqueness/bootstrap; define authority and unknown states including legal-policy version, grant evidence and deletion precedence; ensure every reader/writer and old deployed version uses/fences the same authority; preserve history, legal timestamps and all protected records; dry-run full owner-scoped migration without guessing absent states; isolate mismatches, prevent stale writes and verify per-owner parity, interruption recovery, race tests and rollback. Any later production read, migration, deploy or publication requires separate authorization. The previously superseded external SQL decision is not reactivated.

Measurement: the current Buildmarker-141 synthetic onboarding fixture, with no health data and no provider/network, executed 11 function calls, 167 entity reads/counts and 26 auth calls. No authority was changed, so after remains 167/26 for the same run; this is not a per-minute quota or real SDK/network measurement. Existing C18/OA05 and CG02/CG04/CG10 passed in Chromium and WebKit using isolated synthetic data; actual migration, hosted single-ID concurrency and live security acceptance remain NOT_RUN. H12-903 tracks the unresolved acceptance boundary.
