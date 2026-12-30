import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { journeyBoundaries } from './journeyAdmission.js';
import { createCalendarClient } from './nativeCalendarClient.js';
import { withCalendarReads } from './calendarReadContext.js';
import { withUserLifecycle } from './userLifecycle.js';
import { withNativeWriteChecks } from './nativeWriteChecks.js';
import { secrets } from 'base44:runtime';
import { withTermsAdmission } from './termsAcceptance.js';
import { onboardingCycleAccess } from './onboardingCycleAccess.js';

// Calendar and normal Cycle writes are self-service. Generic entity methods
// keep target-scoped checks, including admin-on-behalf-of writes.
export function createNativeClient(req, { terms = true, calendarReads = null, sessionPrivacy = null, onboardingCycle = false, dailyOwnerById = false, rawClient = null } = {}) {
  const raw = rawClient || createClientFromRequest(req);
  const readVersion = () => secrets.get('SHINKA_TERMS_VERSION');
  if (calendarReads) return createCalendarClient(raw, calendarReads, readVersion);
  const ownerById = onboardingCycle || dailyOwnerById;
  const client = withUserLifecycle(raw, { sessionPrivacy, ownerById: ownerById || !!sessionPrivacy });
  const guarded = withNativeWriteChecks(terms ? withTermsAdmission(client, readVersion) : client);
  if (!terms || !ownerById) return guarded;
  return { ...guarded, ...journeyBoundaries(raw, readVersion, onboardingCycle),
    ...(onboardingCycle ? onboardingCycleAccess(raw, readVersion, { ownerById }) : {}) };
}

// Pattern runs its domain checks explicitly at each response boundary.
// The SDK observer counts reads without the Calendar retry policy.
export function createNativePatternClient(req, reads) {
  const raw = withCalendarReads(createClientFromRequest(req), reads);
  return withNativeWriteChecks(withTermsAdmission(raw, () => secrets.get('SHINKA_TERMS_VERSION')));
}