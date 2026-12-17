import type { IBookingTicket } from '../models/parkingModels';
import { DEMO_USER, DEMO_VEHICLE_REG } from '../data/mockSeed';
import { SessionOverlayStore } from '../data/overlayStore';
import { buildSnapshot } from '../mappers/parkingMappers';
import { MockParkingDataService } from '../services/MockParkingDataService';
import { MONDAY, makeContext } from '../testing/parkingTestKit';
import {
  MAX_CONTEXT_BYTES,
  buildAvailabilityModelSnapshot,
  buildBookingModelSnapshot,
  buildBookingsModelSnapshot,
  buildInsightsModelSnapshot,
  contextBytes,
  type IModelContextSnapshot
} from './modelSnapshot';
import { buildInsights } from '../rules/insights';

const OWN = { bayCode: 'L-C03', startTime: '08:30', endTime: '12:30' };

describe('availability model context', () => {
  const snapshot = buildSnapshot(makeContext(MONDAY), { locationId: 'london', date: '2026-12-15' });
  const { counts, ev, accessible } = snapshot;
  const window: string = `${snapshot.window.start}-${snapshot.window.end}`;

  it('states the visible counts, the own booking and the demo label in exact words', () => {
    const model = buildAvailabilityModelSnapshot(snapshot, [], undefined, { own: OWN });
    expect(model.summary).toBe(
      `ParkWise shows London parking for Tuesday 15 December 2026, ${window}. ${counts.free} bays are free for the whole window and ${counts.partly} are partly free. ` +
        `${ev.free} of ${ev.total} EV bays are free; ${accessible.free} of ${accessible.total} accessible bays are free. ` +
        'The user already has bay L-C03 booked 08:30-12:30. Demo data.'
    );
  });

  it('adds filters, the selected bay and a cancelled note only when they apply', () => {
    const plain = buildAvailabilityModelSnapshot(snapshot);
    expect(plain.summary).not.toMatch(/Filters|selected|cancelled|already has/);
    const rich = buildAvailabilityModelSnapshot(snapshot, ['EV', 'Covered'], 'L-B07', { cancelled: true });
    expect(rich.summary).toContain('Filters applied: EV, Covered. The user selected bay L-B07. The user cancelled a booking draft; nothing was booked. Demo data.');
  });

  it('says so when nothing is left to book', () => {
    const empty = buildAvailabilityModelSnapshot({ ...snapshot, window: { start: '17:00', end: '17:00' } });
    expect(empty.summary).toBe('ParkWise shows London parking for Tuesday 15 December 2026. Nothing is left to book on this date. Demo data.');
  });
});

describe('reserve model context', () => {
  const base = { location: 'London', date: '2026-12-15', window: { start: '09:00', end: '13:00' } };

  it('describes each step, never claiming a booking before the receipt', () => {
    expect(buildBookingModelSnapshot({ ...base, stage: 'select' }).summary).toBe(
      'ParkWise Reserve a bay at London for Tuesday 15 December 2026, 09:00-13:00: the user is choosing a bay, none selected yet. This is a draft and nothing is booked. Demo data.'
    );
    expect(buildBookingModelSnapshot({ ...base, stage: 'select', bayCode: 'L-C02', bayType: 'ev' }).summary).toBe(
      'ParkWise Reserve a bay at London for Tuesday 15 December 2026, 09:00-13:00: the user selected bay L-C02 (EV) and has not reviewed it yet. This is a draft and nothing is booked. Demo data.'
    );
    expect(buildBookingModelSnapshot({ ...base, stage: 'review', bayCode: 'L-C02', bayType: 'ev' }).summary).toBe(
      'ParkWise Reserve a bay at London for Tuesday 15 December 2026, 09:00-13:00: the user is reviewing bay L-C02 (EV). This is a draft and nothing is booked until the user confirms. Demo data.'
    );
    expect(buildBookingModelSnapshot({ ...base, stage: 'conflict', bayCode: 'L-C02' }).summary).toBe(
      'ParkWise Reserve a bay at London for Tuesday 15 December 2026, 09:00-13:00: bay L-C02 clashes with an existing booking. Nothing is booked; alternatives are shown. Demo data.'
    );
    expect(buildBookingModelSnapshot({ ...base, stage: 'receipt', bayCode: 'L-C02', bayType: 'ev', reference: 'PW-261215-9001' }).summary).toBe(
      'Booking confirmed: bay L-C02 (EV) at London for Tuesday 15 December 2026, 09:00-13:00, reference PW-261215-9001. The user has the receipt. Demo data.'
    );
    expect(buildBookingModelSnapshot({ ...base, stage: 'cancelled' }).summary).toBe(
      'The user cancelled the parking booking for London for Tuesday 15 December 2026, 09:00-13:00. Nothing was booked. Demo data.'
    );
  });
});

