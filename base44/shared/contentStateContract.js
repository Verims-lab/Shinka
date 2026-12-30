import { CONTENT_SOURCE_SHA256, EFFECTIVE_CONTENT_SHA256 } from './contentSourceReceipt.js';
export const CONTENT_ENTITY_NAMES = Object.freeze(['MessageCategoryLookup','MessageCategoryMapping','MessagePair']);

// No permanent zero-row rule: importing content requires an approved new validation policy.
export function contentStatePolicy(buildMarker) {
  const match=/^Buildmarker-(\d{3})$/.exec(buildMarker);
  if(!match)return 'UNRECOGNIZED_PACKAGE';
  const version=Number(match[1]);
  // Packages 009 (maintenance) and 010 (admin navigation) are pre-content; it does not authorize content imports.
  return [7,8,9,10].includes(version)?'PRE_CONTENT_ZERO_ROWS':[11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,116,117,118,119,120,121,122,123,128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143,144,145,146,147,148,149,150,151,152,153,154,155,156,157,158,159].includes(version)?'VERIFIED_CONTENT_IMPORT_STAGES':'APPROVED_CONTENT_VALIDATION_REQUIRED';
}

export function evaluateContentState(buildMarker, counts, importPerformed, verification=null) {
  const policy=contentStatePolicy(buildMarker);
  const expected={policy,entities:CONTENT_ENTITY_NAMES,rows:policy==='PRE_CONTENT_ZERO_ROWS'?0:'approved imported counts/content',importPerformed:false};
  if(policy==='VERIFIED_CONTENT_IMPORT_STAGES')return evaluateImportStage(counts,verification);
  if(policy!=='PRE_CONTENT_ZERO_ROWS')return {status:'BLOCKED',code:policy,expected};
  const records=Array.isArray(counts?.results)?counts.results:[];
  const valid=p=>p?.state==='MEASURED'&&Number.isSafeInteger(p.count)&&p.count>=0;
  const unexpected=records.filter(p=>CONTENT_ENTITY_NAMES.includes(p?.entity)&&valid(p)&&p.count>0).map(p=>({entity:p.entity,count:p.count,provenance:'live service-role aggregate; row provenance not inspected'}));
  // A positive measured count is a failure even if another entity or the validator is unavailable.
  if(unexpected.length)return {status:'FAIL',code:'UNEXPECTED_PRODUCT_CONTENT_PRESENT',unexpected,expected};
  if(importPerformed===true)return {status:'FAIL',code:'CONTENT_IMPORT_PERFORMED',expected};
  const complete=counts?.source==='LIVE_BASE44_COUNT'&&Number.isFinite(Date.parse(counts?.measuredAt))&&records.length===3&&CONTENT_ENTITY_NAMES.every(name=>records.filter(p=>p?.entity===name&&valid(p)).length===1);
  if(!complete)return {status:'BLOCKED',code:'LIVE_CONTENT_COUNT_UNAVAILABLE',expected};
  if(importPerformed!==false)return {status:'BLOCKED',code:'IMPORT_OPERATION_EVIDENCE_UNAVAILABLE',expected};
  return {status:'PASS',code:'PRE_CONTENT_EMPTY_VERIFIED',expected};
}

