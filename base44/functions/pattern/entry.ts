import { createNativePatternClient } from '../../shared/nativeClient.ts';
import { guardPatternReadOwner } from '../../shared/nativeDomainGuard.js';
import { handlePatternRequest } from '../../shared/patternOperation.js';

export default async function (req) {
  return handlePatternRequest(req, createNativePatternClient, { guardOwner: guardPatternReadOwner });
}
