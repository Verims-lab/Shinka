import { useMemo } from 'react';
import { patternCopy } from '@/foundation/i18n/patternCopy';
import { projectLunarWindow } from './lunarWindow';
import LunarPhaseRow from './LunarPhaseRow';
import './lunarTimeline.css';

export default function LunarTimeline({ lunar, language }) {
  const phases = useMemo(() => projectLunarWindow(lunar), [lunar]);
  const formatter = useMemo(() => new Intl.DateTimeFormat(language === 'tr' ? 'tr-TR' : 'en-GB', {
    timeZone: lunar.timezone, calendar: 'gregory', year: 'numeric', month: '2-digit', day: '2-digit',
  }), [language, lunar.timezone]);
  const copy = key => patternCopy(key, language);
  if (!phases) return <div data-lunar-timeline className="space-y-3">
    {lunar.current && <p data-lunar-current>{copy('currentPhase')}: {copy(lunar.current.phase_code)}</p>}
    <p role="status">{copy('unavailable')}</p>
  </div>;
  return <div data-lunar-timeline className="lunar-window">
    <LunarPhaseRow phases={phases} observedAt={lunar.observed_at} formatter={formatter} copy={copy}/>
  </div>;
}