import { FUNCTIONAL_TESTS } from './functionalTests';
import { GEONAMES_QUOTA_TESTS } from './geonamesQuotaTests';
import { TERMS_TESTS } from './termsTests';
import { DAILY_REFERENCE_TESTS } from './dailyReferenceTests';
import { DELETION_UI_TESTS } from './deletionUiTests';
import { DELETION_FAULT_TESTS } from './deletionFaultTests';
import { DELETION_STABILITY_TESTS } from './deletionStabilityTests';
import { CORE_QUALITY_UI_TESTS } from './coreQualityUiTests';
import { CORE_QUALITY_TESTS } from './coreQualityTests';
import { ADDITIONAL_FIX_UI_TESTS } from './additionalFixUiTests';
import { ONBOARDING_CLOSURE_UI_TESTS } from './onboardingClosureUiTests';
import { ONBOARDING_AUDIT_UI_TESTS } from './onboardingAuditUiTests';
import { NOTIFICATION_WORKFLOW_TESTS } from './notificationWorkflowTests';
import { NOTIFICATION_PERFORMANCE_TESTS } from './notificationPerformanceTests';
import { NOTIFICATION_CONTRACT_TESTS } from './notificationContractTests';
import { NOTIFICATION_TESTS } from './notificationTests';
import { NOTIFICATION_UI_TESTS } from './notificationUiTests';
import { MOBILE_INTERACTION_TESTS } from "./mobileInteractionTests";
import { QUALITY_MILESTONE_TESTS } from './qualityMilestoneTests';
import { HEALTH_TIMING_TESTS } from './healthTimingTests';
import { HEALTH_READ_TESTS } from './healthReadTests';
import { PRIVACY_UI_TESTS } from './privacyUiTests';
import { PRIVACY_TESTS } from './privacyTests';
import { SECURITY_028_UI_TESTS } from './security028UiTests';
import { YOU_TESTS } from './youTests';
import { YOU_UI_TESTS } from './youUiTests';
import { PATTERN_TESTS } from './patternTests';
import { PATTERN_UI_TESTS } from './patternUiTests';
import { CLOSURE020_READINESS_TESTS, CLOSURE020_REMOVAL_TESTS } from './closure020Tests';
import { LOCAL_RUNNER_TESTS } from './localRunnerTests';
import { AUDIT019_DELETION_TESTS, AUDIT019_INTEGRITY_TESTS } from './audit019Tests';
import { CLOSURE018_TESTS } from './closure018Tests';
import { executeTest, assertUniqueTestIds, selectTestsById } from '../testExecution';
import { CLOSURE017_TESTS } from './closure017Tests';
import { MULTI_SESSION_TESTS } from './multiSessionTests';
import { NATIVE_TESTS } from './nativeTests';
import { ADMIN_TEST_TOOLS_TESTS } from './adminTestToolsTests';
import { ADMIN_TEST_UI_TESTS } from './adminTestToolsUiTests';
import { ONBOARDING_SIMULATION_TESTS } from './onboardingSimulationTests';
import { ADMIN_NAV_TESTS } from './adminNavigationTests';
import { DAILY_TESTS } from './dailyTests';
import { CALENDAR_TESTS } from './calendarTests';
import { CALENDAR_UI_TESTS } from './calendarUiTests';
import { DAILY_UI_TESTS } from './dailyUiTests';
import { HEALTH_RETENTION_TESTS } from './healthRetentionTests';
import { MAINTENANCE_TESTS } from './maintenanceTests';
// Foundation automated tests (in-app runner). Uses real helpers + deterministic synthetic fixtures.
// FIXTURE role: marker literals below are test fixtures, not authorities.
import { BUILD_MARKER } from "@/foundation/buildMarker";
import { isValidMarker, nextMarker, validateTransition, validateLedger } from "@/foundation/buildMarkerRules";
import { BUILD_LEDGER } from "@/foundation/buildLedger";
import { SOURCE_INVENTORY } from "@/foundation/sourceInventory";
import { OPEN_DECISIONS } from "@/foundation/openDecisions";
import { H02_CASES, evaluateDecisionRegistry } from "@/foundation/health/cases/h02";
import { UI_CONTRACT_TESTS } from "@/foundation/tests/uiContractTests";
import { DESIGN_TOKENS } from "@/foundation/designTokens";
import { loadStaticEvidence } from "@/foundation/inspection/sourceScanner";
import { findLegacyImports } from "@/foundation/inspection/sourceRules";
import { SUITES } from "@/foundation/health/suites";
import { summarize, computeGate } from "@/foundation/health/aggregate";
import { checkCatalog, checkSuiteCoverage } from "@/foundation/health/integrity";
import { enforceEvidence } from "@/foundation/health/evidence";
import { buildReport, redact } from "@/foundation/health/report";
import { STATUS, APPLICABILITY as A, GATE } from "@/foundation/health/constants";
import { validatorFixtureResult } from "../../../base44/shared/contentArtifactValidator.ts";
import { HARDENING_TESTS } from "./hardeningTests";
import { HEALTH_CLOSURE_TESTS } from "./healthClosureTests";
import { AUTH_PROBE_TESTS } from './authProbeTests';
import { CSS_CONTRACT_TESTS } from "./cssContractTests";
import { SESSION_STABILITY_TESTS } from "./sessionStabilityTests";
import { SESSION_INTEGRATION_TESTS } from './sessionIntegrationTests';
import { TEST_TOOLS_PACING_TESTS } from './testToolsPacingTests';
import { DATA_MODEL_TESTS } from "./dataModelTests";
import { ONBOARDING_DECISION_TESTS } from './onboardingDecisionTests';
import { PRODUCTION_ONBOARDING_TESTS } from './productionOnboardingTests';
import { ONBOARDING_UI_TESTS } from './onboardingUiTests';
import { AUTH_TESTS, ONBOARDING_TESTS } from './onboardingTests';
import { SECURITY_TESTS } from "./securityTests";
import { ev } from "@/foundation/health/evidence";
import { findUnlabeledControls, probeMobileOverflow } from "@/foundation/probes/domProbes";

