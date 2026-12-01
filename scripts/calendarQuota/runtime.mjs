// Source aliases point to each revision's real client/handler and native SDK wrappers.
import { createNativeClient } from 'sut:base44/shared/nativeClient.ts';
import { createCalendarReadContext } from 'sut:base44/shared/calendarReadContext.js';
import { handleCalendarRequest } from 'sut:base44/shared/calendarOperation.js';
import { TERMS_URL } from 'sut:base44/shared/termsAcceptance.js';
import { nativeFixture } from 'sut:src/foundation/tests/nativeFixture.js';
import { createCalendarController } from 'sut:src/features/calendar/calendarController.js';
import { calendarRequest } from 'sut:src/services/calendarService.js';
import { bindRequest } from 'calendar:platform';
import applicationSession from 'sut:base44/functions/applicationSession/entry.ts';
import onboarding from 'sut:base44/functions/onboarding/entry.ts';
import { assertOnboardingSnapshot, onboardingRequest } from 'sut:src/services/onboardingService.js';
import { createSessionCoalescer } from 'sut:src/lib/sessionCheck.js';

export { nativeFixture, createCalendarController, TERMS_URL };
export function appReads(clock, rawForRequest) {
  const outcomes = [];
  async function invoke(name, body) {
    const req = new Request('http://fixture.invalid/'+name,{method:'POST',body:JSON.stringify(body)});
    bindRequest(req,rawForRequest(() => name));
    const response = await (name === 'applicationSession' ? applicationSession(req) : onboarding(req));
    const data = await response.json();
    const diagnostic = data.diagnostic;
    outcomes.push({name,status:response.status,...(response.ok ? {} : {
      code:data.error_code, classification:diagnostic?.code ?? null, stage:diagnostic?.stage ?? null, upstreamHttpStatus:diagnostic?.httpStatus ?? null,
      hasRequestId:!!diagnostic?.requestId, hasDuration:Number.isFinite(diagnostic?.durationMs),
    })});
    if (name === 'onboarding' && !response.ok) {
      throw Object.assign(new Error('SYNTHETIC_HTTP_FAILURE'), {response:{status:response.status,data}});
    }
    return {response,data};
  }
  const session = createSessionCoalescer(async () => {
    const {response,data} = await invoke('applicationSession',{});
    if (!response.ok) return false;
    if (data.authority !== 'BASE44_NATIVE_V1' || data.id !== 'ownerA' || data.role !== 'user' || data.terms.state !== 'CURRENT') {
      throw new Error('app session did not admit this fixture');
    }
    return true;
  },{now:clock.now});
  async function hydrate() {
    const snapshot = assertOnboardingSnapshot(await onboardingRequest('hydrate',{}, {functions:{invoke}}));
    if (snapshot.state !== 'ACTIVE_EXISTING_USER' || snapshot.profile.user_id !== 'ownerA') {
      throw new Error('Calendar route did not admit this fixture');
    }
  }
  return {session,hydrate,outcomes};
}
export function calendarEndpoint(f, clock, rawForRequest, scheduled) {
  const http = [], requests = [], dispatched = [], logs = [];
  let loseNext = false;
  const invoke = async (_name, body) => {
    dispatched.push({ action:body.action, at:clock.now() });
    const req = new Request('http://fixture.invalid/calendar', { method:'POST', body: JSON.stringify(body) });
    let stage = 'CALENDAR_READ';
    const reads = createCalendarReadContext({ now: clock.now, sleep: async ms => { clock.advance(ms); },
      emit: (event, data) => { stage = data.stage; logs.push({event,...data}); } });
    bindRequest(req, rawForRequest(() => stage));
    const response = await handleCalendarRequest(req, (request, calendarReads) => createNativeClient(request, { calendarReads }),
      { native: true, now: f.now, reads });
    const data = await response.json();
    requests.push({ action:body.action, id:body.action_id, status:response.status, data });
    http.push({ action: body.action, status: response.status, ...(response.ok ? {} :
      { code:data.error_code, stage:data.diagnostic?.stage, retryAfterMs:data.retry_after_ms, retryAfterHeader:response.headers.get('Retry-After') }) });
    if (!response.ok) throw Object.assign(new Error('REQUEST_FAILED'), { response: { data, status: response.status, headers: Object.fromEntries(response.headers) } });
    if (body.action !== 'read' && loseNext) { loseNext = false; throw new TypeError('Failed to fetch'); }
    return { data };
  };
  const request = (action, payload, options) => calendarRequest(action, payload, { functions:{ invoke } }, undefined, options);
  return { request, http, requests, dispatched, logs, loseNextWriteReply: () => { loseNext = true; }, controller: () => createCalendarController(request, clock.now, scheduled) };
}
