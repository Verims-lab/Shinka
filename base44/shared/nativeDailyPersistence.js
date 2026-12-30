import { selectDailyCandidate } from './dailyCandidateSelection.js';
import { InternalError } from './internalAuthorization.js';
import { verifiedDailyRecord } from './dailyRecord.js';
import { DOMAIN_SCHEMAS } from './domainSchemas.js';
import { validateDomainRecord } from './domainValidation.js';

const fail = code => { throw new InternalError(code, 409); };
const DAILY_READ_FIELDS = ['id', 'slot_key', ...Object.keys(DOMAIN_SCHEMAS.user_daily_message.properties)];
const PAGE_SIZE = 100;
const HISTORY_LIMIT = 4000;
// generated_at is the persisted backend business instant, not native metadata.
// A late-visible earlier candidate can change the winner; every row is retained.
export function reconcileDailyRows(rows, owner, day) {
  const valid = rows.map(row => verifiedDailyRecord(row, owner, day));
  const first = selectDailyCandidate(valid);
  const content = row => JSON.stringify([row.category_id, row.message_pair_id]);
  const conflict = !!first && valid.some(row => content(row) !== content(first));
  return { record: first || null, notice: conflict ? 'DAILY_DUPLICATE_RECONCILED' : null };
}
export function nativeDailyPersistence(client, owner, { onCreate = () => {}, selfWrite = null, profile = null } = {}) {
  const store = client.asServiceRole.entities.UserDailyMessage;
  const read = async dateRange => {
    const rows = [];
    let after = null;
    for (;;) {
      // Native ID keyset works with the pinned positional SDK. Offsets can
      // skip an unread row when an earlier candidate disappears. This is not
      // snapshot isolation; changes behind the boundary are not re-read.
      const query = { user_id: owner, shinka_date: dateRange, ...(after === null ? {} : { id: { $gt: after } }) };
      const limit = Math.min(PAGE_SIZE, HISTORY_LIMIT + 1 - rows.length);
      const page = await store.filter(query, 'id', limit, 0, DAILY_READ_FIELDS);
      if (!Array.isArray(page) || page.length > limit) fail('DAILY_READBACK_CONFLICT');
      for (const row of page) {
        if (row?.slot_key != null || typeof row?.id !== 'string' || !row.id.trim() || row.user_id !== owner || (after !== null && row.id <= after)) fail('DAILY_READBACK_CONFLICT');
        after = row.id;
        rows.push(row);
      }
      if (rows.length > HISTORY_LIMIT) fail('DAILY_HISTORY_LIMIT');
      if (page.length < limit) return rows;
    }
  };
  return {
    async existing(day) { return reconcileDailyRows(await read(day), owner, day); },
    // All stored candidates count: a losing candidate may have been shown.
    async history(start, day) {
      return (await read({ $gte: start, $lte: day })).map(row => {
        const record = verifiedDailyRecord(row, owner);
        if (record.shinka_date < start || record.shinka_date > day) fail('DAILY_HISTORY_INVALID');
        return record;
      });
    },
    async save(record, guard, draw, usesHealth = false) {
      validateDomainRecord('user_daily_message', record);
      if (record.user_id !== owner) fail('FORGED_OWNER');
      const day = record.shinka_date;
      const reuse = async selected => {
        await guard();
        if (!selected.record) fail('DAILY_READBACK_CONFLICT');
        return { ...selected, created: false };
      };
      const existing = await this.existing(day);
      if (existing.record) return reuse(existing);
      const assign = selfWrite || client.shinkaGuardedDaily;
      if (!assign) fail('DAILY_ATOMIC_CAPABILITY_REQUIRED');
      const result = await assign(profile, record, draw, guard, onCreate, usesHealth);
      const selected = await this.existing(day);
      if (!selected.record) fail('DAILY_READBACK_CONFLICT');
      if (result.created && selected.record.id === result.id &&
          Object.entries(record).some(([key, value]) => selected.record[key] !== value)) fail('DAILY_READBACK_CONFLICT');
      return { ...selected, created: result.created };
    },
  };
}
