// Date-only helpers. All dates are local calendar dates in `YYYY-MM-DD` form; no time zones, no Intl,
// so every result is deterministic on any machine.

export type DateOnly = string;
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const SUN: Weekday = 0;
export const MON: Weekday = 1;
export const TUE: Weekday = 2;
export const WED: Weekday = 3;
export const THU: Weekday = 4;
export const FRI: Weekday = 5;
export const SAT: Weekday = 6;

const WEEKDAY_NAMES: readonly string[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES: readonly string[] = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];
const DAY_MS = 86400000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})$/;
export const MIN_SUPPORTED_YEAR = 1900;
export const MAX_SUPPORTED_YEAR = 2200;

export const pad2 = (n: number): string => (n < 10 ? '0' + n : String(n));

export const isLeapYear = (year: number): boolean => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

export const daysInMonth = (year: number, month: number): number => {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
};

export const formatDateOnly = (year: number, month: number, day: number): DateOnly =>
  year + '-' + pad2(month) + '-' + pad2(day);

export const isValidDateOnly = (value: unknown): value is DateOnly => {
  if (typeof value !== 'string') return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return (
    year >= MIN_SUPPORTED_YEAR &&
    year <= MAX_SUPPORTED_YEAR &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month)
  );
};

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

export const parseDateOnly = (value: DateOnly): DateParts => {
  if (!isValidDateOnly(value)) throw new Error('Invalid date: ' + String(value));
  return { year: Number(value.slice(0, 4)), month: Number(value.slice(5, 7)), day: Number(value.slice(8, 10)) };
};

export const toDayNumber = (value: DateOnly): number => {
  const { year, month, day } = parseDateOnly(value);
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS);
};

export const fromDayNumber = (dayNumber: number): DateOnly => {
  const d = new Date(dayNumber * DAY_MS);
  return formatDateOnly(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
};

export const addDays = (value: DateOnly, days: number): DateOnly => fromDayNumber(toDayNumber(value) + days);

/** Whole days from `from` to `to` (positive when `to` is later). */
export const diffDays = (from: DateOnly, to: DateOnly): number => toDayNumber(to) - toDayNumber(from);

export const compareDates = (a: DateOnly, b: DateOnly): number => (a < b ? -1 : a > b ? 1 : 0);

export const weekdayOf = (value: DateOnly): Weekday => (((toDayNumber(value) % 7) + 11) % 7) as Weekday;

export const weekdayName = (value: DateOnly): string => WEEKDAY_NAMES[weekdayOf(value)];

export const yearOf = (value: DateOnly): number => parseDateOnly(value).year;

export const janFirst = (year: number): DateOnly => formatDateOnly(year, 1, 1);

export const isWeekend = (value: DateOnly): boolean => {
  const wd = weekdayOf(value);
  return wd === SAT || wd === SUN;
};

/** First date on or after `from` that falls on `weekday`. */
export const firstWeekdayOnOrAfter = (from: DateOnly, weekday: Weekday): DateOnly => {
  const offset = (weekday - weekdayOf(from) + 7) % 7;
  return addDays(from, offset);
};

export const firstOfNextMonth = (today: DateOnly): DateOnly => {
  const { year, month } = parseDateOnly(today);
  return month === 12 ? formatDateOnly(year + 1, 1, 1) : formatDateOnly(year, month + 1, 1);
};

export const lastOfNextMonth = (today: DateOnly): DateOnly => {
  const first = parseDateOnly(firstOfNextMonth(today));
  return formatDateOnly(first.year, first.month, daysInMonth(first.year, first.month));
};

/** The n-th (1-based) `weekday` of the calendar month after the month containing `today`. */
export const nthWeekdayOfNextMonth = (today: DateOnly, weekday: Weekday, n: number): DateOnly =>
  addDays(firstWeekdayOnOrAfter(firstOfNextMonth(today), weekday), (n - 1) * 7);

/** The most recent `weekday` strictly before `today`. */
export const lastWeekdayBefore = (today: DateOnly, weekday: Weekday): DateOnly => {
  const offset = ((weekdayOf(today) - weekday + 6) % 7) + 1;
  return addDays(today, -offset);
};

export const isValidTime = (value: unknown): value is string => {
  if (typeof value !== 'string') return false;
  const match = TIME_PATTERN.exec(value);
  return !!match && Number(match[1]) < 24 && Number(match[2]) < 60;
};

export const timeToMinutes = (value: string): number => {
  if (!isValidTime(value)) throw new Error('Invalid time: ' + String(value));
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
};

/** Minutes since 1970-01-01 00:00 local, for comparing date + time pairs. */
export const absoluteMinutes = (date: DateOnly, time: string): number => toDayNumber(date) * 1440 + timeToMinutes(time);

export interface TimeSlot {
  date: DateOnly;
  start: string;
  end: string;
}

/** Touching boundaries (end === start) are not an overlap. */
export const slotsOverlap = (a: TimeSlot, b: TimeSlot): boolean =>
  absoluteMinutes(a.date, a.start) < absoluteMinutes(b.date, b.end) &&
  absoluteMinutes(b.date, b.start) < absoluteMinutes(a.date, a.end);

/** e.g. "Sat 19 Dec" */
export const formatShortDate = (value: DateOnly): string => {
  const { month, day } = parseDateOnly(value);
  return weekdayName(value) + ' ' + day + ' ' + MONTH_NAMES[month - 1];
};

/** e.g. "Sat 2026-12-19" (ASCII, used in model context) */
export const formatWeekdayIso = (value: DateOnly): string => weekdayName(value) + ' ' + value;

export const localDateOf = (d: Date): DateOnly => formatDateOnly(d.getFullYear(), d.getMonth() + 1, d.getDate());

export const localMinutesOf = (d: Date): number => d.getHours() * 60 + d.getMinutes();

export const absoluteMinutesOf = (d: Date): number => absoluteMinutes(localDateOf(d), pad2(d.getHours()) + ':' + pad2(d.getMinutes()));

/** `yyyy-mm-dd hh:mm` in local time. */
export const formatTimestamp = (d: Date): string => localDateOf(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
