import { useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import ProfileLogoSlot from '@/components/profile/ProfileLogoSlot';
import ShinkaButton from '@/components/shinka/ShinkaButton';
import ProductNavigation from '@/components/shinka/ProductNavigation';
import { useYou } from '@/features/you/useYou';
import { useYouViewport } from '@/features/you/useYouViewport';
import YouLink from '@/features/you/YouLink';
import YouProfileCard from '@/features/you/YouProfileCard';
import YouPreferencesCard from '@/features/you/YouPreferencesCard';
import YouAccountCard from '@/features/you/YouAccountCard';
import { youCopy } from '@/foundation/i18n/youCopy';
import { onboardingRequest } from '@/services/onboardingService';
import { useReadCooldown } from '@/hooks/useReadCooldown';
import '@/features/you/youViewport.css';

export default function You({ language = 'en', request = undefined, placeRequest = onboardingRequest, onSaved = undefined, onLoaded = undefined, isAdmin = false, onLogout = () => {}, renderProfileAccess = undefined }) {
  const state = useYou(request, onSaved, onLoaded), { value, controller, busy, error } = state;
  const copy = key => youCopy(key, language), editButton = useRef(null), wasEditing = useRef(false);
  const heading = useRef(null), root = useRef(null);
  useYouViewport(root);
  const { hold, waiting, blocked } = useReadCooldown('you');
  useEffect(() => { hold(error?.retryAfterMs); }, [error, hold]);
  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => { if (wasEditing.current && !state.editing) editButton.current?.focus(); wasEditing.current = state.editing; }, [state.editing]);
  const preferenceIntent = state.intent?.section === 'preferences';
  const errorContent = error && <div role="alert" className="space-y-3" data-you-error
    data-read-code={!value ? error.diagnostic?.code : undefined} data-read-stage={!value ? error.diagnostic?.stage : undefined}
    data-request-id={!value ? error.diagnostic?.requestId : undefined}>
    {!error.field && <p>{copy(waiting ? 'loadWait' : error.unknown ? 'unknown' : !value ? 'loadError' : error.code === 'YOU_EDIT_CONFLICT' ? 'conflict' : 'saveError')}</p>}
    {error.unknown && state.intent && <><ShinkaButton variant="secondary" disabled={busy || waiting} onClick={controller.check}>{copy('check')}</ShinkaButton><ShinkaButton variant="secondary" disabled={busy || waiting} onClick={controller.retry}>{copy('retry')}</ShinkaButton></>}
    {(!value || error.code === 'YOU_EDIT_CONFLICT') && <ShinkaButton disabled={busy || waiting} onClick={controller.load}>{copy(value ? 'reopen' : 'reload')}</ShinkaButton>}
  </div>;
  return <div ref={root} lang={language} data-you-root className="relative shinka-viewport shinka-safe-shell text-shinka-ink font-body flex flex-col">
    <header className="mx-auto grid w-full max-w-xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-5 pt-3">
      <YouLink to={`/?lang=${language}`} aria-label={copy('back')} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-shinka-control bg-shinka-white text-shinka-plum hover:bg-shinka-lavender"><ArrowLeft className="h-5 w-5" aria-hidden="true"/></YouLink>
      <h1 ref={heading} tabIndex={-1} className="shinka-unframed-title break-words font-heading text-shinka-h2 font-medium" data-you-heading>{copy('title')}</h1>
      {renderProfileAccess && <ProfileLogoSlot>{renderProfileAccess(language)}</ProfileLogoSlot>}
    </header>
    <main className="mx-auto w-full max-w-xl flex-1 space-y-5 px-5 pt-4 pb-12">
      {state.loading && <p role="status">{copy('loading')}</p>}
      {value && <>
        <YouProfileCard state={state} language={language} copy={copy} placeRequest={placeRequest} blocked={blocked} waiting={waiting} editButton={editButton}/>
        <YouPreferencesCard state={state} copy={copy} waiting={waiting} blocked={blocked} errorContent={preferenceIntent && errorContent}/>
        <YouAccountCard consent={value.consent} language={language} copy={copy} isAdmin={isAdmin} onLogout={onLogout}/>
      </>}
      {!preferenceIntent && errorContent}
    </main>
    <ProductNavigation current="you" language={language}/>
  </div>;
}