import { buildSnapshot, buildWeekOverview, countTiles, freePercent } from '../mappers/parkingMappers';
import type { IAvailabilitySnapshot, IBayTile, IParkingBay, IParkingBooking } from '../models/parkingModels';
import { getBookingDisplayState, isOpenDay, toMinutes } from '../rules/parkingRules';
import { addDays, nextWeekday, weekdayIndex } from '../utils/dateUtils';
import { CLOCKS, makeBooking, makeContext } from '../testing/parkingTestKit';
import { DEMO_USER, DEMO_VEHICLE_REG, resolveMockData, type IMockData } from './mockSeed';
import { createRandom, hashString } from './prng';

describe('seeded generator', () => {
  it('is deterministic for a seed and differs between seeds', () => {
    const a: () => number = createRandom(hashString('parkwise|london|2026-12-15'));
    const b: () => number = createRandom(hashString('parkwise|london|2026-12-15'));
    const c: () => number = createRandom(hashString('parkwise|london|2026-12-16'));
    const first: number[] = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect([c(), c(), c()]).not.toEqual(first);
    expect(first.every((value: number) => value >= 0 && value < 1)).toBe(true);
  });
});

describe.each(CLOCKS)('mock seed with the $name clock', ({ now }) => {
  const seed: IMockData = resolveMockData(now);
  const today: string = seed.today;

  it('is identical for the same date, whatever the time of day', () => {
    expect(resolveMockData(new Date(now.getTime() + 3 * 3600 * 1000))).toEqual(seed);
    expect(resolveMockData(new Date(now.getTime() + 36 * 3600 * 1000))).not.toEqual(seed);
  });

  it('has the planned bay layout', () => {
    const london: IParkingBay[] = seed.bays.filter((bay: IParkingBay) => bay.locationId === 'london');
    const edinburgh: IParkingBay[] = seed.bays.filter((bay: IParkingBay) => bay.locationId === 'edinburgh');
    expect(london).toHaveLength(56);
    expect(edinburgh).toHaveLength(44);
    const ev: IParkingBay[] = london.filter((bay: IParkingBay) => bay.bayType === 'ev');
    expect(ev).toHaveLength(12);
    expect(ev.every((bay: IParkingBay) => bay.chargerKw !== undefined && bay.chargerKw >= 7 && bay.chargerKw <= 22)).toBe(true);
    expect(seed.bays.filter((bay: IParkingBay) => bay.status === 'outOfService').map((bay: IParkingBay) => bay.bayCode)).toEqual(['L-C07']);
    expect(london.filter((bay: IParkingBay) => bay.covered)).toHaveLength(14);
    expect(edinburgh.filter((bay: IParkingBay) => bay.bayType === 'ev')).toHaveLength(8);
    expect(new Set(seed.bays.map((bay: IParkingBay) => bay.id)).size).toBe(100);
  });

  it('keeps referential integrity, unique references and valid times', () => {
    const references: Set<string> = new Set();
    const ids: Set<string> = new Set();
    for (const booking of seed.bookings) {
      const bay: IParkingBay | undefined = seed.bays.find((item: IParkingBay) => item.id === booking.bayId);
      expect(bay).toBeDefined();
      const location = seed.locations.find((item) => item.id === bay?.locationId);
      expect(location).toBeDefined();
      expect(isOpenDay(booking.date)).toBe(true);
      expect(toMinutes(booking.startTime)).toBeGreaterThanOrEqual(toMinutes(location?.openingHours.open ?? '00:00') - 30);
      expect(toMinutes(booking.endTime)).toBeLessThanOrEqual(toMinutes(location?.openingHours.close ?? '23:59'));
      expect(toMinutes(booking.endTime)).toBeGreaterThan(toMinutes(booking.startTime));
      references.add(booking.reference);
      ids.add(booking.id);
    }
    expect(references.size).toBe(seed.bookings.length);
    expect(ids.size).toBe(seed.bookings.length);
  });

  it('never double-books a bay', () => {
    const confirmed: IParkingBooking[] = seed.bookings.filter((item: IParkingBooking) => item.status === 'confirmed');
    for (const booking of confirmed) {
      const clashes: IParkingBooking[] = confirmed.filter(
        (other: IParkingBooking) =>
          other.id !== booking.id &&
          other.bayId === booking.bayId &&
          other.date === booking.date &&
          toMinutes(other.startTime) < toMinutes(booking.endTime) &&
          toMinutes(booking.startTime) < toMinutes(other.endTime)
      );
      expect(clashes).toHaveLength(0);
    }
  });

  it('is relative to today: no weekends, others only today..+14, anchors on open days', () => {
    expect(isOpenDay(seed.anchors.userDay)).toBe(true);
    expect(seed.anchors.userDay > today).toBe(true);
    expect(seed.anchors.fullDay > seed.anchors.userDay).toBe(true);
    const colleagues: IParkingBooking[] = seed.bookings.filter((item: IParkingBooking) => item.userId !== DEMO_USER.userId);
    expect(colleagues.every((item: IParkingBooking) => item.date >= today && item.date <= addDays(today, 14))).toBe(true);
  });

  it('seeds the user story: EV booking, a second booking, and mixed history', () => {
    const mine: IParkingBooking[] = seed.bookings.filter((item: IParkingBooking) => item.userId === DEMO_USER.userId);
    expect(mine).toHaveLength(8);
    const tomorrow: IParkingBooking | undefined = mine.find((item: IParkingBooking) => item.date === seed.anchors.userDay);
    expect(tomorrow).toMatchObject({ bayId: 'L-C03', startTime: '08:30', endTime: '12:30', status: 'confirmed', vehicleReg: DEMO_VEHICLE_REG });
    expect(mine.filter((item: IParkingBooking) => item.date === seed.anchors.secondDay)).toHaveLength(1);
    const london = seed.locations[0];
    const states: string[] = mine.map((item: IParkingBooking) => getBookingDisplayState(item, london, now));
    expect(states.filter((state: string) => state === 'upcoming')).toHaveLength(2);
    expect(states.filter((state: string) => state === 'completed')).toHaveLength(3);
    expect(states.filter((state: string) => ['noShow', 'released', 'cancelled'].indexOf(state) >= 0).sort()).toEqual(['cancelled', 'noShow', 'released']);
    expect(mine.filter((item: IParkingBooking) => item.vehicleReg).every((item: IParkingBooking) => item.bayId === 'L-C03')).toBe(true);
    expect(seed.bookings.filter((item: IParkingBooking) => item.userId !== DEMO_USER.userId && item.vehicleReg)).toHaveLength(0);
  });

  it('fully books London EV zone C on the day after the user booking', () => {
    const ctx = makeContext(now);
    const snapshot: IAvailabilitySnapshot = buildSnapshot(ctx, { locationId: 'london', date: seed.anchors.fullDay, evOnly: true });
    expect(snapshot.date).toBe(seed.anchors.fullDay);
    expect(snapshot.counts).toMatchObject({ free: 0, partly: 0, total: 11, outOfService: 1, occupiedPercent: 100 });
    const tiles: IBayTile[] = snapshot.zones.reduce((all: IBayTile[], row) => all.concat(row.tiles), []);
    expect(tiles.filter((tile: IBayTile) => tile.state === 'outOfService').map((tile: IBayTile) => tile.bay.bayCode)).toEqual(['L-C07']);
    expect(tiles.filter((tile: IBayTile) => tile.state === 'booked')).toHaveLength(11);
  });

  it('shows the user booking as mine and a partly-free state on that day', () => {
    const snapshot: IAvailabilitySnapshot = buildSnapshot(makeContext(now), { locationId: 'london', date: seed.anchors.userDay });
    const tiles: IBayTile[] = snapshot.zones.reduce((all: IBayTile[], row) => all.concat(row.tiles), []);
    expect(tiles.find((tile: IBayTile) => tile.bay.id === 'L-C03')?.state).toBe('mine');
    expect(snapshot.counts.partly).toBeGreaterThan(0);
    expect(snapshot.counts.mine).toBe(1);
  });

  it('keeps ordinary-day occupancy between 45% and 95%, with a sparse Edinburgh Friday', () => {
    const ctx = makeContext(now);
    const friday: string = nextWeekday(today, 'fri');
    const london = buildSnapshot(ctx, { locationId: 'london', date: friday });
    const edinburgh = buildSnapshot(ctx, { locationId: 'edinburgh', date: friday });
    expect(edinburgh.counts.free).toBeGreaterThan(london.counts.free);
    for (let offset: number = 1; offset <= 14; offset++) {
      const date: string = addDays(today, offset);
      if (!isOpenDay(date) || weekdayIndex(date) === 5 || date === seed.anchors.fullDay) {
        continue;
      }
      for (const locationId of ['london', 'edinburgh']) {
        const active: IParkingBay[] = seed.bays.filter((bay: IParkingBay) => bay.locationId === locationId && bay.status === 'active');
        const used: number = active.filter((bay: IParkingBay) => seed.bookings.some((item: IParkingBooking) => item.bayId === bay.id && item.date === date)).length;
        const share: number = used / active.length;
        expect(share).toBeGreaterThan(0.45);
        expect(share).toBeLessThan(0.95);
      }
    }
  });

  it('builds a week overview with closed days emptied', () => {
    const overview = buildWeekOverview(makeContext(now), 'london', today);
    expect(overview).toHaveLength(7);
    expect(overview.filter((day) => day.isOpen).every((day) => day.total === 55)).toBe(true);
    expect(overview.filter((day) => !day.isOpen).every((day) => day.total === 0 && day.free === 0)).toBe(true);
    expect(overview.find((day) => day.date === seed.anchors.userDay)?.hasMyBooking).toBe(true);
  });
});

