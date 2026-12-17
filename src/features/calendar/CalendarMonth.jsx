import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ShinkaButton from '@/components/shinka/ShinkaButton';
import { calendarCopy } from '@/foundation/i18n/calendarCopy';
import { FIRST_CALENDAR_MONTH, LAST_CALENDAR_MONTH, moveMonth } from './calendarMonthDate';

/** @param {string} date @param {string} language @param {Intl.DateTimeFormatOptions} options */
export function formatCalendarDate(date, language, options = { day: 'numeric', month: 'long', year: 'numeric' }) {
  return new Intl.DateTimeFormat(language === 'tr' ? 'tr-TR' : 'en-GB', { ...options, timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
}
export default function CalendarMonth({ month, value, selected, onSelect, onMonth, loading = false, language, editing = null, showDraftHint = true }) {
  const root = useRef(null), copy = key => calendarCopy(key, language);
  const first = new Date(`${month}-01T12:00:00Z`);
  const offset = (first.getUTCDay() + 6) % 7;
  const last = new Date(`${moveMonth(month, 1)}-01T12:00:00Z`);
  last.setUTCDate(0);
  const cells = Array.from({ length: Math.ceil((offset + last.getUTCDate()) / 7) * 7 }, (_, i) => {
    const n = i - offset + 1;
    return n < 1 || n > last.getUTCDate() ? null : `${month}-${String(n).padStart(2, '0')}`;
  });
  const recorded = new Set(value?.recordedDays), predicted = new Set(value?.predictedDays), starts = new Set(value?.starts.map(row => row.date));
  const keyboard = event => {
    const buttons = [...root.current.querySelectorAll('button[data-calendar-date]')];
    const current = buttons.indexOf(event.target);
    const deltas = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7, Home: -((current + offset) % 7), End: 6 - (current + offset) % 7 };
    if (deltas[event.key] == null) return;
    event.preventDefault();
    buttons[Math.max(0, Math.min(buttons.length - 1, current + deltas[event.key]))]?.focus();
  };
  return <section data-calendar-month={month} aria-label={copy('title')} className="space-y-4">
    <div data-calendar-month-header className="flex items-center justify-between gap-1">
      <ShinkaButton variant="ghost" aria-label={copy('previous')} onClick={() => onMonth(-1)} disabled={month <= FIRST_CALENDAR_MONTH}><ChevronLeft aria-hidden="true"/></ShinkaButton>
      <h2 className="shinka-calendar-month-title font-heading text-shinka-h3 text-center" aria-live="polite">{formatCalendarDate(`${month}-01`, language, { month: 'long', year: 'numeric' })}</h2>
      <ShinkaButton variant="ghost" aria-label={copy('next')} onClick={() => onMonth(1)} disabled={month >= LAST_CALENDAR_MONTH}><ChevronRight aria-hidden="true"/></ShinkaButton>
    </div>
    <div className="shinka-calendar-grid" ref={root} role="grid" aria-label={copy('title')} aria-busy={loading} onKeyDown={keyboard}>
      <div role="row" className="grid grid-cols-7">
        {Array.from({ length: 7 }, (_, i) => <span key={i} role="columnheader" className="min-w-0 break-words text-center text-shinka-caption py-2">{formatCalendarDate(`2026-10-${19 + i}`, language, { weekday: 'short' })}</span>)}
      </div>
      {Array.from({ length: cells.length / 7 }, (_, week) => <div role="row" key={week} className="grid grid-cols-7">
        {cells.slice(week * 7, week * 7 + 7).map((day, index) => <div role="gridcell" key={day || `empty-${index}`} aria-selected={!!day && selected === day} className="flex justify-center">
          {day && (value ? <button type="button" data-calendar-date={day} data-start={starts.has(day)} data-draft={editing && day === selected && day !== editing.date ? 'edit' : editing?.date === day ? 'from' : undefined} data-period={recorded.has(day)} data-predicted={predicted.has(day)}
            aria-describedby={selected === day ? `calendar-selected-status${editing && showDraftHint ? ' calendar-move-hint' : ''}` : undefined}
            aria-label={[formatCalendarDate(day, language), starts.has(day) ? copy('start') : recorded.has(day) ? copy('recordedInterval') : predicted.has(day) ? copy('predictedInterval') : '', day === value.today ? copy('today') : '', selected === day ? copy('selected') : '', showDraftHint && editing && day === selected && day !== editing.date ? copy('notSaved') : '', showDraftHint && editing?.date === day ? copy('moveFrom') : ''].filter(Boolean).join(', ')}
            aria-current={day === value.today ? 'date' : undefined}
            onClick={() => onSelect(day)}
            className={`shinka-calendar-day text-shinka-body rounded-full text-shinka-ink focus-visible:outline-2 focus-visible:outline-shinka-plum ${recorded.has(day) ? 'bg-shinka-blush' : predicted.has(day) ? 'bg-shinka-lavender' : ''} ${selected === day ? 'ring-2 ring-inset ring-shinka-plum' : ''}`}>
            {Number(day.slice(-2))}{starts.has(day) && <span aria-hidden="true" data-calendar-start-marker className="shinka-calendar-start-marker"/>}
          </button> : <span data-calendar-placeholder-date={day} className="shinka-calendar-day flex items-center justify-center text-shinka-body text-shinka-ink">{Number(day.slice(-2))}</span>)}
        </div>)}
      </div>)}
    </div>
    <ul data-calendar-legend className="flex flex-wrap gap-x-5 gap-y-2 text-shinka-caption" aria-label={copy('legend')}>
      <li className="flex items-center gap-2"><span aria-hidden="true" className="shinka-calendar-start-key"/>{copy('start')}</li>
      <li className="flex items-center gap-2"><span aria-hidden="true" className="h-4 w-4 rounded-full bg-shinka-lavender border border-dashed border-shinka-plum"/>{copy('predicted')}</li>
    </ul>
  </section>;
}