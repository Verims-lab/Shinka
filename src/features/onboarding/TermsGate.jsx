import { useEffect, useRef, useState } from 'react';
import { useReadCooldown } from '@/hooks/useReadCooldown';
import { useAuth } from '@/lib/AuthContext';
import PageContainer from '@/components/shinka/PageContainer';
import ShinkaButton from '@/components/shinka/ShinkaButton';
import { resolveLanguage } from '@/foundation/i18n/strings';
import { termsCopy } from '@/foundation/i18n/termsCopy';
import { BUILD_MARKER } from '@/foundation/buildMarker';
import { termsRequest, currentTerms, clearCachedTermsPolicy, validateAuthDeclarations } from '@/services/termsService';
import { bindTermsIntent, clearTermsIntent, finishTermsIntent, getTermsIntent, markTermsIntentAttempted } from '@/services/termsIntent';
import LegalDeclarations from './LegalDeclarations';

// Authentication is established; no personal product/admin route is mounted
// until current legal acceptance is verified by applicationSession as well.
export default function TermsGate() {
  const { user, checkAppState, checkUserAuth, logout } = useAuth();
  const {hold,blocked,waiting}=useReadCooldown(user?.id);
  const manualCheck=useRef(false);
  const language=resolveLanguage(),t=key=>termsCopy(key,language);
  const [view,setView]=useState(user?.terms),[age,setAge]=useState(false),[terms,setTerms]=useState(false);
  const [busy,setBusy]=useState(true),[error,setError]=useState(''),[unknown,setUnknown]=useState(false),[canRetry,setCanRetry]=useState(false);
  const [carried,setCarried]=useState(() => Boolean(getTermsIntent(user.id)));
  const mounted=useRef(false),lock=useRef(false),intent=useRef(null),started=useRef(false),ageInput=useRef(null),request=useRef(null),checkLatest=useRef(null),lastReturn=useRef(-Infinity);
  const success=async()=>{
    if(!mounted.current)return;
    // Refresh the existing session without destroying/remounting this gate. A
    // lagging session response must not cause an automatic read/remount loop.
    await checkUserAuth();
    if(mounted.current)setError('TERMS_SESSION_UNCONFIRMED');
  };
  const read = (action,payload={}) => {
    request.current?.abort();request.current=new AbortController();
    return termsRequest(action,payload,undefined,15000,{signal:request.current.signal});
  };
  const resetDeclaration = () => {
    finishTermsIntent(user.id);
    setCarried(false);setTerms(false);setAge(false);setUnknown(false);intent.current=null;
  };
  const save=async (payload, fromWelcome=false)=>{
    if(!mounted.current||lock.current||blocked())return;
    if(fromWelcome && !markTermsIntentAttempted(user.id,payload.intent_id)){
      resetDeclaration();setError('TERMS_INTENT_UNAVAILABLE');setBusy(false);return;
    }
    lock.current=true;setBusy(true);setError('');setCanRetry(false);
    intent.current=payload;
    try { const status=await read('accept',{...payload,expected_owner:user.id});if(!mounted.current)return;setView(status);setUnknown(false);await success(); }
    catch(failure){if(mounted.current){
      if(failure.retryAfterMs>0)manualCheck.current=true;
      hold(failure.retryAfterMs);setError(failure.unknown?'TERMS_WRITE_UNCONFIRMED':failure.code);setUnknown(failure.unknown);
      setView(previous=>({...previous,state:'UNAVAILABLE'}));
      if(failure.code==='TERMS_VERSION_CHANGED'){clearCachedTermsPolicy();resetDeclaration();setView({state:'UNAVAILABLE'});}
    }}
    finally{lock.current=false;if(mounted.current)setBusy(false);}
  };
  const check=async ({ initial = null, useWelcome = false } = {})=>{
    if(!mounted.current||lock.current||blocked())return;lock.current=true;setBusy(true);setError('');setCanRetry(false);
    let automatic=null;
    try {
      const status=initial ?? await read('status');
      if(!mounted.current)return;
      setView(status);
      if(currentTerms(status)){await success();return;}
      if(status.state==='CONFIGURATION_REQUIRED')setError('TERMS_CONFIGURATION_REQUIRED');
      if(status.state==='REQUIRED'){
        const pending=bindTermsIntent(user.id);
        setCarried(Boolean(pending));
        if((pending && pending.version!==status.version) || (view?.version!==undefined && status.version!==(intent.current?.version??view.version))){
          clearCachedTermsPolicy();resetDeclaration();setError('TERMS_VERSION_CHANGED');
        } else if(pending){
          const payload={version:pending.version,confirmed:pending.confirmed,age_confirmed:pending.age,intent_id:pending.nonce};
          if(pending.attempted){intent.current=payload;setUnknown(true);setCanRetry(true);setError('TERMS_WRITE_UNCONFIRMED');}
          else if(useWelcome)automatic=payload;
        } else if(unknown && intent.current) setCanRetry(true);
      }
    }catch(failure){if(mounted.current){if(failure.retryAfterMs>0)manualCheck.current=true;hold(failure.retryAfterMs);setView(previous=>({...previous,state:'UNAVAILABLE'}));setError(failure.code);}}
    finally{lock.current=false;if(mounted.current)setBusy(false);}
    if(automatic&&mounted.current)await save(automatic,true);
  };
  // A session can be authenticated while its Terms lookup is unavailable.
  // Preserve that admission boundary and the provider's wait before any status read.
  useEffect(()=>{
    const status=user?.terms;
    if(status?.state!=='UNAVAILABLE' || ![429,503].includes(status.diagnostic?.httpStatus))return;
    manualCheck.current=true;
    hold(status.retry_after_ms);setView(status);setCanRetry(false);
    setError(status.diagnostic.httpStatus===429?'TERMS_RATE_LIMITED':'TERMS_TEMPORARILY_UNAVAILABLE');
    if(!lock.current)setBusy(false);
  },[user?.terms,hold]);
  useEffect(()=>{
    mounted.current=true;
    if(!started.current){
      started.current=true;
      setCarried(Boolean(bindTermsIntent(user.id)));
      if(!manualCheck.current){
        const status=user.terms;
        const initial=['REQUIRED','CONFIGURATION_REQUIRED'].includes(status?.state)?status:null;
        void check({initial,useWelcome:true});
      }
    }
    const seal=()=>{mounted.current=false;request.current?.abort();};
    // External document return is read-only. Coalesce focus/visibility bursts;
    // it never supplies the OAuth declaration intent or retries an acceptance.
    const refresh=()=>{
      if(document.visibilityState!=='visible'||lock.current||manualCheck.current||Date.now()-lastReturn.current<1000)return;
      lastReturn.current=Date.now();void checkLatest.current?.();
    };
    window.addEventListener('focus',refresh);
    window.addEventListener('pageshow',refresh);
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('shinka-session-ended',seal);
    return()=>{seal();window.removeEventListener('shinka-session-ended',seal);window.removeEventListener('focus',refresh);window.removeEventListener('pageshow',refresh);document.removeEventListener('visibilitychange',refresh);};
    // This mounted boundary belongs to exactly one authenticated user (App key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  checkLatest.current=check;
  const clearDeclarationError=()=>setError(previous=>['AGE_DECLARATION_REQUIRED','TERMS_CONFIRMATION_REQUIRED'].includes(previous)?'':previous);
  const accept=()=>{
    if(view?.state!=='REQUIRED'||unknown||carried)return;
    const invalid=validateAuthDeclarations(age,{termsConfirmed:terms,version:view?.version});
    if(invalid){setError(invalid);(invalid==='AGE_DECLARATION_REQUIRED'?ageInput.current:document.getElementById('terms-declaration'))?.focus();return;}
    void save({version:view.version,confirmed:true,age_confirmed:true,intent_id:crypto.randomUUID()});
  };
  return <PageContainer surface="section" className="shinka-onboarding">
    <main className="mx-auto max-w-md space-y-3" data-terms-gate data-shinka-build={BUILD_MARKER} lang={language} aria-busy={busy}>
      <div className="space-y-2 text-center"><h1 className="font-heading text-shinka-h1 text-shinka-plum-deep">{t('signIn')}</h1><p className="text-shinka-taupe">{t('signInSubtitle')}</p></div>
      <div className="shinka-sign-in space-y-4">
        <p role={carried || view?.state==='CURRENT' ? 'status' : undefined}>{t(carried ? 'termsFinishing' : view?.state==='CURRENT' ? 'termsChecking' : 'termsNeeded')}</p>
        {!carried && !unknown && view?.state!=='CURRENT' && <LegalDeclarations ref={ageInput} language={language} age={age} terms={terms} busy={busy} error={error} onAge={value=>{setAge(value);clearDeclarationError();}} onTerms={value=>{setTerms(value);clearDeclarationError();}} />}
        {error&&!['AGE_DECLARATION_REQUIRED','TERMS_CONFIRMATION_REQUIRED'].includes(error)&&<p role="alert" data-terms-error={error}>{t(error)==='COPY_KEY_MISSING'?t('TERMS_STATE_UNAVAILABLE'):t(error)}</p>}
        {!carried&&!unknown&&view?.state==='REQUIRED'&&<ShinkaButton className="w-full" data-terms-accept disabled={busy||waiting} onClick={accept}>{t('termsContinue')}</ShinkaButton>}
        <ShinkaButton variant="secondary" className="w-full" data-terms-check disabled={busy||waiting} onClick={()=>{manualCheck.current=false;return error==='AUTH_REQUIRED'?checkAppState():check({useWelcome:true});}}>{t(busy?'termsChecking':error==='AUTH_REQUIRED'?'termsReauthenticate':'termsCheck')}</ShinkaButton>
        {unknown&&canRetry&&<ShinkaButton className="w-full" data-terms-retry disabled={busy||waiting} onClick={()=>save(intent.current,carried)}>{t('termsContinueSame')}</ShinkaButton>}
        <ShinkaButton variant="ghost" className="w-full" disabled={busy} onClick={()=>{finishTermsIntent(user.id);clearTermsIntent();return logout();}}>{t('signOut')}</ShinkaButton>
      </div>
    </main>
  </PageContainer>;
}