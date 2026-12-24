import { readBoundedJson } from './boundedJson.js';
import { sanitizeHealthDiagnostic } from './healthReadDiagnostics.js';

// Temporary, request-local and opt-in. Never retain an identifier, argument,
// response body, SDK error, request header or record. No retries or writes.
const allowedFunctions = new Set(['onboarding','dailyMessage','termsAcceptance','applicationSession']);
const actions = new Set(['policy','stageWelcome','completeWelcome','status','accept','hydrate','initialize','saveProfile','saveCycle','skipCycle','today','existing']);
const entities = new Set(['User','UserProfile','UserPreferences','UserPrivacyRequest','UserTermsAcceptance','WelcomeTermsIntent','AdminTestOperation','UserDailyMessage','UserHealthConsent','UserHealthConsentEvent','HealthDataDeletionJob','UserPeriodRecord','UserCycleSettings','MoonPhaseLookup','MessageCategoryLookup','MessageCategoryMapping','MessagePair','GeoNamesDailyQuota']);
const reads = new Set(['filter','list','get','count']);
const methods = new Set(['filter','list','get','count','me','create','upsert','update','updateMany','delete','deleteMany']);
const statusOf = error => error?.status ?? error?.response?.status ?? error?.originalError?.response?.status ?? error?.diagnostic?.httpStatus;
export function onboardingMetricEnabled(request, settings, now = Date.now) {
  try {
    const code=request.headers.get('x-shinka-onboarding-metrics');
    if(typeof code!=='string'||!/^[a-f0-9]{32}$/.test(code))return false;
    const value=settings.get('SHINKA_ONBOARDING_METRICS');
    if(typeof value!=='string')return false;
    const parts=value.split('|'),iso=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
    if(parts.length!==3||parts[2]!==code||!iso.test(parts[0])||!iso.test(parts[1]))return false;
    const start=Date.parse(parts[0]),end=Date.parse(parts[1]),current=now();
    return Number.isFinite(start)&&Number.isFinite(end)&&start<=current&&current<end&&end-start>0&&end-start<=1800000;
  } catch { return false; }
}
export async function withOnboardingMetrics(request, functionName, enabled, run, emit = value => console.info('SHINKA_ONBOARDING_METRICS', JSON.stringify(value))) {
  if (!enabled) return run(client => client);
  const count={entityReads:0,authCalls:0,byEntity:{},first429:null};
  let actionPromise;
  try { actionPromise=readBoundedJson(request.clone(),2048,()=>{throw Error('INVALID');},{allowEmpty:true})
    .then(body=>actions.has(body.action)?body.action:'other',()=> 'other'); }
  catch { actionPromise=Promise.resolve('other'); }
  const track=(entity,method,work)=>async(...args)=>{
    if(entity==='AUTH')count.authCalls++;else if(reads.has(method)){
      count.entityReads++;count.byEntity[entity]=(count.byEntity[entity]||0)+1;
    }
    try { return await work(...args); }
    catch(error) {
      try { if(!count.first429 && statusOf(error)===429)count.first429={entity,method:methods.has(method)?method:'other'}; } catch { /* Preserve the original SDK error. */ }
      throw error;
    }
  };
  const wrap=client=>{
    const wrappedEntities=new Proxy(client.asServiceRole.entities,{get(target,name){
      const entity=target[name];if(!entity || typeof entity!=='object')return entity;
      return new Proxy(entity,{get(handler,method){
        const value=handler[method];if(typeof value!=='function'||!methods.has(String(method)))return value;
        const safe=entities.has(String(name))?String(name):'other';
        return track(safe,String(method),value.bind(handler));
      }});
    }});
    return {...client,auth:{...client.auth,me:track('AUTH','me',client.auth.me.bind(client.auth))},asServiceRole:{...client.asServiceRole,entities:wrappedEntities}};
  };
  let responseStatus=null,failureStage=null;
  try {
    const result=await run(wrap);responseStatus=Number.isInteger(result?.status)?result.status:null;
    if(responseStatus>=400){try{const data=await result.clone().json();if(data?.diagnostic?.httpStatus===429)failureStage=sanitizeHealthDiagnostic(data.diagnostic).stage;}catch{/* No diagnostic body. */}}
    return result;
  }
  finally {
    try { const action=await actionPromise;if(!count.first429&&(responseStatus===429||failureStage))count.first429={entity:'unknown',method:'other'};emit({version:2,function:allowedFunctions.has(functionName)?functionName:'other',action,requests:1,entityReads:count.entityReads,authCalls:count.authCalls,byEntity:count.byEntity,first429:count.first429,failureStage,httpStatus:responseStatus}); } catch { /* Diagnostics cannot change a response. */ }
  }
}
