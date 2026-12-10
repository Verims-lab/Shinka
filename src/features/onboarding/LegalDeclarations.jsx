import { forwardRef } from 'react';
import { termsCopy } from '@/foundation/i18n/termsCopy';
import { TERMS_URL, PRIVACY_URL } from '@/services/termsService';
import LegalSentence from './LegalSentence';
const declarationType={fontSize:'.7em',lineHeight:1.5};

const LegalDeclarations = forwardRef(/** @param {{language:string,age:boolean,terms:boolean,onAge:(value:boolean)=>void,onTerms:(value:boolean)=>void,busy?:boolean,error?:string,links?:{terms:string,privacy:string},welcome?:boolean}} props @param {import('react').ForwardedRef<HTMLInputElement>} ref */ function LegalDeclarations({ language, age, terms, onAge, onTerms, busy = false, error = '', links = { terms: TERMS_URL, privacy: PRIVACY_URL }, welcome = false }, ref) {
  const t = key => termsCopy(key, language);
  const type = welcome ? undefined : declarationType;
  return <div className="shinka-legal-declarations space-y-1">
    <label className="flex min-h-11 items-center gap-3" htmlFor="age-declaration">
      <input ref={ref} id="age-declaration" type="checkbox" checked={age} disabled={busy} onChange={event => onAge(event.target.checked)} aria-describedby={error === 'AGE_DECLARATION_REQUIRED' ? 'age-error' : undefined} className="h-6 w-6 shrink-0 accent-shinka-plum" />
      <span className="shinka-declaration-copy min-w-0" style={type}>{t('age')}</span>
    </label>
    <label className="flex min-h-11 items-center gap-3" htmlFor="terms-declaration">
      <input id="terms-declaration" type="checkbox" checked={terms} disabled={busy} onChange={event => onTerms(event.target.checked)} aria-describedby={error === 'TERMS_CONFIRMATION_REQUIRED' ? 'terms-error' : undefined} className="h-6 w-6 shrink-0 accent-shinka-plum" />
      <span className="shinka-declaration-copy min-w-0" style={type}><LegalSentence language={language} textKey="termsAgreement" phraseKey="termsLink" url={links.terms} /></span>
    </label>
    {error === 'AGE_DECLARATION_REQUIRED' && <p id="age-error" role="alert">{t(error)}</p>}
    {error === 'TERMS_CONFIRMATION_REQUIRED' && <p id="terms-error" role="alert">{t(error)}</p>}
    {!welcome && <p className="shinka-privacy-information" style={declarationType}><LegalSentence language={language} textKey="privacyInformation" phraseKey="privacyLink" url={links.privacy} /></p>}
  </div>;
});
export default LegalDeclarations;