import type {
  IAvailabilityCounts,
  IAvailabilitySnapshot,
  IBayTile,
  IBookingTicket,
  IDayOverview,
  ILocationComparison,
  IParkingBay,
  IParkingBooking,
  IParkingLocation,
  ITimeWindow,
  ITypeCounts,
  IZoneRow
} from '../models/parkingModels';
import {
  BOOKING_HORIZON_DAYS,
  buildTile,
  canReleaseBooking,
  getBookingDisplayState,
  getDefaultWindow,
  getLocalMinutes,
  getLocalToday,
  isOpenDay,
  isValidTime,
  roundUpToSlot,
  snapToOpenDay,
  toMinutes,
  toTime,
  type IRulesContext
} from '../rules/parkingRules';
import { addDays, weekdayIndex } from '../utils/dateUtils';

const WEEKDAY_NAMES: readonly string[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface IAvailabilityQuery {
  locationId: string;
  date: string;
  window?: ITimeWindow;
  bayType?: IParkingBay['bayType'];
  evOnly?: boolean;
  accessibleOnly?: boolean;
  coveredOnly?: boolean;
}

export function getLocation(ctx: IRulesContext, locationId: string): IParkingLocation {
  return ctx.locations.find((item: IParkingLocation) => item.id === locationId) ?? ctx.locations[0];
}

/** Clamps to today..horizon and snaps closed days forward, explaining each change. */
export function resolveDate(requested: string, location: IParkingLocation, now: Date): { date: string; notices: string[] } {
  const notices: string[] = [];
  const today: string = getLocalToday(now, location);
  let date: string = requested;
  if (date < today) {
    date = today;
    notices.push('That date has passed, so today is shown.');
  } else if (date > addDays(today, BOOKING_HORIZON_DAYS)) {
    date = addDays(today, BOOKING_HORIZON_DAYS);
    notices.push(`Bookings open ${BOOKING_HORIZON_DAYS} days ahead, so the last open date is shown.`);
  }
  if (!isOpenDay(date)) {
    const snapped: string = snapToOpenDay(date);
    notices.push(`${location.title} is closed at weekends, so the next open day (${snapped}) is shown.`);
    date = snapped;
  }
  return { date, notices };
}

function resolveWindow(location: IParkingLocation, date: string, now: Date, requested?: ITimeWindow): ITimeWindow {
  const fallback: ITimeWindow = getDefaultWindow(location, date, now);
  if (!requested || !isValidTime(requested.start) || !isValidTime(requested.end) || toMinutes(fallback.start) >= toMinutes(fallback.end)) {
    return fallback;
  }
  let start: number = Math.max(toMinutes(requested.start), toMinutes(location.openingHours.open));
  const end: number = Math.min(toMinutes(requested.end), toMinutes(location.openingHours.close));
  if (date === getLocalToday(now, location)) {
    start = Math.max(start, roundUpToSlot(getLocalMinutes(now, location.timeZone)));
  }
  return start < end ? { start: toTime(start), end: toTime(end) } : fallback;
}

export function countTiles(tiles: IBayTile[]): IAvailabilityCounts {
  const count = (state: IBayTile['state']): number => tiles.filter((tile: IBayTile) => tile.state === state).length;
  const outOfService: number = count('outOfService');
  const total: number = tiles.length - outOfService;
  const booked: number = count('booked') + count('mine');
  return {
    free: count('free'),
    partly: count('partly'),
    total,
    outOfService,
    mine: count('mine'),
    occupiedPercent: total === 0 ? 0 : Math.round((100 * booked) / total)
  };
}

/** The hero ring metric: bays free for the whole window as a share of bookable bays, so it always agrees with the hero numeral. */
export function freePercent(counts: IAvailabilityCounts): number {
  return counts.total === 0 ? 0 : Math.round((100 * counts.free) / counts.total);
}

function countType(tiles: IBayTile[], bayType: IParkingBay['bayType']): ITypeCounts {
  const own: IBayTile[] = tiles.filter((tile: IBayTile) => tile.bay.bayType === bayType && tile.state !== 'outOfService');
  return { total: own.length, free: own.filter((tile: IBayTile) => tile.state === 'free').length };
}

export function buildSnapshot(ctx: IRulesContext, query: IAvailabilityQuery): IAvailabilitySnapshot {
  const location: IParkingLocation = getLocation(ctx, query.locationId);
  const resolved: { date: string; notices: string[] } = resolveDate(query.date, location, ctx.now);
  const window: ITimeWindow = resolveWindow(location, resolved.date, ctx.now, query.window);
  const notices: string[] = [...resolved.notices];
  if (toMinutes(window.start) >= toMinutes(window.end)) {
    notices.push('Nothing is left to book on this date.');
  }
  const allTiles: IBayTile[] = ctx.bays
    .filter((bay: IParkingBay) => bay.locationId === location.id)
    .map((bay: IParkingBay) => buildTile(bay, ctx.bookings, resolved.date, window, ctx.userId));
  const shown: IBayTile[] = allTiles.filter(
    (tile: IBayTile) =>
      (!query.bayType || tile.bay.bayType === query.bayType) &&
      (!query.evOnly || tile.bay.bayType === 'ev') &&
      (!query.accessibleOnly || tile.bay.bayType === 'accessible') &&
      (!query.coveredOnly || tile.bay.covered)
  );
  const zoneNames: string[] = [];
  shown.forEach((tile: IBayTile) => {
    if (zoneNames.indexOf(tile.bay.zone) < 0) {
      zoneNames.push(tile.bay.zone);
    }
  });
  const zones: IZoneRow[] = zoneNames
    .sort()
    .map((zone: string) => ({ zone, tiles: shown.filter((tile: IBayTile) => tile.bay.zone === zone) }));
  return {
    location,
    requestedDate: query.date,
    date: resolved.date,
    window,
    counts: countTiles(shown),
    ev: countType(allTiles, 'ev'),
    accessible: countType(allTiles, 'accessible'),
    zones,
    notices
  };
}

export function buildComparison(ctx: IRulesContext, date: string, window?: ITimeWindow): ILocationComparison[] {
  const rows: ILocationComparison[] = ctx.locations.map((location: IParkingLocation) => {
    const snapshot: IAvailabilitySnapshot = buildSnapshot(ctx, { locationId: location.id, date, window });
    return {
      location,
      date: snapshot.date,
      window: snapshot.window,
      counts: snapshot.counts,
      ev: snapshot.ev,
      accessible: snapshot.accessible,
      isBest: false
    };
  });
  const score = (row: ILocationComparison): number => row.counts.free * 1000 + row.counts.partly;
  const best: number = Math.max(...rows.map(score));
  return rows.map((row: ILocationComparison) => ({ ...row, isBest: best > 0 && score(row) === best }));
}

/** Seven calendar days from the date; closed days are listed but empty. */
export function buildWeekOverview(ctx: IRulesContext, locationId: string, fromDate: string): IDayOverview[] {
  const location: IParkingLocation = getLocation(ctx, locationId);
  const today: string = getLocalToday(ctx.now, location);
  const bays: IParkingBay[] = ctx.bays.filter((bay: IParkingBay) => bay.locationId === location.id);
  const overview: IDayOverview[] = [];
  for (let offset: number = 0; offset < 7; offset++) {
    const date: string = addDays(fromDate, offset);
    const isOpen: boolean = isOpenDay(date) && date >= today;
    const window: ITimeWindow = getDefaultWindow(location, date, ctx.now);
    const tiles: IBayTile[] = isOpen ? bays.map((bay: IParkingBay) => buildTile(bay, ctx.bookings, date, window, ctx.userId)) : [];
    const counts: IAvailabilityCounts = countTiles(tiles);
    overview.push({
      date,
      weekday: WEEKDAY_NAMES[weekdayIndex(date)],
      isOpen,
      isToday: date === today,
      free: counts.free,
      partly: counts.partly,
      total: counts.total,
      occupiedPercent: counts.occupiedPercent,
      hasMyBooking: ctx.bookings.some(
        (item: IParkingBooking) => item.userId === ctx.userId && item.status === 'confirmed' && item.date === date
      )
    });
  }
  return overview;
}

export function buildTicket(ctx: IRulesContext, booking: IParkingBooking): IBookingTicket {
  const bay: IParkingBay | undefined = ctx.bays.find((item: IParkingBay) => item.id === booking.bayId);
  const location: IParkingLocation = getLocation(ctx, bay?.locationId ?? '');
  return {
    bookingId: booking.id,
    reference: booking.reference,
    bayCode: bay?.bayCode ?? booking.bayId,
    locationTitle: location.title,
    date: booking.date,
    startTime: booking.startTime,
    endTime: booking.endTime,
    isEv: bay?.bayType === 'ev',
    state: getBookingDisplayState(booking, location, ctx.now),
    canRelease: canReleaseBooking(booking, location, ctx.now)
  };
}
