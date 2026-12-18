const ISO_DATE: RegExp = /^(\d{4})-(\d{2})-(\d{2})$/;
const WEEKDAYS: readonly string[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function toUtc(isoDate: string): Date {
  const match: RegExpExecArray | null = ISO_DATE.exec(isoDate);
  if (!match) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** True only for a real calendar date written as YYYY-MM-DD. */
export function isValidIsoDate(value: string): boolean {
  const match: RegExpExecArray | null = ISO_DATE.exec(value);
  if (!match) {
    return false;
  }
  const date: Date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return toIso(date) === value;
}

export function addDays(isoDate: string, days: number): string {
  const date: Date = toUtc(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return toIso(date);
}

/** 0 = Sunday ... 6 = Saturday. */
export function weekdayIndex(isoDate: string): number {
  return toUtc(isoDate).getUTCDay();
}

/** The next given weekday strictly after the supplied date. */
export function nextWeekday(isoDate: string, weekday: string): string {
  const target: number = WEEKDAYS.indexOf(weekday);
  if (target < 0) {
    throw new Error(`Unknown weekday: ${weekday}`);
  }
  const delta: number = ((target - weekdayIndex(isoDate) + 6) % 7) + 1;
  return addDays(isoDate, delta);
}

/** The location-local calendar date of an instant, as YYYY-MM-DD. */
export function localIsoDate(now: Date, timeZone: string): string {
  const parts: Intl.DateTimeFormatPart[] = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);
  const part = (type: string): string => parts.find((item: Intl.DateTimeFormatPart) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

const TOKEN: RegExp = /^\{(today|tomorrow|next:(mon|tue|wed|thu|fri|sat|sun))\}$/;

/** Resolves a fixture date token such as {tomorrow} or {next:fri} against a location-local today. */
export function resolveDateToken(token: string, today: string): string {
  const match: RegExpExecArray | null = TOKEN.exec(token);
  if (!match) {
    return token;
  }
  if (match[1] === 'today') {
    return today;
  }
  if (match[1] === 'tomorrow') {
    return addDays(today, 1);
  }
  return nextWeekday(today, match[2]);
}
