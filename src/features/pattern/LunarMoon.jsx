import { useId } from 'react';

// Static translucent washes/craters: no bitmap, animation, filter or network.
const WASHES = [
  'M24 36Q30 20 46 25T68 35Q75 45 61 49T38 56Q20 53 24 36Z',
  'M28 54Q35 42 47 49T69 53Q72 68 54 72T29 65Z',
  'M40 25Q48 18 57 29L53 42Q43 49 35 37Z',
  'M25 44Q34 33 39 44T36 60Q23 64 25 44Z',
  'M53 38Q65 30 70 42T63 57Q52 53 53 38Z',
  'M43 54Q54 48 57 59T46 70Q37 66 43 54Z',
];
// The projected terminator is elliptical. Waxing is lit from the right and
// waning from the left in this conventional north-up phase illustration.
function litPath(index) {
  const angle = Math.min(index, 8 - index) * Math.PI / 4;
  if (index === 0 || index === 4) return undefined;
  const x = 35 * Math.cos(angle);
  return `M48 13A35 35 0 0 1 48 83${Math.abs(x) < .001 ? 'L48 13' : `A${Math.abs(x)} 35 0 0 ${x > 0 ? 0 : 1} 48 13`}Z`;
}

export default function LunarMoon({ phaseIndex, active }) {
  const id = useId().replace(/:/g, ''), lit = litPath(phaseIndex);
  return <svg viewBox="0 0 96 96" className="lunar-moon" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id={`${id}-shadow`} cx="35%" cy="32%" r="73%"><stop stopColor="var(--moon-shadow-light)"/><stop offset="1" stopColor="var(--moon-shadow)"/></radialGradient>
      <radialGradient id={`${id}-light`} cx="68%" cy="28%" r="78%"><stop stopColor="var(--moon-light)"/><stop offset="1" stopColor="var(--moon-edge)"/></radialGradient>
      <clipPath id={`${id}-disk`}><circle cx="48" cy="48" r="35"/></clipPath>
    </defs>
    {active && <circle className="lunar-halo" data-lunar-halo cx="48" cy="48" r="42" fill="none" strokeWidth="1.6"/>}
    <g clipPath={`url(#${id}-disk)`}>
      <circle cx="48" cy="48" r="35" fill={`url(#${id}-shadow)`}/>
      {phaseIndex === 4 && <circle cx="48" cy="48" r="35" fill={`url(#${id}-light)`}/>}
      {lit && <path d={lit} fill={`url(#${id}-light)`} transform={phaseIndex > 4 ? 'translate(96 0) scale(-1 1)' : undefined}/>}
      <g transform="translate(-11 -11) scale(1.23)" fill="var(--moon-pigment)">
        {WASHES.map((d, i) => <path key={i} d={d} opacity={i < 2 ? '.24' : '.19'}/>)}
        {[[34,33,5],[55,29,3],[61,57,6],[41,62,4],[30,53,3],[47,42,5],[61,42,3]].map(([cx,cy,r], i) => <circle key={i} cx={cx} cy={cy} r={r} opacity=".24"/>)}
        {Array.from({ length: 28 }, (_, i) => <circle key={`grain-${i}`} cx={26 + (i * 17 % 45)} cy={25 + (i * 23 % 46)} r={1 + (i % 3) * .7} opacity=".16"/>)}
      </g>
    </g>
    <circle cx="48" cy="48" r="34.5" fill="none" stroke="var(--moon-rim)" strokeWidth="1"/>
  </svg>;
}