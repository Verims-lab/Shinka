import { OnboardingError, normalizeGeoNamesPlace } from './onboardingValidation.js';
import { GeoNamesError, classifyGeoNamesTransport } from './geonamesDiagnostics.js';
import { isGuardRateLimit } from './geonamesGuard.js';
// Birthplace search (v1.0, 26.10.2026): the provider only collects A+P name candidates;
// Shinka's literal, case-insensitive substring rule on the displayed name decides.
export const PLACE_SEARCH_LIMITS=Object.freeze({minLength:3,pageSize:50,maxPages:4});
const matchKey=(value,language)=>value.normalize('NFC').toLocaleLowerCase(language);
export const placeNameMatches=(name,query,language='en')=>matchKey(name,language).includes(matchKey(query.trim(),language));
const placeKind=raw=>raw.fcl==='P'?'PLACE':/^PCL/.test(raw.fcode??'')?'COUNTRY':'REGION';
const text=value=>typeof value==='string'&&value.trim()&&value.length<=200?value.trim():null;
const placeRegion = raw => raw.fcode === 'ADM1' || placeKind(raw) === 'COUNTRY' ? null : text(raw.adminName1);
const population = raw => Number.isSafeInteger(raw.population) && raw.population > 0 ? raw.population : 0;
// Country — Region before the name, only levels that exist; never repeated or invented.
export function placePath(raw,name){
  const parts=[];
  const levels=placeKind(raw)==='COUNTRY'?[]:[text(raw.countryName),raw.fcode==='ADM1'?null:text(raw.adminName1)];
  for(const part of levels)if(part&&part!==name&&!parts.includes(part))parts.push(part);
  return parts;
}
export function sanitizePlaceQuery(input) {
  if(typeof input!=='string')throw new OnboardingError('GEONAMES_QUERY_INVALID','birthplace',400);
  const query=input.normalize('NFKC').trim().replace(/\s+/g,' ');
  if([...query].length<PLACE_SEARCH_LIMITS.minLength||query.length>80||!/^[\p{L}\p{M}\p{N}\s'’.,()-]+$/u.test(query))throw new OnboardingError('GEONAMES_QUERY_INVALID','birthplace',400);
  return query;
}
export function createGeoNamesAdapter({username,fetcher=fetch,timeoutMs=8000,timers={set:(fn,ms)=>setTimeout(fn,ms),clear:timer=>clearTimeout(timer)}}) {
  const configuredUsername=typeof username==='string'?username.trim():'';
  const request=async(path,params,{maxBytes=100000,deadlineMs=timeoutMs}={})=>{
    if(!configuredUsername)throw new GeoNamesError('GEONAMES_SECRET_MISSING',null,null,'CONFIGURATION');
    // Server-owned HTTPS destination. Client input can never override its host/path.
    const url=new URL(`https://secure.geonames.org/${path}`);
    Object.entries({...params,username:configuredUsername}).forEach(([key,value])=>Array.isArray(value)?value.forEach(item=>url.searchParams.append(key,String(item))):url.searchParams.set(key,String(value)));
    const abort=new AbortController();let timer,httpStatus=null,stage='FETCH';
    try {
      return await Promise.race([
        (async()=>{
          const response=await fetcher(url,{signal:abort.signal,redirect:'manual'});
          try {
            // A late response after the deadline must be discarded, never parsed.
            if(abort.signal.aborted)return;
            httpStatus=response.status;
            if((httpStatus>=300&&httpStatus<400)||response.type==='opaqueredirect'){
              // Never inspect Location or follow it. Keep the existing safe contract.
              stage='RESPONSE_VALIDATION';
              throw new GeoNamesError('GEONAMES_HTTP_ERROR',httpStatus,null,stage,'REDIRECT_REJECTION');
            }
            stage='RESPONSE_BODY';
            let text;
            if(maxBytes>100000&&response.body){
              // Larger list envelopes are streamed with an actual allocation bound.
              const reader=response.body.getReader(),decoder=new TextDecoder();let bytes=0;const parts=[];
              try{
                for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;
                  if(bytes>maxBytes){try{await reader.cancel();}catch{/* Preserve the bounded-response error. */}throw new GeoNamesError('GEONAMES_INVALID_RESPONSE',response.status,null,'RESPONSE_VALIDATION');}
                  parts.push(decoder.decode(value,{stream:true}));
                }
                parts.push(decoder.decode());text=parts.join('');
              }finally{reader.releaseLock();}
            }else text=await response.text();
            stage='RESPONSE_VALIDATION';
            if(new TextEncoder().encode(text).byteLength>maxBytes)throw new GeoNamesError('GEONAMES_INVALID_RESPONSE',response.status);
            let data;
            try{data=JSON.parse(text);}catch{throw new GeoNamesError(response.ok?'GEONAMES_INVALID_RESPONSE':'GEONAMES_HTTP_ERROR',response.status);}
            if(!data||typeof data!=='object'||Array.isArray(data))throw new GeoNamesError(response.ok?'GEONAMES_INVALID_RESPONSE':'GEONAMES_HTTP_ERROR',response.status);
            if(Object.hasOwn(data,'status')){
              if(!data.status||!Number.isInteger(data.status.value))throw new GeoNamesError('GEONAMES_INVALID_RESPONSE',response.status);
              // GeoNames documents status 15 as "no result found". It is empty only
              // for a successful search, never a valid selected-ID lookup.
              if(response.ok&&path==='searchJSON'&&data.status.value===15)return {data:{geonames:[],totalResultsCount:0},httpStatus:response.status};
              throw new GeoNamesError('GEONAMES_PROVIDER_REJECTED',response.status,data.status.value);
            }
            if(!response.ok)throw new GeoNamesError('GEONAMES_HTTP_ERROR',response.status);
            return {data,httpStatus:response.status};
          } finally {
            // Redirects, unread failed bodies and late responses share cleanup.
            // Await within the request deadline; consume cancellation rejections.
            try{if(response.body&&!response.bodyUsed&&!response.body.locked)await response.body.cancel();}catch{/* No raw cleanup error or replacement of the primary failure. */}
          }
        })(),
        new Promise((_,reject)=>{timer=timers.set(()=>{abort.abort();reject(new GeoNamesError('GEONAMES_REQUEST_TIMEOUT',httpStatus,null,stage,'TIMEOUT'));},Math.min(timeoutMs,deadlineMs));}),
      ]);
    }catch(error){
      if(error instanceof GeoNamesError){
        if(error.failureStage==='UNKNOWN')error.failureStage=stage;
        throw error;
      }
      // The guard's own limit decision passes through unchanged (429 + retry).
      if(isGuardRateLimit(error))throw error;
      throw new GeoNamesError(abort.signal.aborted?'GEONAMES_REQUEST_TIMEOUT':'GEONAMES_NETWORK_ERROR',httpStatus,null,stage,abort.signal.aborted?'TIMEOUT':classifyGeoNamesTransport(error));
    }finally{timers.clear(timer);}
  };
  const normalize=(raw,httpStatus)=>{
    try{return normalizeGeoNamesPlace(raw);}catch{throw new GeoNamesError('GEONAMES_INVALID_RESPONSE',httpStatus,null,'RESPONSE_VALIDATION');}
  };
  return {
    search:async(query,language,page=0)=>{
      const q=sanitizePlaceQuery(query),lang=language==='tr'?'tr':'en',{pageSize,maxPages}=PLACE_SEARCH_LIMITS;
      if(!Number.isSafeInteger(page)||page<0||page>=maxPages)throw new OnboardingError('INVALID_REQUEST',null,400);
      const startRow=page*pageSize;
      const {data,httpStatus}=await request('searchJSON',{q,isNameRequired:'true',featureClass:['A','P'],maxRows:pageSize,startRow,lang,style:'FULL',orderby:'population'},{maxBytes:1048576});
      if(!Array.isArray(data.geonames)||data.geonames.length>pageSize)throw new GeoNamesError('GEONAMES_INVALID_RESPONSE',httpStatus,null,'RESPONSE_VALIDATION');
      const total=Number.isSafeInteger(data.totalResultsCount)&&data.totalResultsCount>=0?data.totalResultsCount:startRow+data.geonames.length;
      const seen=new Set(),places=[];
      for(const raw of data.geonames){
        const place=normalize(raw,httpStatus);
        if(!['A','P'].includes(raw.fcl)||seen.has(place.birthplace_geonames_id)||!placeNameMatches(place.birthplace_name,q,lang))continue;
        seen.add(place.birthplace_geonames_id);
        const region = placeRegion(raw), kind = placeKind(raw);
        // Exact settlement names precede a same-named state or county; within
        // each group use the provider's population when present.
        const exactSettlement = kind === 'PLACE' && matchKey(place.birthplace_name,lang) === matchKey(q,lang);
        places.push({ exactSettlement, rank:population(raw), place:{...place,...(region ? {birthplace_region_name:region} : {}),place_kind:kind,place_path:placePath(raw,place.birthplace_name)} });
      }
      const more=data.geonames.length>0&&startRow+data.geonames.length<total;
      // One provider page per explicit request; never a background sweep of all pages.
      return {places:places.sort((a,b)=>Number(b.exactSettlement)-Number(a.exactSettlement)||b.rank-a.rank).map(row=>row.place),page,next_page:more&&page+1<maxPages?page+1:null,limited:more&&page+1>=maxPages};
    },
    resolve:async(id)=>{
      if(!Number.isSafeInteger(id)||id<=0)throw new OnboardingError('BIRTHPLACE_SELECTION_REQUIRED','birthplace');
      const {data,httpStatus}=await request('getJSON',{geonameId:id,style:'FULL'});
      if(!['A','P'].includes(data.fcl))throw new GeoNamesError('GEONAMES_INVALID_RESPONSE',httpStatus,null,'RESPONSE_VALIDATION');
      const place=normalize(data,httpStatus);
      if(place.birthplace_geonames_id!==id)throw new GeoNamesError('GEONAMES_INVALID_RESPONSE',httpStatus,null,'RESPONSE_VALIDATION');
      const region=placeRegion(data);
      return region ? {...place,birthplace_region_name:region} : place;
    },
  };
}