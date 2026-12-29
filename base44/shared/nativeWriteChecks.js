import { InternalError } from './internalAuthorization.js';
import { DOMAIN_SCHEMAS, physicalName } from './domainSchemas.js';
import { createTestRepository } from './adminTestRepository.js';
import { assertPrivacyAccess, HEALTH_CLEANUP } from './privacyPolicy.js';

const dailyCreateCapabilities = new WeakMap();
export const guardedDailyCreate = client => dailyCreateCapabilities.get(client);

const mutations = new Set(['create', 'update', 'updateMany', 'upsert', 'delete', 'deleteMany', 'bulkCreate', 'bulkUpdate', 'importEntities']);
const productNames = new Set([...Object.keys(DOMAIN_SCHEMAS).map(physicalName), 'UserCalendarAction']);
const ownedNames = new Set([...Object.entries(DOMAIN_SCHEMAS).filter(([,s]) => s.properties.user_id).map(([name]) => physicalName(name)), 'UserCalendarAction']);
const fail = code => { throw new InternalError(code, 409); };

// All current owner-scoped updates use field assignments or a narrow unset.
// The admission decision applies to an existing owner, so preserve that identity.
export function assertWriteIdentity(method, change, owner) {
  if (method !== 'update' && method !== 'updateMany') return;
  const operations = method === 'update' ? [['$set', change]] : Object.entries(change || {});
  for (const [operator, fields] of operations) {
    if (!['$set', '$unset'].includes(operator) || !fields || typeof fields !== 'object' || Array.isArray(fields)) fail('WRITE_TARGET_CONFLICT');
    for (const key of Object.keys(fields)) {
      if (key.startsWith('$') || key === 'id' || key.startsWith('id.') || key.startsWith('user_id.') ||
          (key === 'user_id' && (operator !== '$set' || fields[key] !== owner))) fail('WRITE_TARGET_CONFLICT');
    }
  }
}

// Only a synchronously validated owner can replace the actor-only admission.
// No SDK read, write, or caller-controlled authorization is reused here; the
// following owner admission still performs the complete fresh actor, Terms,
// lifecycle and privacy checks. Invalid inputs retain the original auth-first
// behavior, while ID-only mutations still authenticate before target lookup.
function hasDirectOwner(name, method, args) {
  if (!ownedNames.has(name)) return false;
  try {
    let owners;
    if (['create', 'bulkCreate', 'upsert'].includes(String(method))) {
      const rows = Array.isArray(args[0]) ? args[0] : [args[0]];
      owners = rows.map(row => row?.user_id);
      if (!owners.length || owners.some(id => typeof id !== 'string' || !id)) return false;
      if (method === 'upsert' && (!(Array.isArray(args[1]?.key) ? args[1].key : [args[1]?.key]).includes('user_id') || rows.some(row => row?.id))) return false;
    } else if (['updateMany', 'deleteMany'].includes(String(method))) {
      if (typeof args[0]?.user_id !== 'string' || !args[0].user_id) return false;
      owners = [args[0].user_id];
    } else return false;
    assertWriteIdentity(method, args[1], owners[0]);
    return true;
  } catch { return false; }
}

// Request-scoped admission around every SDK mutation, not a distributed lock.
// Destructive admin cleanup has its own target-bound authorization/journal path.
// No global write-pause flag (017): per-owner lifecycle/consent/privacy checks only.
/** @param {any} client */
export function withNativeWriteChecks(client) {
  const repository = createTestRepository(client);
  const check = async (owner = null, health = false, authenticate = () => client.auth.me()) => {
    const actor = await authenticate();
    if (!owner) return actor;
    if (owner !== actor.id && actor.role !== 'admin') throw new InternalError('OWNER_REQUIRED', 403);
    if ((await repository.lifecycle(owner))?.operation === 'DELETE_USER') throw new InternalError('ACCOUNT_DELETION_IN_PROGRESS', 403);
    if (owner !== actor.id && !await repository.user(owner)) throw new InternalError('AUTH_REQUIRED', 401);
    await assertPrivacyAccess(client, owner, { health });
    return actor;
  };
  const mutate = async (name, handler, method, args, beforeWrite = null) => {
            if (!hasDirectOwner(name, method, args)) await check();
            let owners = [];
            const health = HEALTH_CLEANUP.includes(String(name)) || name === 'UserHealthConsent';
            if (ownedNames.has(name)) {
              if (['create', 'bulkCreate', 'upsert'].includes(String(method))) {
                const rows = Array.isArray(args[0]) ? args[0] : [args[0]];
                owners = rows.map(row => row?.user_id);
                if(method==='upsert' && (!(Array.isArray(args[1]?.key)?args[1].key:[args[1]?.key]).includes('user_id') || rows.some(row=>row?.id)))fail('WRITE_TARGET_REQUIRED');
                if (!owners.length || owners.some(id => typeof id !== 'string' || !id)) fail('WRITE_TARGET_REQUIRED');
              } else if (['update', 'delete'].includes(String(method))) {
                const rows = await handler.filter({ id: args[0] }, 'id', 2, 0, ['id','user_id']);
                if (!Array.isArray(rows) || rows.length !== 1 || rows[0].id !== args[0]) fail('WRITE_TARGET_UNCONFIRMED');
                owners = [rows[0].user_id];
              } else if (['updateMany', 'deleteMany'].includes(String(method))) {
                if (typeof args[0]?.user_id !== 'string') fail('WRITE_TARGET_REQUIRED');
                owners = [args[0].user_id];
              } else fail('WRITE_TARGET_REQUIRED'); // No unscoped import/bulk-update escape.
              if(owners.some(owner=>typeof owner!=='string'||!owner))fail('WRITE_TARGET_REQUIRED');
              assertWriteIdentity(method, args[1], owners[0]);
              for (const owner of new Set(owners)) {
                await check(owner, health);
              }
            }
            beforeWrite?.();
            const result = await handler[method](...args);
            const confirm = async authenticate => {
              for (const owner of new Set(owners)) {
                await check(owner, health, authenticate);
              }
              await check(null, false, authenticate);
            };
            if (owners.length && typeof client.shinkaWithTermsSequence === 'function') await client.shinkaWithTermsSequence(confirm);
            else await confirm();
            return result;
          };
  const entities = new Proxy(client.asServiceRole.entities, {
    get(target, name) {
      const entity = target[name];
      if (!productNames.has(name)) return entity;
      return new Proxy(entity, {
        get(handler, method) {
          if (!mutations.has(String(method))) return handler[method];
          return (...args) => mutate(name, handler, method, args);
        },
      });
    },
  });
  const guarded = { ...client, shinkaNative: true, auth: client.auth, asServiceRole: { ...client.asServiceRole, entities }, shinkaAssertWritable: check };
  // Only this exact guarded client can use the same checks with a pre-SDK hook.
  dailyCreateCapabilities.set(guarded, (record, beforeWrite) => mutate('UserDailyMessage', client.asServiceRole.entities.UserDailyMessage, 'create', [record], beforeWrite));
  return guarded;
}
