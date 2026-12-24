import { Harness, expectFail, expectOk, makeHarness } from './testing/testSupport.testing';
import { SearchRequest } from './query';
import { AREAS } from './types';

const D = '2026-03-10';

const ids = (h: Harness, request: SearchRequest): string[] => expectOk(h.engine.searchOpportunities(request)).items.map((v) => v.id);

describe('discovery search (default scope and ranking)', () => {
  it('returns every opportunity in a deterministic, relevance-ranked order by default', () => {
    const h = makeHarness(D);
    const page = expectOk(h.engine.searchOpportunities({}));
    expect(page.items.map((v) => v.id)).toEqual([
      'OPP-12', 'OPP-09', 'OPP-05', 'OPP-02', 'OPP-08', 'OPP-06', 'OPP-01', 'OPP-04', 'OPP-11', 'OPP-03', 'OPP-07', 'OPP-10'
    ]);
    expect(page.total).toBe(12);
    expect(page.emptyState).toBeUndefined();
    expect(page.scope).toMatchObject({ dateFrom: D, dateTo: '2026-05-04', isDefaultWindow: true });
    expect(page.scope.sentence).toBe('Showing recommended opportunities in all areas, next 8 weeks.');
    expect(page.counts).toEqual({
      virtual: 2, teamFriendly: 3, almostFull: 2, fullWithWaitlist: 2, needsVolunteers: 2, signUpClosed: 1, blocked: 1
    });
    expect(page.notices).toEqual([]);
    expect(page.areaChoices).toEqual([...AREAS]);
    expect(expectOk(h.engine.searchOpportunities({})).items).toEqual(page.items);
  });

  it('ranks the opportunities that need volunteers first and pushes full, blocked and closed ones down', () => {
    const h = makeHarness(D);
    const order = ids(h, {});
    expect(order.indexOf('OPP-12')).toBeLessThan(order.indexOf('OPP-02'));
    expect(order.indexOf('OPP-02')).toBeLessThan(order.indexOf('OPP-03'));
    expect(order.indexOf('OPP-03')).toBeLessThan(order.indexOf('OPP-07'));
    expect(order[order.length - 1]).toBe('OPP-10');
  });

  it('"next month" returns useful opportunities, including a weekend, team-friendly and virtual one', () => {
    const h = makeHarness(D);
    const page = expectOk(h.engine.searchOpportunities({ dateFrom: '2026-04-01', dateTo: '2026-04-30' }));
    expect(page.items.map((v) => v.id).sort()).toEqual(['OPP-02', 'OPP-03', 'OPP-07', 'OPP-08', 'OPP-09', 'OPP-11']);
    expect(page.emptyState).toBeUndefined();
  });

  it('applies area, cause, virtual, team and focus filters, case-insensitively for area names', () => {
    const h = makeHarness(D);
    expect(ids(h, { locationLabel: 'millbrook' })).toEqual(['OPP-02']);
    expect(ids(h, { area: 'Millbrook' })).toEqual(['OPP-02']);
    expect(ids(h, { virtualOnly: true }).sort()).toEqual(['OPP-06', 'OPP-08']);
    expect(ids(h, { teamFriendly: true }).sort()).toEqual(['OPP-01', 'OPP-08', 'OPP-09']);
    expect(ids(h, { focus: 'waitlistOpen' }).sort()).toEqual(['OPP-03', 'OPP-04']);
    expect(ids(h, { focus: 'urgentNeed' }).sort()).toEqual(['OPP-09', 'OPP-12']);
    expect(ids(h, { focus: 'weekend' }).length).toBeGreaterThan(1);
    expect(ids(h, { cause: 'food' }).length).toBeGreaterThan(0);
  });
});

