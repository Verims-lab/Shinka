# AGENTS.md

## Project Context

This is a Base44 app repository. Treat it as user-owned application code, keep changes focused on the user's request, and preserve existing project conventions.

Start with `README.md` for local setup, environment variables, and publish workflow.

## Working Branch

All development must use the existing `AydanTest` branch. Do not create a replacement branch. Before work, fetch `main` and `AydanTest`, inspect local changes and ancestry, and safely integrate any missing `main` commits while staying on `AydanTest`; preserve all branch history and uncommitted work. Never develop on, commit/push to, or merge into `main`, and never force-push. Complete the authorized implementation, applicable checks and documentation before committing and delivering to `origin/AydanTest`; verify fetched local/remote equality and a clean tree. Publication and live data operations require their own user authorization. See the 076 delivery contract in `docs/shinka/reports/SHINKA_UNIFIED_AUTHENTICATION_076.md` for the current provider flow and retained legal-admission release prerequisites.

## Automatic task scope

Choose the mode automatically from the highest risk of the requested effects. Reassess as dependencies become clear and escalate when needed. No mode selection prompt is required. A time estimate never overrides correctness.

- **Quick (Hızlı)** applies only to isolated presentation changes (color, font, spacing, alignment), ordinary copy and documentation with no behavior or sensitive meaning change. Read only relevant files and document sections. Avoid unrelated analysis and refactoring. Run focused checks only. For UI changes verify the affected layout, including small screens and affected languages. For documentation alone verify the diff and consistency. Defer full regression and HealthCheck to the next batch check before release. Skip unrelated documentation and version churn. Report in Turkish in at most five lines including commit, checks, deferred checks and risks.
- **Standard (Standart)** covers ordinary features, behavior fixes and performance changes outside critical flows. Check affected paths and adjacent regressions, run applicable package scripts and update affected documentation and HealthCheck coverage. Expand testing for shared dependencies.
- **Critical (Kritik)** covers onboarding persistence, authentication, authorization, owner isolation, health data, consent, legal wording, privacy, deletion, data integrity and release checks. Include targeted regressions, full Foundation, lint, typecheck, build, repository health and applicable security checks. Maintain HealthCheck, build markers and documentation per project requirements. Preserve release gates including two isolated users for live RLS/FLS verification. Report unavailable checks explicitly.

All modes retain the Working Branch rules, security safeguards and existing release requirements. Sync only by fast-forward. If histories diverge, preserve both and report the conflict. Never bypass a required check or claim deferred verification passed. Keep Turkish delivery reports concise.

## Base44 References

- CLI overview: https://docs.base44.com/developers/references/cli/get-started/overview.md
- Agent skills: https://docs.base44.com/developers/backend/overview/skills.md

If your agent supports Agent Skills, install or update Base44 skills before Base44-specific work:

```bash
npx skills add base44/skills
```

## Key Files

- `src/`: frontend application source.
- `src/api/base44Client.js`: frontend Base44 SDK client.
- `vite.config.js`: Vite config and Base44 Vite plugin setup.
- `.env.local`: local-only environment values; never commit secrets.

## Working Notes

- Use `base44 dev` as the default local development command when you need the local Base44 backend. It can run the backend and frontend together.
- When docs or code mention the frontend being started automatically, that usually means the Base44 project config includes `site.serveCommand`, for example `"serveCommand": "npm run dev"` in `base44/config.jsonc`.
- Use `npm run dev` only for frontend-only work against the hosted Base44 backend.
- Prefer the existing Base44 CLI workflow over adding new npm scripts for Base44-specific tasks.
- Reuse the existing SDK client and Vite plugin patterns before adding new Base44 integration paths.
- Run the relevant checks from `package.json` before finishing code changes.
