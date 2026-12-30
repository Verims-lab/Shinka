// The schema-only release generator and the operator's read-only gate use
// exactly the same frozen source list. No user identifiers or data are emitted.
export const baseline154 = 'e1316d4f2896b39848926159f8869ccb177eb4e7';
export const retired154 = [
  'AdminTestOperation', 'UserPrivacyRequest', 'UserCyclePhaseDay',
  'UserCyclePrediction', 'UserPatternSummary', 'CyclePhaseLookup',
];
export const application154 = '6ad5190f4845d4e3af03b420';

// Standalone function embedded into the generated CLI script. No dependency on
// local modules or process environment. Run twice with writers quiescent.
export async function checkStorage154(client, application, retired, applyQuota = false) {
  if (client.getConfig()?.appId !== application) throw Error('UNREVIEWED_APPLICATION');
  const read = async (name, query, limit, fields = ['id']) => {
    const rows = await client.entities[name].filter(query, 'id', limit, 0, fields);
    if (!Array.isArray(rows) || rows.length > limit || rows.some(row => !row?.id) ||
        new Set(rows.map(row => row.id)).size !== rows.length) throw Error('INVALID_SAMPLE_' + name);
    return rows;
  };
  // The approved starting inventory has zero rows in every retiring schema.
  // There is nothing to copy. Never overwrite a later tombstone, withdrawal,
  // recovery receipt or unexpected cache by assuming this is still true.
  async function quota() {
    const rows = await read('GeoNamesDailyQuota', {}, 2, ['id','scope','revision','window_hour','buckets','quota_date','count']);
    const q = rows[0];
    const natural = n => Number.isSafeInteger(n) && n >= 0;
    if (rows.length !== 1 || q.scope !== 'APP_CREDITS_V1' || !natural(q.revision) ||
        !natural(q.window_hour) || q.window_hour > Math.floor(Date.now()/3600000) ||
        !Array.isArray(q.buckets) || q.buckets.length > 25 ||
        q.buckets.some(b => !natural(b?.hour) || b.hour > q.window_hour || b.hour < q.window_hour-24 ||
          !natural(b.credits) || b.credits > 8000) ||
        new Set(q.buckets.map(b => b.hour)).size !== q.buckets.length)
      throw Error('REVIEW_QUOTA');
    return q;
  }
  const inspect = async () => {
    for (const name of retired) {
      if ((await read(name, {}, 1)).length) throw Error('REVIEW_NONEMPTY_' + name);
    }
    const journal = await read('OwnerRestriction', {}, 1);
    if (journal.length) throw Error('REVIEW_NEW_ACTIVITY');
    const result = {};
    for (const [name, count] of Object.entries({
      PrivacyRecoveryReceipt: 0, MessageCategoryLookup: 6, MessageCategoryMapping: 240,
      MessagePair: 260, MoonPhaseLookup: 112, UserTermsAcceptance: 2, UserDailyMessage: 3,
    })) {
      const rows = await read(name, {}, count + 1);
      if (rows.length !== count) throw Error('REVIEW_COUNT_' + name);
      result[name] = rows.map(row => row.id);
    }
    for (const name of ['UserProfile', 'UserPreferences']) {
      const rows = await read(name, {}, 3, ['id', 'user_id']);
      if (rows.length !== 2 || rows.some(r => !r.user_id) || new Set(rows.map(r => r.user_id)).size !== rows.length)
        throw Error('REVIEW_OWNERS_' + name);
      result[name] = rows.map(r => [r.id, r.user_id]);
    }
    const admins = await read('User', { role: 'admin' }, 6, ['id', 'role']);
    if (!admins.length || admins.length >= 6 || admins.some(row => row.role !== 'admin')) throw Error('REVIEW_ADMIN_ROSTER');
    result.User = admins.map(row => row.id);
    return { inventory: JSON.stringify(result), counter: await quota() };
  };
  const first = await inspect(), { inventory, counter } = await inspect();
  if (inventory !== first.inventory || JSON.stringify(first.counter) !== JSON.stringify(counter))
    throw Error('INVENTORY_CHANGED');
  const keys = ['quota_date','count'].filter(k => Object.hasOwn(counter,k));
  let writes = 0;
  if (applyQuota && keys.length) {
    // Deliberately one row and two named, obsolete fields at most. The
    // conditional update must never reset a credit, window or revision.
    const { id, scope, revision, window_hour } = counter;
    const query = { id, scope, revision, window_hour };
    for (const key of keys) {
      const value = counter[key];
      if (value != null && (key === 'count' ? !Number.isSafeInteger(value) || value < 0 :
          typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))) throw Error('REVIEW_QUOTA_METADATA');
      query[key] = value;
    }
    const change = { $unset: Object.fromEntries(keys.map(k => [k, ''])) };
    const result = await client.entities.GeoNamesDailyQuota.updateMany(query, change);
    if (result?.success !== true || result.updated !== 1 || result.has_more !== false)
      throw Error('REVIEW_QUOTA_ACK');
    writes = 1;
    const saved = await quota();
    if (saved.id !== id || saved.revision !== revision || saved.window_hour !== window_hour ||
        JSON.stringify(saved.buckets) !== JSON.stringify(counter.buckets) ||
        ['quota_date','count'].some(k => Object.hasOwn(saved,k))) throw Error('REVIEW_QUOTA_READBACK');
  }
  return { result: keys.length && !applyQuota ? 'REVIEW_QUOTA_METADATA' : 'EMPTY_SOURCES_RECONFIRMED',
    application, retired, passes: 2, writes, legacyFieldsFound: keys.length,
    ownerLoginVerified: false, schemaRemovalVerified: false, releaseAuthorized: false };
}

// Use the CLI's injected client only. Do not include runtime errors or rows.
function operatorScript(applyQuota, retired) {
  return `${checkStorage154.toString()}
try {
  console.log(JSON.stringify(await checkStorage154(base44, '${application154}', ${JSON.stringify(retired)}, ${applyQuota})));
} catch (error) {
  const reason = String(error?.message || '');
  console.log(JSON.stringify({ result:'BLOCKED', reason:/^(REVIEW_|UNREVIEWED_|INVENTORY_|INVALID_SAMPLE_)[A-Za-z_]+$/.test(reason) ? reason : 'UNCONFIRMED_READ' }));
  throw Error('STORAGE_154_BLOCKED');
}
`;
}
export const storageGateSource = (retired = retired154) => operatorScript(false, retired);
export const quotaCleanupSource = (retired = retired154) => operatorScript(true, retired);
