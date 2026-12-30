import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

import { createNativeClient } from '../../shared/nativeClient.ts';
import { handleDailyMessageRequest } from '../../shared/dailyMessageOperation.js';
import { readDailySelectionLibrary } from '../../shared/dailySelectionLibrary.js';
import { FIRST_CONTENT_SOURCE } from '../../shared/firstContentSource.js';
import { CONTENT_CATEGORY_DECISION } from '../../shared/contentCategoryDecision.js';
// Bind an empty physical row before assigning it. Existing duplicates are retained and reconciled explicitly.
/** @param {Request} req @returns {Promise<Response>} */
export default async function (req) {
  return handleDailyMessageRequest(req, request => createNativeClient(request, { dailyOwnerById: true, rawClient: createClientFromRequest(request) }), {
    native: true, exactContentRead: true,
    library: client => readDailySelectionLibrary(client, FIRST_CONTENT_SOURCE, CONTENT_CATEGORY_DECISION),
  });
}