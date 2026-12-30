import { application154, checkStorage154 } from './storage154.mjs';
export const source154 = '413bdb3eb9aa81aaa980c783d03f559798b1b17a';

// Embedded, bounded release-time check. The reviewed cutover inventory is
// deliberately small. Stop on activity instead of discarding or rewriting it.
// Never emit owner data, dates, slot secrets, content, or raw SDK errors.
export async function checkDaily155(client, application, legacy, cleanup = false) {
  if (client.getConfig()?.appId !== application || (cleanup && !legacy)) throw Error('UNREVIEWED_SOURCE');
  const read = async (name, count, fields) => {
    const rows = await client.entities[name].filter({}, 'id', count+1, 0, ['id',...fields]);
    if (!Array.isArray(rows) || rows.length !== count || new Set(rows.map(r=>r.id)).size !== count ||
        rows.some(row=>typeof row.id !== 'string' || !row.id)) throw Error('REVIEW_DAILY_INVENTORY');
    return rows;
  };
  const validDay = day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10) === day;
  const inspect = async () => {
    const profiles = await read('UserProfile',2,['user_id','account_status','daily_slots',...(legacy ? ['daily_claims'] : [])]);
    const days = await read('UserDailyMessage',3,['user_id','shinka_date','timezone','category_id','message_pair_id','generated_at','slot_key']);
    const pairs = await read('MessagePair',260,['category_id']);
    const owners = new Set(profiles.map(row=>row.user_id));
    if (owners.size !== profiles.length || profiles.some(p=>!p.user_id || !['ACTIVE','INACTIVE'].includes(p.account_status) ||
        Object.hasOwn(p,'daily_slots'))) throw Error('REVIEW_PROFILE_STATE');
    const seen = new Set();
    for (const row of days) {
      const date = new Date(row.generated_at);
      if (!owners.has(row.user_id) || Object.hasOwn(row,'slot_key') || !validDay(row.shinka_date) ||
          !row.timezone || typeof row.generated_at !== 'string' || !Number.isFinite(date.getTime()) ||
          !row.category_id || !pairs.some(p=>p.id===row.message_pair_id && p.category_id===row.category_id))
        throw Error('REVIEW_ASSIGNMENT');
      const parts = new Intl.DateTimeFormat('en-CA',{timeZone:row.timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
      const local = ['year','month','day'].map(t=>parts.find(p=>p.type===t)?.value).join('-');
      const key = JSON.stringify([row.user_id,row.shinka_date]);
      if (local !== row.shinka_date || seen.has(key)) throw Error('REVIEW_DAILY_CONFLICT');
      seen.add(key);
    }
    const pending = profiles.filter(p=>Object.hasOwn(p,'daily_claims'));
    for (const profile of pending) {
      if (!legacy || typeof profile.daily_claims !== 'string') throw Error('REVIEW_OLD_CLAIM');
      const dates = profile.daily_claims.split(',');
      if (dates.length>3 || dates.some((day,i)=>!validDay(day) || (i && day<=dates[i-1]) ||
          !seen.has(JSON.stringify([profile.user_id,day])))) throw Error('REVIEW_UNMATCHED_CLAIM');
    }
    return { profiles, days, pending };
  };
  const first = await inspect(), snapshot = await inspect();
  if (JSON.stringify(first)!==JSON.stringify(snapshot)) throw Error('REVIEW_DAILY_DRIFT');
  let writes = 0;
  if (cleanup) {
    for (const {id,user_id,account_status,daily_claims} of snapshot.pending) {
      // Only after publisher cutover, while all writers are still stopped.
      const result = await client.entities.UserProfile.updateMany(
        { id,user_id,account_status,daily_claims,daily_slots:null }, { $unset:{ daily_claims:'' } });
      if (result?.success!==true || result.updated!==1 || result.has_more!==false) throw Error('REVIEW_CLAIM_ACK');
      writes++;
    }
    const saved = await inspect();
    if (saved.pending.length || JSON.stringify(saved.days)!==JSON.stringify(first.days) ||
        JSON.stringify(saved.profiles)!==JSON.stringify(first.profiles.map(({daily_claims,...rest})=>rest)))
      throw Error('REVIEW_CLAIM_READBACK');
  }
  return { result: !cleanup && snapshot.pending.length ? 'REVIEW_MATCHED_CLAIMS' : 'DAILY_CHECKED',
    matchedProfiles:snapshot.pending.length, writes, passes:2, historicalAssignments:3, releaseAuthorized:false };
}

export function dailyGateSource(legacy, cleanup = false) {
  // Only the 154 schema contains claims. Its six retired entities must
  // already be absent, independently confirmed from the schema export.
  const checkStorage = cleanup ? checkStorage154.toString() : '';
  const precondition = cleanup ? "if ((await checkStorage154(base44, app, [])).result !== 'EMPTY_SOURCES_RECONFIRMED') throw Error('REVIEW_STORAGE');" : '';
  return [checkStorage,checkDaily155.toString(),
    'try {', '  const app = '+JSON.stringify(application154)+';', precondition,
    '  console.log(JSON.stringify(await checkDaily155(base44, app, '+legacy+', '+cleanup+')));',
    '} catch (error) {',
    "  const reason = String(error?.message || '');",
    "  console.log(JSON.stringify({result:'BLOCKED',reason:/^(REVIEW_|UNREVIEWED_)[A-Z_]+$/.test(reason) ? reason : 'UNCONFIRMED_READ'}));",
    "  throw Error('DAILY_CUTOVER_BLOCKED');",'}',''].join('\n');
}
