import { onboardingMetricEnabled, withOnboardingMetrics } from '../../shared/onboardingMetrics.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets, waitUntil } from 'base44:runtime';
import { withUserLifecycle } from '../../shared/userLifecycle.js';
import { handleTermsRequest } from '../../shared/termsAcceptance.js';

export default async function(req) {
  return withOnboardingMetrics(req,'termsAcceptance',onboardingMetricEnabled(req,secrets),wrap=>handleTermsRequest(req,request=>withUserLifecycle(wrap(createClientFromRequest(request))),{readVersion:()=>secrets.get('SHINKA_TERMS_VERSION'),defer:waitUntil}));
}