import { buildAvailabilityModelSnapshot } from './modelSnapshot';
import { buildSnapshot } from '../mappers/parkingMappers';
import { makeContext, MONDAY } from '../testing/parkingTestKit';

describe('buildAvailabilityModelSnapshot', () => {
  const snapshot = buildSnapshot(makeContext(MONDAY), { locationId: 'london', date: '2026-12-15' });

  it('is bounded and carries counts, not people', () => {
    const model = buildAvailabilityModelSnapshot(snapshot, ['EV'], 'L-B07');
    const json: string = JSON.stringify(model);
    expect(model.freeBays.length).toBeLessThanOrEqual(12);
    expect(model.free).toBe(snapshot.counts.free);
    expect(model.selectedBay).toBe('L-B07');
    expect(json).not.toMatch(/vehicleReg|displayName|userId/);
    expect(json.length).toBeLessThan(1200);
  });
});
