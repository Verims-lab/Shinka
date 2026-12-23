import { useRef, useState } from 'react';
import ShinkaButton from '@/components/shinka/ShinkaButton';
import { useModalSurface } from '@/features/mobile/useModalSurface';

const parts = count => Array.from({ length: count }, (_, i) => String(i).padStart(2, '0'));
const TIME_PARTS = [
  { name: 'hour', options: parts(24), label: 'timeHour' },
  { name: 'minute', options: parts(60), label: 'timeMinute' },
];

export default function BirthTimePicker({ value, onChange, onClose, language, t }) {
  const dialog = useRef(null), [invalid, setInvalid] = useState(false);
  const { dismiss, ...modal } = useModalSurface(dialog, onClose);
  const initial = value?.split(':') ?? [];
  const apply = event => {
    event.preventDefault(); event.stopPropagation();
    const data = new FormData(event.currentTarget);
    const hour = data.get('hour'), minute = data.get('minute');
    if (hour === '' && minute === '') { onChange(''); dismiss(); return; }
    if (!TIME_PARTS.every(({ name, options }) => options.includes(String(data.get(name))))) { setInvalid(true); return; }
    onChange(`${data.get('hour')}:${data.get('minute')}`); dismiss();
  };
  return <dialog ref={dialog} {...modal} lang={language} tabIndex={-1} aria-labelledby="birth-time-title" className="shinka-calendar-dialog rounded-shinka-lg border border-shinka-line bg-shinka-white p-5 text-shinka-ink" data-time-dialog>
    <form onSubmit={apply} noValidate className="min-w-0 space-y-4">
      <h2 id="birth-time-title" className="font-heading text-shinka-h3">{t('timeChoose')}</h2>
      <div className="grid grid-cols-2 gap-3">
        {TIME_PARTS.map(({ name, options, label }, index) => <label key={name} className="min-w-0 break-words">
          {t(label)}
          <select name={name} defaultValue={options.includes(initial[index]) ? initial[index] : ''} aria-invalid={invalid} aria-describedby={invalid ? 'time-selection-error' : undefined} onChange={() => setInvalid(false)} className="mt-2 min-h-11 w-full rounded-shinka-sm border border-shinka-line bg-shinka-white p-2">
            <option value="">--</option>
            {options.map(part => <option key={part} value={part}>{part}</option>)}
          </select>
        </label>)}
      </div>
      {invalid && <p id="time-selection-error" role="alert">{t('TIME_INVALID')}</p>}
      <div className="flex flex-col gap-3">
        <ShinkaButton type="submit" data-time-set>{t('timeSet')}</ShinkaButton>
        <ShinkaButton variant="secondary" onClick={dismiss} data-time-cancel>{t('timeCancel')}</ShinkaButton>
      </div>
    </form>
  </dialog>;
}