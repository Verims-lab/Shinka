import { INTERNAL_TOOLING_ENTITIES } from '../base44/shared/domainContract.js';
import fs from 'node:fs';
import path from 'node:path';
import { DOMAIN_SCHEMAS, physicalName, base44Schema, LEGACY_DAILY_TEXT_FIELDS, DAILY_SCHEMA_PHASE } from '../base44/shared/domainSchemas.js';
import { ACCESS_MATRIX } from '../base44/shared/domainSecurity.js';
export function inspectDomainSchemas(root) {
  const dir=path.join(root,'base44/entities');
  const files=fs.readdirSync(dir).filter(f=>/\.jsonc?$/.test(f));
  const expected=Object.keys(DOMAIN_SCHEMAS).map(physicalName);
  const all=files.map(file=>({file,entity:JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'))}));
  const internalNames = new Set(INTERNAL_TOOLING_ENTITIES.map(row => row.name));
  const intents = all.filter(({entity}) => entity.name === 'WelcomeTermsIntent');
  const fields = ['receipt_hash','version','expires_at','binding'];
  const welcomeIntentPolicy = intents.length === 1 && intents.every(({file,entity}) =>
    file === 'WelcomeTermsIntent.jsonc' && ['create','read','update','delete'].every(op => entity.rls?.[op] === false) &&
    Object.keys(entity.properties ?? {}).length === fields.length && fields.every(key => entity.required?.includes(key) && entity.properties[key]?.type === 'string') &&
    entity.properties.receipt_hash.pattern === '^[a-f0-9]{64}$' && entity.properties.binding.pattern === '^(OPEN|CANCELLED|[a-f0-9]{64})$' &&
    entity.properties.version.maxLength === 80 && entity.properties.expires_at.format === 'date-time');
  const unexpected=all.filter(({entity})=>!expected.includes(entity.name)&&entity.name !== 'User' && !internalNames.has(entity.name)).map(({entity})=>entity.name);
  const mismatches=[];
  for(const logical of Object.keys(DOMAIN_SCHEMAS)) {
    const found=all.filter(({entity})=>entity.name===physicalName(logical));
    if(found.length!==1 || found[0].file!==`${physicalName(logical)}.jsonc` || JSON.stringify(found[0].entity)!==JSON.stringify(base44Schema(logical))) mismatches.push(logical);
  }
  const daily = all.find(({entity})=>entity.name==='UserDailyMessage')?.entity;
  const legacyFieldsAbsent = !!daily && LEGACY_DAILY_TEXT_FIELDS.every(key=>!Object.hasOwn(daily.properties,key) && !daily.required.includes(key));
  // Source inspection proves the checked-in schema only, never current hosted data.
  return {dailyCompatibility:{phase:DAILY_SCHEMA_PHASE,optionalLegacyFields:[],valid:legacyFieldsAbsent,cleanupVerified:false,scope:'REPOSITORY_ONLY'},expected:expected.length,present:all.filter(({entity})=>expected.includes(entity.name)).length,unexpected,mismatches,
    welcomeIntentPolicy,internal:all.filter(({entity})=>internalNames.has(entity.name)).length,builtinUserSeparate:all.filter(({entity})=>entity.name==='User').length===1,
    termsPolicy:all.filter(({entity})=>entity.name==='UserTermsAcceptance').length===1&&all.filter(({entity})=>entity.name==='UserTermsAcceptance').every(({entity})=>['read','create','update','delete'].every(op=>entity.rls?.[op]===false)&&['user_id','terms_version','accepted_at','status','document_url','intent_id'].every(key=>entity.required?.includes(key))&&entity.properties.status.enum?.[0]==='ACCEPTED'),
    geoNamesQuotaPolicy:all.filter(({entity})=>entity.name==='GeoNamesDailyQuota').length===1&&all.filter(({entity})=>entity.name==='GeoNamesDailyQuota').every(({entity})=>['read','create','update','delete'].every(op=>entity.rls?.[op]===false)&&entity.properties?.buckets?.maxItems===25&&entity.properties?.revision?.type==='integer'&&entity.properties?.scope?.enum?.[0]==='APP_CREDITS_V1'&&Object.keys(entity.properties).length===4&&['scope','revision','window_hour','buckets'].every(key=>Object.hasOwn(entity.properties,key))),
    healthHistoryPolicy:all.filter(({entity})=>entity.name==='InternalHealthRun').every(({entity})=>['read','create','update','delete'].every(op=>entity.rls?.[op]===false)),
    testOperationPolicy:all.filter(({entity})=>entity.name==='OwnerRestriction').length===1&&all.filter(({entity})=>entity.name==='OwnerRestriction').every(({entity})=>['read','create','update','delete'].every(op=>entity.rls?.[op]===false)&&!Object.hasOwn(entity,'unique_fields')&&!Object.hasOwn(entity.properties,'birth_date')&&!Object.hasOwn(entity.properties,'payload')),
    calendarActionPolicy:all.filter(({entity})=>entity.name==='UserCalendarAction').length===1&&all.filter(({entity})=>entity.name==='UserCalendarAction').every(({entity})=>['read','create','update','delete'].every(op=>entity.rls?.[op]===false)),
    notificationSchedulePolicy:all.filter(({entity})=>entity.name==='NotificationSchedule').length===1&&all.filter(({entity})=>entity.name==='NotificationSchedule').every(({entity})=>['read','create','update','delete'].every(op=>entity.rls?.[op]===false)&&!Object.hasOwn(entity.properties,'user_id')&&!Object.hasOwn(entity.properties,'token')),
    privacyPolicies:['OwnerRestriction','PrivacyRecoveryReceipt'].every(name=>all.filter(({entity})=>entity.name===name).length===1&&all.filter(({entity})=>entity.name===name).every(({entity})=>['read','create','update','delete'].every(op=>entity.rls?.[op]===false))),
    accessMatrixRows:ACCESS_MATRIX.length,accessMatrixComplete:ACCESS_MATRIX.every(row=>Object.keys(row).length===13),
    directOperationsDenied:all.filter(({entity})=>expected.includes(entity.name)).every(({entity})=>['read','create','update','delete'].every(op=>entity.rls?.[op]===false)),
    source:'PHYSICAL_REPOSITORY_SCHEMAS_NOT_DEPLOYMENT_PROOF'};
}
