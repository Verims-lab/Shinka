// Only fields exposed by You count as user-visible changes. Preserve the
// existing verified save/callback for other fields (including device timezone).
export const visiblePreferencesChanged = (next, previous) =>
  next.language_code !== previous.language_code || (next.theme_code === 'dark') !== (previous.theme_code === 'dark');