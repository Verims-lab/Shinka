import { createYouClient } from '../../shared/nativeYouClient.js';
import { secrets } from 'base44:runtime';
import { handleYouRequest } from '../../shared/youOperation.js';
import { createGeoNamesAdapter } from '../../shared/geonamesAdapter.js';
import { createGeoNamesGuard } from '../../shared/geonamesGuard.js';
import { createDailyQuota } from '../../shared/geonamesDailyQuota.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
const guard = createGeoNamesGuard();
/** @param {Request} req */
export default function you(req) {
  const raw = createClientFromRequest(req);
  const dailyQuota = createDailyQuota(raw.asServiceRole.entities.GeoNamesDailyQuota);
  const geoNamesFor = owner => guard.forOwner(owner, fetcher => createGeoNamesAdapter({ username: secrets.get('GEONAMES_USERNAME'), fetcher }), { dailyQuota });
  return handleYouRequest(req, () => createYouClient(raw, () => secrets.get('SHINKA_TERMS_VERSION')), { geoNamesFor });
}