const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const r = (id, status, applicability = A.CURRENT, extra = {}) =>
  ({ id, suiteId: id.slice(0, 3), status, applicability, blocker: true, attempted: applicability === A.CURRENT, executed: applicability === A.CURRENT, evidence: ev("SYNTHETIC_RUNTIME", "fixture", true, true, "Deterministic test fixture"), ...extra });
const okSet = () => [r("H01-001", STATUS.PASS), r("H01-002", STATUS.PASS)];
const fixtureCases = (ids) => ids.map((id) => ({ id, suiteId: id.slice(0, 3), title: "t", description: "d", severity: "HIGH", applicability: A.CURRENT, runnerType: "STATIC", classification: "STATIC" }));

/** @type {import("./testTypes").FoundationTest[]} */
export const FOUNDATION_TESTS = [
  ...TERMS_TESTS,
  ...DAILY_REFERENCE_TESTS,
  ...NOTIFICATION_TESTS, ...NOTIFICATION_CONTRACT_TESTS, ...NOTIFICATION_PERFORMANCE_TESTS, ...NOTIFICATION_WORKFLOW_TESTS, ...NOTIFICATION_UI_TESTS,
  ...QUALITY_MILESTONE_TESTS, ...CORE_QUALITY_TESTS, ...DELETION_STABILITY_TESTS,
  ...DELETION_FAULT_TESTS,
  ...MOBILE_INTERACTION_TESTS,
  ...HEALTH_TIMING_TESTS,
  ...HEALTH_READ_TESTS,
  ...YOU_TESTS, ...YOU_UI_TESTS,
  ...PATTERN_TESTS, ...PATTERN_UI_TESTS,
  ...NATIVE_TESTS,
  ...MULTI_SESSION_TESTS,
  ["T01", "BuildMarker format", () => assert(isValidMarker(BUILD_MARKER) && !isValidMarker("buildmarker-001") && !isValidMarker("Buildmarker-01"), "format")],
  ["T02", "BuildMarker single source", async () => assert((await loadStaticEvidence()).marker.ok, "single source violated")],
  ["T03", "Next-marker logic", () => assert(nextMarker("Buildmarker-001") === "Buildmarker-002" && nextMarker("Buildmarker-009") === "Buildmarker-010" && nextMarker("Buildmarker-099") === "Buildmarker-100", "next")],
  ["T04", "Marker cannot decrement", () => assert(validateTransition("Buildmarker-005", "Buildmarker-004").code === "BUILD_MARKER_DECREMENT", "decrement allowed")],
  ["T05", "Marker increments by exactly one", () => {
    assert(validateTransition("Buildmarker-001", "Buildmarker-002").ok, "+1 rejected");
    assert(validateTransition("Buildmarker-001", "Buildmarker-003").code === "BUILD_MARKER_SKIPPED", "skip allowed");
    assert(validateTransition("Buildmarker-001", "Buildmarker-001").code === "BUILD_MARKER_NOT_INCREMENTED", "same allowed");
  }],
  ["T06", "Build Ledger uniqueness", () => {
    const e = { build_marker: "Buildmarker-001" };
    assert(!validateLedger([e, e], "Buildmarker-001").ok, "duplicate accepted");
    assert(validateLedger(BUILD_LEDGER, BUILD_MARKER).ok, "real ledger invalid");
  }],
  ["T07", "Health suite IDs unique", () => assert(new Set(SUITES.map((s) => s.id)).size === SUITES.length && checkCatalog([...SUITES, SUITES[0]], []).issues.duplicateSuiteIds.length === 1, "suite ids")],
  ["T08", "Health case IDs unique", async () => {
    const { HEALTH_CASES } = await import("@/foundation/health/catalog");
    assert(checkCatalog(SUITES, HEALTH_CASES).ok, "real catalog invalid");
    assert(checkCatalog(SUITES, fixtureCases(["H01-001", "H01-001"])).issues.duplicateCaseIds.length === 1, "dup not detected");
  }],
  ["T09", "Health summary aggregation", () => {
    const s = summarize([r("H01-001", STATUS.PASS), r("H01-002", STATUS.FAIL), r("H07-001", STATUS.NOT_APPLICABLE, A.FUTURE)]);
    assert(s.passed === 1 && s.failed === 1 && s.notApplicable === 1 && s.planned === 2 && s.attempted === 2, "counts");
  }],
  ["T10", "FAIL prevents READY", () => assert(computeGate([...okSet(), r("H01-003", STATUS.FAIL)]).status === GATE.NOT_READY, "fail ready")],
  ["T11", "WARNING prevents READY", () => assert(computeGate([...okSet(), r("H01-003", STATUS.WARNING)]).status === GATE.NOT_READY, "warning ready")],
  ["T12", "Applicable BLOCKED prevents READY", () => assert(computeGate([...okSet(), r("H01-003", STATUS.BLOCKED)]).status === GATE.BLOCKED, "blocked ready")],
  ["T13", "Future NOT_APPLICABLE does not block", () => assert(computeGate([...okSet(), r("H07-001", STATUS.NOT_APPLICABLE, A.FUTURE)]).status === GATE.READY, "future blocks")],
  ["T14", "PASS requires evidence", () => assert(enforceEvidence({ status: STATUS.PASS, evidence: null }).status === STATUS.FAIL, "pass without evidence")],
  ["T15", "Report BuildMarker = canonical", () => {
    const now = new Date();
    const rep = buildReport({ scope: "FULL", started: now, completed: now, results: okSet(), summary: summarize(okSet()), gate: computeGate(okSet()) });
    assert(rep.buildMarker === BUILD_MARKER && rep.schemaVersion, "report marker");
  }],
  ["T16", "No empty applicable suite silently passes", () => assert(!checkSuiteCoverage([{ id: "H01", active: true }], []).ok, "empty suite passed")],
  ["T17", "Health report redaction", () => {
    const out = JSON.stringify(redact({ token: "abc", nested: { email: "x" }, note: "mail a.b@example.test Bearer abc.def" }));
    assert(!out.includes("abc") && !out.includes("example.test") && out.includes("[REDACTED]"), "not redacted");
  }],
  ["T18", "Source inventory has 10 unique logical sources", () => assert(SOURCE_INVENTORY.length === 10 && new Set(SOURCE_INVENTORY.map((s) => s.file)).size === 10, "inventory")],
  ["T19", "Canonical docs exist", async () => assert((await loadStaticEvidence()).docs.missing.length === 0, "docs missing")],
  ["OD01", "H02-006 executes against the canonical registry and rejects missing or blank resolution rules", async () => {
    const { executeCase } = await import("@/foundation/health/runner");
    const definition = H02_CASES.find(row => row.id === "H02-006");
    const result = await executeCase(definition, { inspection: loadStaticEvidence });
    assert(result.status === STATUS.PASS && result.executed && result.assertion?.passed, "canonical H02-006 failed");

    const decision = OPEN_DECISIONS.find(row => row.id === "OD-008");
    assert(decision?.status === "RESOLVED_BY_PRODUCT_DECISION", "OD-008 must remain resolved by the product owner");
    const { resolution_rule, ...withoutRule } = decision;
    assert(resolution_rule.includes("SHF-002.message_tr") && resolution_rule.includes("dakikeleri") &&
      resolution_rule.includes("dakikaları"), "the recorded rule must identify the approved one-cell correction");
    const undocumented = result.evidence.actual.undocumented;
    for (const invalid of [withoutRule, { ...withoutRule, resolution_rule: "   " }]) {
      const fixture = OPEN_DECISIONS.map(row => row === decision ? invalid : row);
      const negative = evaluateDecisionRegistry(fixture, undocumented);
      const { badResolved, badOpen } = negative.evidence.actual;
      assert(negative.status === STATUS.FAIL && negative.assertion.evaluated && !negative.assertion.passed &&
        badResolved.length === 1 && badResolved[0] === decision.id && badOpen.length === 0,
        "resolved decision without its rule must fail with its own ID");
    }
    return { evidence: { caseId: result.id, canonical: result.status, missingRule: decision.id, blankRule: decision.id } };
  }],
  ["T20", "Docs reference current BuildMarker", async () => assert((await loadStaticEvidence()).docs.misaligned.length === 0, "docs misaligned")],
  ["T21", "Legacy-source firewall", async () => {
    // Isolated synthetic module: a real statement-level legacy import must be caught.
    const realImport = ["// synthetic module", "import a from '@/legacy/engine';", "export default a;"].join("\n");
    assert(findLegacyImports({ "/fixture/real.js": realImport }).length === 1, "real legacy import not caught");
    // Import-like text inside a string literal is not an import (this test file's own fixture must not pollute the scan).
    const quoted = "const s = \"import a from '@/legacy/engine';\";";
    assert(findLegacyImports({ "/fixture/quoted.js": quoted }).length === 0, "string fixture misread as import");
    // Clean source mixed with an injected legacy module → detector fails the set.
    const manifest = await loadStaticEvidence();
    assert(manifest.legacy.length === 0, "real source legacy finding");
    assert(findLegacyImports({ "/src/injected.js": realImport }).length === 1, "injected legacy import not caught");
  }],
  ["T22", "Content validator detects duplicates/missing fields", async () => {
    const result = validatorFixtureResult();
    assert(result.contentDuplicateIds.length === 1 && result.contentMissingCellCount === 1 && result.mappingDuplicates.length === 1, "fixture defects not detected");
  }],
  ["T23", "Design tokens load", () => assert(DESIGN_TOKENS.touchTargetMin === 44 && /Cormorant/.test(DESIGN_TOKENS.typography.heading) && /Inter/.test(DESIGN_TOKENS.typography.body), "tokens")],
  ["T24", "Health page has no horizontal overflow at 360px", async () => {
    const p = await probeMobileOverflow("/internal/health?probe=1", 360, 15000);
    if (p.state === 'BLOCKED') throw Object.assign(new Error(p.code), {code:p.code});
    assert(p.state === "MEASURED" && !p.overflow, `probe ${p.state} sw=${p.scrollWidth}`);
  }],
  ["T25", "Interactive Health controls have accessible labels", () => {
    const u = findUnlabeledControls(document.querySelector("[data-health-root]"));
    assert(u !== null && u.length === 0, u === null ? "health root not rendered" : `unlabeled: ${u.join(",")}`);
  }],
];

