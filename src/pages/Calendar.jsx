import RefreshControl from "@/features/mobile/RefreshControl";
import { useEffect, useState } from 'react';
import ProfileMenu from '@/components/profile/ProfileMenu';
import ProfileLogoSlot from '@/components/profile/ProfileLogoSlot';
import ShinkaButton from '@/components/shinka/ShinkaButton';
import ProductNavigation from '@/components/shinka/ProductNavigation';
import { calendarCopy, calendarErrorKey } from '@/foundation/i18n/calendarCopy';
import { useCalendar } from '@/features/calendar/useCalendar';
import CalendarMonth from '@/features/calendar/CalendarMonth';
import CalendarDayDetails from '@/features/calendar/CalendarDayDetails';
import CalendarDeleteDialog from '@/features/calendar/CalendarDeleteDialog';

export default function Calendar({ language: initialLanguage = 'en', renderProfileAccess = undefined, request = undefined, active = true }) {
  const [language, setLanguage] = useState(initialLanguage);
  useEffect(() => { if(initialLanguage) setLanguage(initialLanguage); }, [initialLanguage]);
  const state = useCalendar(request, active), { controller, value } = state;
  const copy = key => calendarCopy(key, language);
  const saving = state.outcome === 'pending';
  const restricted = !!state.pendingOperation || state.outcome === 'unknown' || state.serverPending;
  const deleteDate = state.confirmDelete && (!restricted || saving) ? state.editing?.date : null;
  const refreshDisabled = state.busy || state.loading || state.waitingToCheck;
  const validationError = /^PERIOD_(DATE_|START_FUTURE|DUPLICATE|CONFLICT)/.test(state.error || '');
  // The date view remains browsable while the controller verifies an earlier save.
  const notice = deleteDate ? null : saving ? 'saving' : restricted ? 'limited' : state.viewStale && value ? 'refresh' : state.error ? 'error'
    : state.refreshError || state.viewStale ? 'refresh' : value?.calculationError ? 'calculation'
    : value?.calculationNotice ? 'estimate' : value && !value.writable && !state.loading ? 'unavailable' : null;
  const limitedCopy = state.viewStale ? 'changeNotShownStale' : 'changeNotShown';
  const refreshCopy = state.waitingToCheck ? 'refreshWait' : state.refreshError || state.error ? 'refreshFailed' : 'refreshingView';
  const showRefresh = <ShinkaButton data-calendar-refresh variant="secondary" disabled={refreshDisabled} onClick={() => controller.refresh()}>{copy('reload')}</ShinkaButton>;
  return <div lang={language} data-calendar-root data-calendar-stale={state.viewStale || undefined} className="relative shinka-viewport shinka-safe-shell text-shinka-ink font-body flex flex-col">
    <header className="flex flex-wrap items-center justify-end px-5 pt-2 gap-2">
      <ProfileLogoSlot>{renderProfileAccess?.(language) || <ProfileMenu language={language}/>}</ProfileLogoSlot>
    </header>
    <main aria-describedby={['refresh', 'limited'].includes(notice) ? 'calendar-view-notice' : undefined} className="flex-1 w-full max-w-xl mx-auto px-5 py-8 space-y-6">
      <h1 className="font-heading text-shinka-h1">{copy('title')}</h1>
      {value && <RefreshControl showButton={false} language={language} refresh={controller.refresh} loading={state.loading} error={null} disabled={state.busy || state.waitingToCheck || !!deleteDate}/>}
      {state.loading && !value && <p role="status">{copy('loading')}</p>}
      {value && <>
        <CalendarMonth value={value} selected={state.selected} editing={state.moving && !restricted ? state.editing : null} disabled={false} monthDisabled={state.loading} language={language} onSelect={controller.chooseDay} onMonth={controller.load}/>
        <CalendarDayDetails state={state} language={language}/>
      </>}
      {notice === 'saving' && <p role="status" data-calendar-feedback="pending">{copy('saving')}</p>}
      {notice === 'error' && <div role="alert" data-calendar-error={state.error} className="space-y-3">
        <p>{copy(validationError && state.error === 'PERIOD_CONFLICT' ? 'spacing' : calendarErrorKey(state.error, state.action))}</p>
        {!validationError && showRefresh}
      </div>}
      {!value && !state.loading && !notice && <p role="status">{copy(globalThis.navigator?.onLine === false ? 'offline' : 'loadError')}</p>}
      {['limited', 'refresh'].includes(notice) && <section data-calendar-feedback={notice} className="space-y-3">
        <p id="calendar-view-notice" role="status">{copy(notice === 'limited' ? limitedCopy : refreshCopy)}</p>
        {showRefresh}
      </section>}
      {notice === 'unavailable' && <p role="status" data-calendar-blocked>{copy('unavailable')}</p>}
      {notice === 'calculation' && <p role="alert">{copy(value.calculationError === 'CALENDAR_FUTURE_RECORD' ? 'futureRecord' : 'calculation')}</p>}
      {notice === 'estimate' && <p role="status" data-calendar-estimate-unavailable>{copy('estimateUnavailable')}</p>}
      {state.success && !notice && !deleteDate && <p role="status" data-calendar-feedback="success" className="text-shinka-caption">{copy(state.success)}</p>}

    </main>
    {deleteDate && <CalendarDeleteDialog date={deleteDate} busy={state.busy} refreshing={state.loading} disabled={refreshDisabled}
      refreshMessage={state.viewStale ? refreshCopy : null} language={language} error={state.error}
      onCancel={() => controller.deletePrompt(false)} onRefresh={() => controller.refresh()} onConfirm={() => controller.submit('delete')}/>}
    <ProductNavigation current="calendar" language={language}/>
  </div>;
}
