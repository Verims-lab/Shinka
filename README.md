# Shinka

**Buildmarker-159 / HC-153.0** · [Calendar recovery, functional Health and release evidence](docs/shinka/reports/SHINKA_CALENDAR_FUNCTIONAL_159.md) · [Generated package history](docs/shinka/SHINKA_BUILD_HISTORY.md)

Shinka uses Base44 for identity, roles and product data. The browser invokes guarded backend functions. The repository contains 16 domain schemas, eight operational schemas, the native User definition and 14 function entries. It needs no SQL setup or second login.

This package keeps all 25 definitions from 158, including the optional `UserCalendarAction.recovery_started` boolean. No backfill or data reset is required. Follow the [current handoff](docs/shinka/SHINKA_BASE44_CONTINUATION.md#current-handoff). Preview and Published can share records. Never infer isolation from the Git branch.

The ordinary Health gate does not certify real writes. For the separate hosted run, follow the [functional Health setup](docs/shinka/SHINKA_RELEASE_HEALTH_CHECK.md#hosted-functional-health) and use `node scripts/runFunctionalHealth.mjs`. The operator starts it in Health Center with a separate dedicated test login.

## Current behavior

- Welcome requires both declarations and the current policy before Apple or Google. The provider return, authenticated Terms acceptance, and optional health consent have separate checks.
- After verified progress, a new user can enter a name, complete the profile and choose whether to supply cycle data. Temporary Home is limited to transient access or uncertain assignment. Permanent content and schema failures stop preparation with the existing localized empty state. Only a verified daily assignment establishes durable completion. A fresh entry can finish an interrupted binding on the same row. Status reads never assign it.
- Calendar confirms the original start-date change by independent readback. If the period already matches a pending intent, a separate guarded request can finish that receipt without repeating the change. Pattern reads assigned categories and Moon intervals. Profile manages language and appearance. The withdrawal shortcut opens a confirmation. Notifications are hidden, push is disabled and new administrator resets are retired.
- [Source and decisions](docs/shinka/SHINKA_SOURCE_OF_TRUTH.md) · [Business flow](docs/shinka/SHINKA_BUSINESS_FLOW.md) · [UX](docs/shinka/SHINKA_UI_UX_STANDARDS.md) · [Architecture](docs/shinka/SHINKA_TECHNICAL_ARCHITECTURE.md) · [Data](docs/shinka/SHINKA_DATA_MODEL.md) · [Content](docs/shinka/SHINKA_CONTENT_MODEL.md)
- [Development rules](docs/shinka/SHINKA_DEVELOPMENT_RULES.md) · [Code standards](docs/shinka/SHINKA_CODE_STANDARDS.md) · [Development notes](docs/shinka/SHINKA_DEVELOPMENT_NOTES.md) · [Security](docs/shinka/SHINKA_SECURITY_PRIVACY.md) · [Release Health](docs/shinka/SHINKA_RELEASE_HEALTH_CHECK.md)

The [delivery archive](docs/shinka/reports/) preserves package evidence, failures and unrun checks. Earlier setup, counts and one-time permissions apply only to their recorded builds. This package uses `Test` by explicit instruction.

## Prerequisites

1. Clone the repository using the project's Git URL.
2. Navigate to the project directory.
3. Use npm 11.21.3 as recorded in `packageManager`. Run `node scripts/verifyReleaseAge.mjs` and install the locked dependencies with `npm ci`.
4. Use `npx base44@latest` or the optional globally installed Base44 CLI.
5. Install [Deno](https://docs.deno.com/runtime/getting_started/installation/) — the local Base44 backend runs on it.

Run `base44 --help` (or see the [CLI reference](https://docs.base44.com/developers/references/cli/commands/introduction)) for the full command surface.

## Run Locally

Three commands, from the project root:

```bash
base44 login   # one-time per machine
base44 link    # one-time per clone
base44 dev     # local backend + frontend together
```

Open the frontend URL that `base44 dev` prints (typically `http://localhost:5173`).

Notes:

- **Every fresh clone needs `base44 link`.** It writes `base44/.app.jsonc` (the app-id pointer), which is deliberately gitignored. Your app id is in the Builder URL (`app.base44.com/apps/<id>/...`); `base44 link --help` shows the non-interactive flags.
- **`base44 dev` runs the frontend for you** (via `site.serveCommand` in this repo's `base44/config.jsonc`) — do not start a second Vite alongside it. `npm run dev` is frontend-only and requires the existing hosted-backend configuration; it does not start a local backend or create isolated data.
- **The app must be published at least once for the UI to load under `base44 dev`.** The frontend boots by fetching app settings from the hosted app; before the first publish that fails and every page redirects to login. The local API works regardless.
- Entities, functions, and auth run locally — entity data is **in-memory only**, wiped when `base44 dev` restarts. Everything else (Core integrations, OAuth login) is forwarded to your deployed app. Full breakdown: [Local development overview](https://docs.base44.com/developers/backend/overview/local-dev/local-development-overview).

## Hosted backend and publication

`npm run dev` starts the frontend only. Both a hosted backend configuration and `base44 dev --remote` can affect shared production data. Never commit `.env.local` or app credentials. Use the isolated Foundation harness for synthetic checks.

Git delivery ends at the selected branch. The owner handles main integration, matching Base44 schema and function sync, dashboard publication, live Full Health and Security Scan. See [continuation](docs/shinka/SHINKA_BASE44_CONTINUATION.md) before a release. A Git push alone supplies no deployment evidence.

## Docs & Support

GitHub integration: [https://docs.base44.com/developers/app-code/local-development/github](https://docs.base44.com/developers/app-code/local-development/github)

Local development: [https://docs.base44.com/developers/backend/overview/local-dev/local-development-overview](https://docs.base44.com/developers/backend/overview/local-dev/local-development-overview)

Support: [https://app.base44.com/support](https://app.base44.com/support)

## Foundation regression (no Base44 deployment required)

```bash
npm ci
npx playwright install chromium webkit # one-time browser setup per machine/CI image
npm ls --depth=0
npm ls --all
npm audit --json
npm run security:deps
npm run health:repo
npm run typecheck
npm run test:foundation
FOUNDATION_BROWSER=webkit npm run test:foundation
node scripts/recordBuild.mjs --check
node scripts/measureMaintenance.mjs /tmp/shinka-measure
npm run lint
npm run build
```

The CLI executes the comprehensive `src/foundation/tests` definitions; Health Center runs the declared in-app subset in a temporary local Chromium or WebKit harness. It renders real pages for DOM probes and substitutes only backend access with synthetic fixtures; it never contacts live Base44. Any failed test, Health evidence check or browser exception returns a non-zero exit code. Node must permit a loopback listener and the selected browser execution. Standard Playwright browser-cache configuration is supported.

The full Chromium Foundation run measures Cycle with the SDK version pinned by the backend. On a fresh machine, prime the npm cache once with `npm cache add https://registry.npmjs.org/@base44/sdk/-/sdk-0.8.54.tgz`, or set `CYCLE_SDK_ROOT` to an extracted copy. The measurement runs offline. [Cycle SDK setup and scope](docs/shinka/reports/onboarding-cycle-finish-122/README.md).

The full run includes the real App with synthetic SDK responses, canonical Foundation IDs and the local Health report flow. Set `FOUNDATION_AUDIT_DIR` to a different absolute output directory per engine to retain the case-to-assertion inventory. Focused runs such as `FOUNDATION_AUTH_FIRST_ONLY=1 npm run test:foundation` have narrower coverage. Playwright viewports and text scaling do not establish physical-device behavior.

Additional local checks for this scope

```bash
node scripts/verifyReleaseAge.mjs
node scripts/verifySessionStability.mjs
node scripts/verifyAdmissionReuse.mjs
node scripts/verifyGeoNamesQuotaSdk.mjs
node scripts/verifyCalendarGrantRegressions.mjs
node scripts/verifySchemaExport.mjs --local
node scripts/measureStartupReads.mjs
node scripts/measurePatternRefresh.mjs
node scripts/measureDailyReferences.mjs
node scripts/measureNotifications.mjs /tmp/shinka-notifications
node scripts/measureOnboardingJourney.mjs --with-calendar
node scripts/measureOnboardingJourney.mjs --with-calendar --trace-costs --access-flows
node scripts/measureOnboardingJourney.mjs --recover-daily
node scripts/measureOnboardingJourney.mjs --reopen-daily
ONBOARDING_JOURNEY_HEALTH=1 node scripts/measureOnboardingJourney.mjs
node scripts/measureTransitions.mjs /tmp/shinka-transitions
node scripts/measureCoreData.mjs
node scripts/measureTestDeletion.mjs
```

`security:deps` includes development dependencies and fails on High/Critical or registry errors. Keep the lockfile and release-age controls intact. npm 11.12.1 ignores the scope exclusion. The local resolver fixture verifies both the seven-day window and the narrow `@base44/*` exemption. Check lock deltas separately. The GeoNames transport script uses the installed frontend SDK by default. To include the pinned backends, also pass the unpacked SDK directories for 0.8.54 and 0.8.57 as positional arguments to `node scripts/verifyGeoNamesQuotaSdk.mjs`. These are offline checks.

The build uses Tailwind 4 through Vite with `src/index.css` and `src/styles/theme.css`. Production byte budgets and synthetic route measurements are independent of hosted latency.

Internal Build displays the five latest unique packages. Update it with `node scripts/recordBuild.mjs /absolute/package.json` under the development rules. The generated ledger leaves Git, Health, audit and product records intact.
