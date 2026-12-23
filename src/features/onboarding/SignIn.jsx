import { useEffect, useRef, useState } from 'react';
import { Apple } from 'lucide-react';
import GoogleIcon from '@/components/GoogleIcon';
import ShinkaButton from '@/components/shinka/ShinkaButton';
import { beginProviderAuth } from '@/services/authService';
import { safeReturnTo } from '@/lib/authReturnTo';
import { termsCopy } from '@/foundation/i18n/termsCopy';
import { PRIVACY_URL, clearCachedTermsPolicy, loadTermsPolicy, termsRequest, validateProviderDeclarations } from '@/services/termsService';
import { clearProviderAttempt, providerAttempt } from '@/services/termsIntent';
import useWelcomeIntent from './useWelcomeIntent';
import LegalDeclarations from './LegalDeclarations';
import LegalSentence from './LegalSentence';
import SignInLoading from './SignInLoading';
export default function SignIn({language='en',authenticate=beginProviderAuth,onBusy=(_busy)=>{},loadPolicy=loadTermsPolicy,onAuthenticated=undefined,legalLinks=undefined}) {
  const [checked,setChecked]=useState(false),[terms,setTerms]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[version,setVersion]=useState(null),[policyError,setPolicyError]=useState(''),[policyBusy,setPolicyBusy]=useState(false);
  const realProvider=authenticate===beginProviderAuth;
  const [pending,setPending]=useState(()=>realProvider ? providerAttempt() : null);
  const [pendingTimedOut,setPendingTimedOut]=useState(false);
  useEffect(()=>{
    setPendingTimedOut(false);
    if(!pending)return;
    const timer=window.setTimeout(()=>setPendingTimedOut(true),20000);
    return()=>window.clearTimeout(timer);
  },[pending]);
  const lock=useRef(false),mounted=useRef(false),policyLock=useRef(false),policyVersion=useRef(null),policyRequest=useRef(null),t=key=>termsCopy(key,language);
  const refreshPolicy=async()=>{
    if(policyLock.current||lock.current)return;
    policyLock.current=true;setPolicyBusy(true);
    try{
      policyRequest.current?.abort();policyRequest.current=new AbortController();
      const policy=await loadPolicy(policyRequest.current.signal);
      if(!mounted.current)return;
      if(policy.version!==policyVersion.current){setTerms(false);policyVersion.current=policy.version;}
      setVersion(policy.version);setPolicyError(policy.state==='READY'?'':'TERMS_CONFIGURATION_REQUIRED');
    }catch(failure){if(mounted.current){setVersion(null);setPolicyError(failure.code||'TERMS_STATE_UNAVAILABLE');}}
    finally{policyLock.current=false;if(mounted.current)setPolicyBusy(false);}
  };
  useEffect(()=>{
    mounted.current=true;void refreshPolicy();
    return()=>{mounted.current=false;policyRequest.current?.abort();};
  },[]);
  const declarations={termsConfirmed:terms,version};
  const invalid=validateProviderDeclarations(checked,declarations);
  const handoff=useWelcomeIntent(version,realProvider&&!invalid&&!pending&&!policyBusy&&!policyError);
  const providerDisabled=busy||!!pending||policyBusy||!!policyError||!!invalid||(realProvider&&!handoff.prepared);
  const cancel=async()=>{
    if(lock.current||!pending)return;
    lock.current=true;setBusy(true);setError('');
    try{await termsRequest('cancelWelcome',{receipt:pending.receipt});}
    catch(failure){if(failure.code!=='TERMS_INTENT_UNAVAILABLE'){
      if(mounted.current)setError(failure.code);
      return;
    }}finally{lock.current=false;if(mounted.current)setBusy(false);}
    clearProviderAttempt(pending.receipt);
    if(mounted.current)setPending(null);
  };
  const signIn=async provider=>{
    if(lock.current||policyLock.current||providerDisabled)return;
    lock.current=true;setBusy(true);onBusy(true);setError('');
    const destination=safeReturnTo();
    let authenticated=false;
    try {
      const result=await authenticate(provider,destination==='/'?'/login':destination,checked,undefined,{...declarations,prepared:handoff.prepared});
      authenticated=result.ok===true;
      if(mounted.current&&result.pending)setPending(providerAttempt());
      else if(mounted.current&&!result.ok&&result.code!=='AUTH_CANCELLED'){
        setError(result.code?.startsWith('TERMS_')?result.code:'AUTH_PROVIDER_FAILED');
      }
    } catch { if(mounted.current)setError('AUTH_PROVIDER_FAILED'); }
    finally { if(mounted.current){lock.current=false;setBusy(false);onBusy(false);} }
    // Optional presentation callback runs after releasing busy state. Real OAuth
    // still owns its redirect; only an injected adapter supplies local success.
    if(mounted.current&&authenticated)onAuthenticated?.();
  };
  return <div className="shinka-welcome-form" data-auth-shell>
    <LegalDeclarations welcome language={language} age={checked} terms={terms} busy={busy||!!pending}
      links={legalLinks} onAge={value=>{setChecked(value);setError('');}} onTerms={value=>{setTerms(value);setError('');}} />
    {policyError&&<div><p role="alert" data-policy-error={policyError}>{t(policyError)}</p><ShinkaButton variant="secondary" className="w-full" data-policy-check disabled={policyBusy||busy} onClick={refreshPolicy}>{t(policyBusy?'termsChecking':'termsCheck')}</ShinkaButton></div>}
    <div className="shinka-welcome-providers">
      <ShinkaButton className="w-full" disabled={providerDisabled} onClick={()=>signIn('apple')} data-provider="apple"><Apple aria-hidden="true" className="h-5 w-5"/>{t('apple')}</ShinkaButton>
      <ShinkaButton className="w-full" disabled={providerDisabled} onClick={()=>signIn('google')} data-provider="google"><GoogleIcon className="h-5 w-5"/>{t('google')}</ShinkaButton>
    </div>
    {realProvider&&!invalid&&!pending&&!handoff.prepared&&!handoff.error&&!policyError&&<SignInLoading language={language}/>}
    {handoff.error&&!pending&&<div><p role="alert">{t(handoff.error)}</p><ShinkaButton variant="secondary" onClick={()=>{
      if(handoff.error==='TERMS_VERSION_CHANGED'){clearCachedTermsPolicy();void refreshPolicy();}
      else handoff.retry();
    }}>{t('welcomePrepareRetry')}</ShinkaButton></div>}
    {pending&&(busy||!pendingTimedOut&&!error)&&<SignInLoading language={language}/>}
    {pending&&!busy&&(pendingTimedOut||error)&&<div><p role="alert">{error ? (t(error)==='COPY_KEY_MISSING'?t('TERMS_STATE_UNAVAILABLE'):t(error)) : t('providerWaitIssue')}</p><ShinkaButton variant="secondary" disabled={busy} onClick={()=>window.location.reload()}>{t('termsReauthenticate')}</ShinkaButton><ShinkaButton variant="ghost" disabled={busy} onClick={cancel}>{t('providerCancel')}</ShinkaButton></div>}
    {error&&!pending&&!['AGE_DECLARATION_REQUIRED','TERMS_CONFIRMATION_REQUIRED'].includes(error)&&<p role="alert" data-error-code={error}>{t(error)==='COPY_KEY_MISSING'?t('TERMS_STATE_UNAVAILABLE'):t(error)}</p>}
    <p className="shinka-privacy-information text-left text-shinka-caption text-shinka-taupe">
      <LegalSentence language={language} textKey="privacyInformation" phraseKey="privacyLink" url={legalLinks?.privacy ?? PRIVACY_URL} />
    </p>
  </div>;
}