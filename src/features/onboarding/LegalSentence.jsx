import { termsCopy } from '@/foundation/i18n/termsCopy';

export default function LegalSentence({ language, textKey, phraseKey, url }) {
  const text = termsCopy(textKey, language);
  const phrase = termsCopy(phraseKey, language);
  const index = text.indexOf(phrase);
  return <>{text.slice(0, index)}<a href={url} target="_blank" rel="noopener noreferrer"
    className="shinka-legal-link inline-flex min-h-11 items-center underline underline-offset-4 text-shinka-plum-deep"
    onClick={event => event.stopPropagation()}>{phrase}</a>{text.slice(index + phrase.length)}</>;
}