export async function runFoundationTests({ signal = undefined, ids = undefined } = {}) {
  const out = [];
  const tests = [...FUNCTIONAL_TESTS, ...ONBOARDING_SIMULATION_TESTS, ...FOUNDATION_TESTS, ...GEONAMES_QUOTA_TESTS, ...HEALTH_RETENTION_TESTS, ...DELETION_UI_TESTS, ...ADDITIONAL_FIX_UI_TESTS, ...PRIVACY_TESTS, ...SECURITY_028_UI_TESTS, ...PRIVACY_UI_TESTS, ...CLOSURE020_READINESS_TESTS, ...CLOSURE020_REMOVAL_TESTS, ...LOCAL_RUNNER_TESTS, ...AUDIT019_DELETION_TESTS, ...AUDIT019_INTEGRITY_TESTS, ...CLOSURE018_TESTS, ...CLOSURE017_TESTS, ...UI_CONTRACT_TESTS, ...HARDENING_TESTS, ...CSS_CONTRACT_TESTS, ...SESSION_STABILITY_TESTS, ...SESSION_INTEGRATION_TESTS, ...TEST_TOOLS_PACING_TESTS, ...DATA_MODEL_TESTS, ...SECURITY_TESTS, ...AUTH_TESTS, ...ONBOARDING_TESTS, ...ONBOARDING_UI_TESTS, ...ONBOARDING_AUDIT_UI_TESTS, ...ONBOARDING_CLOSURE_UI_TESTS, ...PRODUCTION_ONBOARDING_TESTS, ...ONBOARDING_DECISION_TESTS, ...HEALTH_CLOSURE_TESTS, ...AUTH_PROBE_TESTS, ...MAINTENANCE_TESTS, ...ADMIN_NAV_TESTS, ...DAILY_TESTS, ...DAILY_UI_TESTS, ...CORE_QUALITY_UI_TESTS, ...CALENDAR_TESTS, ...CALENDAR_UI_TESTS, ...ADMIN_TEST_TOOLS_TESTS, ...ADMIN_TEST_UI_TESTS];
  assertUniqueTestIds(tests);
  for (const [id, name, fn] of (ids === undefined ? tests : selectTestsById(tests, ids))) {
    if (signal?.aborted) break;
    try { const result=await executeTest([id,name,fn],{signal}); if(signal?.aborted)break; out.push({ id, name, passed: true, blocked:false, detail: "ok", ...(result&&typeof result==="object"&&"evidence" in result?{evidence:result.evidence}:{}) }); }
    catch (e) { if(signal?.aborted)break; out.push({ id, name, passed: false, blocked: e?.code?.startsWith('BROWSER_') || e?.probeEvidence?.state==='BLOCKED', detail: [e.testId,e.testStage,String(e?.message || e).slice(0, 120)].filter(Boolean).join(':'), ...(e?.probeEvidence?{evidence:{probe:e.probeEvidence}}:{}) }); }
  }
  return out;
}
