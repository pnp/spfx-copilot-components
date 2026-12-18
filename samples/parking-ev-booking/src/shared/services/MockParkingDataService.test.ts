import { SessionOverlayStore, OVERLAY_STORAGE_KEY, type IStorageLike } from '../data/overlayStore';
import type { IBookingReceipt, IParkingBooking } from '../models/parkingModels';
import { MONDAY, makeDraft } from '../testing/parkingTestKit';
import { DEMO_USER, resolveMockData } from '../data/mockSeed';
import { ParkingServiceError } from './IParkingDataService';
import { MockParkingDataService } from './MockParkingDataService';

const TUESDAY: string = '2026-12-15';

function memoryStorage(): IStorageLike & { data: { [key: string]: string } } {
  const data: { [key: string]: string } = {};
  return {
    data,
    getItem: (key: string): string | undefined => data[key],
    setItem: (key: string, value: string): void => {
      data[key] = value;
    },
    removeItem: (key: string): void => {
      delete data[key];
    }
  };
}

function setup(): { service: MockParkingDataService; clock: { now: Date } } {
  const clock: { now: Date } = { now: MONDAY };
  const service: MockParkingDataService = new MockParkingDataService({ clock: () => clock.now, store: new SessionOverlayStore() });
  return { service, clock };
}

async function rejection(promise: Promise<unknown>): Promise<ParkingServiceError> {
  try {
    await promise;
  } catch (error) {
    return error as ParkingServiceError;
  }
  throw new Error('Expected the promise to reject.');
}

