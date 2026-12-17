import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock } from 'lucide-react';
import FieldError from '@/features/onboarding/FieldError';
import BirthTimePicker from '@/components/profile/BirthTimePicker';

export default function BirthTimeField({ value, onChange, disabled, error, language, t }) {
  const [open, setOpen] = useState(false), field = useRef(null);
  const invalid = error?.field === 'birth_time';
  const label = t('birth_time');
  const name = `birth-time-label${value ? ' birth-time-value' : ''}`;
  return <div ref={field} className="min-w-0 space-y-2">
    <button id="birth_time" type="button" value={value ?? ''} disabled={disabled} aria-haspopup="dialog"
      aria-labelledby={name} aria-invalid={invalid} aria-describedby={invalid ? 'birth_time-error' : undefined}
      onClick={event => { event.currentTarget.focus(); setOpen(true); }}
      className="shinka-framed-field block w-full min-w-0 text-start" data-time-open>
      <span id="birth-time-label" className="block text-shinka-small text-shinka-plum">{label} <span className="text-shinka-taupe">{t('placeOptional')}</span></span>
      <span className="flex min-h-11 min-w-0 items-center justify-between gap-2 text-[17px] leading-[calc(25/17*1em)]">
        <span id="birth-time-value" className={value ? 'text-shinka-ink' : 'text-shinka-taupe'}>{value || 'HH:mm'}</span>
        <span className="flex w-11 shrink-0 items-center justify-center text-shinka-taupe"><Clock aria-hidden="true" className="h-5 w-5" /></span>
      </span>
    </button>
    <FieldError name="birth_time" error={error} t={t} />
    {open && createPortal(<BirthTimePicker value={value} language={language} t={t} onChange={onChange} onClose={() => setOpen(false)} />, field.current.ownerDocument.body)}
  </div>;
}