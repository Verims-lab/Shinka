// ISOLATED EXPERIMENT ONLY. No Base44 SDK, network, production imports or deployment.
// `compareAndSet` and `verifyEvidence` are injected test contracts, not proven Base44 capabilities.
export const userSchemaSpecimen = Object.freeze({
  name: 'User', type: 'object', properties: {
    shinka_state: { type: 'object', rls: { read: false, write: false } },
  },
});
const initial = () => ({ revision: 0, account: 'UNKNOWN', accountDeletion: 'UNKNOWN',
  terms: { status: 'UNKNOWN', version: null, acceptedAt: null },
  health: { status: 'UNKNOWN', version: null, grantedAt: null },
  healthDeletion: 'UNKNOWN', onboarding: 'UNKNOWN' });
const validDate = value => typeof value === 'string' && Number.isFinite(Date.parse(value)) && value.endsWith('Z');
const access = (state, version, health) => typeof version === 'string' && version.length > 0 && !!state && state.account === 'ACTIVE' && state.accountDeletion === 'NONE' &&
  state.terms?.status === 'ACCEPTED' && state.terms.version === version && validDate(state.terms.acceptedAt) &&
  (!health || state.health?.status === 'GRANTED' && state.health.version === 'health-consent-v1.0' && validDate(state.health.grantedAt) && state.healthDeletion === 'NONE');
const steps = ['PROFILE', 'CYCLE', 'FIRST_SHINKA', 'COMPLETE'];
const fail = reason => { throw new Error(reason); };

// All evidence is produced by the trusted, injected verifier. In this experiment
// it is fictional; a request body, checkbox or timestamp is not evidence.
export function createUserStateExperiment({ store, authenticate, verifyEvidence, getTermsVersion }) {
  const ownerFor = async request => {
    const owner = await authenticate(request);
    if (typeof owner !== 'string' || !owner) fail('AUTH_REQUIRED');
    return owner;
  };
  async function read(request, health = false) {
    const owner = await ownerFor(request), user = await store.readUser(owner);
    if (!user || user.id !== owner) fail('OWNER_REQUIRED');
    return { allowed: access(user.shinka_state, getTermsVersion(), health), state: user.shinka_state ?? initial() };
  }
  async function transition(request, type, input = {}) {
    const owner = await ownerFor(request), user = await store.readUser(owner);
    if (!user || user.id !== owner) fail('OWNER_REQUIRED');
    const state = user.shinka_state ?? initial();
    if (!Number.isSafeInteger(state.revision) || state.revision < 0) fail('STATE_UNKNOWN');
    if (!await verifyEvidence({ owner, type, input, state: structuredClone(state) })) fail('UNVERIFIED');
    const next = structuredClone(state);
    switch (type) {
      case 'INITIALIZE':
        if (state.revision !== 0 || state.account !== 'UNKNOWN') fail('STATE_CONFLICT');
        Object.assign(next, { account: 'ACTIVE', accountDeletion: 'NONE', healthDeletion: 'NONE', onboarding: 'PROFILE' });
        break;
      case 'ACCEPT_TERMS':
        if (state.account !== 'ACTIVE' || state.accountDeletion !== 'NONE' || (typeof input.version !== 'string' || !input.version || input.version !== getTermsVersion()) || !validDate(input.at)) fail('STATE_CONFLICT');
        next.terms = { status: 'ACCEPTED', version: input.version, acceptedAt: input.at }; break;
      case 'GRANT_HEALTH':
        if (!access(state, getTermsVersion(), false) || state.healthDeletion !== 'NONE' || input.version !== 'health-consent-v1.0' || !validDate(input.at)) fail('STATE_CONFLICT');
        next.health = { status: 'GRANTED', version: input.version, grantedAt: input.at }; break;
      case 'WITHDRAW_HEALTH':
        next.health = { status: 'WITHDRAWN', version: state.health?.version ?? null, grantedAt: state.health?.grantedAt ?? null };
        next.healthDeletion = 'PENDING'; break;
      case 'DELETE_ACCOUNT':
        next.accountDeletion = 'PENDING'; next.account = 'INACTIVE';
        next.health = { status: 'WITHDRAWN', version: state.health?.version ?? null, grantedAt: state.health?.grantedAt ?? null };
        next.healthDeletion = 'PENDING'; break;
      case 'HEALTH_DELETION_COMPLETE':
        if (state.healthDeletion !== 'PENDING') fail('STATE_CONFLICT');
        next.healthDeletion = 'NONE'; break;
      case 'ADVANCE_ONBOARDING': {
        const previous = steps.indexOf(state.onboarding), desired = steps.indexOf(input.step);
        if (state.account !== 'ACTIVE' || state.accountDeletion !== 'NONE' || previous < 0 || desired !== previous + 1) fail('STATE_CONFLICT');
        next.onboarding = input.step; break;
      }
      default: fail('INVALID_TRANSITION');
    }
    next.revision++;
    if (!await store.compareAndSet(owner, state.revision, next)) fail('WRITE_CONFLICT');
    return next;
  }
  return { read, transition };
}

// This is deliberately an in-memory model, not an SDK adapter or access grant.
export function createMemoryUserStore(owner) {
  let user = { id: owner, shinka_state: initial() }, reads = 0, writes = 0;
  return {
    async readUser(id) { reads++; return id === owner ? structuredClone(user) : null; },
    async compareAndSet(id, revision, next) {
      if (id !== owner || user.shinka_state.revision !== revision) return false;
      user = { ...user, shinka_state: structuredClone(next) }; writes++; return true;
    },
    // Models documented field-level denial only; this is not a Base44 enforcement test.
    async updateMe(patch) { if (Object.hasOwn(patch, 'shinka_state')) fail('FIELD_WRITE_DENIED'); },
    counts() { return { reads, writes }; },
  };
}
