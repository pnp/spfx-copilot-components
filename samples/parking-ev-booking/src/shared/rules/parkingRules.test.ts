import type { IBookingValidation, IParkingBooking } from '../models/parkingModels';
import {
  canReleaseBooking,
  findAlternatives,
  findConflicts,
  getBookingDisplayState,
  getDefaultWindow,
  isEvLongBooking,
  validateBookingDraft
} from './parkingRules';
import { LOCATIONS } from '../data/mockSeed';
import { MONDAY, SATURDAY, SUMMER_MORNING, makeBooking, makeContext, makeDraft } from '../testing/parkingTestKit';

const TUESDAY: string = '2026-12-15';
const codes = (items: Array<{ code: string }>): string[] => items.map((item: { code: string }) => item.code);

describe('overlap detection', () => {
  const bookings: IParkingBooking[] = [makeBooking('L-A01', TUESDAY, '09:00', '12:00')];

  it('treats [start, end) as half-open', () => {
    expect(findConflicts(bookings, 'L-A01', TUESDAY, '12:00', '14:00')).toHaveLength(0);
    expect(findConflicts(bookings, 'L-A01', TUESDAY, '07:00', '09:00')).toHaveLength(0);
    expect(findConflicts(bookings, 'L-A01', TUESDAY, '11:30', '13:00')).toHaveLength(1);
    expect(findConflicts(bookings, 'L-A01', TUESDAY, '10:00', '11:00')).toHaveLength(1);
  });

  it('ignores other bays, other dates and non-confirmed bookings', () => {
    expect(findConflicts(bookings, 'L-A02', TUESDAY, '09:00', '12:00')).toHaveLength(0);
    expect(findConflicts(bookings, 'L-A01', '2026-12-16', '09:00', '12:00')).toHaveLength(0);
    const released: IParkingBooking[] = [{ ...bookings[0], status: 'released' }];
    expect(findConflicts(released, 'L-A01', TUESDAY, '09:00', '12:00')).toHaveLength(0);
  });

  it('rejects a conflicting draft', () => {
    const result: IBookingValidation = validateBookingDraft(makeDraft('L-A01', TUESDAY, '11:00', '13:00'), makeContext(MONDAY, bookings));
    expect(result.ok).toBe(false);
    expect(codes(result.errors)).toEqual(['conflict']);
  });
});

describe('alternatives ranking', () => {
  it('ranks same-zone nearest bays first, then the nearest shifted time, capped at three', () => {
    const ctx = makeContext(MONDAY, [makeBooking('L-C03', TUESDAY, '09:00', '12:00')]);
    const alternatives = findAlternatives(makeDraft('L-C03', TUESDAY, '09:00', '11:00'), ctx);
    expect(alternatives.map((item) => item.kind)).toEqual(['sameTypeBay', 'sameTypeBay', 'shiftedTime']);
    expect(alternatives.map((item) => item.bayCode).slice(0, 2)).toEqual(['L-C02', 'L-C04']);
    expect(alternatives[2]).toMatchObject({ bayCode: 'L-C03', startTime: '07:00', endTime: '09:00' });
  });

  it('never offers an out-of-service bay', () => {
    const ctx = makeContext(MONDAY, [makeBooking('L-C06', TUESDAY, '09:00', '12:00'), makeBooking('L-C08', TUESDAY, '09:00', '12:00')]);
    const alternatives = findAlternatives(makeDraft('L-C06', TUESDAY, '09:00', '11:00'), ctx);
    expect(alternatives.map((item) => item.bayCode)).not.toContain('L-C07');
  });

  it('falls back to the other location when the day is full', () => {
    const evBays: IParkingBooking[] = makeContext(MONDAY).bays
      .filter((bay) => bay.locationId === 'london' && bay.bayType === 'ev' && bay.status === 'active')
      .map((bay) => makeBooking(bay.id, TUESDAY, '07:00', '20:00'));
    const alternatives = findAlternatives(makeDraft('L-C05', TUESDAY, '09:00', '12:00'), makeContext(MONDAY, evBays));
    expect(alternatives).toHaveLength(1);
    expect(alternatives[0]).toMatchObject({ kind: 'otherLocation', locationId: 'edinburgh', bayCode: 'E-B01' });
  });

  it('returns nothing when there is no conflict to solve and the bay is unknown', () => {
    expect(findAlternatives(makeDraft('X-99', TUESDAY, '09:00', '11:00'), makeContext(MONDAY))).toEqual([]);
  });
});