describe('availability counts', () => {
  const tuesday: string = '2026-12-15';

  it('counts free, partly and mine apart and excludes out-of-service bays from the total', () => {
    const ctx = makeContext(CLOCKS[0].now, [
      makeBooking('L-A01', tuesday, '09:00', '12:00'),
      makeBooking('L-A02', tuesday, '09:00', '17:00'),
      makeBooking('L-A03', tuesday, '10:00', '11:00', DEMO_USER.userId)
    ]);
    const snapshot: IAvailabilitySnapshot = buildSnapshot(ctx, { locationId: 'london', date: tuesday });
    expect(snapshot.window).toEqual({ start: '09:00', end: '17:00' });
    expect(snapshot.counts).toEqual({ free: 52, partly: 1, total: 55, outOfService: 1, mine: 1, occupiedPercent: 4 });
    expect(snapshot.ev).toEqual({ free: 11, total: 11 });
    expect(snapshot.accessible).toEqual({ free: 4, total: 4 });
  });

  it('derives the ring percentage from the same free and total counts as the hero numeral', () => {
    const ctx = makeContext(CLOCKS[0].now, [makeBooking('L-A01', tuesday, '09:00', '17:00'), makeBooking('L-A02', tuesday, '10:00', '11:00')]);
    const snapshot: IAvailabilitySnapshot = buildSnapshot(ctx, { locationId: 'london', date: tuesday });
    expect(snapshot.counts.free).toBe(53);
    expect(snapshot.counts.total).toBe(55);
    expect(freePercent(snapshot.counts)).toBe(Math.round((100 * snapshot.counts.free) / snapshot.counts.total));
    expect(freePercent(snapshot.counts)).toBe(96);
    expect(freePercent({ free: 24, partly: 21, total: 56, outOfService: 0, mine: 0, occupiedPercent: 18 })).toBe(43);
    expect(freePercent(countTiles([]))).toBe(0);
  });

  it('lists free ranges inside the window for a partly-free bay', () => {
    const ctx = makeContext(CLOCKS[0].now, [makeBooking('L-A01', tuesday, '10:00', '12:00')]);
    const snapshot: IAvailabilitySnapshot = buildSnapshot(ctx, { locationId: 'london', date: tuesday });
    const tile: IBayTile | undefined = snapshot.zones[0].tiles.find((item: IBayTile) => item.bay.id === 'L-A01');
    expect(tile?.state).toBe('partly');
    expect(tile?.freeRanges).toEqual([
      { start: '09:00', end: '10:00' },
      { start: '12:00', end: '17:00' }
    ]);
  });

  it('applies filters to tiles and counts but keeps location-wide EV and accessible totals', () => {
    const ctx = makeContext(CLOCKS[0].now, []);
    const ev: IAvailabilitySnapshot = buildSnapshot(ctx, { locationId: 'london', date: tuesday, evOnly: true });
    expect(ev.zones.map((row) => row.zone)).toEqual(['C']);
    expect(ev.counts.total).toBe(11);
    expect(ev.accessible.total).toBe(4);
    const accessible: IAvailabilitySnapshot = buildSnapshot(ctx, { locationId: 'london', date: tuesday, accessibleOnly: true });
    expect(accessible.counts.total).toBe(4);
    expect(countTiles([])).toMatchObject({ total: 0, occupiedPercent: 0 });
    const covered: IAvailabilitySnapshot = buildSnapshot(ctx, { locationId: 'london', date: tuesday, coveredOnly: true });
    expect(covered.counts.total).toBe(14);
    expect(covered.zones.map((row) => row.zone)).toEqual(['B']);
  });

  it('snaps weekends and past dates with a visible notice', () => {
    const ctx = makeContext(CLOCKS[2].now);
    const weekend: IAvailabilitySnapshot = buildSnapshot(ctx, { locationId: 'london', date: '2026-12-19' });
    expect(weekend.date).toBe('2026-12-21');
    expect(weekend.notices.length).toBeGreaterThan(0);
    const past: IAvailabilitySnapshot = buildSnapshot(makeContext(CLOCKS[0].now), { locationId: 'london', date: '2026-12-01' });
    expect(past.date).toBe('2026-12-14');
    expect(past.notices.length).toBeGreaterThan(0);
  });
});
