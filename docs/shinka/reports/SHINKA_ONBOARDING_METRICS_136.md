> Superseded for current mobile use by [console-free Buildmarker-137](SHINKA_ONBOARDING_PHONE_METRICS_137.md). This historical 136 procedure remains for its original build only.

# Temporary onboarding measurement — Buildmarker-136

This is a temporary, opt-in, request-scoped counter. It records the four onboarding-related functions only: `termsAcceptance`, `applicationSession`, `onboarding`, and `dailyMessage`. The event is `SHINKA_ONBOARDING_METRICS`. The backend only emits when both the test-tab header is present and the server setting `SHINKA_ONBOARDING_METRICS` is a valid UTC expiry no more than one hour ahead. Missing, invalid, inaccessible or expired settings disable the counter. No identifiers, correlation tokens, query arguments, response bodies, entered values or error payloads are recorded. Do not collect or share raw Base44 logs; the summarizer prints only allowlisted aggregates.

## Owner-operated real test

1. Separately arrange the normal sync/publication of this matching frontend and backend build; this task does not publish. Confirm the setting applies to the intended environment. The CLI and platform do not prove that custom headers will reach the functions or that CORS permits them; if the test tab cannot call the app or no metric entries appear, stop and disable the setting. Do not treat no entries as zero calls.
2. For a maximum 30-minute window, use Base44's authorized settings for the intended environment to set `SHINKA_ONBOARDING_METRICS` to a UTC expiry in ISO 8601 form. On PowerShell, with CLI already logged in and the correct project selected, the following calculates the expiry; it changes a Base44 setting and must be performed only by the owner:

```powershell
$expires = (Get-Date).ToUniversalTime().AddMinutes(30).ToString('yyyy-MM-ddTHH:mm:ssZ')
npx base44 --app-id 6ad5190f4845d4e3af03b420 secrets set "SHINKA_ONBOARDING_METRICS=$expires"
```

3. In one browser tab on the Shinka origin, open DevTools Console, enter the following and press Enter. The reload is required because the SDK reads the flag when it is created. Use a new test account only under the owner's explicit authority; its onboarding performs real writes. Never share entered information or raw Network payloads.

```js
sessionStorage.setItem('shinka-onboarding-metrics', '1'); location.reload();
```

4. Complete onboarding in that same tab. For a single selectable cohort, enable measurement in only that tab during the window. The provider OAuth and platform requests are outside the four instrumented functions. Other opt-in tabs in the same window cannot be distinguished: no identifier is logged. Do not make personal inferences from timestamps.
5. From this repository and authenticated CLI, pipe production logs directly to the allowlisted summary; do not redirect the raw stream to a file. Adjust the time window and environment to the actual test:

```powershell
npx base44 --app-id 6ad5190f4845d4e3af03b420 --json logs --env prod --since 30m --limit 500 | node scripts/summarizeOnboardingMetrics.mjs
```

`groups` shows function/action, invocation count, SDK entity read attempts, and `auth.me` calls; `entityReads` totals the allowed entity names. Policy/staging/terms/session correspond to 2/5, onboarding `hydrate`/`initialize` to entry, `saveProfile` to profile, `saveCycle` or `skipCycle` to 5/5, and daily `today`/`existing` to preparation. Name entry and 1/5 are client-side. First SDK 429 is reported with safe entity/method and, where the response exposes it, sanitized stage. A platform 429 before function execution cannot be counted by backend code. Ordering is by log time and does not prove causal order for overlapping requests. Server retries, provider/platform requests, background work after response, sampled logs or more than 500 rows may make totals incomplete. `NO_MATCH_NOT_PROOF_OF_ZERO` explicitly means measurement did not verify coverage.
6. Immediately turn off the server setting or let the expiry pass, then in the same tab run `sessionStorage.removeItem('shinka-onboarding-metrics'); location.reload();`. Recheck that later log lines contain no new metric event. The setting is an enable switch, not an authentication or authorization mechanism.

## Local validation and limits

`node --test src/foundation/tests/onboardingMetrics.test.mjs src/foundation/tests/onboardingMetricsSummary.test.mjs` covers dual opt-in, expiry, allowlists, no data leakage, correct 429, concurrent isolation and unchanged response/error behavior. ``$env:ONBOARDING_METRICS_FIXTURE='1'; node scripts/measureOnboardingJourney.mjs`` exercises 11 actual function entry invocations over synthetic in-memory SDK calls and compares counters against the independent fixture. Without opt-in it must retain Buildmarker-135's synthetic counts. These do not prove physical SDK HTTP totals, a published build, real OAuth, real-device behavior, header transport, CORS, platform log retention or absence of platform-side metadata; those require separate owner-controlled acceptance.

Final local validation: 13 Node privacy/expiry/error tests passed; Chromium 13/13 and WebKit 13/13 targeted onboarding/daily cases passed. Opt-in and opt-out synthetic entry runs matched the Buildmarker-135 baseline (11 invocations, 171 emulated entity reads, 27 auth calls). Typecheck, lint, build and Repo Health passed. Initial entry-fixture failures were corrected by loading the new metrics module and preserving the actual native-client security checks; they are not represented as successful runs. No production publish, setting change, live user or device test was performed.