describe('EV warning threshold', () => {
  const ev = makeContext(MONDAY).bays.filter((bay) => bay.id === 'L-C03')[0];

  it('warns only when strictly longer than four hours', () => {
    expect(isEvLongBooking(ev, '09:00', '12:59')).toBe(false);
    expect(isEvLongBooking(ev, '09:00', '13:00')).toBe(false);
    expect(isEvLongBooking(ev, '09:00', '13:01')).toBe(true);
  });

  it('warns on 4h30 without blocking, and not on 3h30 or 4h00', () => {
    const ctx = makeContext(MONDAY, []);
    const at = (end: string): IBookingValidation => validateBookingDraft(makeDraft('L-C03', TUESDAY, '09:00', end), ctx);
    expect(at('12:30').warnings).toEqual([]);
    expect(at('13:00').warnings).toEqual([]);
    const long: IBookingValidation = at('13:30');
    expect(long.ok).toBe(true);
    expect(codes(long.warnings)).toEqual(['evLong']);
  });

  it('rejects times that are not on a slot, so 3h59 and 4h01 cannot be booked', () => {
    const ctx = makeContext(MONDAY, []);
    expect(codes(validateBookingDraft(makeDraft('L-C03', TUESDAY, '09:00', '12:59'), ctx).errors)).toContain('notOnSlot');
    expect(codes(validateBookingDraft(makeDraft('L-C03', TUESDAY, '09:00', '13:01'), ctx).errors)).toContain('notOnSlot');
  });

  it('adds one respectful note for accessible bays and no eligibility error', () => {
    const result = validateBookingDraft(makeDraft('L-D01', TUESDAY, '09:00', '10:00'), makeContext(MONDAY, []));
    expect(result.ok).toBe(true);
    expect(codes(result.warnings)).toEqual(['accessibleNote']);
  });
});

describe('past time and slot rounding', () => {
  it('starts today at the next 30-minute slot, rounded up', () => {
    const london = LOCATIONS[0];
    expect(getDefaultWindow(london, '2026-12-14', MONDAY)).toEqual({ start: '10:30', end: '20:00' });
    expect(getDefaultWindow(london, '2026-12-14', new Date('2026-12-14T10:00:00Z')).start).toBe('10:00');
    expect(getDefaultWindow(london, '2026-12-14', new Date('2026-12-14T10:31:00Z')).start).toBe('11:00');
  });

  it('uses London local time in summer, not UTC', () => {
    expect(getDefaultWindow(LOCATIONS[0], '2026-07-14', SUMMER_MORNING).start).toBe('09:30');
  });

  it('uses 09:00-17:00 for future dates and clips to opening hours', () => {
    expect(getDefaultWindow(LOCATIONS[0], TUESDAY, MONDAY)).toEqual({ start: '09:00', end: '17:00' });
    expect(getDefaultWindow(LOCATIONS[1], TUESDAY, MONDAY)).toEqual({ start: '09:00', end: '17:00' });
  });

  it('is empty after closing, at weekends and in the past', () => {
    const late: Date = new Date('2026-12-14T20:10:00Z');
    expect(getDefaultWindow(LOCATIONS[0], '2026-12-14', late)).toEqual({ start: '20:00', end: '20:00' });
    expect(getDefaultWindow(LOCATIONS[0], '2026-12-19', SATURDAY).start).toBe('20:00');
    expect(getDefaultWindow(LOCATIONS[0], '2026-12-10', MONDAY).start).toBe('20:00');
  });

  it('blocks past times and dates but allows the next slot', () => {
    const ctx = makeContext(MONDAY, []);
    expect(codes(validateBookingDraft(makeDraft('L-A01', '2026-12-14', '10:00', '11:00'), ctx).errors)).toEqual(['pastTime']);
    expect(validateBookingDraft(makeDraft('L-A01', '2026-12-14', '10:30', '11:30'), ctx).ok).toBe(true);
    expect(codes(validateBookingDraft(makeDraft('L-A01', '2026-12-11', '10:00', '11:00'), ctx).errors)).toContain('pastDate');
  });

  it('enforces end after start, opening hours, weekends and the horizon', () => {
    const ctx = makeContext(MONDAY, []);
    expect(codes(validateBookingDraft(makeDraft('L-A01', TUESDAY, '11:00', '11:00'), ctx).errors)).toEqual(['endBeforeStart']);
    expect(codes(validateBookingDraft(makeDraft('L-A01', TUESDAY, '06:00', '08:00'), ctx).errors)).toEqual(['outsideHours']);
    expect(codes(validateBookingDraft(makeDraft('E-A01', TUESDAY, '07:00', '08:00'), ctx).errors)).toEqual(['outsideHours']);
    expect(codes(validateBookingDraft(makeDraft('L-A01', '2026-12-19', '09:00', '10:00'), ctx).errors)).toEqual(['closedDay']);
    expect(codes(validateBookingDraft(makeDraft('L-A01', '2026-12-29', '09:00', '10:00'), ctx).errors)).toEqual(['beyondHorizon']);
  });

  it('rejects out-of-service and unknown bays', () => {
    const ctx = makeContext(MONDAY, []);
    expect(codes(validateBookingDraft(makeDraft('L-C07', TUESDAY, '09:00', '10:00'), ctx).errors)).toEqual(['outOfService']);
    expect(codes(validateBookingDraft({ ...makeDraft('L-A01', TUESDAY, '09:00', '10:00'), locationId: 'edinburgh' }, ctx).errors)).toEqual(['unknownBay']);
    expect(codes(validateBookingDraft(makeDraft('L-A01', '2026-02-30', '09:00', '10:00'), ctx).errors)).toEqual(['invalidDate']);
    expect(codes(validateBookingDraft(makeDraft('L-A01', TUESDAY, '9am', '10:00'), ctx).errors)).toEqual(['invalidTime']);
  });
});

