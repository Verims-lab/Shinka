import { useModalSurface } from '@/features/mobile/useModalSurface';
import { useRef } from 'react';
import ShinkaButton from '@/components/shinka/ShinkaButton';
import { calendarCopy, calendarErrorKey } from '@/foundation/i18n/calendarCopy';
import { formatCalendarDate } from './CalendarMonth';

export default function CalendarDeleteDialog({ date, busy, refreshing, disabled, refreshMessage, language, error, onCancel, onConfirm, onRefresh }) {
  const dialog = useRef(null), copy = key => calendarCopy(key, language);
  const { dismiss, ...modal } = useModalSurface(dialog, onCancel);
  const needsRefresh = !!(refreshMessage || error);
  const actionLabel = busy ? 'saving' : refreshing ? 'loading' : needsRefresh ? 'reload' : 'delete';
  return <dialog ref={dialog} tabIndex={-1} {...modal} aria-labelledby="calendar-delete-title" aria-describedby="calendar-delete-description"
    className="shinka-calendar-dialog rounded-shinka-lg border border-shinka-line bg-shinka-white p-5 text-shinka-ink">
    <h2 id="calendar-delete-title" className="font-heading text-shinka-h3">{copy('deleteTitle')}</h2>
    <p className="my-4 font-medium">{formatCalendarDate(date, language)}</p>
    <p id="calendar-delete-description" role={refreshMessage ? 'status' : error ? 'alert' : undefined}
      data-calendar-feedback={refreshMessage ? 'refresh' : undefined} data-calendar-error={!refreshMessage ? error || undefined : undefined}
      className="text-shinka-body">{copy(refreshMessage || (error ? calendarErrorKey(error, 'delete') : 'deleteBody'))}</p>
    <div className="mt-6 flex flex-col gap-2">
      <ShinkaButton autoFocus variant="secondary" disabled={busy} onClick={dismiss}>{copy('cancel')}</ShinkaButton>
      <ShinkaButton data-calendar-refresh={needsRefresh || undefined} disabled={disabled} aria-busy={busy || refreshing}
        onClick={needsRefresh ? onRefresh : onConfirm}>{copy(actionLabel)}</ShinkaButton>
    </div>
  </dialog>;
}
