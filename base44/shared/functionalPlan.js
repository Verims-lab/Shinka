// Opt-in only. Never append these steps to the ordinary server persistence plan.
export const FUNCTIONAL_ORIGIN = 'https://shinka-rhythm-flow.base44.app';
export const FUNCTIONAL_PLAN = Object.freeze([
  ['HF01', 'Onboarding, skip health, first daily and reopen'],
  ['H08-901', 'First consent, double tap, committed receipt and reopened native start'],
  ['HF02', 'Existing grant, lost reply, offline and reconnect'],
  ['HF03', 'Move preserves ID and clears the old day'],
  ['HF04', 'Confirmed deletion and independent absence'],
  ['HF05', 'Validation, access denial and interrupted transport'],
  ['HF06', 'Profile, language and manual appearance after reopening'],
  ['HF07', 'Pattern theme matches the assigned daily category'],
  ['HF08', 'Run-scoped native cleanup and empty readback'],
].map(([id,title]) => Object.freeze({ id, title })));

export const functionalBoundary = () => ({
  scope: 'HOSTED_FUNCTIONAL', status: 'NOT_RUN', ready: false,
  plannedCaseIds: FUNCTIONAL_PLAN.map(row => row.id),
});

// Report by actual evidence class, never by the colour of the ordinary gate.
export function evidenceBreakdown(rows) {
  const groups = {};
  for (const row of rows) {
    const key = row.evidence?.classification || 'UNCLASSIFIED';
    const counts = groups[key] ??= {};
    counts[row.status] = (counts[row.status] || 0) + 1;
  }
  return groups;
}
