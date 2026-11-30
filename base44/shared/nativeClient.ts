import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { createCalendarClient } from './nativeCalendarClient.js';
import { withUserLifecycle } from './userLifecycle.js';
import { withNativeWriteChecks } from './nativeWriteChecks.js';
import { secrets } from 'base44:runtime';
import { withTermsAdmission } from './termsAcceptance.js';

// Calendar uses a self-service owner boundary. Other native consumers retain
// their existing target-scoped checks, including admin-on-behalf-of writes.
export function createNativeClient(req, { terms = true, calendarReads = null, sessionPrivacy = null } = {}) {
  const raw = createClientFromRequest(req);
  const readVersion = () => secrets.get('SHINKA_TERMS_VERSION');
  if (calendarReads) return createCalendarClient(raw, calendarReads, readVersion);
  const client = withUserLifecycle(raw, { sessionPrivacy });
  return withNativeWriteChecks(terms ? withTermsAdmission(client, readVersion) : client);
}
