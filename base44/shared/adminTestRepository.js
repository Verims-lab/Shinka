import { physicalName } from './domainSchemas.js';
import { readPrivacyRequests, checkPrivacy, validatePrivacyRequests, PRIVACY_REQUEST_FIELDS } from './privacyPolicy.js';
import { deleteAndVerifyAbsent } from './ownedCleanup.js';
import { isExactEntityId, readExactEntity } from './readExactEntity.js';
import { testDeletionPass } from './testDeletionPass.js';
import { DELETED_ENTITIES, RETAINED_ENTITIES, OPERATION_ENTITY, OPERATION_FIELDS, projectOperation, testToolError, hashToolValue } from './adminTestPolicy.js';

// SDK 0.8.54 positional pagination. Health values/snapshots are never selected;
// name/email are selected only for the admin's explicit target lookup/preview.
const pageSize = 100;
const operationFields = [...OPERATION_FIELDS, 'user_id', 'kind', 'request_key'];
const accessFields = [...new Set([...operationFields, ...PRIVACY_REQUEST_FIELDS])];
const baseFields = ['id', 'user_id', 'updated_date'];
const extras = {
  user_profile: ['account_status'],
  notification_delivery: ['daily_message_id', 'delivery_status'],
  health_data_deletion_job: ['protection_event_id', 'job_status'],
  admin_audit_log: ['admin_user_id', 'target_user_id'],
};
export function createTestRepository(client, { clock = () => performance.now(), pass = testDeletionPass(clock), ownerById = false } = {}) {
  const entities = client.asServiceRole.entities;
  async function scan(name, query, fields, bounded = 20000) {
    const result = [], seen = new Set();
    for (let offset = 0; offset <= bounded; offset += pageSize) {
      const rows = await entities[name].filter(query, 'id', pageSize, offset, fields);
      if (!Array.isArray(rows) || rows.length > pageSize) testToolError('TEST_READ_UNCONFIRMED', 503);
      for (const row of rows) {
        if (!row?.id || seen.has(row.id)) testToolError('TEST_PAGINATION_CONFLICT');
        seen.add(row.id);
        result.push(Object.fromEntries(fields.filter(key => row[key] !== undefined).map(key => [key, row[key]])));
      }
      if (result.length > bounded) testToolError('TEST_SCOPE_TOO_LARGE', 503);
      if (rows.length < pageSize) return result;
    }
    testToolError('TEST_SCOPE_TOO_LARGE', 503);
  }
  async function owned(entity, target) {
    const rows = await scan(physicalName(entity), { user_id: target }, [...baseFields, ...(extras[entity] || [])]);
    if (rows.some(row => row.user_id !== target)) testToolError('TEST_OWNER_CONFLICT', 403);
    return rows;
  }
  async function scopedPage(name, target, fields, limit = pageSize, query = {}) {
    const rows = await entities[name].filter({ ...query, user_id: target }, 'id', limit, 0, fields);
    if (!Array.isArray(rows) || rows.length > limit || rows.some(row=>!row.id || row.user_id!==target) || new Set(rows.map(row=>row.id)).size!==rows.length) testToolError('TEST_OWNER_CONFLICT',403);
    return rows;
  }
  const ownedPage = (entity,target,limit=pageSize) => scopedPage(physicalName(entity),target,[...baseFields,...(extras[entity]||[])],limit);
  const calendarPage = (target,limit=pageSize) => scopedPage('UserCalendarAction',target,['id','user_id'],limit);
  async function pendingPage(target,limit=pageSize) {
    const rows=await scopedPage('NotificationDelivery',target,['id','user_id','delivery_status'],limit,{delivery_status:{$in:['PENDING','FAILED']}});
    if(rows.some(row=>!['PENDING','FAILED'].includes(row.delivery_status)))testToolError('TEST_READ_UNCONFIRMED',503);
    return rows;
  }
  async function user(target, includeIdentity = false) {
    const exact = ownerById && !includeIdentity && isExactEntityId(target);
    const stored = exact ? await readExactEntity(entities.User, target) : undefined;
    const rows = exact ? (stored === null ? [] : [stored]) : await entities.User.filter({ id: target }, 'id', 2, 0, includeIdentity ? ['id', 'role', 'full_name', 'email'] : ['id', 'role']);
    if (!Array.isArray(rows) || rows.length > 1 || rows.some(row => row?.id !== target || !['admin', 'user'].includes(row.role))) testToolError('TEST_USER_READ_UNCONFIRMED');
    const row = rows[0];
    return row ? { id: row.id, role: row.role, full_name: !exact ? row.full_name || null : null, email: !exact ? row.email || null : null } : null;
  }
  async function operation(target, id) {
    const rows = await scan(OPERATION_ENTITY, { target_id: target, operation_id: id }, operationFields, 100);
    if (rows.length > 1 || rows.some(row => row.target_id !== target || row.operation_id !== id)) testToolError('TEST_OPERATION_STATE_INVALID');
    return rows[0] ? projectOperation(rows[0]) : null;
  }
  async function lifecycle(target) {
    const rows = await scan(OPERATION_ENTITY, { target_id: target }, operationFields);
    return activeOperation(rows, target);
  }
  function activeOperation(rows, target) {
    if (rows.some(row => row.target_id !== target)) testToolError('TEST_OWNER_CONFLICT', 403);
    const active = rows.map(projectOperation).filter(row => row.status !== 'COMPLETED' || row.operation === 'DELETE_USER');
    if (active.length > 1) testToolError('TEST_OPERATION_STATE_INVALID');
    return active[0] || null; // Completed DELETE is a permanent tombstone.
  }
  // One fresh server-side read, after Terms where applicable. Completed
  // withdrawals are history, except for the applicationSession revision.
  // Never exclude a completed DELETE, a reset or an unknown restriction.
  async function restrictionRows(owner, revision) {
    const privacyScope = revision ? [{ user_id: owner }] : [
      { user_id: owner, status: { $ne: 'COMPLETED' } },
      { user_id: owner, kind: { $ne: 'WITHDRAW_HEALTH' } },
    ];
    const rows = await scan(OPERATION_ENTITY, { $or: [{ target_id: owner }, ...privacyScope] }, accessFields);
    const privacy = validatePrivacyRequests(rows.filter(row => row.user_id != null), owner);
    const current = activeOperation(rows.filter(row => row.user_id == null), owner);
    return { current, privacy };
  }
  async function restrictions(owner, { health = false, revision = false } = {}) {
    const { current, privacy } = await restrictionRows(owner, revision);
    return { current, privacy: checkPrivacy(privacy, health) };
  }
  // Privacy recovery must see its own deletion request even while normal
  // admissions are denied. Preserve most-recent-first request semantics.
  async function privacyState(owner) {
    const { current, privacy } = await restrictionRows(owner, true);
    return { current, requests: privacy.sort((a, b) => b.requested_at.localeCompare(a.requested_at)) };
  }
  async function target(targetId, identity = undefined, { deletionGuard = false } = {}) {
    const privacy = await readPrivacyRequests(client, targetId);
    if (privacy.some(row => row.kind === 'DELETE_ACCOUNT' || row.status !== 'COMPLETED')) testToolError('PRIVACY_OTHER_OPERATION_PENDING');
    if(identity===undefined)identity=await user(targetId,true);
    if (!identity && !deletionGuard) testToolError('TEST_USER_NOT_FOUND', 404);
    identity ||= {id:targetId,role:'deleted'};
    // Deletion admission needs current identity/roster and open jobs, not a
    // profile that this same operation will remove. Lookup/reset still read it.
    const profiles = deletionGuard ? [] : await owned('user_profile', targetId);
    if (profiles.length > 1) testToolError('DUPLICATE_OWNER_STATE');
    if (profiles[0] && !['ACTIVE', 'INACTIVE'].includes(profiles[0].account_status)) testToolError('TEST_ACCOUNT_STATE_INVALID');
    const jobs = await owned('health_data_deletion_job', targetId);
    const admins = identity.role === 'admin' ? await entities.User.filter({ role: 'admin' }, 'id', 2, 0, ['id', 'role']) : [];
    if (!Array.isArray(admins) || admins.some(row => row.role !== 'admin')) testToolError('TEST_USER_READ_UNCONFIRMED');
    return { id: identity.id, role: identity.role, full_name: identity.full_name, email: identity.email, account_status: profiles[0]?.account_status || 'NO_PROFILE', open_deletion: jobs.some(row => row.job_status !== 'COMPLETED'), last_admin: identity.role === 'admin' && admins.length < 2 };
  }
  async function impact(targetId) {
    const records = {};
    for (const entity of [...DELETED_ENTITIES, ...RETAINED_ENTITIES.filter(e => !['admin_audit_log', 'system_error_log'].includes(e))]) records[entity] = await owned(entity, targetId);
    // Both outgoing and incoming indirect edges are checked, including children
    // with a forged owner. Never delete that child or silently repair its owner.
    const edges = [
      ['notification_delivery', 'daily_message_id', 'user_daily_message'],
      ['health_data_deletion_job', 'protection_event_id', 'data_protection_event'],
    ];
    for (const [child, field, parent] of edges) {
      const parentIds = new Set(records[parent].map(row => row.id));
      if (records[child].some(row => !parentIds.has(row[field]))) testToolError('TEST_REFERENCE_CONFLICT');
      const ids = [...parentIds];
      for (let offset = 0; offset < ids.length; offset += pageSize) {
        const batch = ids.slice(offset, offset + pageSize);
        const incoming = await scan(physicalName(child), { [field]: { $in: batch } }, ['id', 'user_id', field]);
        if (incoming.some(row => row.user_id !== targetId || !batch.includes(row[field]))) testToolError('TEST_REFERENCE_CONFLICT');
      }
    }
    const audit = await scan('AdminAuditLog', { $or: [{ admin_user_id: targetId }, { target_user_id: targetId }] }, ['id', 'admin_user_id', 'target_user_id', 'updated_date']);
    if (audit.some(row => row.admin_user_id !== targetId && row.target_user_id !== targetId)) testToolError('TEST_OWNER_CONFLICT', 403);
    records.admin_audit_log = audit;
    records.calendar_actions = await scan('UserCalendarAction', { user_id: targetId }, ['id', 'user_id', 'updated_date']);
    if (records.calendar_actions.some(row => row.user_id !== targetId)) testToolError('TEST_OWNER_CONFLICT', 403);
    const counts = Object.fromEntries(Object.entries(records).map(([entity, rows]) => [entity, rows.length]));
    const pending = records.notification_delivery.filter(row => ['PENDING', 'FAILED'].includes(row.delivery_status));
    return { counts, pending_notifications: pending.length, hash: await hashToolValue(records) };
  }
  async function cleanup(entity, targetId) {
    if (!DELETED_ENTITIES.includes(entity)) testToolError('INVALID_TEST_SCOPE');
    // Snapshot the first bounded page. Every resumed pass starts at offset zero;
    // deleting from a shrinking collection cannot skip later rows.
    const rows=await ownedPage(entity,targetId);
    for (const row of rows) {pass.spend();await deleteOwned(physicalName(entity), row.id, targetId);pass.confirmed();}
    if (rows.length && (await ownedPage(entity,targetId,1)).length) {pass.more();testToolError(rows.length===pageSize ? 'TEST_CLEANUP_MORE_REQUIRED' : 'TEST_DELETE_UNCONFIRMED',503);}
    if (entity === 'user_period_record') {
      const actions = await calendarPage(targetId);
      for (const row of actions) { pass.spend(); await deleteOwned('UserCalendarAction', row.id, targetId); pass.confirmed(); }
      if (actions.length && (await calendarPage(targetId,1)).length) {pass.more();testToolError(actions.length===pageSize?'TEST_CLEANUP_MORE_REQUIRED':'TEST_DELETE_UNCONFIRMED',503);}
    }
  }
  async function deleteOwned(name, id, targetId) {
    await deleteAndVerifyAbsent(entities, name, id, { user_id: targetId }, 'TEST_DELETE_UNCONFIRMED');
  }
  async function stopNotifications(targetId) {
    const rows=await pendingPage(targetId);
    for (const row of rows) {
      pass.spend(); await entities.NotificationDelivery.update(row.id, { delivery_status: 'SKIPPED', error_code: 'ADMIN_TEST_USER_DELETED' });
      const saved=await entities.NotificationDelivery.filter({id:row.id,user_id:targetId},'id',2,0,['id','user_id','delivery_status']);
      if(!Array.isArray(saved)||saved.length!==1||saved[0].id!==row.id||saved[0].user_id!==targetId||saved[0].delivery_status!=='SKIPPED')testToolError('TEST_DELETE_UNCONFIRMED',503);
      pass.confirmed();
    }
    if (rows.length && (await pendingPage(targetId,1)).length) {pass.more();testToolError(rows.length===pageSize?'TEST_CLEANUP_MORE_REQUIRED':'TEST_DELETE_UNCONFIRMED',503);}
  }
  async function deleteUser(id) {
    pass.spend();
    try { await entities.User.delete(id); }
    catch (error) {
      if (error.code !== 'TEST_STORAGE_NOT_FOUND' && (error?.response?.status || error?.status) !== 404) throw error;
      if (await user(id)) throw error;
    }
    if(await user(id))testToolError('TEST_DELETE_UNCONFIRMED',503);
    pass.confirmed();
  }
  return { user, target, impact, operation, lifecycle, restrictions, privacyState, owned, hasOwned: async (entity,target) => (await ownedPage(entity,target,1)).length>0, cleanup, stopNotifications, calendarActions: target => calendarPage(target,1), hasPendingNotifications: async target => (await pendingPage(target,1)).length>0, deleteUser };
}