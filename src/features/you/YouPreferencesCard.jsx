import ShinkaButton from '@/components/shinka/ShinkaButton';
import ShinkaCard from '@/components/shinka/ShinkaCard';
import PreferencePicker from './PreferencePicker';
import { visiblePreferencesChanged } from './youPreferences';

export default function YouPreferencesCard({ state, copy, waiting, blocked, errorContent }) {
  const { value, preferences, controller, busy, error, result } = state;
  const dirty = visiblePreferencesChanged(preferences, value.preferences);
  const locked = busy || !!error?.unknown;
  return <ShinkaCard title={copy('preferences')}>
    <form noValidate className="space-y-4" data-you-preferences-form onSubmit={event => { event.preventDefault(); if (!blocked()) void controller.savePreferences(); }}>
      <PreferencePicker id="you-language" label={copy('language')} cancelLabel={copy('cancel')} disabled={locked} value={preferences.language_code} onChange={next => controller.preference('language_code', next)} options={[{ value: 'tr', label: 'Türkçe' }, { value: 'en', label: 'English' }]}/>
      {/* The theme changes after a verified save, never on an unconfirmed or failed write. */}
      <PreferencePicker id="you-theme" data-you-theme label={copy('appearance')} cancelLabel={copy('cancel')} disabled={locked} value={preferences.theme_code === 'dark' ? 'dark' : 'light'} onChange={next => controller.preference('theme_code', next)} options={[{ value: 'light', label: copy('themeLight') }, { value: 'dark', label: copy('themeDark') }]}/>
      {dirty && !busy && !error && <p role="status" className="text-shinka-caption" data-you-pref-draft>{copy('preferencesDraft')}</p>}
      <ShinkaButton type="submit" disabled={locked || waiting}>{copy(busy ? 'saving' : 'save')}</ShinkaButton>
      {errorContent}
      <p role="status" data-you-preferences-status className={result === 'preferences' ? 'text-shinka-body text-shinka-plum-deep' : 'sr-only'}>{result === 'preferences' ? copy('preferencesSaved') : ''}</p>
    </form>
  </ShinkaCard>;
}