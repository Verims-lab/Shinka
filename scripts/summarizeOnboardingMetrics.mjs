// Reads CLI JSON from stdin; prints allowlisted aggregate metrics only.
// Raw logs are neither printed nor written to disk.
import { readFileSync } from 'node:fs';
import { sanitizeHealthDiagnostic } from '../base44/shared/healthReadDiagnostics.js';
const logVersion=process.argv.includes('--legacy')?1:2;
const allowedFunctions=new Set(['onboarding','dailyMessage','termsAcceptance','applicationSession']);
const actions=new Set(['policy','stageWelcome','completeWelcome','status','accept','hydrate','initialize','saveProfile','saveCycle','skipCycle','today','existing','other']);
const entities=new Set(['AUTH','User','UserProfile','UserPreferences','UserPrivacyRequest','UserTermsAcceptance','WelcomeTermsIntent','AdminTestOperation','UserDailyMessage','UserHealthConsent','UserHealthConsentEvent','HealthDataDeletionJob','UserPeriodRecord','UserCycleSettings','MoonPhaseLookup','MessageCategoryLookup','MessageCategoryMapping','MessagePair','GeoNamesDailyQuota','other','unknown']);
const methods=new Set(['filter','list','get','count','me','create','upsert','update','updateMany','delete','deleteMany','other']);
const n=value=>Number.isSafeInteger(value)&&value>=0&&value<=100000?value:null;
let rows;try{rows=JSON.parse(readFileSync(0,'utf8'));}catch{console.error('Expected Base44 logs as JSON on stdin.');process.exit(1);}
if(!Array.isArray(rows)){console.error('Expected a JSON array.');process.exit(1);}
const grouped=new Map(),entitiesTotal={},candidates=[];
for(const [index,row] of rows.entries()){
 const message=typeof row?.message==='string'?row.message:'';const marker='SHINKA_ONBOARDING_METRICS';const at=message.indexOf(marker);if(at<0)continue;
 let v;try{v=JSON.parse(message.slice(at+marker.length).trim());}catch{continue;}
 if(v.version!==logVersion||!allowedFunctions.has(v.function)||!actions.has(v.action)||v.requests!==1||n(v.entityReads)===null||n(v.authCalls)===null)continue;
 const key=`${v.function}/${v.action}`,g=grouped.get(key)||{function:v.function,action:v.action,requests:0,entityReads:0,authCalls:0};g.requests++;g.entityReads+=v.entityReads;g.authCalls+=v.authCalls;grouped.set(key,g);
 for(const [entity,count] of Object.entries(v.byEntity||{}))if(entities.has(entity)&&n(count)!==null)entitiesTotal[entity]=(entitiesTotal[entity]||0)+count;
 if(v.first429&&entities.has(v.first429.entity)&&methods.has(v.first429.method))candidates.push({order:Number.isFinite(Date.parse(row.time))?Date.parse(row.time):index,function:v.function,action:v.action,entity:v.first429.entity,method:v.first429.method,stage:v.failureStage?sanitizeHealthDiagnostic({stage:v.failureStage}).stage:null});
}
candidates.sort((a,b)=>a.order-b.order);const first=candidates[0];if(first)delete first.order;
const records=[...grouped.values()].reduce((s,r)=>s+r.requests,0);
console.log(JSON.stringify({scope:'OPT_IN_AGGREGATES_ONLY',coverage:records?'OBSERVED_NOT_PROOF_OF_COMPLETENESS':'NO_MATCH_NOT_PROOF_OF_ZERO',records,groups:[...grouped.values()],entityReads:entitiesTotal,first429:first||null,ordering:'LOG_TIME_NOT_CAUSAL_IF_CONCURRENT'},null,2));
