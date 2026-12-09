const englishDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// Date-only display: never apply the device timezone or change the stored ISO value.
export function formatYouBirthDate(value, language) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return '';
  if (language === 'tr') return value.split('-').reverse().join('.');
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) ? englishDate.format(date) : '';
}