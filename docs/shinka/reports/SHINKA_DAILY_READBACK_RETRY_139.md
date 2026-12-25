# Buildmarker-139 — Bounded daily readback retry

A 429 or transient 503 in final daily confirmation may receive one read-only retry, subject to a minimum one-second wait, a maximum two-second provider hint, and a twelve-second request budget. The longer of server hints is preserved; larger hints and expired budgets return the original error. No daily assignment is repeated. On retry, authority and durable winning daily row are reread, then the final guard runs again.

NA139 covers 429, 503, long hints, request deadline, exhausted retry, logout, deletion privacy, Terms loss, onboarding reset, consent withdrawal, competing and missing rows. Existing NA03 shows independent concurrent clients can produce duplicate candidates; this change does not establish atomic uniqueness. Synthetic local tests only; hosted, device and Base44 publication are NOT_RUN.

Targeted Chromium 16/16 and WebKit 6/6 passed; lint, typecheck, build and Repo Health passed before marker update. An initial typecheck caught an optional deadline inference issue, corrected before passing. Full Foundation remains blocked by the known Windows Node 26 path error.

After marker update, typecheck, lint, build and the 13 selected Chromium cases pass. Repo Health fails only approvedContentPolicyForCurrentBuild: automatic review rejected adding 139 to the existing validation policy because the prior explicit approval applied only to 138. No content source or validation conditions were changed.

The user then explicitly approved registering 139 under the unchanged content-validation policy. Repo Health, lint, typecheck, build and history checks pass; targeted Chromium 14/14 and WebKit 6/6 pass, including content validation and NA139. Earlier blocked review and failed Repo Health remain recorded above.
