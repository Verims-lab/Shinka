import { useEffect, useRef } from 'react';
import ShinkaButton from '@/components/shinka/ShinkaButton';
import ShinkaInput from '@/components/shinka/ShinkaInput';
import BirthplaceCombobox from '@/features/profile/BirthplaceCombobox';
import BirthTimeField from '@/features/profile/BirthTimeField';
import FieldError from '@/features/onboarding/FieldError';
import { youCopy } from '@/foundation/i18n/youCopy';
import { formatYouBirthDate } from './youBirthDate';

export default function ProfileEditor({ state, language, placeRequest, blocked, waiting }) {
  const { controller, draft, value, busy, error } = state, copy = key => youCopy(key, language);
  const first = useRef(null);
  useEffect(() => { first.current?.focus(); }, []);
  const disabled = busy || !!error?.unknown, birthDate = formatYouBirthDate(draft.birth_date, language);
  return <form noValidate className="space-y-5" onSubmit={event => { event.preventDefault(); if (!blocked()) void controller.saveProfile(); }} data-you-profile-form>
    {['display_name','birth_date'].map((name, index) => {
      const isDate = name === 'birth_date', invalid = error?.field === name;
      const describedBy = [isDate && birthDate && 'you-edit-birth-date', invalid && `${name}-error`].filter(Boolean).join(' ') || undefined;
      return <div key={name} className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <label htmlFor={name}>{copy(name)}</label>
          {isDate && birthDate && <time id="you-edit-birth-date" dateTime={draft.birth_date} className="text-shinka-caption text-shinka-plum-deep">{birthDate}</time>}
        </div>
        <ShinkaInput ref={index === 0 ? first : undefined} id={name} type={isDate ? 'date' : 'text'} value={draft[name]} required={isDate} max={isDate ? value.today : undefined} disabled={disabled}
          lang={isDate ? (language === 'tr' ? 'tr-TR' : 'en-GB') : undefined} aria-invalid={invalid} aria-describedby={describedBy} onChange={event => controller.change(name, event.target.value)}/>
        <FieldError name={name} error={error} t={copy}/>
      </div>;
    })}
    <BirthTimeField value={draft.birth_time} onChange={time => controller.change('birth_time', time)} disabled={disabled} error={error} language={language} t={copy} framed={false}/>
    <BirthplaceCombobox language={language} request={placeRequest} selection={draft.birthplace.selection} onChange={selection => controller.change('birthplace', selection)} disabled={disabled} error={error?.field === 'birthplace'}/>
    <FieldError name="birthplace" error={error} t={copy}/>
    <p>{copy('sun')}: <span data-you-sun>{copy(value.profile.sun_sign_code)}</span></p>
    <div className="flex flex-wrap gap-3"><ShinkaButton type="submit" disabled={disabled || waiting}>{copy(busy ? 'saving' : 'save')}</ShinkaButton><ShinkaButton variant="secondary" disabled={disabled} onClick={controller.cancel}>{copy('cancel')}</ShinkaButton></div>
  </form>;
}