function evaluateImportStage(counts, verification) {
  const expected={policy:'VERIFIED_CONTENT_IMPORT_STAGES',preImport:[0,0,0],imported:[6,240,260],exactSourceAndRelations:true};
  const rows=counts?.results;
  const imported=exactImportedLibrary(verification);
  const preImport=isPreImportLibrary(verification);
  // Proven mismatch takes precedence over a different unavailable read.
  if(verification&&!imported&&!preImport)return {status:'FAIL',code:sourceMismatch(verification) ?? 'CONTENT_PARTIAL_OR_CONFLICT',expected};
  const sizes={MessageCategoryLookup:6,MessageCategoryMapping:240,MessagePair:260};
  const liveCounts=counts?.source==='LIVE_BASE44_COUNT'&&Number.isFinite(Date.parse(counts.measuredAt))&&Array.isArray(rows);
  if(liveCounts&&CONTENT_ENTITY_NAMES.some(entity=>{
    const matches=rows.filter(row=>row?.entity===entity);
    return matches.length===1&&matches[0].state==='MEASURED'&&Number.isSafeInteger(matches[0].count)&&matches[0].count>sizes[entity];
  }))return {status:'FAIL',code:'CONTENT_LIBRARY_SIZE_CONFLICT',expected};
  if(!liveCounts||rows.length!==3||CONTENT_ENTITY_NAMES.some(entity=>rows.filter(row=>row?.entity===entity&&row.state==='MEASURED'&&Number.isSafeInteger(row.count)&&row.count>=0).length!==1))return {status:'BLOCKED',code:'LIVE_CONTENT_COUNT_UNAVAILABLE',expected};
  if(!verification)return {status:'BLOCKED',code:'CONTENT_VERIFICATION_UNAVAILABLE',expected};
  const empty=rows.every(row=>row.count===0);
  if(empty&&preImport)return {status:'PASS',code:'PRE_IMPORT_VERIFIED_NOT_PRODUCTION_READY',expected};
  const exactIds=rows.every(row=>row.count===sizes[row.entity])&&imported;
  return {status:exactIds?'PASS':'FAIL',code:exactIds?'IMPORTED_CONTENT_VERIFIED':'CONTENT_PARTIAL_OR_CONFLICT',expected};
}

const approvedCounts = {message_category_lookup: 6, message_category_mapping: 240, message_pair: 260};

function sourceMismatch(verification) {
  if (verification?.sourceHash !== CONTENT_SOURCE_SHA256) return 'CONTENT_SOURCE_MISMATCH';
  if (verification.effectiveSourceHash !== EFFECTIVE_CONTENT_SHA256) return 'EFFECTIVE_CONTENT_SOURCE_MISMATCH';
  return null;
}

export function isPreImportLibrary(verification) {
  if (sourceMismatch(verification) || verification.ready !== false
      || !['SOURCE_DECISION_REQUIRED', 'PRE_IMPORT'].includes(verification.phase)) return false;
  if (verification.conflicts !== undefined && (!Array.isArray(verification.conflicts) || verification.conflicts.length)) return false;
  // The pre-decision receipt predates per-entity counts. When provided, they
  // must agree with the reported empty stage.
  return verification.counts === undefined || Object.entries(approvedCounts).every(([entity, size]) => {
    const counts = verification.counts?.[entity];
    return counts?.create === size && counts.same === 0 && counts.conflicts === 0;
  });
}

export function exactImportedLibrary(verification) {
  if (sourceMismatch(verification) || verification.phase !== 'VERIFIED_IMPORTED' || verification.ready !== true
      || !Array.isArray(verification.conflicts) || verification.conflicts.length) return false;
  if (verification.missingKeys !== undefined && (!Array.isArray(verification.missingKeys) || verification.missingKeys.length)) return false;
  const exactCounts = Object.entries(approvedCounts).every(([entity, size]) => {
    const counts = verification.counts?.[entity];
    return counts?.create === 0 && counts.same === size && counts.conflicts === 0;
  });
  const pairs = verification.pairIds;
  if (!exactCounts || !Array.isArray(pairs) || pairs.length !== approvedCounts.message_pair) return false;
  const sourceIds = new Set(), nativeIds = new Set();
  for (const row of pairs) {
    if (typeof row?.source_pair_id !== 'string' || typeof row.platform_id !== 'string'
        || !row.platform_id || row.platform_id !== row.platform_id.trim()) return false;
    sourceIds.add(row.source_pair_id);
    nativeIds.add(row.platform_id);
  }
  return nativeIds.size === pairs.length && Array.from({length: pairs.length}, (_, index) =>
    `SHF-${String(index + 1).padStart(3, '0')}`).every(id => sourceIds.has(id));
}