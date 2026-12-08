import { productFailureResponse } from './productReadDiagnostics.js';
import { healthReadDiagnostic } from './healthReadDiagnostics.js';
import { InternalError, requireAuthenticatedUser } from './internalAuthorization.js';
import { readBoundedJson } from './boundedJson.js';
import { resolveAuthenticatedOwner } from './domainSecurity.js';
import { guardDomainOwner } from './nativeDomainGuard.js';
import { resolveTimezone, serverLocalDate, validTimezone } from './onboardingValidation.js';
import { patternReader } from './patternReader.js';
import { patternWindowStart, calculatePatternSummary, calculateLunarTimeline } from './patternCalculation.js';

const guardPatternOwner = (client, owner) => guardDomainOwner(client, owner, 'user_pattern_summary');

export async function patternOperation(client, body, { now = () => new Date(), guardOwner = guardPatternOwner, stage = (_name) => {} } = {}) {
  stage('PATTERN_ADMISSION');
  const principal = await requireAuthenticatedUser(client), owner = resolveAuthenticatedOwner(principal, body);
  if (!['themes', 'lunar'].includes(body.action) || Object.keys(body).some(k => !['action', 'timezone'].includes(k))) throw new InternalError('INVALID_REQUEST', 400);
  await guardOwner(client, owner);
  stage(body.action === 'themes' ? 'PATTERN_THEMES' : 'PATTERN_LUNAR');
  const reader = patternReader(client, owner), instant = now();
  const timezone = validTimezone(body.timezone) ? body.timezone : resolveTimezone(null, (await reader.preferences())?.timezone);
  let result;
  if (body.action === 'themes') {
    const day = serverLocalDate(instant, timezone);
    const start = patternWindowStart(day);
    const rows = await reader.history(start, day);
    const firstDay = await reader.firstDay(day);
    if ((!firstDay && rows.length) || (firstDay >= start && firstDay <= day && !rows.some(row => row.shinka_date === firstDay))) throw new InternalError('PATTERN_DATA_CHANGED', 409);
    const summary = calculatePatternSummary({ rows, owner, timezone, instant, firstDay });
    const categories = rows.length ? await reader.categories() : [];
    if (rows.some(row => !categories.some(category => category.id === row.category_id))) throw new InternalError('PATTERN_CATEGORY_CONFLICT', 409);
    // The source summary remains unchanged; the presentation contract selects
    // exactly its dominant category, never a CSS-hidden runner-up.
    const themes = ['primary'].flatMap(prefix => {
      const id = summary[`${prefix}_category_id`];
      return id ? [{ ...categories.find(c => c.id === id), count: summary[`${prefix}_count`] }] : [];
    });
    result = { section: 'themes', state: themes.length ? 'READY' : 'EMPTY', summary, themes };
  } else {
    const lunar = calculateLunarTimeline(await reader.moon(instant), instant, timezone);
    result = { section: 'lunar', state: lunar.timeline ? 'READY' : 'PARTIAL', lunar };
  }
  // Fresh admission before returning personal data; not snapshot isolation.
  stage('PATTERN_RESPONSE_VERIFY');
  const latest = await requireAuthenticatedUser(client);
  if (latest.id !== owner) throw new InternalError('AUTH_REQUIRED', 401);
  await guardOwner(client, owner);
  return result;
}
const VERSION = 'pattern-read/118';

export async function handlePatternRequest(req, createClient, { now = () => new Date(), guardOwner = guardPatternOwner, emit = (entry) => console.info('SHINKA_PATTERN_READ', entry) } = {}) {
  const started = Date.now(), requestId = crypto.randomUUID();
  let section = null, stage = 'PATTERN_READ', reads = 0, failedRead = null;
  const headers = { 'X-Shinka-Pattern-Version': VERSION, 'Cache-Control': 'no-store' };
  const observed = {
    async invoke(entity, method, work) {
      if (method === 'filter' || method === 'me') reads++;
      try { return await work(); }
      catch (error) {
        failedRead = { entity, method, status: healthReadDiagnostic(error, { stage }).httpStatus };
        throw error;
      }
    },
  };
  const report = (status, diagnostic = null, errorCode = null) => emit({
    sourceVersion: VERSION, requestId, section, stage, status, elapsedMs: Date.now() - started,
    reads, errorCode, diagnostic, failedRead,
  });
  try {
    if (req.method !== 'POST') throw new InternalError('METHOD_NOT_ALLOWED', 405);
    const body = await readBoundedJson(req, 1000, (code, status) => { throw new InternalError(code, status); });
    if (['themes', 'lunar'].includes(body?.action)) section = body.action;
    const result = await patternOperation(createClient(req, observed), body, { now, guardOwner, stage: name => { stage = name; } });
    report(200);
    return Response.json(result, { headers });
  } catch (error) {
    const response = productFailureResponse(error, 'PATTERN_READ_FAILED', 503, stage, started, {
      rateLimited: true, requestId, retryScope: 'PATTERN_BACKEND',
    });
    const body = await response.clone().json();
    report(response.status, body.diagnostic, body.error_code);
    for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
    return response;
  }
}
