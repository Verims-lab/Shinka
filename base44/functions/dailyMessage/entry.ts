import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';
import { onboardingMetricEnabled, withOnboardingMetrics } from '../../shared/onboardingMetrics.js';
import { createNativeClient } from '../../shared/nativeClient.ts';
import { handleDailyMessageRequest } from '../../shared/dailyMessageOperation.js';
import { readDailySelectionLibrary } from '../../shared/dailySelectionLibrary.js';
import { FIRST_CONTENT_SOURCE } from '../../shared/firstContentSource.js';
import { CONTENT_CATEGORY_DECISION } from '../../shared/contentCategoryDecision.js';
// Bind an empty physical row before assigning it. Existing duplicates are retained and reconciled explicitly.
export default req => withOnboardingMetrics(req,'dailyMessage',onboardingMetricEnabled(req,secrets),wrap=>handleDailyMessageRequest(req,request=>createNativeClient(request,{dailyOwnerById:true,rawClient:wrap(createClientFromRequest(request))}),{native:true,exactContentRead:true,library:client=>readDailySelectionLibrary(client,FIRST_CONTENT_SOURCE,CONTENT_CATEGORY_DECISION)}));