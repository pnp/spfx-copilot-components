import { DEMO_USER, resolveMockData, type IMockData } from '../data/mockSeed';
import type { IBookingDraft, IParkingBooking } from '../models/parkingModels';
import type { IRulesContext } from '../rules/parkingRules';

/** Test support only; never imported by a component. */
export const MONDAY: Date = new Date('2026-12-14T10:07:00Z');
export const FRIDAY: Date = new Date('2026-12-18T12:00:00Z');
export const SATURDAY: Date = new Date('2026-12-19T12:00:00Z');
/** 09:10 in London during BST. */
export const SUMMER_MORNING: Date = new Date('2026-07-14T08:10:00Z');
export const CLOCKS: Array<{ name: string; now: Date }> = [
  { name: 'Monday', now: MONDAY },
  { name: 'Friday', now: FRIDAY },
  { name: 'Saturday', now: SATURDAY }
];

export function makeContext(now: Date, bookings?: IParkingBooking[]): IRulesContext {
  const seed: IMockData = resolveMockData(now);
  return { now, locations: seed.locations, bays: seed.bays, bookings: bookings ?? seed.bookings, userId: DEMO_USER.userId };
}

export function makeDraft(bayId: string, date: string, startTime: string, endTime: string): IBookingDraft {
  return { locationId: bayId.startsWith('E') ? 'edinburgh' : 'london', bayId, date, startTime, endTime };
}

export function makeBooking(bayId: string, date: string, startTime: string, endTime: string, userId: string = 'colleague'): IParkingBooking {
  return {
    id: `bk-${date}-${bayId}`,
    bayId,
    userId,
    displayName: userId === DEMO_USER.userId ? DEMO_USER.displayName : 'Colleague',
    date,
    startTime,
    endTime,
    status: 'confirmed',
    reference: `PW-TEST-${bayId}`
  };
}
