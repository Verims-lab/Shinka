import { withTermsAdmission } from './termsAcceptance.js';
import { assertWriteIdentity, withNativeWriteChecks } from './nativeWriteChecks.js';
import { InternalError } from './internalAuthorization.js';
import { physicalName } from './domainSchemas.js';
import { admitYouOwner, preferenceFields, profileFields, youWriteUnconfirmed } from './youRepository.js';

const fieldsByEntity = new Map([['user_profile', profileFields], ['user_preferences', preferenceFields]]);

// A You save can target only its fresh authenticated owner. One full domain
// admission at the SDK boundary can serve both actor and target in this route.
export function createYouClient(raw, readVersion) {
  // admitYouOwner performs the fresh persisted role + owner restrictions
  // immediately after Terms, including for the final write and disclosure.
  const client = withTermsAdmission(raw, readVersion);
  return {
    ...withNativeWriteChecks(client),
    async shinkaUpdateYou(entity, query, desired) {
      const fields = fieldsByEntity.get(entity);
      if (!fields || typeof query?.id !== 'string' || !query.id ||
          typeof query.user_id !== 'string' || !query.user_id ||
          Object.keys(desired).some(key => !fields.includes(key))) {
        throw new InternalError('WRITE_TARGET_REQUIRED', 409);
      }
      const update = { $set: desired };
      assertWriteIdentity('updateMany', update, query.user_id);
      await admitYouOwner(client, query.user_id, { writing: true });
      try { return await raw.asServiceRole.entities[physicalName(entity)].updateMany(query, update); }
      catch (error) { throw youWriteUnconfirmed(error); }
    },
  };
}