describe('release before and after start', () => {
  const booking: IParkingBooking = makeBooking('L-C03', '2026-12-14', '12:00', '14:00', 'demo-user-megan-bowen');
  const london = LOCATIONS[0];
  const at = (iso: string): Date => new Date(`2026-12-14T${iso}:00Z`);

  it('can be released while now is before the start', () => {
    expect(getBookingDisplayState(booking, london, at('11:59'))).toBe('upcoming');
    expect(canReleaseBooking(booking, london, at('11:59'))).toBe(true);
  });

  it('is read-only from the start time onwards', () => {
    expect(getBookingDisplayState(booking, london, at('12:00'))).toBe('inProgress');
    expect(canReleaseBooking(booking, london, at('12:00'))).toBe(false);
    expect(getBookingDisplayState(booking, london, at('14:00'))).toBe('completed');
    expect(canReleaseBooking(booking, london, at('14:00'))).toBe(false);
  });

  it('keeps stored statuses as display states', () => {
    expect(getBookingDisplayState({ ...booking, status: 'noShow' }, london, at('09:00'))).toBe('noShow');
    expect(canReleaseBooking({ ...booking, status: 'released' }, london, at('09:00'))).toBe(false);
  });
});

describe('second bay on the same day', () => {
  const mine = (bayId: string, date: string = TUESDAY): IParkingBooking => makeBooking(bayId, date, '08:30', '12:30', 'demo-user');

  it('warns but does not block when the user already holds another bay that day', () => {
    const ctx = makeContext(MONDAY, [mine('L-A02')]);
    const result = validateBookingDraft(makeDraft('L-A05', TUESDAY, '14:00', '16:00'), { ...ctx, userId: 'demo-user' });
    expect(result.ok).toBe(true);
    expect(codes(result.warnings)).toEqual(['ownBooking']);
    expect(result.warnings[0].message).toContain('A02');
  });

  it('does not warn for another day, another user, or when the draft already errors', () => {
    const ctx = { ...makeContext(MONDAY, [mine('L-A02'), makeBooking('L-A09', '2026-12-16', '09:00', '10:00', 'demo-user')]), userId: 'demo-user' };
    expect(validateBookingDraft(makeDraft('L-A05', '2026-12-17', '09:00', '10:00'), ctx).warnings).toEqual([]);
    expect(validateBookingDraft(makeDraft('L-A05', TUESDAY, '14:00', '16:00'), { ...ctx, userId: 'someone-else' }).warnings).toEqual([]);
    expect(codes(validateBookingDraft(makeDraft('L-A05', TUESDAY, '14:00', '13:00'), ctx).warnings)).not.toContain('ownBooking');
  });
});
