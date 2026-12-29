# Buildmarker-150 — Calendar read proxy type guard

The 149 read proxy passed a PropertyKey (string or symbol) to Set<string>.has, which caused TS2345. The proxy now checks the key type before classifying a method as a read; the method and receiver are otherwise unchanged. RC150 exercises filter, get and a symbol-valued method. No permissions, SDK reads, retry policy, writes or data model changed.

AydanTest 233af68 and main e561a0c had independent 148 packages and divergent histories. A two-parent merge retains both; main's broader independently tested snapshot implementation and 149 Calendar optimizations are authoritative. The AydanTest onboarding report and its no-health/health measurement option are retained. Full hosted Health and device testing are NOT_RUN.
