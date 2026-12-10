import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { privacyCopy } from '@/foundation/i18n/privacyCopy';
import YouLink from './YouLink';

export default function YouConsentDisclosure({ consent, language, copy }) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  return <section aria-labelledby={`${id}-title`} className="space-y-3 border-t border-shinka-line pt-4">
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <h3 id={`${id}-title`}>{copy('consent')}</h3>
        <p id={`${id}-status`} data-you-consent className="text-shinka-caption text-shinka-muted">{copy(consent.status)}</p>
      </div>
      <button type="button" data-you-consent-toggle aria-label={copy('consentDetails')} aria-describedby={`${id}-status`}
        aria-expanded={expanded} aria-controls={`${id}-details`} onClick={() => setExpanded(value => !value)}
        className="inline-flex h-11 w-12 shrink-0 items-center justify-center rounded-shinka-sm">
        <span aria-hidden="true" className={`flex h-6 w-full items-center rounded-full border border-shinka-control p-0.5 ${expanded ? 'justify-end bg-shinka-plum' : 'justify-start bg-shinka-cream'}`}>
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-shinka-control bg-shinka-white text-shinka-ink">
            <ChevronDown className={`h-3 w-3 ${expanded ? 'rotate-180' : ''}`}/>
          </span>
        </span>
      </button>
    </div>
    <div id={`${id}-details`} hidden={!expanded}>
      {expanded && <div className="space-y-3">
        <p className="text-shinka-body">{privacyCopy(consent.status === 'GRANTED' ? 'withdrawBody' : 'noConsent', language)}</p>
        <YouLink to={`/account-privacy?intent=withdraw&lang=${language}`} className="flex min-h-[52px] items-center rounded-shinka-sm border border-shinka-control px-3 py-2 text-shinka-plum hover:bg-shinka-lavender">{privacyCopy('withdraw', language)}</YouLink>
      </div>}
    </div>
  </section>;
}