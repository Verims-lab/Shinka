# Console-free Android onboarding measurement — Buildmarker-137

This design is locally feasible: the operator creates one random 128-bit measurement code and a 25-minute UTC window without network access. One Base44 secret contains the issue time, expiry and code. The phone opens the matching HTTPS link. Its URL fragment is not sent in HTTP requests and the app immediately removes that fragment from the visible URL; the code is kept in that tab's sessionStorage and sent as the existing diagnostic header. The server logs only allowlisted aggregate counters, not the code, account, inputs, receipt, request identifier or response data. The code is a measurement selector, not an authentication credential and does not change authorization.

Server activation requires a matching 32-hex code, a valid issued/expiry pair, current time within the window, and an interval no longer than 30 minutes. Missing, mismatched, malformed, future or expired settings fail closed. The local generator creates a 25-minute interval. The server ceases collecting at expiry even if a phone tab remains open. Device clock and server clock differences can prevent opt-in; a missing event does not prove zero traffic.

## Owner-operated test

1. Use the owner's normal process to ensure the test environment has matching Buildmarker-137 frontend and backend. This work does not publish, change a live setting or create a user. Custom-header forwarding, CORS, actual OAuth tab behavior and physical Android operation are not yet proven. Stop if the app fails or the preflight event is missing.
2. Immediately before testing, on the computer with this repository and Node installed, run the command below with the **root HTTPS app address** (no query, fragment, account URL or personal value):

```powershell
node scripts/prepareOnboardingMetrics.mjs https://YOUR-APP-ADDRESS/
```

The command is entirely local. Its output contains `settingName`, `settingValue`, `testLink`, `logStartUtc` and `expiresUtc`. Do not share the random code, setting value, generated link or raw logs publicly. It does not access Base44. Start over if the window expires before testing.
3. In Base44 for the intended test environment, add/update the single secret named `SHINKA_ONBOARDING_METRICS` with the exact `settingValue` from step 2. It contains only generated times and a random measurement code, not account details. This setting may be shared across branches; confirm the intended environment before changing it. It expires automatically, and the operator may delete it sooner.
4. Open `testLink` **once** in Chrome on the Android phone; do not use a second tab, installed application, another browser or an in-app message viewer. No USB connection or phone console is required. Opening the matching link activates the tab and removes the fragment from the displayed URL. Stay in the same tab during OAuth and the entire new-user onboarding journey.
5. Before registering the test user, go to onboarding 2/5. In Base44 Monitoring, check for a new `SHINKA_ONBOARDING_METRICS` event with version 2, function `termsAcceptance` and action `policy`. If it is absent, wait briefly and stop; it can mean stale public policy cache, expired setting, an unpublished/mismatched build, dropped header, log sampling or a platform restriction. A missing event is not proof of zero calls. Never share raw logs or entered values.
6. Complete exactly one test journey in the same tab. Afterward, use `logStartUtc` to set the lower bound in the Base44 CLI and pipe logs directly to the allowlisted summarizer, without saving raw logs:

```powershell
npx base44 --app-id 6ad5190f4845d4e3af03b420 --json logs --env prod --since LOG-START-UTC --limit 500 | node scripts/summarizeOnboardingMetrics.mjs
```

Replace `LOG-START-UTC` with the generated value and select the correct environment. By default the summary reads only version-2 metric events. It outputs function/action groups, SDK read attempts, auth calls and the first observed 429 entity/method and safe stage when available. Legacy version-1 logs are excluded unless `--legacy` is explicitly supplied. `NO_MATCH_NOT_PROOF_OF_ZERO` means no measurement coverage was established. The first 429 is ordered by log time and can be ambiguous for overlapping requests; platform rejections before function execution, dropped headers, background work and log sampling remain outside the counts.
7. Close the test tab when finished. Delete the secret sooner if desired; otherwise collection stops at the generated expiry. Reopen the normal app separately without the test fragment.

## Isolation and privacy limits

An unrelated user's normal app does not send the random code and is excluded. Two people or tabs using the same generated link, or two accounts used sequentially in the same test tab, can both be counted; the code is not a single-use lock. Version 2 excludes old Buildmarker-136 events, and an exact start-time filter reduces earlier-run overlap, but already in-flight calls and overlapping tests can still mix: do one test at a time. SessionStorage may be copied into a newly opened tab by browser behavior, and OAuth may move to another tab. Without logging a journey identifier or using a separate server-side session store, exact per-journey attribution cannot be guaranteed. No such store or account mapping is added.

Application events do not contain the measurement code or user-entered values; Base44, browser, network or operating-system infrastructure may retain metadata outside the application's control. A URL fragment is not part of an HTTP request, but the code is transmitted in the diagnostic request header, so do not publish it or raw network logs. Header support and the whole real-device path require separate owner-controlled verification.

## Verification

Run `node --test src/foundation/tests/onboardingMetrics.test.mjs src/foundation/tests/onboardingMetricsSummary.test.mjs src/foundation/tests/onboardingMetricsOptIn.test.mjs`, `node scripts/testOnboardingMetricsBrowser.mjs`, and `$env:ONBOARDING_METRICS_FIXTURE='1'; node scripts/measureOnboardingJourney.mjs`. Synthetic tests are not proof of Base44 or Android success.
Local validation: Node privacy, expiry, isolation and generator checks passed 18/18; the client-module browser harness with mocked SDK and app parameters passed on Chromium and WebKit; targeted onboarding/health/daily regressions passed 13/13 in each engine; lint, typecheck, build and repository Health passed. The opted-in and opted-out synthetic 11-call journeys matched the Buildmarker-135 fixture counts. The first local summary test failed because its old fixture still used version 1; the fixture was corrected to the version-2 contract, and a separate legacy-version test was added. No Base44 setting, publication, live user or Android device was touched.
