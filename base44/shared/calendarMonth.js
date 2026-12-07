export const FIRST_CALENDAR_MONTH = '0001-02';
export const LAST_CALENDAR_MONTH = '9999-11';

export function moveMonth(month, delta) {
  const [year, number] = month.split('-').map(Number);
  const index = year * 12 + number - 1 + delta;
  return String(Math.floor(index / 12)).padStart(4, '0') + '-' + String(index % 12 + 1).padStart(2, '0');
}

export function adjacentCalendarMonths(month) {
  return [-1, 1].map(step => moveMonth(month, step)).filter(candidate =>
    candidate >= FIRST_CALENDAR_MONTH && candidate <= LAST_CALENDAR_MONTH);
}
