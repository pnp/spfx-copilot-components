import { resolveMockData, DEMO_USER, SEED_TIME_ZONE, type IMockData } from '../data/mockSeed';
import { SessionOverlayStore, type IOverlayState } from '../data/overlayStore';
import { buildComparison, buildSnapshot, buildTicket, buildWeekOverview } from '../mappers/parkingMappers';
import type {
  IAvailabilitySnapshot,
  IBookingDraft,
  IBookingReceipt,
  IBookingTicket,
  IBookingValidation,
  IDayOverview,
  IDemoUser,
  ILocationComparison,
  IParkingBay,
  IParkingBooking,
  IParkingLocation,
  IReleaseReceipt,
  ITimeWindow
} from '../models/parkingModels';
import {
  canReleaseBooking,
  DEMO_NOTE,
  validateBookingDraft,
  type IRulesContext
} from '../rules/parkingRules';
import { localIsoDate } from '../utils/dateUtils';
import {
  ParkingServiceError,
  type IAvailabilityRequest,
  type IParkingDataService
} from './IParkingDataService';

export interface IMockServiceOptions {
  clock?: () => Date;
  user?: IDemoUser;
  store?: SessionOverlayStore;
}

function yymmdd(date: string): string {
  return date.slice(2).replace(/-/g, '');
}

function pad4(value: number): string {
  return `${'0000'.slice(String(value).length)}${value}`;
}

/** Immutable date-relative seed plus a session overlay; nothing leaves the browser. */
export class MockParkingDataService implements IParkingDataService {
  public readonly store: SessionOverlayStore;
  private _clock: () => Date;
  private _user: IDemoUser;
  private _seed: IMockData | undefined;
  private _seedDate: string | undefined;

  public constructor(options: IMockServiceOptions = {}) {
    this._clock = options.clock ?? ((): Date => new Date());
    this._user = options.user ?? DEMO_USER;
    this.store = options.store ?? new SessionOverlayStore();
  }

  public getLocations(): Promise<IParkingLocation[]> {
    return Promise.resolve(this._context().locations);
  }

  public getAvailability(query: IAvailabilityRequest): Promise<IAvailabilitySnapshot> {
    return Promise.resolve(buildSnapshot(this._context(), query));
  }

  public compareLocations(query: { date: string; window?: ITimeWindow }): Promise<ILocationComparison[]> {
    return Promise.resolve(buildComparison(this._context(), query.date, query.window));
  }

  public getWeekOverview(query: { locationId: string; fromDate: string }): Promise<IDayOverview[]> {
    return Promise.resolve(buildWeekOverview(this._context(), query.locationId, query.fromDate));
  }

  public getMyBookings(): Promise<IParkingBooking[]> {
    const mine: IParkingBooking[] = this._context().bookings.filter((item: IParkingBooking) => item.userId === this._user.userId);
    return Promise.resolve(mine.sort((a: IParkingBooking, b: IParkingBooking) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)));
  }

  public getMyTickets(): Promise<IBookingTicket[]> {
    const ctx: IRulesContext = this._context();
    const tickets: IBookingTicket[] = ctx.bookings
      .filter((item: IParkingBooking) => item.userId === this._user.userId)
      .map((item: IParkingBooking) => buildTicket(ctx, item));
    const live = (ticket: IBookingTicket): boolean => ticket.state === 'upcoming' || ticket.state === 'inProgress';
    const order = (a: IBookingTicket, b: IBookingTicket): number => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime);
    return Promise.resolve([...tickets.filter(live).sort(order), ...tickets.filter((ticket: IBookingTicket) => !live(ticket)).sort((a, b) => order(b, a))]);
  }

  public subscribe(listener: () => void): () => void {
    return this.store.subscribe(listener);
  }

  public validateBooking(draft: IBookingDraft): Promise<IBookingValidation> {
    return Promise.resolve(validateBookingDraft(draft, this._context()));
  }

  public createBooking(draft: IBookingDraft): Promise<IBookingReceipt> {
    const ctx: IRulesContext = this._context();
    const validation: IBookingValidation = validateBookingDraft(draft, ctx);
    if (!validation.ok) {
      return Promise.reject(new ParkingServiceError('validation', validation.errors[0].message, validation));
    }
    const reg: string = (draft.vehicleReg ?? '').trim();
    const reference: string = `PW-${yymmdd(draft.date)}-${pad4(this.store.nextReferenceNumber())}`;
    const booking: IParkingBooking = {
      id: `bk-demo-${reference}`,
      bayId: draft.bayId,
      userId: this._user.userId,
      displayName: this._user.displayName,
      date: draft.date,
      startTime: draft.startTime,
      endTime: draft.endTime,
      status: 'confirmed',
      reference
    };
    if (reg) {
      booking.vehicleReg = reg;
    }
    const receipt: IBookingReceipt = {
      reference: booking.reference,
      booking,
      createdAt: this._clock().toISOString(),
      actor: this._user.displayName,
      result: 'confirmed',
      note: DEMO_NOTE
    };
    this.store.recordCreated(receipt);
    return Promise.resolve(receipt);
  }

  public releaseBooking(bookingId: string): Promise<IReleaseReceipt> {
    const ctx: IRulesContext = this._context();
    const booking: IParkingBooking | undefined = ctx.bookings.find((item: IParkingBooking) => item.id === bookingId);
    if (!booking) {
      return Promise.reject(new ParkingServiceError('notFound', 'That booking could not be found.'));
    }
    if (booking.userId !== this._user.userId) {
      return Promise.reject(new ParkingServiceError('notOwner', 'You can only release your own bookings.'));
    }
    const bay: IParkingBay | undefined = ctx.bays.find((item: IParkingBay) => item.id === booking.bayId);
    const location: IParkingLocation | undefined = ctx.locations.find((item: IParkingLocation) => item.id === bay?.locationId);
    if (!location || !canReleaseBooking(booking, location, ctx.now)) {
      return Promise.reject(new ParkingServiceError('notReleasable', 'This booking has started or is no longer active, so it cannot be released.'));
    }
    const receipt: IReleaseReceipt = {
      reference: booking.reference,
      bookingId: booking.id,
      releasedAt: this._clock().toISOString(),
      actor: this._user.displayName,
      result: 'released',
      note: DEMO_NOTE
    };
    this.store.recordReleased(receipt);
    return Promise.resolve(receipt);
  }

  public resetDemo(): Promise<void> {
    this.store.reset();
    return Promise.resolve();
  }

  private _getSeed(now: Date): IMockData {
    const today: string = localIsoDate(now, SEED_TIME_ZONE);
    if (!this._seed || this._seedDate !== today) {
      this._seed = resolveMockData(now, this._user);
      this._seedDate = today;
    }
    return this._seed;
  }

  private _context(): IRulesContext {
    const now: Date = this._clock();
    const seed: IMockData = this._getSeed(now);
    const overlay: IOverlayState = this.store.getSnapshot();
    const bookings: IParkingBooking[] = [...seed.bookings, ...overlay.created].map((item: IParkingBooking) =>
      item.status === 'confirmed' && overlay.released.indexOf(item.id) >= 0 ? { ...item, status: 'released' as const } : item
    );
    return { now, locations: seed.locations, bays: seed.bays, bookings, userId: this._user.userId };
  }
}
