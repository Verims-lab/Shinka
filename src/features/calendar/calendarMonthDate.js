export const FIRST_CALENDAR_MONTH = '0001-02';
export const LAST_CALENDAR_MONTH = '9999-11';

export function moveMonth(month, delta) {
  const [year, number] = month.split('-').map(Number);
  const index = year * 12 + number - 1 + delta;
  return `${String(Math.floor(index / 12)).padStart(4, '0')}-${String(index % 12 + 1).padStart(2, '0')}`;
}

// A fallback for date arithmetic only. The server still supplies authoritative today.
export function localCalendarMonth() {
  const date = new Date();
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
