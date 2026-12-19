import type { BayType, IDemoUser, IParkingBay, IParkingBooking, IParkingLocation, ITimeWindow } from '../models/parkingModels';
import { findConflicts, isOpenDay, nthOpenDayAfter, nthOpenDayBefore, toMinutes, toTime } from '../rules/parkingRules';
import { addDays, localIsoDate, weekdayIndex } from '../utils/dateUtils';
import { createRandom, hashString } from './prng';

export const SEED_TIME_ZONE: string = 'Europe/London';
export const LONDON_ID: string = 'london';
export const EDINBURGH_ID: string = 'edinburgh';
export const DEMO_USER: IDemoUser = { userId: 'demo-user-megan-bowen', displayName: 'Megan Bowen' };
/** Fictional, deliberately not a plausible plate. */
export const DEMO_VEHICLE_REG: string = 'PW12 DEM';
const SEED_ROOT: string = 'parkwise-v1';
const OCCUPANCY_MIN: number = 0.55;
const OCCUPANCY_SPAN: number = 0.3;
const SPARSE_FRIDAY_OCCUPANCY: number = 0.3;
const BUSY_FRIDAY_OCCUPANCY: number = 0.85;
const SEED_DAYS_AHEAD: number = 14;

export const LOCATIONS: IParkingLocation[] = [
  {
    id: LONDON_ID,
    title: 'London HQ car park',
    city: 'London',
    timeZone: SEED_TIME_ZONE,
    openingHours: { open: '07:00', close: '20:00' },
    mapLabel: 'London HQ'
  },
  {
    id: EDINBURGH_ID,
    title: 'Edinburgh office car park',
    city: 'Edinburgh',
    timeZone: SEED_TIME_ZONE,
    openingHours: { open: '07:30', close: '18:30' },
    mapLabel: 'Edinburgh'
  }
];

interface IZoneSpec {
  zone: string;
  count: number;
  bayType: BayType;
  covered: boolean;
  chargerKw?: number[];
}

const LONDON_ZONES: IZoneSpec[] = [
  { zone: 'A', count: 14, bayType: 'standard', covered: false },
  { zone: 'B', count: 14, bayType: 'standard', covered: true },
  { zone: 'C', count: 12, bayType: 'ev', covered: false, chargerKw: [7, 7, 11, 11, 22, 7, 11, 22, 7, 11, 22, 7] },
  { zone: 'D', count: 4, bayType: 'accessible', covered: false },
  { zone: 'D', count: 4, bayType: 'motorcycle', covered: false },
  { zone: 'D', count: 8, bayType: 'standard', covered: false }
];

const EDINBURGH_ZONES: IZoneSpec[] = [
  { zone: 'A', count: 16, bayType: 'standard', covered: false },
  { zone: 'B', count: 8, bayType: 'ev', covered: false, chargerKw: [7] },
  { zone: 'C', count: 14, bayType: 'standard', covered: true },
  { zone: 'D', count: 3, bayType: 'accessible', covered: false },
  { zone: 'D', count: 3, bayType: 'motorcycle', covered: false }
];

const OUT_OF_SERVICE_BAY: string = 'L-C07';

function pad(value: number, width: number): string {
  let text: string = String(value);
  while (text.length < width) {
    text = `0${text}`;
  }
  return text;
}

function buildBays(locationId: string, prefix: string, zones: IZoneSpec[]): IParkingBay[] {
  const bays: IParkingBay[] = [];
  const counters: { [zone: string]: number } = {};
  for (const spec of zones) {
    for (let index: number = 0; index < spec.count; index++) {
      counters[spec.zone] = (counters[spec.zone] ?? 0) + 1;
      const bayCode: string = `${prefix}-${spec.zone}${pad(counters[spec.zone], 2)}`;
      const bay: IParkingBay = {
        id: bayCode,
        bayCode,
        locationId,
        zone: spec.zone,
        bayType: spec.bayType,
        covered: spec.covered,
        status: bayCode === OUT_OF_SERVICE_BAY ? 'outOfService' : 'active'
      };
      if (spec.chargerKw) {
        bay.chargerKw = spec.chargerKw[index % spec.chargerKw.length];
      }
      bays.push(bay);
    }
  }
  return bays;
}

export interface IMockAnchors {
  /** The user's EV booking (the next open day after today). */
  userDay: string;
  /** London EV zone C is fully booked this day (the open day after userDay). */
  fullDay: string;
  /** The user's second upcoming booking (fourth open day after today). */
  secondDay: string;
}

export interface IMockData {
  today: string;
  user: IDemoUser;
  locations: IParkingLocation[];
  bays: IParkingBay[];
  bookings: IParkingBooking[];
  anchors: IMockAnchors;
}

function yymmdd(date: string): string {
  return date.slice(2).replace(/-/g, '');
}

