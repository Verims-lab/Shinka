// Synthetic handlers only. Never output SDK arguments, IDs, headers or rows.
const purpose = {
  AUTH:'session actor', User:'native owner and role', OwnerRestriction:'owner restrictions and withdrawal',
  UserTermsAcceptance:'versioned acceptance',
  WelcomeTermsIntent:'welcome handoff', UserProfile:'active profile and routing',
  UserPreferences:'language and timezone', UserDailyMessage:'history, winner and completion',
  MessageCategoryLookup:'category identity', MessageCategoryMapping:'validated mapping',
  MessagePair:'eligibility or selected text', MoonPhaseLookup:'phase coverage',
  UserHealthConsent:'current grant', UserHealthConsentEvent:'grant proof',
  HealthDataDeletionJob:'pending deletion', UserPeriodRecord:'period history and revision',
  UserCalendarAction:'intent, peers and receipt', UserCycleSettings:'cycle parameters',
  // Only for paired measurements of the frozen pre-154 source.
  AdminTestOperation:'legacy lifecycle', UserPrivacyRequest:'legacy privacy',
  UserCyclePrediction:'legacy residual check', UserCyclePhaseDay:'legacy residual check',
};
const bytes = value => Buffer.byteLength(JSON.stringify(value) ?? '');
const caller = () => {
  // Only identifier tokens from the local unminified runtime, never paths.
  const names = new Error().stack.split('\n').filter(line=>line.includes('/runtime.mjs:'))
    .map(line=>line.match(/at (?:async )?(?:Object\.)?([A-Za-z_$][\w$]*) /)?.[1])
    .filter(name=>name && !['invoke','call','work','read','one','value','wrapped','anonymous','Promise','withOnboardingMetrics'].includes(name));
  return names.slice(0,3).join(' > ') || 'handler';
};
export function traceJourney(client, phase) {
  const instrument = (entity, api) => new Proxy(api, {get(target,method) {
    const run = target[method];
    if (typeof run !== 'function') return run;
    return async (...args) => {
      const step = phase(), origin = caller();
      const key = [entity,method,origin].join('/');
      const group = step.costs[key] ??= {entity,method,caller:origin,purpose:purpose[entity],calls:0,inputBytes:0,outputBytes:0};
      if (!group.purpose) throw Error('Unclassified SDK entity');
      group.calls++;
      group.inputBytes += bytes(args);
      const result = await run.apply(target,args);
      group.outputBytes += bytes(result);
      return result;
    };
  }});
  return {...client, auth:instrument('AUTH',client.auth), asServiceRole:{entities:
    new Proxy(client.asServiceRole.entities,{get:(target,name)=>instrument(name,target[name])})}};
}
export function summarizeJourney(rows, traced) {
  const groups = {};
  for (const row of rows) {
    const name = row.step.startsWith('calendar ') ? 'calendar' : row.step==='first insight' ? 'firstShinka' : 'onboarding';
    const group = groups[name] ??= {quotaReads:0,get:0,auth:0,writes:0,sdkCalls:0,responseBytes:0,
      ...(traced ? {sdkInputBytes:0,sdkOutputBytes:0} : {handlerMs:0})};
    for (const key of ['quotaReads','get','auth','writes','responseBytes']) group[key] += row[key] ?? 0;
    group.sdkCalls += row.entityReads + row.auth + row.writes;
    if (!traced) group.handlerMs += row.handlerMs || 0;
    else for (const cost of Object.values(row.costs || {})) {
      group.sdkInputBytes += cost.inputBytes;
      group.sdkOutputBytes += cost.outputBytes;
    }
  }
  return groups;
}