describe('location handling never maps real places to fictional areas', () => {
  it.each(['London', 'near me', 'near the office', 'Manchester', 'SW1A 1AA'])('"%s" gives a notice, recommended results and an area picker', (label) => {
    const h = makeHarness(D);
    const page = expectOk(h.engine.searchOpportunities({ locationLabel: label }));
    expect(page.notices).toHaveLength(1);
    expect(page.notices[0].code).toBe('locationUnmatched');
    expect(page.notices[0].message).toMatch(/fictional areas/);
    expect(page.items).toHaveLength(12);
    expect(page.scope.area).toBeUndefined();
    expect(page.areaChoices).toEqual([...AREAS]);
    expect(page.emptyState).toBeUndefined();
  });

  it('does not echo an overlong or control-character label, and says the limit', () => {
    const h = makeHarness(D);
    const long = expectOk(h.engine.searchOpportunities({ locationLabel: 'x'.repeat(61) }));
    expect(long.notices[0].code).toBe('locationTooLong');
    expect(long.notices[0].message).toMatch(/60/);
    expect(JSON.stringify(long.notices)).not.toContain('xxxx');
    expect(long.items).toHaveLength(12);
    const dirty = expectOk(h.engine.searchOpportunities({ locationLabel: 'Mill\u0000brook\u0007' }));
    expect(dirty.notices.map((n) => n.code)).toEqual(['locationUnmatched']);
    expect(JSON.stringify(dirty).split('').some((ch) => ch.charCodeAt(0) < 9)).toBe(false);
  });

  it('rejects a structured area that contradicts the free-text label instead of guessing', () => {
    const h = makeHarness(D);
    expect(expectFail(h.engine.searchOpportunities({ area: 'Millbrook', locationLabel: 'Eastgate' })).code).toBe('invalidRequest');
    expect(ids(h, { area: 'Millbrook', locationLabel: 'millbrook' })).toEqual(['OPP-02']);
  });
});

describe('empty states and invalid requests', () => {
  it('a filtered empty state explains why and offers to widen or clear, never a dead end', () => {
    const h = makeHarness(D);
    const page = expectOk(h.engine.searchOpportunities({ virtualOnly: true, cause: 'food' }));
    expect(page.items).toEqual([]);
    expect(page.emptyState?.canClearFilters).toBe(true);
    expect(page.emptyState?.message).toBeTruthy();
    expect(page.areaChoices.length).toBe(AREAS.length);
  });

  it('offers a widen-to-8-weeks fallback only for a narrower window, and the widened search finds results', () => {
    const h = makeHarness(D);
    const narrow = expectOk(h.engine.searchOpportunities({ dateFrom: '2026-03-20', dateTo: '2026-03-25', area: 'Eastgate' }));
    expect(narrow.items).toEqual([]);
    const widen = narrow.emptyState?.widenTo;
    expect(widen).toMatchObject({ dateFrom: D, dateTo: '2026-05-04' });
    const widened = expectOk(h.engine.searchOpportunities({ area: 'Eastgate', dateFrom: widen?.dateFrom, dateTo: widen?.dateTo }));
    expect(widened.items.map((v) => v.id).sort()).toEqual(['OPP-03', 'OPP-11']);
  });

  it('rejects invalid input visibly instead of ignoring it', () => {
    const h = makeHarness(D);
    expect(expectFail(h.engine.searchOpportunities({ dateFrom: '2026-02-30' })).code).toBe('invalidRequest');
    expect(expectFail(h.engine.searchOpportunities({ dateFrom: '2026-04-10', dateTo: '2026-04-01' })).message).toMatch(/before|after|range/i);
    expect(expectFail(h.engine.searchOpportunities({ cause: 'weather' as never })).code).toBe('invalidRequest');
    expect(expectFail(h.engine.searchOpportunities({ area: 'Atlantis' as never })).code).toBe('invalidRequest');
    expect(expectFail(h.engine.searchOpportunities({ focus: 'best' as never })).code).toBe('invalidRequest');
    expect(expectFail(h.engine.getOpportunity('OPP-99')).code).toBe('notFound');
  });
});