describe('MockParkingDataService', () => {
  it('creates a booking with a deterministic reference and shows it as mine', async () => {
    const { service } = setup();
    const receipt: IBookingReceipt = await service.createBooking({ ...makeDraft('L-A01', TUESDAY, '09:00', '11:00'), vehicleReg: ' ZZ99 DEM ' });
    expect(receipt).toMatchObject({ reference: 'PW-261215-9001', result: 'confirmed', actor: DEMO_USER.displayName });
    expect(receipt.note).toContain('not saved');
    expect(receipt.booking.vehicleReg).toBe('ZZ99 DEM');
    const mine: IParkingBooking[] = await service.getMyBookings();
    expect(mine.find((item: IParkingBooking) => item.reference === 'PW-261215-9001')).toBeDefined();
    const snapshot = await service.getAvailability({ locationId: 'london', date: TUESDAY });
    expect(snapshot.zones[0].tiles.find((tile) => tile.bay.id === 'L-A01')?.state).toBe('mine');
    const second: IBookingReceipt = await service.createBooking(makeDraft('L-A02', TUESDAY, '09:00', '10:00'));
    expect(second.reference).toBe('PW-261215-9002');
  });

  it('rejects a second booking of the same bay with alternatives, and invalid drafts', async () => {
    const { service } = setup();
    await service.createBooking(makeDraft('L-A01', TUESDAY, '09:00', '11:00'));
    const clash: ParkingServiceError = await rejection(service.createBooking(makeDraft('L-A01', TUESDAY, '10:00', '12:00')));
    expect(clash).toBeInstanceOf(ParkingServiceError);
    expect(clash.code).toBe('validation');
    expect(clash.validation?.alternatives.length).toBeGreaterThan(0);
    expect(clash.validation?.alternatives.length).toBeLessThanOrEqual(3);
    const past: ParkingServiceError = await rejection(service.createBooking(makeDraft('L-A05', '2026-12-14', '10:00', '11:00')));
    expect(past.validation?.errors[0].code).toBe('pastTime');
  });

  it('releases before the start and frees the bay, but not after it starts', async () => {
    const { service, clock } = setup();
    const tomorrow: IParkingBooking = (await service.getMyBookings()).filter((item: IParkingBooking) => item.date === TUESDAY)[0];
    expect(tomorrow.bayId).toBe('L-C03');
    const receipt = await service.releaseBooking(tomorrow.id);
    expect(receipt).toMatchObject({ result: 'released', reference: tomorrow.reference });
    expect((await service.getMyBookings()).find((item: IParkingBooking) => item.id === tomorrow.id)?.status).toBe('released');
    const rebook: IBookingReceipt = await service.createBooking(makeDraft('L-C03', TUESDAY, '08:30', '12:30'));
    expect(rebook.booking.id).not.toBe(tomorrow.id);
    expect((await service.getMyBookings()).find((item: IParkingBooking) => item.id === rebook.booking.id)?.status).toBe('confirmed');
    expect((await service.getMyBookings()).find((item: IParkingBooking) => item.id === tomorrow.id)?.status).toBe('released');

    clock.now = new Date('2026-12-15T08:30:00Z');
    const late: ParkingServiceError = await rejection(service.releaseBooking(rebook.booking.id));
    expect(late.code).toBe('notReleasable');
  });

  it('refuses to release a missing or someone else’s booking', async () => {
    const { service } = setup();
    expect((await rejection(service.releaseBooking('nope'))).code).toBe('notFound');
    const other: IParkingBooking | undefined = resolveMockData(MONDAY).bookings.find((item: IParkingBooking) => item.userId !== DEMO_USER.userId && item.date > '2026-12-14');
    expect((await rejection(service.releaseBooking(other?.id ?? ''))).code).toBe('notOwner');
  });

  it('resets the overlay and notifies subscribers', async () => {
    const { service } = setup();
    const seen: number[] = [];
    const unsubscribe: () => void = service.store.subscribe(() => seen.push(service.store.getSnapshot().version));
    const before: IParkingBooking[] = await service.getMyBookings();
    await service.createBooking(makeDraft('L-A01', TUESDAY, '09:00', '11:00'));
    expect((await service.getMyBookings()).length).toBe(before.length + 1);
    await service.resetDemo();
    expect(await service.getMyBookings()).toEqual(before);
    expect(service.store.getSnapshot().receipts).toHaveLength(0);
    expect(seen).toHaveLength(2);
    unsubscribe();
    await service.createBooking(makeDraft('L-A01', TUESDAY, '09:00', '11:00'));
    expect(seen).toHaveLength(2);
    const next: IBookingReceipt = await service.createBooking(makeDraft('L-A02', TUESDAY, '09:00', '10:00'));
    expect(next.reference).toBe('PW-261215-9002');
  });

  it('survives a new service instance through storage and tolerates broken storage', async () => {
    const storage = memoryStorage();
    const first = new MockParkingDataService({ clock: () => MONDAY, store: new SessionOverlayStore(storage) });
    await first.createBooking(makeDraft('L-A01', TUESDAY, '09:00', '11:00'));
    expect(storage.data[OVERLAY_STORAGE_KEY]).toBeDefined();
    const second = new MockParkingDataService({ clock: () => MONDAY, store: new SessionOverlayStore(storage) });
    expect((await second.getMyBookings()).some((item: IParkingBooking) => item.reference === 'PW-261215-9001')).toBe(true);
    await second.resetDemo();
    expect(storage.data[OVERLAY_STORAGE_KEY]).toBeUndefined();

    storage.data[OVERLAY_STORAGE_KEY] = '{not json';
    expect(new SessionOverlayStore(storage).getSnapshot().created).toEqual([]);
    const broken: IStorageLike = {
      getItem: (): string | undefined => {
        throw new Error('blocked');
      },
      setItem: (): void => {
        throw new Error('blocked');
      },
      removeItem: (): void => {
        throw new Error('blocked');
      }
    };
    const guarded = new MockParkingDataService({ clock: () => MONDAY, store: new SessionOverlayStore(broken) });
    await guarded.createBooking(makeDraft('L-A01', TUESDAY, '09:00', '11:00'));
    expect((await guarded.getMyBookings()).some((item: IParkingBooking) => item.reference === 'PW-261215-9001')).toBe(true);
  });

  it('compares locations and flags the better one', async () => {
    const { service } = setup();
    const rows = await service.compareLocations({ date: '2026-12-18' });
    expect(rows.map((row) => row.location.id)).toEqual(['london', 'edinburgh']);
    expect(rows.filter((row) => row.isBest).map((row) => row.location.id)).toEqual(['edinburgh']);
    expect((await service.getLocations()).length).toBe(2);
    expect((await service.getWeekOverview({ locationId: 'edinburgh', fromDate: '2026-12-14' })).length).toBe(7);
  });
});
