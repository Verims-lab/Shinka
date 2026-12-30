import { privacyHash } from './privacyPolicy.js';
import { InternalError } from './internalAuthorization.js';
import { isCalendarDate, serverLocalDate, validTimezone } from './onboardingValidation.js';
import { validateDomainRecord } from './domainValidation.js';

const conflict = () => { throw new InternalError('DAILY_READBACK_CONFLICT', 409); };
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
const validKey = key => typeof key === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(key);
const validDraw = n => Number.isFinite(n) && n >= 0 && n < 1;
const updated = result => {
  if (result?.success !== true || result.has_more !== false || ![0, 1].includes(result.updated)) conflict();
  return result.updated === 1;
};

// The profile identifies an existing physical row, never a permission to insert.
// Keep the draw and instant stable, but re-evaluate content and consent on resume.
// Do not cache grant evidence, health inputs, or message text on the profile.
function bindings(profile) {
  const value = profile.daily_slots;
  if (value == null) return [];
  if (typeof value !== 'string' || value.length > 1536) conflict();
  let rows;
  try { rows = JSON.parse(value); } catch { conflict(); }
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 3) conflict();
  for (const [index, slot] of rows.entries()) {
    if (!slot || Object.keys(slot).length !== 6 || !validId(slot.id) || !validKey(slot.key) ||
        !isCalendarDate(slot.day) || (index && slot.day <= rows[index - 1].day) || !validDraw(slot.draw) ||
        typeof slot.zone !== 'string' || slot.zone.length > 80 || !validTimezone(slot.zone) ||
        typeof slot.at !== 'string' || !Number.isFinite(Date.parse(slot.at)) ||
        new Date(slot.at).toISOString() !== slot.at || serverLocalDate(new Date(slot.at), slot.zone) !== slot.day) conflict();
  }
  if (new Set(rows.map(s => s.id)).size !== rows.length || new Set(rows.map(s => s.key)).size !== rows.length) conflict();
  return rows;
}

export function dailySlot(profile, day) {
  const rows = bindings(profile);
  if (rows.length === 3 && day < rows[0].day) conflict();
  return rows.find(s => s.day === day);
}

// Only backend entry points bind the raw stores and their admission function.
// An anonymous allocation contains no user, date or content. It never counts as
// a daily. The only way to assign a day is a conditional update of the bound id.
export function dailySlotWriter(entities, admit, generic = false) {
  return async (profile, record, draw, guard, onDispatch, usesHealth = false) => {
    const { user_id: owner, shinka_date: day, timezone: zone, generated_at: at } = record;
    if (!owner || !validId(profile?.id) || profile.user_id !== owner || profile.account_status !== 'ACTIVE' ||
        !validDraw(draw) || typeof guard !== 'function' || typeof onDispatch !== 'function') conflict();
    validateDomainRecord('user_daily_message', record);
    const check = async (after = false) => {
      // Generic callers have no journey admission. They must also
      // perform the ordinary actor and lifecycle checks at every write.
      if (generic && !after) await guard();
      const assertVersion = await admit(owner, usesHealth);
      if (!generic || after) await guard(true);
      assertVersion?.();
    };
    const store = entities.UserDailyMessage;
    // The random secret remains on this owner's private profile. A copied
    // pointer on a different profile cannot consume the allocation.
    const token = key => privacyHash(JSON.stringify([profile.id, owner, day, key]));
    let slot = dailySlot(profile, day);
    if (!slot) {
      const key = crypto.randomUUID(), slot_key = await token(key);
      await check();
      onDispatch();
      const blank = await store.create({ slot_key });
      if (!validId(blank?.id) || blank.slot_key !== slot_key || blank.user_id != null || blank.shinka_date != null) conflict();
      slot = { day, id: blank.id, key, at, zone, draw };
      const next = [...bindings(profile), slot].sort((a, b) => a.day.localeCompare(b.day)).slice(-3);
      const daily_slots = JSON.stringify(next);
      bindings({ daily_slots });
      await check();
      const won = updated(await entities.UserProfile.updateMany({
        id: profile.id, user_id: owner, account_status: 'ACTIVE', daily_slots: profile.daily_slots ?? null,
      }, { $set: { daily_slots } }));
      if (!won) {
        // A replayed CAS can report zero after the original commit. Only a
        // confirmed different binding for this day proves our row disposable.
        await check();
        const profiles = await entities.UserProfile.filter({ user_id: owner }, 'id', 2, 0,
          ['id','user_id','account_status','daily_slots']);
        const current = profiles?.[0];
        if (!Array.isArray(profiles) || profiles.length !== 1 || current?.id !== profile.id ||
            current.user_id !== owner || current.account_status !== 'ACTIVE') conflict();
        const bound = dailySlot(current, day);
        if (!bound) conflict();
        if (bound.id !== blank.id) {
          await check();
          await store.deleteMany({ id: blank.id, slot_key, user_id: null, shinka_date: null,
            timezone: null, generated_at: null, category_id: null, message_pair_id: null });
          return { created: false, id: null };
        }
        if (bound.key !== key) conflict();
        slot = bound;
      }
    }
    if (slot.at !== at || slot.zone !== zone || slot.draw !== draw) conflict();
    const slot_key = await token(slot.key);
    await check();
    onDispatch();
    const created = updated(await store.updateMany({
      id: slot.id, slot_key, user_id: null, shinka_date: null,
      timezone: null, generated_at: null, category_id: null, message_pair_id: null,
    }, { $set: record, $unset: { slot_key: '' } }));
    await check(true);
    return { created, id: slot.id };
  };
}
