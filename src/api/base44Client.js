import { createClient } from '@base44/sdk';
import { appParams } from '@/lib/app-params';
import { onboardingMetricsCode } from './onboardingMetricsOptIn';

const { appId, token, functionsVersion, appBaseUrl } = appParams;
// A local fragment opts in this tab; it is not sent as part of a URL.
const onboardingMetrics = onboardingMetricsCode();

export const base44 = createClient({
  appId,
  token,
  functionsVersion,
  serverUrl: '',
  appBaseUrl,
  ...(onboardingMetrics ? { headers: { 'X-Shinka-Onboarding-Metrics': onboardingMetrics } } : {})
});
