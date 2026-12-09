import { SearchMoonPhase } from 'astronomy-engine';

export const LUNAR_PHASES = Object.freeze(['NEW', 'waxingCrescent', 'firstQuarter', 'waxingGibbous', 'FULL', 'waningGibbous', 'lastQuarter', 'waningCrescent']);
const DAY = 86400000;
const crossing = (degrees, after, before) => {
  const time = SearchMoonPhase(degrees, new Date(after), (before - after) / DAY)?.date.getTime();
  return time > after && time < before ? time : null;
};

// Stored major phases are authoritative. Intermediate names start at the
// geocentric Sun–Moon longitude crossings 45°, 135°, 225° and 315° (not time midpoints).
export function projectLunarWindow(lunar) {
  if (!lunar.timeline) return null;
  const majors = lunar.timeline.nodes.map(node => Date.parse(node.instant));
  const observed = Date.parse(lunar.observed_at), phases = [];
  try {
    for (let i = 0; i < 4; i++) {
      const middle = crossing(i * 90 + 45, majors[i], majors[i + 1]);
      if (middle === null) return null;
      phases.push({ index: i * 2, startsAt: majors[i] }, { index: i * 2 + 1, startsAt: middle });
    }
    const nextNew = majors[4];
    phases.push({ index: 0, startsAt: nextNew });
    const current = phases.findLastIndex(phase => phase.startsAt <= observed);
    if (current < 0 || current >= 8) return null;
    // The response ends at the next New Moon. Compute only the following
    // angles actually needed, using the same algorithm as the lookup generator.
    if (current + 4 > phases.length) {
      const nextQuarter = crossing(90, nextNew, nextNew + 12 * DAY);
      if (nextQuarter === null) return null;
      const nextCrescent = crossing(45, nextNew, nextQuarter);
      if (nextCrescent === null) return null;
      phases.push({ index: 1, startsAt: nextCrescent }, { index: 2, startsAt: nextQuarter });
    }
    return phases.slice(current, current + 4);
  } catch {
    // Calculation failure is unavailable coverage, never a guessed date.
    return null;
  }
}