describe('my bookings and insights model context', () => {
  const service = new MockParkingDataService({ clock: () => MONDAY, store: new SessionOverlayStore() });

  it('gives counts and the next booking with its reference', async () => {
    const tickets: IBookingTicket[] = await service.getMyTickets();
    const model = buildBookingsModelSnapshot(tickets);
    const next = tickets.filter((item) => item.state === 'upcoming' || item.state === 'inProgress')[0];
    expect(model.summary).toContain(`The next is bay ${next.bayCode} at ${next.locationTitle} on `);
    expect(model.summary).toContain(`reference ${next.reference}.`);
    expect(model.summary.startsWith("ParkWise shows the user's own parking bookings: ")).toBe(true);
    expect(model.summary.endsWith("Releasing a booking needs the user's confirmation. Demo data.")).toBe(true);
    expect(buildBookingsModelSnapshot([]).summary).toBe(
      "ParkWise shows the user's own parking bookings: 0 upcoming bookings and 0 past bookings. There is nothing upcoming. Releasing a booking needs the user's confirmation. Demo data."
    );
  });

  it('summarises the Insights finding', async () => {
    const locations = await service.getLocations();
    const overviews = await Promise.all(locations.map(async (location) => ({ location, days: await service.getWeekOverview({ locationId: location.id, fromDate: '2026-12-14' }) })));
    const insights = buildInsights(overviews, 'london');
    expect(insights).toBeDefined();
    const model = buildInsightsModelSnapshot(insights!);
    expect(model.summary).toBe(`ParkWise shows the Insights tab for London HQ car park. ${insights!.sentence} Demo data.`);
  });
});

describe('model context safety', () => {
  it('stays small and never carries plates, names or full records', async () => {
    const service = new MockParkingDataService({ clock: () => MONDAY, store: new SessionOverlayStore() });
    const snapshot = buildSnapshot(makeContext(MONDAY), { locationId: 'london', date: '2026-12-15' });
    const tickets: IBookingTicket[] = await service.getMyTickets();
    const all: IModelContextSnapshot[] = [
      buildAvailabilityModelSnapshot(snapshot, ['EV', 'Accessible', 'Covered'], 'L-B07', { own: OWN, cancelled: true }),
      buildBookingModelSnapshot({ stage: 'receipt', location: 'London', date: '2026-12-15', window: { start: '09:00', end: '13:00' }, bayCode: 'L-C02', bayType: 'ev', reference: 'PW-261215-9001' }),
      buildBookingsModelSnapshot(tickets)
    ];
    all.forEach((model: IModelContextSnapshot) => {
      const json: string = JSON.stringify(model);
      expect(contextBytes(model)).toBeLessThan(MAX_CONTEXT_BYTES);
      expect(json).not.toContain(DEMO_VEHICLE_REG);
      expect(json).not.toContain(DEMO_USER.displayName);
      expect(json).not.toContain(DEMO_USER.userId);
      expect(json).not.toMatch(/vehicleReg|displayName|userId|Colleague|bookingId|notes/i);
    });
  });
});
