import { LOCATIONS } from '../data/mockSeed';
import { buildSnapshot } from '../mappers/parkingMappers';
import { buildAvailabilityModelSnapshot } from '../bridge/modelSnapshot';
import { MONDAY, makeContext } from '../testing/parkingTestKit';
import { resolveLocationId } from '../services/parkingServiceFactory';

describe('default office', () => {
  it('resolves an unnamed or unknown office to London, never to the profile office', () => {
    expect(resolveLocationId(LOCATIONS, undefined)).toBe('london');
    expect(resolveLocationId(LOCATIONS, 'Wimbledon')).toBe('london');
    expect(resolveLocationId(LOCATIONS, 'Edinburgh')).toBe('edinburgh');
  });

  it('describes the unnamed-office result as London in the published summary', () => {
    const snapshot = buildSnapshot(makeContext(MONDAY), { locationId: resolveLocationId(LOCATIONS, undefined), date: '2026-12-15' });
    expect(buildAvailabilityModelSnapshot(snapshot).summary).toMatch(/^ParkWise shows London parking for /);
  });
});