/** Builds the seed from offsets to today; the same date always gives identical data. */
export function resolveMockData(now: Date, user: IDemoUser = DEMO_USER): IMockData {
  const today: string = localIsoDate(now, SEED_TIME_ZONE);
  const bays: IParkingBay[] = [...buildBays(LONDON_ID, 'L', LONDON_ZONES), ...buildBays(EDINBURGH_ID, 'E', EDINBURGH_ZONES)];
  const anchors: IMockAnchors = {
    userDay: nthOpenDayAfter(today, 1),
    fullDay: nthOpenDayAfter(today, 2),
    secondDay: nthOpenDayAfter(today, 4)
  };
  const bookings: IParkingBooking[] = [];
  const add = (bayCode: string, date: string, window: ITimeWindow, owner: IDemoUser, status: IParkingBooking['status'], vehicleReg?: string): void => {
    const booking: IParkingBooking = {
      id: `bk-${date}-${bayCode}`,
      bayId: bayCode,
      userId: owner.userId,
      displayName: owner.displayName,
      date,
      startTime: window.start,
      endTime: window.end,
      status,
      reference: ''
    };
    if (vehicleReg) {
      booking.vehicleReg = vehicleReg;
    }
    bookings.push(booking);
  };
  const colleague: IDemoUser = { userId: 'colleague', displayName: 'Colleague' };
  const london: IParkingLocation = LOCATIONS[0];

  add('L-C03', anchors.userDay, { start: '08:30', end: '12:30' }, user, 'confirmed', DEMO_VEHICLE_REG);
  add('L-A02', anchors.secondDay, { start: '09:00', end: '17:00' }, user, 'confirmed');
  add('L-A05', nthOpenDayBefore(today, 1), { start: '09:00', end: '17:00' }, user, 'confirmed');
  add('L-C03', nthOpenDayBefore(today, 2), { start: '08:30', end: '12:30' }, user, 'confirmed', DEMO_VEHICLE_REG);
  add('L-B02', nthOpenDayBefore(today, 3), { start: '09:00', end: '13:00' }, user, 'confirmed');
  add('L-A07', nthOpenDayBefore(today, 4), { start: '09:00', end: '17:00' }, user, 'noShow');
  add('L-B04', nthOpenDayBefore(today, 5), { start: '10:00', end: '16:00' }, user, 'released');
  add('L-C07', nthOpenDayBefore(today, 6), { start: '08:00', end: '12:00' }, user, 'cancelled');

  for (const bay of bays.filter((item: IParkingBay) => item.locationId === LONDON_ID && item.bayType === 'ev' && item.status === 'active')) {
    add(bay.id, anchors.fullDay, { start: london.openingHours.open, end: london.openingHours.close }, colleague, 'confirmed');
  }

  for (let offset: number = 0; offset <= SEED_DAYS_AHEAD; offset++) {
    const date: string = addDays(today, offset);
    if (!isOpenDay(date)) {
      continue;
    }
    for (const location of LOCATIONS) {
      const random: () => number = createRandom(hashString(`${SEED_ROOT}|${location.id}|${date}`));
      let occupancy: number = OCCUPANCY_MIN + OCCUPANCY_SPAN * random();
      if (weekdayIndex(date) === 5) {
        occupancy = location.id === EDINBURGH_ID ? SPARSE_FRIDAY_OCCUPANCY : BUSY_FRIDAY_OCCUPANCY;
      }
      const open: number = toMinutes(location.openingHours.open);
      const close: number = toMinutes(location.openingHours.close);
      const patterns: ITimeWindow[] = [
        { start: '09:00', end: '12:00' },
        { start: '13:00', end: '17:00' },
        { start: toTime(open), end: toTime(close) },
        { start: '10:00', end: '15:00' }
      ];
      const candidates: Array<{ bay: IParkingBay; key: number; pick: number }> = bays
        .filter((item: IParkingBay) => item.locationId === location.id && item.status === 'active')
        .map((bay: IParkingBay) => ({ bay, key: random(), pick: random() }));
      // Exactly round(occupancy * bays) bays are booked, so the realised share matches the target.
      const booked: number = Math.round(occupancy * candidates.length);
      candidates
        .sort((a, b) => a.key - b.key)
        .slice(0, booked)
        .forEach((entry: { bay: IParkingBay; key: number; pick: number }) => {
          const patternIndex: number = entry.pick < 0.35 ? 0 : entry.pick < 0.6 ? 1 : entry.pick < 0.85 ? 2 : 3;
          const window: ITimeWindow = patterns[patternIndex];
          if (findConflicts(bookings, entry.bay.id, date, window.start, window.end).length === 0) {
            add(entry.bay.id, date, window, colleague, 'confirmed');
          }
        });
    }
  }

  bookings.sort((a: IParkingBooking, b: IParkingBooking) => a.date.localeCompare(b.date) || a.bayId.localeCompare(b.bayId));
  bookings.forEach((booking: IParkingBooking, index: number) => {
    booking.reference = `PW-${yymmdd(booking.date)}-${pad(index + 1, 4)}`;
  });

  return { today, user, locations: LOCATIONS, bays, bookings, anchors };
}
