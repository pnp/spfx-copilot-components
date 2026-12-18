import type {
  BookingDisplayState,
  IBayTile,
  IBookingAlternative,
  IBookingDraft,
  IBookingValidation,
  IParkingBay,
  IParkingBooking,
  IParkingLocation,
  ITimeWindow,
  IValidationMessage
} from '../models/parkingModels';
import { addDays, isValidIsoDate, localIsoDate, weekdayIndex } from '../utils/dateUtils';
import { formatShortDate } from '../utils/format';

export const SLOT_MINUTES: number = 30;
export const EV_LONG_BOOKING_WARNING_HOURS: number = 4;
export const BOOKING_HORIZON_DAYS: number = 14;
export const DEFAULT_WINDOW: ITimeWindow = { start: '09:00', end: '17:00' };
export const MAX_ALTERNATIVES: number = 3;
export const DEMO_NOTE: string = 'Demo state - not saved.';

const TIME: RegExp = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface IRulesContext {
  now: Date;
  locations: IParkingLocation[];
  bays: IParkingBay[];
  bookings: IParkingBooking[];
  userId: string;
}

export function isValidTime(value: string): boolean {
  return TIME.test(value);
}

export function toMinutes(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

export function toTime(minutes: number): string {
  const hours: number = Math.floor(minutes / 60);
  const mins: number = minutes % 60;
  return `${hours < 10 ? '0' : ''}${hours}:${mins < 10 ? '0' : ''}${mins}`;
}

/** Minutes after local midnight of an instant in the given time zone. */
export function getLocalMinutes(now: Date, timeZone: string): number {
  const parts: Intl.DateTimeFormatPart[] = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(now);
  const part = (type: string): number => Number(parts.find((item: Intl.DateTimeFormatPart) => item.type === type)?.value ?? '0');
  return (part('hour') % 24) * 60 + part('minute');
}

/** Rounds up to the next slot boundary; an exact boundary stays. */
export function roundUpToSlot(minutes: number): number {
  return Math.ceil(minutes / SLOT_MINUTES) * SLOT_MINUTES;
}

export function isOpenDay(date: string): boolean {
  const day: number = weekdayIndex(date);
  return day >= 1 && day <= 5;
}

/** The given date when open, otherwise the next open day. */
export function snapToOpenDay(date: string): string {
  let current: string = date;
  while (!isOpenDay(current)) {
    current = addDays(current, 1);
  }
  return current;
}

/** The nth open day strictly after the date (n >= 1). */
export function nthOpenDayAfter(date: string, n: number): string {
  let current: string = date;
  let found: number = 0;
  while (found < n) {
    current = addDays(current, 1);
    if (isOpenDay(current)) {
      found++;
    }
  }
  return current;
}

/** The nth open day strictly before the date (n >= 1). */
export function nthOpenDayBefore(date: string, n: number): string {
  let current: string = date;
  let found: number = 0;
  while (found < n) {
    current = addDays(current, -1);
    if (isOpenDay(current)) {
      found++;
    }
  }
  return current;
}

export function getLocalToday(now: Date, location: IParkingLocation): string {
  return localIsoDate(now, location.timeZone);
}

/** Today starts at the next slot; future dates use 09:00-17:00; both are clipped to opening hours. */
export function getDefaultWindow(location: IParkingLocation, date: string, now: Date): ITimeWindow {
  const open: number = toMinutes(location.openingHours.open);
  const close: number = toMinutes(location.openingHours.close);
  const today: string = getLocalToday(now, location);
  if (date < today || !isOpenDay(date)) {
    return { start: toTime(close), end: toTime(close) };
  }
  let start: number = Math.max(open, toMinutes(DEFAULT_WINDOW.start));
  let end: number = Math.min(close, toMinutes(DEFAULT_WINDOW.end));
  if (date === today) {
    start = Math.max(open, roundUpToSlot(getLocalMinutes(now, location.timeZone)));
    end = close;
  }
  if (start >= end) {
    return { start: toTime(close), end: toTime(close) };
  }
  return { start: toTime(start), end: toTime(end) };
}

/** Half-open [start, end) overlap on minutes. */
export function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function findConflicts(bookings: IParkingBooking[], bayId: string, date: string, start: string, end: string): IParkingBooking[] {
  const s: number = toMinutes(start);
  const e: number = toMinutes(end);
  return bookings.filter(
    (item: IParkingBooking) =>
      item.status === 'confirmed' &&
      item.bayId === bayId &&
      item.date === date &&
      rangesOverlap(s, e, toMinutes(item.startTime), toMinutes(item.endTime))
  );
}

function freeRangesFor(bookings: IParkingBooking[], window: ITimeWindow): ITimeWindow[] {
  const windowStart: number = toMinutes(window.start);
  const windowEnd: number = toMinutes(window.end);
  const busy: number[][] = bookings
    .filter((item: IParkingBooking) => rangesOverlap(windowStart, windowEnd, toMinutes(item.startTime), toMinutes(item.endTime)))
    .map((item: IParkingBooking) => [Math.max(windowStart, toMinutes(item.startTime)), Math.min(windowEnd, toMinutes(item.endTime))])
    .sort((a: number[], b: number[]) => a[0] - b[0]);
  const ranges: ITimeWindow[] = [];
  let cursor: number = windowStart;
  for (const [start, end] of busy) {
    if (start - cursor >= SLOT_MINUTES) {
      ranges.push({ start: toTime(cursor), end: toTime(start) });
    }
    cursor = Math.max(cursor, end);
  }
  if (windowEnd - cursor >= SLOT_MINUTES) {
    ranges.push({ start: toTime(cursor), end: toTime(windowEnd) });
  }
  return ranges;
}

export function buildTile(bay: IParkingBay, bookings: IParkingBooking[], date: string, window: ITimeWindow, userId: string): IBayTile {
  if (bay.status === 'outOfService') {
    return { bay, state: 'outOfService', freeRanges: [] };
  }
  const windowStart: number = toMinutes(window.start);
  const windowEnd: number = toMinutes(window.end);
  const bayBookings: IParkingBooking[] = bookings.filter(
    (item: IParkingBooking) =>
      item.status === 'confirmed' &&
      item.bayId === bay.id &&
      item.date === date &&
      rangesOverlap(windowStart, windowEnd, toMinutes(item.startTime), toMinutes(item.endTime))
  );
  if (bayBookings.some((item: IParkingBooking) => item.userId === userId)) {
    return { bay, state: 'mine', freeRanges: [] };
  }
  const freeRanges: ITimeWindow[] = freeRangesFor(bayBookings, window);
  const wholeWindowFree: boolean = freeRanges.length === 1 && freeRanges[0].start === window.start && freeRanges[0].end === window.end;
  if (wholeWindowFree && windowEnd > windowStart) {
    return { bay, state: 'free', freeRanges };
  }
  return { bay, state: freeRanges.length > 0 ? 'partly' : 'booked', freeRanges };
}

export function getEvWarningMinutes(): number {
  return EV_LONG_BOOKING_WARNING_HOURS * 60;
}

/** Warn when a booking is strictly longer than the EV limit. */
export function isEvLongBooking(bay: IParkingBay, start: string, end: string): boolean {
  return bay.bayType === 'ev' && toMinutes(end) - toMinutes(start) > getEvWarningMinutes();
}

function codeNumber(bayCode: string): number {
  const match: RegExpExecArray | null = /(\d+)$/.exec(bayCode);
  return match ? Number(match[1]) : 0;
}

function isBookableNow(date: string, start: number, location: IParkingLocation, now: Date): boolean {
  if (date !== getLocalToday(now, location)) {
    return true;
  }
  return start >= roundUpToSlot(getLocalMinutes(now, location.timeZone));
}

function windowFitsLocation(location: IParkingLocation, start: number, end: number): boolean {
  return start >= toMinutes(location.openingHours.open) && end <= toMinutes(location.openingHours.close);
}

function isBayFree(ctx: IRulesContext, bay: IParkingBay, date: string, start: string, end: string): boolean {
  return bay.status === 'active' && findConflicts(ctx.bookings, bay.id, date, start, end).length === 0;
}

/** Up to three alternatives, nearest first: same-type bays, shifted time on the same bay, other location. */
export function findAlternatives(draft: IBookingDraft, ctx: IRulesContext): IBookingAlternative[] {
  const bay: IParkingBay | undefined = ctx.bays.find((item: IParkingBay) => item.id === draft.bayId);
  const location: IParkingLocation | undefined = ctx.locations.find((item: IParkingLocation) => item.id === bay?.locationId);
  if (!bay || !location) {
    return [];
  }
  const start: number = toMinutes(draft.startTime);
  const end: number = toMinutes(draft.endTime);
  const length: number = end - start;

  const sameType: IBookingAlternative[] = ctx.bays
    .filter(
      (item: IParkingBay) =>
        item.id !== bay.id &&
        item.locationId === bay.locationId &&
        item.bayType === bay.bayType &&
        isBayFree(ctx, item, draft.date, draft.startTime, draft.endTime)
    )
    .sort(
      (a: IParkingBay, b: IParkingBay) =>
        Number(b.zone === bay.zone) - Number(a.zone === bay.zone) ||
        Math.abs(codeNumber(a.bayCode) - codeNumber(bay.bayCode)) - Math.abs(codeNumber(b.bayCode) - codeNumber(bay.bayCode)) ||
        a.bayCode.localeCompare(b.bayCode)
    )
    .map((item: IParkingBay) => ({
      kind: 'sameTypeBay' as const,
      label: `Bay ${item.bayCode}, same type${item.zone === bay.zone ? ' and zone' : ''}`,
      locationId: item.locationId,
      bayId: item.id,
      bayCode: item.bayCode,
      date: draft.date,
      startTime: draft.startTime,
      endTime: draft.endTime
    }));

  const open: number = toMinutes(location.openingHours.open);
  const close: number = toMinutes(location.openingHours.close);
  const shifted: IBookingAlternative[] = [];
  const candidates: number[] = [];
  for (let candidate: number = open; candidate + length <= close; candidate += SLOT_MINUTES) {
    if (candidate !== start && isBookableNow(draft.date, candidate, location, ctx.now)) {
      candidates.push(candidate);
    }
  }
  candidates.sort((a: number, b: number) => Math.abs(a - start) - Math.abs(b - start) || a - b);
  const best: number | undefined = candidates.find((candidate: number) =>
    isBayFree(ctx, bay, draft.date, toTime(candidate), toTime(candidate + length))
  );
  if (best !== undefined) {
    shifted.push({
      kind: 'shiftedTime',
      label: `Bay ${bay.bayCode} at ${toTime(best)}-${toTime(best + length)}`,
      locationId: bay.locationId,
      bayId: bay.id,
      bayCode: bay.bayCode,
      date: draft.date,
      startTime: toTime(best),
      endTime: toTime(best + length)
    });
  }

  const elsewhere: IBookingAlternative[] = [];
  for (const other of ctx.locations.filter((item: IParkingLocation) => item.id !== bay.locationId)) {
    if (!windowFitsLocation(other, start, end) || !isBookableNow(draft.date, start, other, ctx.now)) {
      continue;
    }
    const free: IParkingBay | undefined = ctx.bays
      .filter((item: IParkingBay) => item.locationId === other.id && item.bayType === bay.bayType)
      .sort((a: IParkingBay, b: IParkingBay) => a.bayCode.localeCompare(b.bayCode))
      .find((item: IParkingBay) => isBayFree(ctx, item, draft.date, draft.startTime, draft.endTime));
    if (free) {
      elsewhere.push({
        kind: 'otherLocation',
        label: `Bay ${free.bayCode} at ${other.title}`,
        locationId: other.id,
        bayId: free.id,
        bayCode: free.bayCode,
        date: draft.date,
        startTime: draft.startTime,
        endTime: draft.endTime
      });
    }
  }

  return [...sameType.slice(0, 2), ...shifted.slice(0, 1), ...elsewhere.slice(0, 1)].slice(0, MAX_ALTERNATIVES);
}

function message(code: IValidationMessage['code'], text: string): IValidationMessage {
  return { code, message: text };
}

/** Pure validation of a draft: structure, time rules, overlap, warnings and alternatives. */
export function validateBookingDraft(draft: IBookingDraft, ctx: IRulesContext): IBookingValidation {
  const errors: IValidationMessage[] = [];
  const warnings: IValidationMessage[] = [];
  const result = (alternatives: IBookingAlternative[] = []): IBookingValidation => ({
    ok: errors.length === 0,
    errors,
    warnings,
    alternatives
  });

  const bay: IParkingBay | undefined = ctx.bays.find((item: IParkingBay) => item.id === draft.bayId);
  const location: IParkingLocation | undefined = ctx.locations.find((item: IParkingLocation) => item.id === draft.locationId);
  if (!bay || !location || bay.locationId !== location.id) {
    errors.push(message('unknownBay', 'That bay is not available at this location.'));
    return result();
  }
  if (!isValidIsoDate(draft.date)) {
    errors.push(message('invalidDate', 'Choose a valid date.'));
    return result();
  }
  if (!isValidTime(draft.startTime) || !isValidTime(draft.endTime)) {
    errors.push(message('invalidTime', 'Choose valid start and end times.'));
    return result();
  }
  const start: number = toMinutes(draft.startTime);
  const end: number = toMinutes(draft.endTime);
  if (start % SLOT_MINUTES !== 0 || end % SLOT_MINUTES !== 0) {
    errors.push(message('notOnSlot', `Times must be on a ${SLOT_MINUTES}-minute boundary.`));
  }
  if (end <= start) {
    errors.push(message('endBeforeStart', 'The end time must be after the start time.'));
    return result();
  }

  const today: string = getLocalToday(ctx.now, location);
  if (draft.date < today) {
    errors.push(message('pastDate', 'That date has already passed.'));
  } else if (draft.date > addDays(today, BOOKING_HORIZON_DAYS)) {
    errors.push(message('beyondHorizon', `Bookings open up to ${BOOKING_HORIZON_DAYS} days ahead.`));
  }
  if (!isOpenDay(draft.date)) {
    errors.push(message('closedDay', `${location.title} is closed at weekends.`));
  } else if (!windowFitsLocation(location, start, end)) {
    errors.push(message('outsideHours', `Bookings must fall within ${location.openingHours.open}-${location.openingHours.close}.`));
  }
  if (draft.date === today && !isBookableNow(draft.date, start, location, ctx.now)) {
    errors.push(message('pastTime', `Today's bookings start from ${toTime(roundUpToSlot(getLocalMinutes(ctx.now, location.timeZone)))}.`));
  }
  if (bay.status === 'outOfService') {
    errors.push(message('outOfService', `Bay ${bay.bayCode} is out of service.`));
  }

  let alternatives: IBookingAlternative[] = [];
  if (errors.length === 0 && findConflicts(ctx.bookings, bay.id, draft.date, draft.startTime, draft.endTime).length > 0) {
    errors.push(message('conflict', `Bay ${bay.bayCode} is already booked for part of that time.`));
    alternatives = findAlternatives(draft, ctx);
  }
  if (isEvLongBooking(bay, draft.startTime, draft.endTime)) {
    warnings.push(
      message('evLong', `EV bays are for charging. Bookings over ${EV_LONG_BOOKING_WARNING_HOURS} hours can block colleagues, so consider a shorter window.`)
    );
  }
  if (bay.bayType === 'accessible') {
    warnings.push(message('accessibleNote', 'Accessible bays are held for anyone who needs them. No proof is required.'));
  }
  // Warn, never block: a second bay on the same day can be legitimate, but it is usually a slip.
  if (errors.length === 0) {
    const held: IParkingBooking | undefined = ctx.bookings.find(
      (item: IParkingBooking) => item.userId === ctx.userId && item.status === 'confirmed' && item.date === draft.date && item.bayId !== bay.id
    );
    if (held) {
      const heldBay: IParkingBay | undefined = ctx.bays.find((item: IParkingBay) => item.id === held.bayId);
      warnings.push(message('ownBooking', `You already hold bay ${heldBay?.bayCode ?? held.bayId} on ${formatShortDate(draft.date)}, ${held.startTime}-${held.endTime}. You can still book this one.`));
    }
  }
  return result(alternatives);
}

export function getBookingDisplayState(booking: IParkingBooking, location: IParkingLocation, now: Date): BookingDisplayState {
  if (booking.status !== 'confirmed') {
    return booking.status;
  }
  const today: string = getLocalToday(now, location);
  const minutes: number = getLocalMinutes(now, location.timeZone);
  if (booking.date > today || (booking.date === today && minutes < toMinutes(booking.startTime))) {
    return 'upcoming';
  }
  if (booking.date === today && minutes < toMinutes(booking.endTime)) {
    return 'inProgress';
  }
  return 'completed';
}

/** Release is allowed only for a confirmed booking that has not started. */
export function canReleaseBooking(booking: IParkingBooking, location: IParkingLocation, now: Date): boolean {
  return booking.status === 'confirmed' && getBookingDisplayState(booking, location, now) === 'upcoming';
}
