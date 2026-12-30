import { categoryIntegrity, mappingIntegrity } from "../../../../base44/shared/contentArtifactValidator.ts";
import { CLASS, RUNNER } from "../constants";
import { BUILD_MARKER } from '@/foundation/buildMarker';
import { evaluateContentState, contentStatePolicy, CONTENT_ENTITY_NAMES } from '../../../../base44/shared/contentStateContract.js';
import { contentCountEvidence, contentReadinessEvidence } from '../contentReadinessEvidence';
import { ev, verdict } from "../evidence";
import { makeCase } from "../caseFactory";
import { healthReadDiagnostic, healthReadFailureStatus, healthReadAttempt, healthReadError } from '../../../../base44/shared/healthReadDiagnostics.js';

const c = makeCase("H05", { runnerType: RUNNER.BACKEND, classification: CLASS.LIVE_RUNTIME });
const SRC = "validateContentArtifacts (live, read-only)";

const withArtifacts = (fn) => async (ctx) => {
  try {
    const a = await ctx.artifacts();
    if (a?.importPerformed !== false || !a.content260 || !a.mapping192 || !a.mapping240 || !a.relation) throw healthReadError('INVALID_RESPONSE');
    try { return fn(a); } catch { throw healthReadError('INVALID_RESPONSE'); }
  } catch (e) {
    const diagnostic = healthReadDiagnostic(e);
    return verdict(false, ev(CLASS.LIVE_RUNTIME, SRC, { state: 'UNAVAILABLE', diagnostic, readAttempt:healthReadAttempt(e) }, "validated workbook result", "Workbook evidence unavailable or invalid"), healthReadFailureStatus(diagnostic));
  }
};
const check = (ok, actual, expected, reason) => verdict(ok, ev(CLASS.LIVE_RUNTIME, SRC, actual, expected, reason));

