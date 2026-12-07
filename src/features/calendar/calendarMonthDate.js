export { FIRST_CALENDAR_MONTH, LAST_CALENDAR_MONTH, moveMonth } from '../../../base44/shared/calendarMonth.js';

// A fallback for date arithmetic only. The server still supplies authoritative today.
export function localCalendarMonth() {
  const date = new Date();
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
