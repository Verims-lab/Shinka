// Source aliases point to each revision's real client/handler and native SDK wrappers.
import { createNativeClient } from 'sut:base44/shared/nativeClient.ts';
import { createCalendarReadContext } from 'sut:base44/shared/calendarReadContext.js';
import { handleCalendarRequest } from 'sut:base44/shared/calendarOperation.js';
import { TERMS_URL } from 'sut:base44/shared/termsAcceptance.js';
import { nativeFixture } from 'sut:src/foundation/tests/nativeFixture.js';
import { createCalendarController } from 'sut:src/features/calendar/calendarController.js';
import { calendarRequest } from 'sut:src/services/calendarService.js';
import { bindRequest } from 'calendar:platform';

export { nativeFixture, createCalendarController, TERMS_URL };
export function calendarEndpoint(f, clock, rawForRequest, scheduled) {
  const http = [], requests = [];
  let loseNext = false;
  const invoke = async (_name, body) => {
    const req = new Request('http://fixture.invalid/calendar', { method:'POST', body: JSON.stringify(body) });
    let stage = 'CALENDAR_READ';
    const reads = createCalendarReadContext({ now: clock.now, sleep: async ms => { clock.advance(ms); },
      emit: (_event, data) => { stage = data.stage; } });
    bindRequest(req, rawForRequest(() => stage));
    const response = await handleCalendarRequest(req, (request, calendarReads) => createNativeClient(request, { calendarReads }),
      { native: true, now: f.now, reads });
    const data = await response.json();
    requests.push({ action:body.action, id:body.action_id, status:response.status, data });
    http.push({ action: body.action, status: response.status, ...(response.ok ? {} :
      { code:data.error_code, stage:data.diagnostic?.stage, retryAfterMs:data.retry_after_ms }) });
    if (!response.ok) throw Object.assign(new Error('REQUEST_FAILED'), { response: { data, status: response.status, headers: Object.fromEntries(response.headers) } });
    if (body.action !== 'read' && loseNext) { loseNext = false; throw new TypeError('Failed to fetch'); }
    return { data };
  };
  const request = (action, payload, options) => calendarRequest(action, payload, { functions:{ invoke } }, undefined, options);
  return { request, http, requests, loseNextWriteReply: () => { loseNext = true; }, controller: () => createCalendarController(request, clock.now, scheduled) };
}
