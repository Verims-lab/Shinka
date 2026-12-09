import { useLayoutEffect, useRef, useState } from 'react';
import LunarMoon from './LunarMoon';
import { LUNAR_PHASES } from './lunarWindow';

export default function LunarPhaseRow({ phases, observedAt, formatter, copy }) {
  const [shown, setShown] = useState({ phases, observedAt });
  const row = useRef(null), slideIn = useRef(false);
  useLayoutEffect(() => {
    const nodes = [...row.current.children];
    const step = nodes[1].offsetLeft - nodes[0].offsetLeft;
    const motion = step > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches && typeof nodes[0].animate === 'function';
    if (shown.phases === phases) {
      if (!slideIn.current || !motion) { slideIn.current = false; return; }
      slideIn.current = false;
      const slides = nodes.map((node, i) => node.animate([
        { transform: `translateX(${step}px)`, opacity: i === 3 ? 0 : 1 }, { transform: 'none', opacity: 1 },
      ], { duration: 230, easing: 'ease-out' }));
      return () => slides.forEach(slide => slide.cancel());
    }
    // Remove the outgoing item before bringing in its successor; never render five.
    if (!motion || phases[0].index !== shown.phases[1].index || Math.abs(phases[0].startsAt - shown.phases[1].startsAt) > 60000) {
      setShown({ phases, observedAt });
      return;
    }
    const exit = nodes[0].animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-step}px)`, opacity: 0 }],
      { duration: 130, easing: 'ease-in', fill: 'forwards' });
    exit.onfinish = () => { slideIn.current = true; setShown({ phases, observedAt }); };
    return () => { exit.onfinish = null; exit.cancel(); };
  }, [shown, phases, observedAt]);

  return <div className="lunar-layout" data-lunar-layout>
    <div className="lunar-track" aria-hidden="true"/>
    <ol ref={row} className="lunar-nodes" role="list" aria-label={copy('lunar')}>
      {shown.phases.map(({ index, startsAt }, slot) => {
        const current = slot === 0;
        const parts = Object.fromEntries(formatter.formatToParts(current ? new Date(shown.observedAt) : startsAt).map(p => [p.type, p.value]));
        return <li key={index} className="lunar-node" data-lunar-node data-phase={LUNAR_PHASES[index]} aria-current={current ? 'step' : undefined}>
          <LunarMoon phaseIndex={index} active={current}/>
          <span className="lunar-phase" data-lunar-label>{copy(LUNAR_PHASES[index])}</span>
          <time className="lunar-date" dateTime={current ? `${parts.year}-${parts.month}-${parts.day}` : new Date(startsAt).toISOString()}>{parts.day}.{parts.month}</time>
        </li>;
      })}
    </ol>
  </div>;
}