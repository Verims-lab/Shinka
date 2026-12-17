import RefreshControl from "@/features/mobile/RefreshControl";
import { useEffect, useState } from 'react';
import ProfileMenu from '@/components/profile/ProfileMenu';
import ProfileLogoSlot from '@/components/profile/ProfileLogoSlot';
import ProductNavigation from '@/components/shinka/ProductNavigation';
import ShinkaButton from '@/components/shinka/ShinkaButton';
import { calendarCopy, calendarErrorKey } from '@/foundation/i18n/calendarCopy';
import { useCalendar } from '@/features/calendar/useCalendar';
import CalendarMonth from '@/features/calendar/CalendarMonth';
import { localCalendarMonth } from '@/features/calendar/calendarMonthDate';
import { isCalendarPrivacyError } from '@/services/calendarService';
import CalendarDayDetails from '@/features/calendar/CalendarDayDetails';
import CalendarDeleteDialog from '@/features/calendar/CalendarDeleteDialog';

export default function Calendar({ language: initialLanguage = 'en', renderProfileAccess = undefined, request = undefined, active = true, owner = null }) {
  const [language, setLanguage] = useState(initialLanguage);
  useEffect(() => { if(initialLanguage) setLanguage(initialLanguage); }, [initialLanguage]);
  const state = useCalendar(request, active, owner), { controller } = state;
  const month = state.month ?? localCalendarMonth();
  const value = state.value?.month === month ? state.value : null;
  const copy = key => calendarCopy(key, language);
  const saving = state.outcome === 'pending';
  const restricted = !!state.pendingOperation || state.outcome === 'unknown' || state.serverPending;
  const deleteDate = state.confirmDelete && (!restricted || saving) ? state.editing?.date : null;
  const entryOperation = ['add', 'edit'].includes(state.pendingOperation?.operation ?? state.action);
  const entryFeedback = state.success === 'saved' ? 'success' : !entryOperation ? null
    : saving || state.checking ? 'pending'
    : restricted || (state.outcome === 'rejected' && (state.error || state.refreshError)) ? 'failed' : null;
  const requiresFreshView = state.viewStale || ['CALENDAR_STATE_CHANGED', 'CALENDAR_ACTION_CONFLICT', 'WRITE_CONFLICT', 'ACTION_CONFLICT', 'PERIOD_NOT_FOUND', 'CALENDAR_DATA_CONFLICT'].includes(state.error);
  // An uncertain save can only use the existing check/continue path for its original intent.
  const retryEntry = entryFeedback === 'failed' && (restricted ? controller.continueIntent : requiresFreshView ? () => controller.refresh() : null);
  const validationError = /^PERIOD_(DATE_|START_FUTURE|DUPLICATE|CONFLICT)/.test(state.error || '');
  const notice = deleteDate || entryFeedback ? null : saving ? 'saving' : restricted ? 'limited' : state.error ? 'error'
    : state.viewStale ? null : value?.calculationError ? 'calculation' : value?.calculationNotice ? 'estimate'
    : value && !value.writable && !state.loading ? 'unavailable' : null;
  const accessDenied = isCalendarPrivacyError(state.error);
  const missingView = active && !value && !accessDenied;
  const blockedDate = value && !deleteDate && !restricted && state.viewStale && state.selected && state.selected <= value.today;
  const retryView = active && !accessDenied && (!value || blockedDate) && !!state.refreshError;
  const viewFailed = retryView && !state.loading;
  const readStatus = state.offline ? 'offline' : state.waitingToCheck ? 'monthRetryWait' : value ? 'refreshFailed' : 'monthLoadFailed';
  const diagnostic = state.readDiagnostic;
  return <div lang={language} data-calendar-root data-calendar-stale={state.viewStale || undefined} data-calendar-loading={state.loading || undefined}
    data-calendar-cooldown={state.waitingToCheck || undefined} data-error-code={diagnostic?.code} data-error-stage={diagnostic?.stage}
    data-request-id={diagnostic?.requestId} data-http-status={diagnostic?.httpStatus} className="relative shinka-viewport shinka-safe-shell text-shinka-ink font-body flex flex-col">
    <header className="flex flex-wrap items-center justify-end px-5 pt-2 gap-2">
      <ProfileLogoSlot>{renderProfileAccess?.(language) || <ProfileMenu language={language}/>}</ProfileLogoSlot>
    </header>
    <main aria-describedby={notice === 'limited' ? 'calendar-view-notice' : undefined} className="flex-1 w-full max-w-xl mx-auto px-5 py-8 space-y-6">
      <h1 className="font-heading text-shinka-h1">{copy('title')}</h1>
      <RefreshControl language={language} refresh={controller.refresh} loading={state.loading} disabled={!active || state.busy || state.waitingToCheck || !!deleteDate}/>
      {(missingView || viewFailed) && !notice && !entryFeedback && <p role="status" data-calendar-view={viewFailed ? 'failed' : 'loading'}>
        {copy(viewFailed ? readStatus : 'loading')}
      </p>}
      {retryView && notice !== 'saving' && !entryFeedback && <ShinkaButton variant="secondary" data-calendar-reload
        disabled={state.loading || state.waitingToCheck || state.offline || state.busy} onClick={() => controller.refresh()}>
        {copy('reloadCalendar')}
      </ShinkaButton>}
      {!accessDenied && <CalendarMonth month={month} value={value} selected={value ? state.selected : ''}
        editing={value && state.moving && !restricted ? state.editing : null} showDraftHint={!entryFeedback} loading={!value && state.loading}
        language={language} onSelect={controller.chooseDay} onMonth={controller.browseMonth}/>}
        {value && <CalendarDayDetails state={state} language={language} entryFeedback={entryFeedback} separateRetry={!!retryEntry}/>}
        {entryFeedback && <div className="space-y-3">
        <p role={entryFeedback === 'failed' ? 'alert' : 'status'} data-calendar-feedback={entryFeedback} className={entryFeedback === 'success' ? 'text-shinka-caption' : undefined}>
          {copy(entryFeedback === 'pending' ? 'entrySaving' : entryFeedback === 'success' ? 'saved' : 'entryUnconfirmed')}
        </p>
        {retryEntry && <ShinkaButton variant="secondary" data-calendar-retry-entry
          disabled={state.busy || state.loading || state.waitingToCheck || state.offline} onClick={retryEntry}>{copy('retryEntry')}</ShinkaButton>}
        </div>}
      {notice === 'saving' && <p role="status" data-calendar-feedback="pending">{copy('saving')}</p>}
      {notice === 'error' && <div role="alert" data-calendar-error={state.error} className="space-y-3">
        <p>{copy(validationError && state.error === 'PERIOD_CONFLICT' ? 'spacing' : calendarErrorKey(state.error, state.action))}</p>
      </div>}
      {notice === 'limited' && <p data-calendar-feedback="limited" id="calendar-view-notice" role="status">{copy(value && state.viewStale ? 'changeNotShownStale' : 'changeNotShown')}</p>}
      {notice === 'unavailable' && <p role="status" data-calendar-blocked>{copy('unavailable')}</p>}
      {notice === 'calculation' && <p role="alert">{copy(value.calculationError === 'CALENDAR_FUTURE_RECORD' ? 'futureRecord' : 'calculation')}</p>}
      {notice === 'estimate' && <p role="status" data-calendar-estimate-unavailable>{copy('estimateUnavailable')}</p>}
      {state.success && !entryFeedback && !notice && !deleteDate && <p role="status" data-calendar-feedback="success" className="text-shinka-caption">{copy(state.success)}</p>}

    </main>
    {deleteDate && <CalendarDeleteDialog date={deleteDate} busy={state.busy} refreshing={state.loading} disabled={state.busy || state.loading || state.waitingToCheck || state.viewStale}
      language={language} error={state.error}
      onCancel={() => controller.deletePrompt(false)} onConfirm={() => controller.submit('delete')}/>}
    <ProductNavigation current="calendar" language={language}/>
  </div>;
}