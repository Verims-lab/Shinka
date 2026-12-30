import RefreshControl from "@/features/mobile/RefreshControl";
import { useCallback, useEffect, useState } from 'react';
import ProductNavigation from '@/components/shinka/ProductNavigation';
import ProfileMenu from '@/components/profile/ProfileMenu';
import ProfileLogoSlot from '@/components/profile/ProfileLogoSlot';
import ShinkaCard from '@/components/shinka/ShinkaCard';
import { resolveLanguage } from '@/foundation/i18n/strings';
import { dailyCopy } from '@/foundation/i18n/dailyCopy';
import { useDailyMessage } from '@/features/daily/useDailyMessage';
import { safeDailyErrorCode, dailyMessageInvoke, firstDailyFailure } from '@/services/dailyMessageService';
const FALLBACK = {
  tr: { message_tr_snapshot:'Bugün kendine biraz alan açmak iyi gelebilir', suggestion_tr_snapshot:'Gün içinde kısa bir mola ver ve nasıl hissettiğine kulak ver' },
  en: { message_en_snapshot:'Today, giving yourself a little space may feel good', suggestion_en_snapshot:'Take a short pause during your day and notice how you feel' },
};
const FIVE_MINUTES = 5 * 60 * 1000;
const FALLBACK_RECHECK_MS = 60 * 1000;
export default function Home({ profileAccess = undefined, renderProfileAccess = undefined, language: initialLanguage = undefined, initialDaily = null, profile = null, profileVerifiedAt = null, request = undefined, active = true, fallback = null, readExistingOnly = false, onFallbackVerified = undefined, onFallbackRestricted = undefined, onFallbackStopped = undefined, onFallbackHold = undefined }) {
  const [language, setLanguage] = useState(initialLanguage || resolveLanguage());
  useEffect(() => { if(initialLanguage) setLanguage(initialLanguage); }, [initialLanguage]);
  const [fallbackElapsed,setFallbackElapsed]=useState(false);
  useEffect(()=>{
    if(!fallback){setFallbackElapsed(false);return;}
    let timer;
    const arm=()=>{
      const remaining=Math.max(fallback.shownAt+FIVE_MINUTES,fallback.retryAt || 0)-Date.now();
      if(remaining<=0){setFallbackElapsed(true);return;}
      setFallbackElapsed(false);timer=setTimeout(arm,Math.min(remaining,2147483647));
    };
    arm();return ()=>clearTimeout(timer);
  },[fallback?.shownAt,fallback?.retryAt]);
  const readOnlyRequest=useCallback(options=>(request || dailyMessageInvoke)({...options,readExisting:true}),[request]);
  const daily = useDailyMessage(fallback || readExistingOnly ? readOnlyRequest : request, fallback ? null : initialDaily, undefined, active && (!fallback || fallbackElapsed));
  useEffect(()=>{if((readExistingOnly || (fallback && fallbackElapsed)) && daily.value)onFallbackVerified?.(daily.value);},[fallback,readExistingOnly,fallbackElapsed,daily.value,onFallbackVerified]);
  const kind = firstDailyFailure(daily.error,daily.diagnostic);
  const stopped = (fallback || readExistingOnly) && daily.error && (kind === 'restricted' || kind === 'permanent');
  useEffect(()=>{
    if (!stopped) return;
    if (kind === 'restricted') onFallbackRestricted?.(daily.error);
    else if (!readExistingOnly) onFallbackStopped?.(safeDailyErrorCode(daily.error),daily.diagnostic?.stage || 'DAILY_REQUEST');
  },[stopped,readExistingOnly,kind,daily.error,daily.diagnostic,onFallbackRestricted,onFallbackStopped]);
  useEffect(()=>{if(fallback && daily.retryAt>(fallback.retryAt || 0))onFallbackHold?.(Math.max(0,daily.retryAt-Date.now()));},[fallback?.retryAt,daily.retryAt,onFallbackHold]);
  useEffect(()=>{if(fallback && daily.settlement)void daily.settlement.then(delay=>onFallbackHold?.(delay));},[fallback?.shownAt,daily.settlement,onFallbackHold]);
  useEffect(()=>{
    if(!fallback || !fallbackElapsed || !active)return;
    const timer=setInterval(()=>{if(document.visibilityState==='visible')void daily.reload({background:true});},FALLBACK_RECHECK_MS);
    return ()=>clearInterval(timer);
  },[fallback?.shownAt,fallbackElapsed,active,daily.reload]);
  // A verified Profile result outranks a daily read that started before it.
  // A newer daily read can still confirm a change (including a cleared name).
  const verifiedAfterDaily = Number.isFinite(profileVerifiedAt) && profileVerifiedAt >= daily.profileReadStartedAt;
  const name = (daily.value ? (verifiedAfterDaily ? profile : daily.value.profile ?? profile) : fallback ? profile : null)?.display_name;
  const row = stopped ? null : fallback ? FALLBACK[language === 'tr' ? 'tr' : 'en'] : daily.value?.daily;
  const copy = key => dailyCopy(key, language);
  const diagnostic = daily.diagnostic;
  return <div data-daily-state={stopped ? 'empty' : fallback ? 'fallback' : row ? 'ready' : daily.loading ? 'loading' : 'empty'} data-error-code={daily.error ? safeDailyErrorCode(daily.error) : undefined}
    data-error-stage={diagnostic?.stage} data-request-id={diagnostic?.requestId} data-http-status={diagnostic?.httpStatus} className="relative shinka-viewport shinka-safe-shell text-shinka-ink font-body flex flex-col" lang={language} data-home-root>
    <main className="flex-1 w-full max-w-xl mx-auto px-5 py-4 space-y-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="min-w-0 flex-1 font-heading font-medium text-shinka-h2 break-words">{copy('greeting')}{name?.trim() ? `, ${name.trim()}` : ''}</h1>
        <div className="shrink-0"><ProfileLogoSlot>{renderProfileAccess?.(language) || profileAccess || <ProfileMenu language={language}/>}</ProfileLogoSlot></div>
      </header>
      <RefreshControl language={language} refresh={daily.reload} loading={daily.loading} disabled={!active || (!!fallback && !fallbackElapsed)} />
      {row ? <div className="space-y-5" data-daily-id={row.id}>
        <div className="rounded-shinka-lg" style={{ backgroundColor: 'rgb(var(--shinka-white) / 0.8)' }} data-home-card="message">
          <ShinkaCard surface="plain" title={copy('shinka')}><p className="text-shinka-body whitespace-pre-wrap break-words" data-daily-message>{row[`message_${language}_snapshot`]}</p></ShinkaCard>
        </div>
        <div className="rounded-shinka-lg" style={{ backgroundColor: 'rgb(var(--shinka-white) / 0.8)' }} data-home-card="suggestion">
          <ShinkaCard surface="plain">
            <h2 className="font-heading font-medium text-shinka-h4 text-shinka-plum-deep mb-3">{copy('suggestion')}</h2>
            <p className="text-shinka-body italic whitespace-pre-wrap break-words border-l pl-4" style={{ borderLeftColor: 'rgb(var(--shinka-plum) / 0.3)' }} data-daily-suggestion>{row[`suggestion_${language}_snapshot`]}</p>
          </ShinkaCard>
        </div>
      </div> : <ShinkaCard surface="plain"><p role="status">{copy(daily.loading ? 'loading' : 'empty')}</p></ShinkaCard>}
    </main>
    <ProductNavigation current="home" language={language}/>
  </div>;
}