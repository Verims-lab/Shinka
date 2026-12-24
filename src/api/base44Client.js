import { createClient } from '@base44/sdk';
import { appParams } from '@/lib/app-params';

const { appId, token, functionsVersion, appBaseUrl } = appParams;
// Opt-in for a single test tab; never store an account ID or entered data.
let onboardingMetrics = false;
try { onboardingMetrics = globalThis.sessionStorage?.getItem('shinka-onboarding-metrics') === '1'; } catch { /* Storage may be unavailable. */ }

export const base44 = createClient({
  appId,
  token,
  functionsVersion,
  serverUrl: '',
  appBaseUrl,
  ...(onboardingMetrics ? { headers: { 'X-Shinka-Onboarding-Metrics': '1' } } : {})
});
