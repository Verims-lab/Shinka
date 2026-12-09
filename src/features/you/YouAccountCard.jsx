import { Trash2 } from 'lucide-react';
import ShinkaButton from '@/components/shinka/ShinkaButton';
import ShinkaCard from '@/components/shinka/ShinkaCard';
import { t } from '@/foundation/i18n/strings';
import { privacyCopy } from '@/foundation/i18n/privacyCopy';
import { PRIVACY_URL, TERMS_URL } from '@/foundation/termsPolicy';
import YouLink from './YouLink';

const legalUrl = (url, language) => `${url}?lang=${language === 'tr' ? 'tr' : 'en'}`;

export default function YouAccountCard({ consent, language, copy, isAdmin, onLogout }) {
  return <ShinkaCard title={copy('account')}>
    <div className="space-y-5">
      <div>
        <a href={legalUrl(PRIVACY_URL, language)} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center text-shinka-plum underline">{copy('privacy')}</a>
        <a href={legalUrl(TERMS_URL, language)} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center text-shinka-plum underline">{copy('terms')}</a>
      </div>
      <div className="space-y-3 border-t border-shinka-line pt-4">
        <div><p>{copy('consent')}</p><p data-you-consent>{copy(consent.status)}</p></div>
        <YouLink to={`/account-privacy?intent=withdraw&lang=${language}`} className="flex min-h-[52px] items-center rounded-shinka-sm border border-shinka-control px-3 py-2 text-shinka-plum hover:bg-shinka-lavender">{privacyCopy('withdraw', language)}</YouLink>
      </div>
      <div className="space-y-2">
        <ShinkaButton variant="secondary" onClick={onLogout}>{copy('signOut')}</ShinkaButton>
        {isAdmin && <YouLink to="/internal" state={{language}} className="flex min-h-11 items-center text-shinka-plum">{t('admin.panel',language)}</YouLink>}
      </div>
      <div className="border-t border-shinka-line pt-4">
        <YouLink to={`/account-privacy?intent=delete&lang=${language}`} className="flex min-h-[52px] items-center gap-2 rounded-shinka-sm bg-shinka-cream px-3 py-2 font-medium text-shinka-plum-deep underline hover:bg-shinka-lavender"><Trash2 className="h-4 w-4 shrink-0" aria-hidden="true"/><span className="min-w-0">{privacyCopy('delete', language)}</span></YouLink>
      </div>
    </div>
  </ShinkaCard>;
}