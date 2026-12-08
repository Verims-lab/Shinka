import { patternCopy } from '@/foundation/i18n/patternCopy';
import LunarMoon from './LunarMoon';
import LunarScroll from './LunarScroll';
import './lunarTimeline.css';

// One soft arc carries the four quarter events of the current cycle. Geometry
// lives in a 100 x 78 space: the arc occupies the upper 44 units and the labels
// keep the rest, so every name and date has its own room at any width.
const ARC = { cx: 50, cy: 36, rx: 42, ry: 26, height: 78 };
const pointOnArc = ratio => {
  const angle = Math.PI * (1 - ratio);
  return { x: ARC.cx + ARC.rx * Math.cos(angle), y: ARC.cy - ARC.ry * Math.sin(angle) };
};
// The NEW / WAXING / FULL / WANING rows begin at the new moon, first quarter,
// full moon and last quarter instants, so the arc names exactly those events
// and shows their validated dates. An interval boundary is never relabelled.
const QUARTERS = ['NEW', 'firstQuarter', 'FULL', 'lastQuarter'];

// Consume validated server ratios unchanged. Decoration never calculates time.
export default function LunarTimeline({ lunar, language }) {
  const copy = key => patternCopy(key, language), timeline = lunar.timeline;
  if (!timeline) return <div data-lunar-timeline className="space-y-3">
    {lunar.current && <p data-lunar-current>{copy('currentPhase')}: {copy(lunar.current.phase_code)}</p>}
    <p role="status">{copy('unavailable')}</p>
  </div>;
  // Dates keep the validated owner timezone; only day and month are shown.
  const formatter = new Intl.DateTimeFormat(language === 'tr' ? 'tr-TR' : 'en-GB', {
    timeZone: lunar.timezone, day: '2-digit', month: '2-digit',
  });
  const label = instant => {
    const parts = formatter.formatToParts(new Date(instant)), part = key => parts.find(p => p.type === key).value;
    return `${part('day')}.${part('month')}`;
  };
  const nodes = timeline.nodes.slice(0, 4), span = nodes[3].position || 1;
  // Today keeps its validated time ratio, independent of where the events fall.
  const today = pointOnArc(Math.min(.98, Math.max(.02, timeline.today_position / span)));
  return <div data-lunar-timeline className="lunar-timeline">
    <p className="sr-only" data-lunar-current>{copy('today')} · {copy(timeline.nodes[timeline.active_index].phase_code)} · {copy('active')}</p>
    <LunarScroll label={copy('lunar')}>
      <div className="lunar-composition" data-lunar-layout>
        <svg className="lunar-arc-line" viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path d={`M${ARC.cx - ARC.rx} ${ARC.cy}A${ARC.rx} ${ARC.ry} 0 0 1 ${ARC.cx + ARC.rx} ${ARC.cy}`}/>
        </svg>
        <span className="lunar-today" data-today-marker data-position={timeline.today_position}
          style={{ left: `${today.x}%`, top: `${(today.y / ARC.height) * 100}%` }}>{copy('today')}</span>
        <ol className="lunar-nodes" role="list" aria-label={copy('lunar')}>
          {nodes.map((node, index) => {
            const spot = pointOnArc(node.position / span), active = index === timeline.active_index;
            return <li key={node.instant} className="lunar-node" data-lunar-node data-position={node.position}
              style={{ left: `${spot.x}%`, top: `${(spot.y / ARC.height) * 100}%` }}>
              <LunarMoon phase={node.phase_code} active={active}/>
              <div className="lunar-label" data-lunar-label aria-current={active ? 'step' : undefined}>
                <span className="lunar-phase">{copy(QUARTERS[index])}</span>
                {active && <span className="sr-only">{copy('active')}</span>}
                <time className="lunar-date-below" dateTime={node.instant}>{label(node.instant)}</time>
              </div>
            </li>;
          })}
        </ol>
      </div>
    </LunarScroll>
  </div>;
}