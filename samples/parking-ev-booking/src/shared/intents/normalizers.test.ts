import { normalizeAvailabilityProperties, normalizeBookingsProperties, normalizeReservationProperties } from './normalizers';

describe('intent normalizers', () => {
  it('passes valid availability values through untouched', () => {
    const input = { date: '2026-12-15', location: 'London', evOnly: true, accessibleOnly: false, focus: 'ev' };
    expect(normalizeAvailabilityProperties(input)).toEqual({ properties: input, notices: [] });
  });

  it('treats missing, null or non-object input as an empty invocation', () => {
    for (const raw of [undefined, null, 'ev', 42, [], {}]) {
      expect(normalizeAvailabilityProperties(raw)).toEqual({ properties: {}, notices: [] });
      expect(normalizeReservationProperties(raw)).toEqual({ properties: {}, notices: [] });
      expect(normalizeBookingsProperties(raw)).toEqual({ properties: {}, notices: [] });
    }
  });

  it('drops invalid dates and enums with a visible notice instead of guessing', () => {
    const result = normalizeAvailabilityProperties({ date: '2026-02-30', focus: 'cheapest', evOnly: 'yes' });
    expect(result.properties).toEqual({});
    expect(result.notices).toHaveLength(3);
    expect(result.notices[0]).toContain('2026-02-30');
  });

  it('normalizes enum casing and single-digit hours but rejects impossible times', () => {
    expect(normalizeReservationProperties({ bayType: 'EV', startTime: '9:00', endTime: '17:30' }).properties).toEqual({
      bayType: 'ev',
      startTime: '09:00',
      endTime: '17:30'
    });
    const bad = normalizeReservationProperties({ startTime: '25:00', endTime: '12:60' });
    expect(bad.properties).toEqual({});
    expect(bad.notices).toHaveLength(2);
  });

  it('drops an end time that is not after the start time', () => {
    const result = normalizeReservationProperties({ startTime: '12:00', endTime: '08:00' });
    expect(result.properties).toEqual({ startTime: '12:00' });
    expect(result.notices).toHaveLength(1);
  });

  it('only ever returns the advertised keys, so injected fields never reach the UI', () => {
    const result = normalizeReservationProperties({ bayType: 'ev', userId: 'someone', confirm: true, vehicleRegistration: 'AB12 CDE' });
    expect(Object.keys(result.properties)).toEqual(['bayType']);
  });

  it('cleans and bounds the location text', () => {
    expect(normalizeAvailabilityProperties({ location: '  Edin\nburgh   ' }).properties.location).toBe('Edin burgh');
    const long = normalizeAvailabilityProperties({ location: 'x'.repeat(100) });
    expect(long.properties.location).toHaveLength(60);
    expect(long.notices).toHaveLength(1);
  });

  it('keeps the bookings date and focus independent', () => {
    expect(normalizeBookingsProperties({ focus: 'history', date: '2026-12-18' }).properties).toEqual({ focus: 'history', date: '2026-12-18' });
    expect(normalizeBookingsProperties({ focus: 'past' }).notices).toHaveLength(1);
  });
});
