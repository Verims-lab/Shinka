import { InternalError } from './internalAuthorization.js';

// Exact primary-key read. Only a storage-confirmed 404 means absence.
export async function readExactEntity(entity, id) {
  try {
    const row = await entity.get(id);
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw new InternalError('ENTITY_ID_READ_UNCONFIRMED', 503);
    return row;
  } catch (error) {
    const status = error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
    if (status === 404) return null;
    throw error;
  }
}

// The pinned SDK interpolates IDs into the path; use get only for a safe segment.
export const isExactEntityId = id => typeof id === 'string' && /^[A-Za-z0-9_-]+$/.test(id);