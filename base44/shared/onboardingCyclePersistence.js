import { InternalError } from './internalAuthorization.js';
import { SYSTEM_AUTHORITIES as S } from './domainSecurity.js';
import { validatedOnboardingGrant, onboardingGrantEvent } from './onboardingConsent.js';

const fail = (code) => { throw new InternalError(code, 409); };

// Owns only ON-05 reconciliation; SDK/owner/protected-record boundaries remain
// in the adapter. Every persisted intermediate state is recoverable by readback.
export function createOnboardingCyclePersistence({ owner, now, consentVersion, gate, read, record, verify, writeCycleRow, identical, fields, healthAllowed, confirmCaller, trace = (_phase) => {} }) {
  const readGrantId = async (expected, expectedId) => {
    const fresh = await read('user_health_consent');
    if (!fresh) fail('ONBOARDING_READBACK_CONFLICT');
    validatedOnboardingGrant(fresh, consentVersion);
    if ((expectedId && fresh.id !== expectedId) || !identical('user_health_consent', fresh, expected)) fail('ONBOARDING_READBACK_CONFLICT');
    return fresh.id;
  };
  const saveCycle = async (cycle) => {
    if (cycle.health_consent !== true) throw new InternalError('CONSENT_REQUIRED', 400);
    const settings = record('user_cycle_settings', {
      period_duration_days: cycle.period_duration_days, initial_cycle_length_days: cycle.initial_cycle_length_days,
    });
    const period = record('user_period_record', { period_start_date: cycle.period_start_date });
    const wantsSettings = cycle.period_duration_days != null || cycle.initial_cycle_length_days != null;
    return gate.run(owner, JSON.stringify([settings, period]), async () => {
      trace('ONBOARDING_CYCLE_PRECHECK');
      await healthAllowed();
      const previous = await read('user_health_consent');
      const grant = previous ? validatedOnboardingGrant(previous, consentVersion) : record('user_health_consent', {
        consent_status: 'GRANTED', consent_version: consentVersion, granted_at: now().toISOString(), withdrawn_at: null,
      });
      const event = onboardingGrantEvent(grant);
      // Onboarding has no withdrawal/regrant or editing workflow. Inspect all
      // owner events (bounded singleton read), not only a matching timestamp.
      const inventory = await Promise.allSettled([
        read('user_health_consent_event'), read('user_cycle_settings'), read('user_period_record'),
      ]);
      const [priorEvent, priorSettings, priorPeriod] = inventory.map(result => {
        if (result.status === 'rejected') throw result.reason;
        return result.value;
      });
      if (!previous && (priorEvent || priorSettings || priorPeriod)) fail('ONBOARDING_READBACK_CONFLICT');
      if (priorEvent && !identical('user_health_consent_event', priorEvent, event)) fail('IMMUTABLE_RECORD');
      if (priorSettings && !identical('user_cycle_settings', priorSettings, settings)) fail('ONBOARDING_ALREADY_SAVED');
      if (priorPeriod && !identical('user_period_record', priorPeriod, period)) fail('ONBOARDING_ALREADY_SAVED');

      // Insert-only: a racing grant must never overwrite another saved time or
      // withdrawal. Duplicate owner rows are detected; no native UNIQUE assumed.
      trace('ONBOARDING_CYCLE_GRANT');
      let grantId = previous?.id;
      if (!previous) grantId = await writeCycleRow('user_health_consent', grant, null, S.CONSENT, healthAllowed);
      const allowed = async () => {
        await healthAllowed();
        grantId = await readGrantId(grant, grantId);
      };
      const needsSettings = wantsSettings && !priorSettings;
      let eventId = priorEvent?.id, settingsId = priorSettings?.id;
      trace('ONBOARDING_CYCLE_EVENT');
      if (!priorEvent) {
        eventId = await writeCycleRow('user_health_consent_event', event, fields.user_health_consent_event, S.CONSENT, allowed);
      }
      if (needsSettings || !priorPeriod) eventId = (await verify('user_health_consent_event', event, eventId)).id;
      trace('ONBOARDING_CYCLE_SETTINGS');
      if (needsSettings) {
        settingsId = await writeCycleRow('user_cycle_settings', settings, null, S.CYCLE, allowed);
      }
      if ((wantsSettings || priorSettings) && !priorPeriod) settingsId = (await verify('user_cycle_settings', settings, settingsId)).id;
      // Period is last; a partial consent/event/settings write cannot advance.
      trace('ONBOARDING_CYCLE_PERIOD');
      let periodId = priorPeriod?.id;
      if (!priorPeriod) periodId = await writeCycleRow('user_period_record', period, ['user_id', 'period_start_date'], S.CYCLE, allowed);
      return { grant, grantId, event, eventId, settingsId, checkSettings: wantsSettings || !!priorSettings, periodId };
    }, async witness => {
      // Only reconciliation is shared. Each caller's final authorization and
      // durable evidence complete before the gate admits a different intent.
      if (confirmCaller) await confirmCaller();
      trace('ONBOARDING_CYCLE_READBACK');
      await verify('user_period_record', period, witness.periodId);
      await verify('user_health_consent_event', witness.event, witness.eventId);
      if (witness.checkSettings) await verify('user_cycle_settings', settings, witness.settingsId);
      else if (await read('user_cycle_settings')) fail('ONBOARDING_READBACK_CONFLICT');
      return { daily: await healthAllowed(() => readGrantId(witness.grant, witness.grantId)) };
    });
  };
  return saveCycle;
}
