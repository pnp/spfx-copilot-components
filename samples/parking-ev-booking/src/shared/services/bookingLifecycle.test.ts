import { SessionOverlayStore } from '../data/overlayStore';
import type { IBookingTicket } from '../models/parkingModels';
import { buildBookingModelSnapshot, buildBookingsModelSnapshot } from '../bridge/modelSnapshot';
import { MONDAY, makeDraft } from '../testing/parkingTestKit';
import { ParkingServiceError } from './IParkingDataService';
import { MockParkingDataService } from './MockParkingDataService';

const TUESDAY: string = '2026-12-15';
const WEDNESDAY: string = '2026-12-16';

function setup(): MockParkingDataService {
  return new MockParkingDataService({ clock: () => MONDAY, store: new SessionOverlayStore() });
}

describe('booking lifecycle on the mock service', () => {
  it('conflict on a fully booked EV bay offers alternatives, an alternative confirms, and release frees it', async () => {
    const service: MockParkingDataService = setup();
    const clash = await service.validateBooking(makeDraft('L-C01', WEDNESDAY, '08:00', '12:00'));
    expect(clash.ok).toBe(false);
    expect(clash.errors.some((item) => item.code === 'conflict')).toBe(true);
    expect(clash.alternatives.length).toBeGreaterThan(0);
    expect(clash.alternatives.length).toBeLessThanOrEqual(3);

    let rejected: unknown;
    try {
      await service.createBooking(makeDraft('L-C01', WEDNESDAY, '08:00', '12:00'));
    } catch (error) {
      rejected = error;
    }
    expect(rejected).toBeInstanceOf(ParkingServiceError);

    const receipt = await service.createBooking(makeDraft('L-A05', TUESDAY, '09:00', '11:00'));
    const before: IBookingTicket[] = await service.getMyTickets();
    const ticket: IBookingTicket | undefined = before.find((item) => item.reference === receipt.reference);
    expect(ticket).toBeDefined();
    expect(ticket?.canRelease).toBe(true);

    const release = await service.releaseBooking(receipt.booking.id);
    expect(release.reference).toBe(receipt.reference);
    const after: IBookingTicket[] = await service.getMyTickets();
    expect(after.find((item) => item.reference === receipt.reference)?.canRelease).toBe(false);
  });

  it('getMyTickets lists only the demo user, upcoming first', async () => {
    const tickets: IBookingTicket[] = await setup().getMyTickets();
    expect(tickets.length).toBeGreaterThan(0);
    const firstDone: number = tickets.findIndex((item) => item.state !== 'upcoming' && item.state !== 'inProgress');
    if (firstDone >= 0) {
      expect(tickets.slice(firstDone).every((item) => item.state !== 'upcoming')).toBe(true);
    }
    expect(JSON.stringify(tickets)).not.toMatch(/Colleague/);
  });

  it('notifies subscribers after a write', async () => {
    const service: MockParkingDataService = setup();
    let calls: number = 0;
    const off: () => void = (service.subscribe as (l: () => void) => () => void)(() => {
      calls++;
    });
    await service.createBooking(makeDraft('L-A06', TUESDAY, '09:00', '10:00'));
    off();
    expect(calls).toBeGreaterThan(0);
  });
});

describe('booking model snapshots', () => {
  it('carry place, time, bay and reference only', () => {
    const model = buildBookingModelSnapshot({ stage: 'receipt', location: 'London', date: TUESDAY, window: { start: '08:00', end: '12:00' }, bayCode: 'C03', reference: 'PW-261215-9001' });
    const json: string = JSON.stringify(model);
    expect(model.summary).toContain('PW-261215-9001');
    expect(json).not.toMatch(/vehicleReg|displayName|Megan|PW12/);
    expect(json.length).toBeLessThan(600);
  });

  it('summarise bookings without listing history or people', async () => {
    const tickets: IBookingTicket[] = await setup().getMyTickets();
    const model = buildBookingsModelSnapshot(tickets);
    const json: string = JSON.stringify(model);
    expect(model.upcoming + model.history).toBe(tickets.length);
    expect(json).not.toMatch(/vehicleReg|Megan/);
    expect(json.length).toBeLessThan(700);
  });
});
