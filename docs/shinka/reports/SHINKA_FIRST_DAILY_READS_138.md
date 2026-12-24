# Buildmarker-138 — First Shinka admission reads

Local fixture only; no production data. Compared with the same 137 synthetic new-user, no-health-consent scenario, first daily creation changes entity reads 59 → 55, auth calls 9 → 8, and keeps one daily write. A duplicated preflight authentication is removed only for the exact guarded native client. The same mutation checks run before and after physical creation; the write-start callback runs immediately before the physical SDK call. Other clients retain their original preflight.

The lifecycle reads numbered 1–2, 3–4 and 13–14 have current Terms verification between them and are not merged. This task removes no additional read. No change to content selection.

Targeted Chromium 15/15 passed including NA138, NA01, NA02, NA03, NA05, NA07, NA15, NA20–NA24 and DM31–DM33. Earlier targeted WebKit 9/9 passed, including NA138 and DM31–DM33. Typecheck, lint, build and Repo Health passed on the code before metadata updates. Full Foundation is incomplete: measureCycleFinish fails on Windows Node 26 with ERR_UNSUPPORTED_ESM_URL_SCHEME. Hosted and physical-device verification NOT_RUN.

NA03 demonstrates existing independent concurrent clients can create multiple immutable candidates: the implementation reconciles them but does not enforce atomic uniqueness. No general cross-client no-duplicate guarantee is claimed. A previously ambiguous write is rechecked read-only by the existing per-client flow; cross-client races remain open.

After explicit user approval, Buildmarker-138 was added to the existing approved content-validation list without changing the checks or content. Repo Health passed; targeted Chromium 16/16 and WebKit 5/5 passed, including DM23, 429 and lost-response cases. Lint and typecheck passed. The full Foundation Windows path error remains open.
