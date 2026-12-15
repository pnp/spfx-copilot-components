import { addDays, isValidIsoDate, localIsoDate, nextWeekday, resolveDateToken, weekdayIndex } from './dateUtils';

describe('dateUtils', () => {
  it('accepts only real calendar dates', () => {
    expect(isValidIsoDate('2028-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('2026-1-1')).toBe(false);
    expect(isValidIsoDate('tomorrow')).toBe(false);
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('finds the next weekday strictly after the date', () => {
    expect(weekdayIndex('2026-12-14')).toBe(1);
    expect(nextWeekday('2026-12-14', 'fri')).toBe('2026-12-18');
    expect(nextWeekday('2026-12-18', 'fri')).toBe('2026-12-25');
    expect(nextWeekday('2026-12-19', 'mon')).toBe('2026-12-21');
  });

  it('resolves fixture tokens and leaves literals alone', () => {
    expect(resolveDateToken('{today}', '2026-12-14')).toBe('2026-12-14');
    expect(resolveDateToken('{tomorrow}', '2026-12-31')).toBe('2027-01-01');
    expect(resolveDateToken('{next:thu}', '2026-12-14')).toBe('2026-12-17');
    expect(resolveDateToken('08:00', '2026-12-14')).toBe('08:00');
  });

  it('reads the calendar date in the location time zone', () => {
    expect(localIsoDate(new Date('2026-06-30T23:30:00Z'), 'Europe/London')).toBe('2026-07-01');
    expect(localIsoDate(new Date('2026-12-14T23:30:00Z'), 'Europe/London')).toBe('2026-12-14');
  });
});
