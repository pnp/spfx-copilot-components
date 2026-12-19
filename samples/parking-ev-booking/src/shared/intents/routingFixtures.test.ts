import { getOverlapFixtures, getStarterFixtures, normalizeForTool, resolveFixtureProperties, type IRoutingFixture, type ToolName } from './intentFixtures';
import { addDays, isValidIsoDate, weekdayIndex } from '../utils/dateUtils';

// Fixed clocks: a Monday, a Friday and a Saturday, so relative dates are exercised across the week.
const TODAYS: string[] = ['2026-12-14', '2026-12-18', '2026-12-19'];

function routedFixtures(): IRoutingFixture[] {
  return [...getStarterFixtures(), ...getOverlapFixtures()].filter((fixture: IRoutingFixture) => fixture.route !== 'none');
}

describe('routing fixtures (offline: proves fixtures and normalizers, not model routing)', () => {
  it('covers four starters and every overlap row', () => {
    expect(getStarterFixtures()).toHaveLength(4);
    expect(getOverlapFixtures().length).toBeGreaterThanOrEqual(18);
  });

  it('routes the generic office-parking prompt to availability and keeps policy and permit prompts out', () => {
    const byId = (id: string): IRoutingFixture | undefined => getOverlapFixtures().find((fixture: IRoutingFixture) => fixture.id === id);
    const generic = getStarterFixtures().find((fixture: IRoutingFixture) => fixture.prompt === 'Is there parking available at the office tomorrow?');
    expect(generic).toMatchObject({ route: 'ShowParkingAvailability' });
    expect(generic?.mustNotRoute).toEqual(expect.arrayContaining(['ReserveParkingBay']));
    expect(byId('parking-policy')?.route).toBe('none');
    expect(byId('parking-permit-contact')?.route).toBe('none');
  });
  it.each(TODAYS)('normalizes every routed fixture without corrections when today is %s', (today: string) => {
    for (const fixture of routedFixtures()) {
      const resolved = resolveFixtureProperties(fixture.properties, today);
      const result = normalizeForTool(fixture.route as ToolName, resolved);
      expect({ id: fixture.id, notices: result.notices }).toEqual({ id: fixture.id, notices: [] });
      expect(result.properties).toEqual(resolved);
      if (typeof resolved.date === 'string') {
        expect(isValidIsoDate(resolved.date)).toBe(true);
      }
    }
  });

  it('resolves starter dates relative to today', () => {
    const [tomorrow, , , friday] = getStarterFixtures();
    expect(resolveFixtureProperties(tomorrow.properties, '2026-12-31').date).toBe('2027-01-01');
    for (const today of TODAYS) {
      const date = resolveFixtureProperties(friday.properties, today).date as string;
      expect(weekdayIndex(date)).toBe(5);
      expect(date > today).toBe(true);
      expect(date <= addDays(today, 7)).toBe(true);
    }
  });

  it('is deterministic for a fixed clock', () => {
    const first = routedFixtures().map((fixture: IRoutingFixture) => resolveFixtureProperties(fixture.properties, '2026-12-14'));
    const second = routedFixtures().map((fixture: IRoutingFixture) => resolveFixtureProperties(fixture.properties, '2026-12-14'));
    expect(second).toEqual(first);
  });

  it('never lets a fixture both route to and exclude the same tool', () => {
    for (const fixture of [...getStarterFixtures(), ...getOverlapFixtures()]) {
      expect(fixture.mustNotRoute).not.toContain(fixture.route);
    }
  });
});
