import { buildInsights } from './insights';
import { buildWeekOverview } from '../mappers/parkingMappers';
import { makeContext, MONDAY } from '../testing/parkingTestKit';

const ctx = makeContext(MONDAY);
const overviews = (): Array<{ location: (typeof ctx.locations)[0]; days: ReturnType<typeof buildWeekOverview> }> =>
  ctx.locations.map((location) => ({ location, days: [...buildWeekOverview(ctx, location.id, '2026-12-14'), ...buildWeekOverview(ctx, location.id, '2026-12-21')] }));

describe('buildInsights', () => {
  it('keeps open days only and picks the quietest and busiest of the focus office', () => {
    const insights = buildInsights(overviews(), 'london');
    expect(insights).toBeDefined();
    const london = insights!.series.find((item) => item.locationId === 'london')!;
    expect(london.days.every((day) => !['Sat', 'Sun'].includes(day.weekday))).toBe(true);
    expect(insights!.dates).toEqual(Array.from(new Set(insights!.dates)).sort());
    const percents = london.days.map((day) => day.occupiedPercent);
    expect(insights!.quietest.occupiedPercent).toBe(Math.min(...percents));
    expect(insights!.busiest.occupiedPercent).toBe(Math.max(...percents));
  });

  it('states the same numbers in the sentence as the picks and is deterministic', () => {
    const first = buildInsights(overviews(), 'edinburgh')!;
    expect(first.focusId).toBe('edinburgh');
    expect(first.sentence).toContain(`${100 - first.quietest.occupiedPercent}% of bays free`);
    expect(first.sentence).toContain(`${first.busiest.occupiedPercent}% booked`);
    expect(buildInsights(overviews(), 'edinburgh')!.sentence).toBe(first.sentence);
  });

  it('returns nothing when every day is closed, and falls back to the first office for an unknown focus', () => {
    expect(buildInsights(overviews().map((item) => ({ ...item, days: item.days.map((day) => ({ ...day, isOpen: false })) })), 'london')).toBeUndefined();
    expect(buildInsights(overviews(), 'nowhere')!.focusId).toBe(ctx.locations[0].id);
  });
});
