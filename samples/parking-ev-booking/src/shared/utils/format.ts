import { weekdayIndex } from './dateUtils';

const WEEKDAYS: readonly string[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS: readonly string[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Tue 15 Dec" from YYYY-MM-DD, without time zone arithmetic. */
export function formatShortDate(isoDate: string): string {
  return `${WEEKDAYS[weekdayIndex(isoDate)]} ${Number(isoDate.slice(8, 10))} ${MONTHS[Number(isoDate.slice(5, 7)) - 1]}`;
}

export function formatDayNumber(isoDate: string): string {
  return String(Number(isoDate.slice(8, 10)));
}

export function formatRange(start: string, end: string): string {
  return `${start}\u2013${end}`;
}
