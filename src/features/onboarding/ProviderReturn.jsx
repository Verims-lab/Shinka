import { Navigate } from 'react-router-dom';
import useProviderReturn from './useProviderReturn';
import { resolveLanguage } from '@/foundation/i18n/strings';
import { termsCopy } from '@/foundation/i18n/termsCopy';
import PageContainer from '@/components/shinka/PageContainer';
import ShinkaButton from '@/components/shinka/ShinkaButton';

export default function ProviderReturn({ receipt, destination }) {
  const { next, recovery, issue, isAuthenticated, busy, waiting, retry, finish, check, goBack } = useProviderReturn(receipt,destination);
  const language = resolveLanguage(), t = key => termsCopy(key, language);
  if (next) return <Navigate replace to={next} state={recovery ? { termsRecovery: recovery } : undefined} />;
  return <PageContainer surface="section" className="shinka-onboarding"><main className="mx-auto max-w-md space-y-3" lang={language} aria-busy={busy} data-provider-return>
    <h1 className="font-heading text-shinka-h1 text-shinka-plum-deep">{t('signIn')}</h1>
    <p role={issue ? 'alert' : 'status'}>{t(issue || (isAuthenticated ? 'termsFinishing' : 'providerReturnWaiting'))}</p>
    <ShinkaButton variant="secondary" disabled={busy||waiting} onClick={check} data-provider-check>{t('termsReauthenticate')}</ShinkaButton>
    {retry&&<ShinkaButton disabled={busy||waiting} onClick={finish} data-provider-retry>{t('termsContinueSame')}</ShinkaButton>}
    {!isAuthenticated&&<ShinkaButton variant="ghost" disabled={busy||waiting} onClick={goBack}>{t('providerBack')}</ShinkaButton>}
  </main></PageContainer>;
}