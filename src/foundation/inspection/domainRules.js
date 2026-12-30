import { syntaxNodes } from './sourceRules.js';
const welcomeTerms = '/base44/shared/welcomeTermsIntent.js';
const calendarPersistence = '/base44/shared/nativeCalendarPersistence.js';
const calendarGrant = '/base44/shared/nativeCalendarGrant.js';
const cyclePersistence = '/base44/shared/onboardingCyclePersistence.js';
const onboardingAdapter = '/base44/shared/base44OnboardingAdapter.js';
const dailyPersistence = '/base44/shared/dailyClaim.js';
function journeyWriter(file, node, name) {
  const args=node.arguments;
  if(name==='selfWrite') return 'UNREVIEWED_JOURNEY_WRITE';
  if(name==='shinkaJourneyWrite') return file===onboardingAdapter && args.length===4 &&
    ['name','method','args'].every((key,index)=>args[index]?.name===key) && args[3].type==='ArrowFunctionExpression'
    ? null : 'UNREVIEWED_JOURNEY_WRITE';
  if(name!=='writeProfileData') return null;
  if(file===onboardingAdapter && args.length===3){
    if(args[0].name==='entity' && args[1].value==='upsert') return 'guarded:profile.upsert';
    if(['user_profile','user_preferences'].includes(args[0].value) && args[1].value==='updateMany')return null;
  }
  return 'UNREVIEWED_JOURNEY_WRITE';
}
const seedMethods = ['create','bulkCreate','upsert','importEntities'];
// Calendar's guarded dispatcher receives SDK method names as arguments.
// Count concrete call sites, once each. Forwarding calls contain
// no new operation; accept them only in their owning module.
function calendarWriter(file, node, name) {
  const args = node.arguments;
  if (name === 'shinkaCalendarWrite') {
    if (file === calendarPersistence && args[0]?.name === 'entity' && args[1]?.name === 'method') return null;
    if (file === calendarGrant && args[0]?.name === 'name' && args[1]?.name === 'method') return null;
    return 'UNREVIEWED_CALENDAR_WRITE';
  }
  if (name === 'writeCalendarGrant') {
    if (file !== calendarGrant) return 'UNREVIEWED_CALENDAR_WRITE';
    const entity = args[0]?.value, method = args[1]?.value;
    if (entity === 'UserHealthConsent' && method === 'updateMany') return null;
    return ['UserHealthConsent','UserHealthConsentEvent','UserPeriodRecord'].includes(entity) && method === 'create'
      ? 'guarded:' + entity + '.create' : 'UNREVIEWED_CALENDAR_WRITE';
  }
  if (name !== 'writeCalendarEntity' && name !== 'writeCalendarPeriod') return null;
  if (file !== calendarPersistence) return 'UNREVIEWED_CALENDAR_WRITE';
  const period = name === 'writeCalendarPeriod';
  const entity = period ? 'UserPeriodRecord' : args[1]?.value;
  const method = args[period ? 0 : 2];
  if (!period && entity === 'UserPeriodRecord' && method?.name === 'method') return null;
  if (['UserCalendarAction','UserPeriodRecord'].includes(entity) && ['updateMany','deleteMany'].includes(method?.value)) return null;
  return 'guarded:' + entity + '.' + (method?.value ?? 'DYNAMIC');
}
// Count the four concrete Cycle mutations where entity and create/upsert are selected.
function cycleWriter(file, node, name) {
  const args = node.arguments;
  if (name === 'shinkaWriteOnboardingCycle') {
    if (file === onboardingAdapter && args.length === 4 &&
        args.every((arg, i) => arg.name === ['name', 'method', 'args', 'admit'][i])) return null;
    return 'UNREVIEWED_CYCLE_WRITE';
  }
  if (name !== 'writeCycleRow') return null;
  if (file !== cyclePersistence) return 'UNREVIEWED_CYCLE_WRITE';
  const insert = args[2]?.type === 'Literal' && args[2].value === null;
  return 'guarded:' + (args[0]?.value ?? 'DYNAMIC') + (insert ? '.create' : '.upsert');
}
// Repository import/seed tripwire. Fixtures are isolated in the canonical test tree;
// ordinary application/backend/scripts stay in scope. This is not a live row count.
export function inspectProductWriteSurface(sources) {
  const allowed={[welcomeTerms]:1,'/base44/shared/termsAcceptance.js':1,'/base44/shared/notificationDelivery.js':1,'/base44/shared/notificationScheduler.js':1,'/base44/shared/privacyOperation.js':1,'/base44/shared/privacyRepository.js':1,'/base44/shared/privacyWithdrawal.js':1,[dailyPersistence]:1,[calendarPersistence]:2,[calendarGrant]:3,'/base44/shared/nativeTestJournal.js':2,'/base44/shared/nativeResetStep.js':1,'/base44/shared/domainAudit.js':2,'/base44/shared/healthPersistence.js':1,[onboardingAdapter]:1,[cyclePersistence]:4,'/base44/shared/base44ContentLibrary.js':1,'/base44/shared/moonImport.js':1};
  const methods={[welcomeTerms]:['store.create'],[dailyPersistence]:['neutral-allocation'],[onboardingAdapter]:['guarded:profile.upsert'],[cyclePersistence]:['guarded:user_health_consent.create','guarded:user_health_consent_event.upsert','guarded:user_cycle_settings.create','guarded:user_period_record.upsert'],'/base44/shared/base44ContentLibrary.js':['upsert'],'/base44/shared/moonImport.js':['upsert'],
    [calendarPersistence]:['guarded:UserCalendarAction.create','guarded:UserPeriodRecord.create'],[calendarGrant]:['guarded:UserHealthConsent.create','guarded:UserHealthConsentEvent.create','guarded:UserPeriodRecord.create']};
  const writes=[];
  for(const [file,code] of Object.entries(sources)) {
    if(file.startsWith('/src/foundation/tests/')) continue;
    for(const node of syntaxNodes(code)) {
      if(node.type!=='CallExpression') continue;
      const fn=node.callee;
      const name=fn.type==='Identifier'?fn.name:fn.computed?fn.property?.value:fn.property?.name;
      if (file === dailyPersistence && name === 'create') {
        const fields = node.arguments?.[0]?.properties;
        const anonymous = fn.object?.name === 'store' && node.arguments.length === 1 &&
          fields?.length === 1 && fields[0].shorthand && fields[0].key?.name === 'slot_key';
        writes.push({ file, operation: anonymous ? 'neutral-allocation' : 'UNREVIEWED_DAILY_INSERT' });
        continue;
      }
      const operation=fn.type==='MemberExpression' && seedMethods.includes(name) ? (file === welcomeTerms ? (fn.object.name ?? 'other') + '.' + name : name) : calendarWriter(file,node,name) || cycleWriter(file,node,name) || journeyWriter(file,node,name);
      if(operation) writes.push({file,operation});
    }
  }
  const unexpected=writes.filter(w=>!Object.hasOwn(allowed,w.file)||!(methods[w.file]||['create']).includes(w.operation));
  const changedAllowlistedCounts=Object.entries(allowed).filter(([file,count])=>{
    const actual=writes.filter(w=>w.file===file);
    return actual.length!==count || ([cyclePersistence,dailyPersistence].includes(file) && new Set(actual.map(w=>w.operation)).size!==count);
  }).map(([file])=>file);
  const onboardingWriteCalls=writes.filter(w=>w.file===onboardingAdapter || w.file===cyclePersistence).length;
  return {ok:unexpected.length===0&&changedAllowlistedCounts.length===0,unexpected,changedAllowlistedCounts,metadataWriteCalls:writes.length-onboardingWriteCalls,onboardingWriteCalls,scope:'STATIC_IMPORT_SEED_CALL_INSPECTION'};
}
