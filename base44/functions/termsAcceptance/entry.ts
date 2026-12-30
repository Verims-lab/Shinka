import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets, waitUntil } from 'base44:runtime';
import { withUserLifecycle } from '../../shared/userLifecycle.js';
import { handleTermsRequest } from '../../shared/termsAcceptance.js';

/** @param {Request} req @returns {Promise<Response>} */
export default async function (req) {
  return handleTermsRequest(req, request => withUserLifecycle(createClientFromRequest(request), { ownerById: true }), {
    readVersion: () => secrets.get('SHINKA_TERMS_VERSION'), defer: waitUntil,
  });
}