import { useEffect, useState } from 'react';
import ProfileMenu from '@/components/profile/ProfileMenu';
import ProfileLogoSlot from '@/components/profile/ProfileLogoSlot';
import ShinkaButton from '@/components/shinka/ShinkaButton';
import ShinkaCard from '@/components/shinka/ShinkaCard';
import ProductNavigation from '@/components/shinka/ProductNavigation';
import { patternCopy } from '@/foundation/i18n/patternCopy';
import { usePattern } from '@/features/pattern/usePattern';
import LunarTimeline from '@/features/pattern/LunarTimeline';
import PatternThemes from '@/features/pattern/PatternThemes';
export default function Pattern({ language: initialLanguage = 'en', renderProfileAccess = undefined, request = undefined, runtime = undefined, active = true }) {
  const [language, setLanguage] = useState(initialLanguage);
  useEffect(() => { if(initialLanguage) setLanguage(initialLanguage); }, [initialLanguage]);
  const state = usePattern(request, runtime, active), copy = key => patternCopy(key, language);
  const compactErrors = state.themes.error && !state.themes.value && state.lunar.error && !state.lunar.value;
  return <div lang={language} data-pattern-root className="relative shinka-viewport shinka-safe-shell text-shinka-ink font-body flex flex-col">
    <header className="flex flex-wrap items-center justify-end px-5 pt-2 gap-2">
      <ProfileLogoSlot>{renderProfileAccess?.(language) || <ProfileMenu language={language}/>}</ProfileLogoSlot>
    </header>
    <main className={`flex-1 w-full max-w-xl mx-auto px-5 py-8 ${compactErrors ? 'space-y-3' : 'space-y-6'}`}>
      <h1 className="font-heading text-shinka-h1">{copy('title')}</h1>
      {['themes', 'lunar'].map(section => {
        const part = state[section], initialError = part.error && !part.value;
        return <section key={section} aria-labelledby={`pattern-${section}`} aria-busy={part.loading} data-pattern-section={section}
          data-error-code={part.error || undefined} data-error-stage={part.diagnostic?.stage} data-http-status={part.diagnostic?.httpStatus}
          data-request-id={part.diagnostic?.requestId}>
          <h2 id={`pattern-${section}`} className="font-heading text-shinka-h3 mb-3">{copy(section)}</h2>
          <ShinkaCard padded={!initialError} className={`${section === 'lunar' ? 'lunar-card' : ''}${initialError ? ' px-4 py-3' : ''}`}>
            {part.loading && !part.value && <p role="status">{copy('loading')}</p>}
            {part.error && <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="min-w-0 grow basis-24">{copy(part.retryBlocked ? 'trySoon' : part.value ? 'refreshError' : section === 'lunar' && part.error.startsWith('MOON_LOOKUP_') ? 'unavailable' : `${section}Error`)}</p>
              <ShinkaButton variant="secondary" disabled={part.retryBlocked} onClick={() => state.controller.load(section)}>{copy('retry')}</ShinkaButton>
            </div>}
            {part.value && (section === 'themes' ? part.value.state === 'EMPTY' ? <p role="status">{copy('empty')}</p> : <ul className="space-y-4">{part.value.themes.map(theme => <li key={theme.id} data-theme-id={theme.id} className="min-w-0 break-words"><h3 className="font-heading text-shinka-h3">{theme[`display_name_${language}`]}</h3></li>)}</ul> : <LunarTimeline lunar={part.value.lunar} language={language}/>)}
          <ShinkaCard className={section === 'lunar' ? 'lunar-card' : 'pattern-themes-card'}>
            {part.loading && !part.value && <p role="status">{copy('loading')}</p>}
            {part.error && <div role="alert" className="space-y-3"><p>{copy(part.value ? 'refreshError' : section === 'lunar' && part.error.startsWith('MOON_LOOKUP_') ? 'unavailable' : `${section}Error`)}</p><ShinkaButton variant="secondary" onClick={() => state.controller.load(section)}>{copy('retry')}</ShinkaButton></div>}
            {part.value && (section === 'themes' ? part.value.state === 'EMPTY' ? <p role="status">{copy('empty')}</p> : <PatternThemes themes={part.value.themes} language={language}/> : <LunarTimeline lunar={part.value.lunar} language={language}/>)}
          </ShinkaCard>
        </section>;
      })}
    </main>
    <ProductNavigation current="pattern" language={language}/>
  </div>;
}