export const H05_CASES = [
  c("H05-001", "260 content workbook readable", "Workbook parses with 260 data rows.", withArtifacts((a) =>
    check(a.content260.readable && a.content260.rowCount === 260, { rows: a.content260.rowCount, first: a.content260.firstId, last: a.content260.lastId }, { rows: 260 }, "Parsed first sheet"))),
  c("H05-002", "Expected Pair-ID/content columns exist", "Pair ID, category and four TR/EN text columns are present.", withArtifacts((a) => {
    const missing = a.content260.columns.filter((x) => !x.present).map((x) => x.col);
    return check(missing.length === 0, { missing }, { missing: [] }, "Header check");
  })),
  c("H05-003", "Six approved categories reconcile", "Category set and counts (30/66/56/32/44/32) match İş Analizi v2.5; mappings use only these six.", withArtifacts((a) => {
    const actual = { mismatches: a.content260.categoryCountMismatches, unknown: a.content260.unknownCategories,
      m192Categories: a.mapping192.categoriesUsed.length, m240Categories: a.mapping240.categoriesUsed.length,
      invalid: a.mapping192.invalidValues.length + a.mapping240.invalidValues.length,
      missingCategory: a.content260.missingCategory.length + a.mapping192.missingCategory.length + a.mapping240.missingCategory.length };
    return check(categoryIntegrity(a), actual, { mismatches: [], unknown: [], categories: 6, invalid: 0, missingCategory: 0 }, "Category reconciliation");
  })),
  c("H05-004", "192 mapping artifact readable and complete", "192 rows covering 12 signs × 4 moon phases × 4 cycle phases.", withArtifacts((a) =>
    check(mappingIntegrity(a.mapping192) && a.mapping192.rowCount === 192, { rows: a.mapping192.rowCount, missingCombinations: a.mapping192.missingCombinations }, { rows: 192, missingCombinations: 0 }, "Coverage check"))),
  c("H05-005", "240 mapping artifact readable and complete", "240 rows covering 12 × 4 × (4 + UNKNOWN); 48 UNKNOWN rows.", withArtifacts((a) =>
    check(mappingIntegrity(a.mapping240) && a.mapping240.rowCount === 240 && a.mapping240.unknownRows === 48, { rows: a.mapping240.rowCount, missingCombinations: a.mapping240.missingCombinations, unknownRows: a.mapping240.unknownRows }, { rows: 240, missingCombinations: 0, unknownRows: 48 }, "Coverage check"))),
  c("H05-006", "192 + UNKNOWN extension relationship", "The 240 file equals the 192 file (same categories) plus 48 UNKNOWN rows.", withArtifacts((a) =>
    check(a.relation.relationshipHolds && mappingIntegrity(a.mapping192) && mappingIntegrity(a.mapping240), a.relation, { relationshipHolds: true, differenceCount: 0 }, "Row-level comparison"))),
  c("H05-007", "No duplicate IDs or mappings", "Pair IDs unique and well-formed; mapping combinations unique.", withArtifacts((a) => {
    const actual = { dupPairIds: a.content260.duplicateIds, badIds: a.content260.badIdFormat, missingIds:a.content260.missingIds, unexpectedIds:a.content260.unexpectedIds, dup192: a.mapping192.duplicates, dup240: a.mapping240.duplicates };
    return check(Object.values(actual).every((v) => Array.isArray(v)&&v.length === 0), actual, { all: [] }, "Exact SHF-001…260 set and duplicate detection");
  })),
  c("H05-008", "No missing mandatory language cells", "All TR and EN Your Shinka / Suggestion cells are filled.", withArtifacts((a) =>
    check(a.content260.missingCellCount === 0, { missingCellCount: a.content260.missingCellCount }, { missingCellCount: 0 }, "Cell completeness"))),
  c("H05-009", "Content import stage and exact verified readiness", "Verify the original workbook and OD-008 effective source hashes, native identities and relations, and independent live counts. Report per-entity create/same/conflict counts and bounded safe source keys, reasons and field names. HD11–HD13/HD19 exercise one shared verification and reject conflicting data at the correct counts.", async (ctx) => {
    let counts=null;
    const diagnostics = {}, readAttempts = {};
    try {
      counts=await ctx.contentCounts();
      if (counts?.source!=='LIVE_BASE44_COUNT' || !Number.isFinite(Date.parse(counts.measuredAt)) || !Array.isArray(counts.results) || counts.results.length!==CONTENT_ENTITY_NAMES.length || !CONTENT_ENTITY_NAMES.every(name=>counts.results.filter(row=>row?.entity===name).length===1)) throw healthReadError('INVALID_RESPONSE');
      for (const row of counts.results) {
        if (row.state==='MEASURED' && Number.isSafeInteger(row.count) && row.count>=0) continue;
        if (row.state!=='INCONCLUSIVE' || row.count!==null || !row.diagnostic) throw healthReadError('INVALID_RESPONSE');
        diagnostics[row.entity]=healthReadDiagnostic({diagnostic:row.diagnostic});
      }
    } catch (error) { diagnostics.counts = healthReadDiagnostic(error); readAttempts.counts=healthReadAttempt(error); }
    let importPerformed = null;
    try {
      importPerformed = (await ctx.artifacts()).importPerformed;
      if (importPerformed !== false) throw healthReadError('INVALID_RESPONSE');
    } catch (error) { diagnostics.artifacts = healthReadDiagnostic(error); readAttempts.artifacts=healthReadAttempt(error); }
    let verification=null;
    if(contentStatePolicy(BUILD_MARKER)==='VERIFIED_CONTENT_IMPORT_STAGES')try{verification=await ctx.contentLibrary();}catch(error){diagnostics.verification=healthReadDiagnostic(error);readAttempts.verification=healthReadAttempt(error);}
    const result=evaluateContentState(BUILD_MARKER,counts,importPerformed,verification);
    if (Object.values(diagnostics).some(d=>healthReadFailureStatus(d)==='FAIL')) result.status='FAIL';
    if (diagnostics.verification?.httpStatus === 409 && ['CONTENT_SOURCE_MISMATCH','CONTENT_LIBRARY_SIZE_CONFLICT'].includes(diagnostics.verification.code)) {
      result.code = diagnostics.verification.code;
    }
    return verdict(result.status === 'PASS',ev(CLASS.LIVE_RUNTIME,'internalHealth contentCounts + validateContentArtifacts + contentLibrary verify (live, read-only)',
      {buildMarker:BUILD_MARKER,counts:contentCountEvidence(counts),importPerformed:typeof importPerformed === 'boolean' ? importPerformed : null,content:contentReadinessEvidence(verification),unexpected:result.unexpected||[],diagnostics,readAttempts},result.expected,result.code), result.status);
  }),
];