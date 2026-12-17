import { useId } from 'react';
import YouLink from './YouLink';

export default function YouConsentDisclosure({ consent, language, copy }) {
  const id = useId();
  const granted = consent.status === 'GRANTED';
  return <section aria-labelledby={`${id}-title`} className="space-y-3 border-t border-shinka-line pt-4">
    <div className="min-w-0 [overflow-wrap:anywhere]">
      <h3 id={`${id}-title`}>{copy('consent')}</h3>
      <p id={`${id}-status`} data-you-consent className="text-shinka-caption text-shinka-muted">{copy(granted ? 'GRANTED' : 'NOT_GIVEN')}</p>
    </div>
    {granted && <YouLink to={`/account-privacy?intent=withdraw&lang=${language}`} aria-describedby={`${id}-status`} data-you-withdraw
      className="flex min-h-[52px] items-center rounded-shinka-sm border border-shinka-control px-3 py-2 text-shinka-plum hover:bg-shinka-lavender">{copy('withdrawConsent')}</YouLink>}
  </section>;
}