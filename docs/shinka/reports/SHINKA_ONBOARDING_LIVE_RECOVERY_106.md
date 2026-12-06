# SHINKA — Onboarding and First Shinka recovery · 106

**Package** Buildmarker-106 / HC-105.0

**Date** 6 December 2026

## Reproduced causes

The December 6 manual observations are the incident evidence. They did not include the original network statuses, request IDs or provider logs. This report identifies defects reproduced from the Buildmarker-105 source with isolated SDK data. It does not infer which transport or entity failed in the hosted attempt.

| Observation | Reproduced source behavior |
| --- | --- |
| Finish reports a failed save | A 429 before writes and a 429 during period readback both became HTTP 500 `ONBOARDING_OPERATION_FAILED`. The 15-second browser deadline also collapsed into the generic error and did not cancel the SDK request. An interrupted physical event write lost its 503/cooldown evidence. |
| Profile and Calendar show stored data after an error | Profile and preferences were committed in previous actions. Cycle persistence appends the grant, corresponding event, optional settings and period before final verification. The readback fault reproduced all four stored rows and a later admitted preparation route. A separate event fault left only consent and correctly stayed at step 5. |
| Unexpected Welcome after the failed step | Save failure does not directly request sign-in. A successfully returned but malformed application-session envelope was classified as invalid, sealing the scope and rendering the anonymous path. The reproduced session defect is separate from a genuine 401/403 and does not prove that the hosted session had that envelope. |
| First Shinka does not load | A verified cycle still reproduced `CONTENT_NOT_READY` at `DAILY_SELECTION`. First Shinka previously inherited today's passive retry behavior, even though today's request may assign a record. The SDK wrapper also discarded known error codes from the SDK's direct data shape. A real missing consent event can block generation separately. The exact hosted dependency or transport remains unverified. |

## Changes

- Preserve the active, authenticated owner's matching date, first grant and grant event. An admitted hydrate can compare the immutable cycle choice with stored rows, including the exact optional settings. The status distinguishes missing proof, partial storage, a differing choice and verified completion. Verification performs no writes.
- Keep the original save ID and input while unresolved. Read after the server cooldown, and read once more if the original invocation settles after the 15-second browser deadline. A later explicit Finish must obtain a fresh partial or missing projection before retrying a request that returned a sanitized application response. If a physical write itself was unconfirmed, its exact row must also be visible before continuing. The existing adapter reuses its durable grant and keyed writes. A lost transport reply alone supplies no retry authority. Resuming an old account after reload always starts from the server's admitted progress.
- Separate a malformed session response from proven invalidity. Seal health and admin scopes on the malformed response and route to the existing session retry surface. A genuine 401 or access refusal still closes access.
- Check a possibly committed First Shinka assignment with hydrate. Keep the preparation surface for an independent dependency error and use the existing Retry action after any cooldown. A confirmed missing consent event can return to the verified cycle step. Neither a timeout nor a failed focus refresh creates another assignment request automatically.
- Trace sanitized cycles and daily requests with stage, status, duration and a correlation ID. Preserve exact owner/Terms/lifecycle/privacy/withdrawal/deletion checks, the native grant and event semantics, the Calendar P1/P3 packages and all existing data models.

## Execution

AydanTest fast-forwarded to main's 105 merge at `736bb6e`. Buildmarker-104 and 105 are in its history. Calendar sources, entity schemas and protected design were retained.

| Local check | Actual result |
| --- | --- |
| Chromium canonical Foundation | 876/876 PASS, no page errors |
| Chromium in-app Health | 149 PASS, 13 BLOCKED awaiting hosted evidence, 26 separate catalog checks. H06-006, H07-007, H07-011, H09-001 and H09-003 PASS. |
| Chromium real-App browser cases | 36 auth-first, return and reload cases plus 6 onboarding closure cases PASS |
| Windows WebKit Foundation | 37/37 focused cases PASS, including lifecycle, explicit 401 redirect, complete and partial cycle outcomes and the daily SDK boundary |
| Repository gates | Build, typecheck, lint, Repo Health and generated history PASS. The build uses local configuration and is not a hosted artifact. |
| Prior package safeguards | Calendar P1 measurement PASS at 18 / 129 / 110 reads for first open / first save / partial continuation. P3 CU17 PASS in each engine. Session stability script PASS. |

The isolated runs verify first-period creation, readback after 429, 503 after partial consent, deadline and late response, exact matches and changed inputs, and one grant event and period when retry is safe. OV11 exercises an unacknowledged physical grant for which even explicit Finish only reads until the grant is verified. The first broad runs exposed fixtures that expected a 500 transport wrapper, raw error text or a successful null response for an anonymous session. They now assert the intended transport status, plain visible copy and the real 401 protocol. The final gates passed. Broad Windows WebKit Health and the existing Windows keyboard follow-up were not rerun.

## Hosted acceptance

The previous grant/event/period insert sequence is not a cross-worker transaction. The supported SDK keyed write and existing worker gate preserve the measured same-intent recovery path. Unreturned or conflicting writes remain fenced until verified. A hosted outage, missing content/Moon data or a different deployment cannot be diagnosed from a generic UI error. When the owner publishes the paired frontend and backend, correlate sanitized onboarding/daily/session request IDs with the first failing stage and check the saved state read-only. Use a separately authorized controlled test account for any future mutating acceptance. No publication or live data operation is included in this delivery.
