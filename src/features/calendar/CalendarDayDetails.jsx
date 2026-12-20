import ShinkaButton from '@/components/shinka/ShinkaButton';
import { calendarCopy } from '@/foundation/i18n/calendarCopy';
import { onboardingCopy } from '@/foundation/i18n/onboardingCopy';
import { formatCalendarDate } from './CalendarMonth';
import { calendarSelection } from './calendarSelection';

export default function CalendarDayDetails({ state, language, entryFeedback, separateRetry }) {
  const { controller, value } = state, copy = key => calendarCopy(key, language);
  const day = calendarSelection(state), unknown = !!state.pendingOperation || state.outcome === 'unknown' || state.serverPending;
  const locked = state.viewStale || state.busy || state.loading || state.waitingToCheck || unknown || !value.writable;
  const needsConsent = value.state === 'CONSENT_REQUIRED' && !value.recovery;
  const consentField = <label className="flex gap-3 items-start min-h-11 cursor-pointer">
      <span className="min-h-11 min-w-11 flex items-center justify-center"><input type="checkbox" checked={state.consent} disabled={locked} onChange={event => controller.consent(event.target.checked)} className="h-6 w-6 accent-shinka-plum"/></span>
      <span className="text-shinka-body">{onboardingCopy('health_consent', language)}</span>
    </label>;
  if (!day) {
    const empty = !state.selected && value.hasPeriods === false && value.pendingReview === false && !value.recovery &&
      ['READY', 'CONSENT_REQUIRED'].includes(value.state) && !locked && !state.error && !state.refreshError && !value.calculationError && !value.calculationNotice;
    return empty ? <section data-calendar-empty className="space-y-3">
      <p role="status" data-calendar-empty-intro data-calendar-selection-hint className="text-shinka-body">{copy('emptyIntro')}</p>
      {needsConsent && consentField}
    </section> : null;
  }
  const status = day.start ? 'recordedStart' : value.state === 'RECOVERY_REQUIRED' ? null : !unknown && state.moving && day.action ? 'notSaved' : day.recorded ? 'recordedInterval' : day.predicted ? 'predictedInterval' : day.future ? 'futureInfo' : !unknown && needsConsent ? 'consent' : null;
  const showStatus = status && (!entryFeedback || entryFeedback === 'success');
  const invalid = !!day.error || /^PERIOD_/.test(state.error || '');
  const canAdd = day.action === 'add' && !day.future;
  const retry = entryFeedback === 'failed' && !separateRetry;
  const save = event => {
    if (locked || invalid || !day.action || needsConsent && !state.consent) return;
    event.currentTarget.focus();
    controller.submit(day.action);
  };
  const focusDay = (root, date) => requestAnimationFrame(() => {
    if (root?.isConnected && !root.closest('[hidden],[inert]')) (root.querySelector(`[data-calendar-date="${date}"]`) || root.querySelector('[data-calendar-date]'))?.focus();
  });
  return <section data-calendar-selection data-selected-date={day.date} className="space-y-3 border-t border-shinka-line pt-4" aria-labelledby="calendar-selected-date">
    <h3 id="calendar-selected-date" className="font-heading font-medium text-shinka-h4"><time dateTime={day.date}>{formatCalendarDate(day.date, language)}</time>{day.today && <span className="ml-2 font-body text-shinka-caption">{copy('today')}</span>}</h3>
    <p id="calendar-selected-status" role="status" data-calendar-day-status hidden={!showStatus} className="text-shinka-body">{showStatus && copy(status)}</p>
    {!entryFeedback && day.predicted && !state.moving && <p className="text-shinka-caption">{copy(day.future ? 'predictedFuture' : 'predictionNote')}</p>}
    {!entryFeedback && !unknown && state.moving && state.editing && <p id="calendar-move-hint" className="text-shinka-body">{copy('moveFrom')}: {formatCalendarDate(state.editing.date, language)}. {copy('moveHint')}</p>}
    {!entryFeedback && !unknown && state.moving && day.action && (day.recorded || day.predicted) && <p className="text-shinka-caption">{copy(day.recorded ? 'recordedInterval' : 'predictionNote')}</p>}
    {!entryFeedback && !locked && day.error && !state.error && (state.moving || !day.future) && <p id="calendar-draft-error" role={state.moving ? 'alert' : 'status'} className="text-shinka-body">{copy(day.error === 'PERIOD_CONFLICT' ? 'spacing' : day.error === 'PERIOD_DUPLICATE' ? 'duplicate' : 'future')}</p>}
    {!unknown && needsConsent && canAdd && consentField}
    {!unknown && (state.moving || day.start || canAdd) && <div className="flex flex-wrap gap-2" role="group" aria-label={copy('dateActions')} aria-busy={state.busy}>
      {state.moving ? <>
        {!separateRetry && <ShinkaButton data-calendar-save disabled={locked || !day.action || invalid} onClick={save}>{copy(retry ? 'retryEntry' : 'saveMove')}</ShinkaButton>}
        <ShinkaButton data-calendar-cancel variant="secondary" disabled={state.busy || state.loading} onClick={event => { const root=event.currentTarget.closest('[data-calendar-root]');controller.cancelMove();focusDay(root, state.editing?.date); }}>{copy('cancelDraft')}</ShinkaButton>
      </> : day.start ? <>
        <ShinkaButton data-calendar-move variant="secondary" disabled={locked} onClick={event => { const root=event.currentTarget.closest('[data-calendar-root]');controller.beginMove();focusDay(root, day.date); }}>{copy('changeDate')}</ShinkaButton>
        <ShinkaButton data-calendar-delete variant="ghost" disabled={locked} onClick={event => {event.currentTarget.focus();controller.deletePrompt(true);}}>{copy('deleteRecord')}</ShinkaButton>
      </> : canAdd && !separateRetry && <ShinkaButton data-calendar-save data-calendar-add disabled={locked || invalid || needsConsent && !state.consent} onClick={save}>{copy(retry ? 'retryEntry' : 'markStart')}</ShinkaButton>}
    </div>}

  </section>;
}