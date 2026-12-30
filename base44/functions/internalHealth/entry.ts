import { functionalHealth } from '../../shared/functionalHealth.js';
import { createPreviewSigner } from '../../shared/adminTestPreview.js';
import { healthUploadSigner } from '../../shared/healthPersistence.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { withUserLifecycle } from '../../shared/userLifecycle.js';
import { secrets } from 'base44:runtime';
import { withTermsAdmission } from '../../shared/termsAcceptance.js';
import { handleInternalRequest } from "../../shared/internalAuthorization.js";
import { internalHealthOperation } from "../../shared/internalHealthOperations.js";
import { createGeoNamesRuntimeProbe } from '../../shared/geonamesRuntimeProbe.js';
import { readHealthEvidence } from '../../shared/healthEvidenceRead.js';
import { nativeReadiness } from '../../shared/nativeReadiness.js';
import { contentLibraryOperation } from '../../shared/contentLibraryOperation.js';
import { artifactOperation } from '../../shared/contentArtifactOperation.ts';
import * as astronomy from 'npm:astronomy-engine@2.1.19';
import { FIRST_CONTENT_SOURCE as source } from '../../shared/firstContentSource.js';
import { CONTENT_CATEGORY_DECISION as decision } from '../../shared/contentCategoryDecision.js';
const runGeoNamesProbe=createGeoNamesRuntimeProbe();
// The existing guard runs before operation dispatch, secret access and any fetch.
/** @param {Request} req */
// Internal metadata maintenance has its own closed admin/app/ACTIVE/target
// admission. Product writers keep createNativeClient's tombstone denial.
// This entry exposes no arbitrary entity or mutation operation.
export default (req) => handleInternalRequest(req, request=>withTermsAdmission(withUserLifecycle(createClientFromRequest(request),{ownerById:true}),()=>secrets.get('SHINKA_TERMS_VERSION')),(client,body,principal,requestId)=>{
  if (['functionalStart','functionalInspect','functionalCleanup'].includes(body.action)) {
    return functionalHealth(client, principal, body, {
      policy: { appId: secrets.get('ADMIN_TEST_TOOLS_APP_ID'), label: secrets.get('ADMIN_TEST_TOOLS_ENVIRONMENT') },
      owner: secrets.get('SHINKA_FUNCTIONAL_USER_ID'),
      signer: createPreviewSigner(secrets.get('ADMIN_TEST_TOOLS_PREVIEW_KEY'), () => new Date(), 30 * 60 * 1000),
    });
  }
  if (body.action==='readEvidence') return readHealthEvidence(body, principal, {
    nativeReadiness:()=>nativeReadiness(client,{onePass:true},principal),
    contentCounts:()=>internalHealthOperation(client,{action:'contentCounts'}),
    contentLibrary:()=>contentLibraryOperation(client,{action:'verify'},{source,decision},principal),
    moonReadiness:()=>contentLibraryOperation(client,{action:'moonDryRun'},{astronomy},principal),
    artifacts:()=>artifactOperation(client,{mode:'live'}),
  }, requestId);
  return internalHealthOperation(client,body,{
    uploadSigner:body.action==='save'?healthUploadSigner(secrets.get('ADMIN_TEST_TOOLS_PREVIEW_KEY')):null,
    geoNamesTransportProbe:()=>runGeoNamesProbe({username:secrets.get('GEONAMES_USERNAME'),signal:req.signal}),
  }, principal);
}, {healthEvidence:true});