import { normaliseFindArguments, normaliseLogArguments, normaliseShowArguments, echo } from './normalise';

const TODAY = '2026-03-10';

const fields = (n: { notices: { field: string }[] }): string[] => n.notices.map((x) => x.field);

describe('normaliseFindArguments', () => {
  it('treats absent, null and empty values as absent without notices', () => {
    const n = normaliseFindArguments({ cause: null, locationLabel: '', dateFrom: '  ', focus: undefined, virtualOnly: null }, TODAY);
    expect(n.request).toEqual({});
    expect(n.notices).toEqual([]);
  });

  it('passes valid arguments through and matches enums case-insensitively', () => {
    const n = normaliseFindArguments(
      { cause: 'Food', focus: 'weekend', virtualOnly: true, teamFriendly: false, locationLabel: ' Northbank ', dateFrom: '2026-04-01', dateTo: '2026-04-30' },
      TODAY
    );
    expect(n.notices).toEqual([]);
    expect(n.request).toEqual({
      cause: 'food',
      focus: 'weekend',
      virtualOnly: true,
      teamFriendly: false,
      locationLabel: 'Northbank',
      dateFrom: '2026-04-01',
      dateTo: '2026-04-30'
    });
  });

  it('gives a visible notice for an unknown cause and falls back to no filter', () => {
    const n = normaliseFindArguments({ cause: 'cats' }, TODAY);
    expect(n.request.cause).toBeUndefined();
    expect(n.notices).toHaveLength(1);
    expect(n.notices[0].message).toContain('\u201ccats\u201d');
    expect(n.notices[0].message).toContain('Showing all causes');
  });

  it('does not use an overlong locationLabel and says so without echoing it', () => {
    const long = 'x'.repeat(500);
    const n = normaliseFindArguments({ locationLabel: long }, TODAY);
    expect(n.request.locationLabel).toBeUndefined();
    expect(n.notices[0].message).toContain('longer than 60 characters');
    expect(n.notices[0].message.length).toBeLessThan(200);
    expect(n.notices[0].message).not.toContain('xxxxxxxxxx');
  });

  it('passes a real city through so the domain shows the fictional-areas notice', () => {
    const n = normaliseFindArguments({ locationLabel: 'London' }, TODAY);
    expect(n.request.locationLabel).toBe('London');
    expect(n.notices).toEqual([]);
  });

  it('flags non-text and non-boolean values', () => {
    const n = normaliseFindArguments({ locationLabel: 42, virtualOnly: 'yes', teamFriendly: 1 }, TODAY);
    expect(fields(n)).toEqual(['virtualOnly', 'teamFriendly', 'locationLabel']);
    expect(n.request).toEqual({});
  });

  it('flags an invalid date, a relative word and a past date', () => {
    expect(fields(normaliseFindArguments({ dateFrom: 'tomorrow' }, TODAY))).toEqual(['dateFrom']);
    expect(fields(normaliseFindArguments({ dateFrom: '2026-02-30' }, TODAY))).toEqual(['dateFrom']);
    const past = normaliseFindArguments({ dateFrom: '2026-03-01' }, TODAY);
    expect(past.request.dateFrom).toBe(TODAY);
    expect(past.notices[0].message).toContain('in the past');
  });

  it('swaps reversed dates with a notice', () => {
    const n = normaliseFindArguments({ dateFrom: '2026-05-01', dateTo: '2026-04-01' }, TODAY);
    expect(n.request.dateFrom).toBe('2026-04-01');
    expect(n.request.dateTo).toBe('2026-05-01');
    expect(n.notices[0].message).toContain('swapped');
  });

  it('clamps a far-future dateTo to 180 days with a notice and ignores a far-future dateFrom', () => {
    const clamped = normaliseFindArguments({ dateTo: '2027-12-01' }, TODAY);
    expect(clamped.request.dateTo).toBe('2026-09-06');
    expect(clamped.notices[0].message).toContain('180 days');
    const far = normaliseFindArguments({ dateFrom: '2027-12-01', dateTo: '2027-12-31' }, TODAY);
    expect(far.request.dateFrom).toBeUndefined();
    expect(far.request.dateTo).toBe('2026-09-06');
    expect(far.notices.length).toBe(2);
  });

  it('ignores a dateTo that is in the past', () => {
    const n = normaliseFindArguments({ dateFrom: '2026-03-01', dateTo: '2026-03-05' }, TODAY);
    expect(n.request.dateTo).toBeUndefined();
    expect(n.request.dateFrom).toBe(TODAY);
    expect(n.notices.length).toBe(2);
  });
});

describe('normaliseShowArguments', () => {
  it('defaults to upcoming and the current year with no notice', () => {
    const n = normaliseShowArguments({}, TODAY);
    expect(n.request).toEqual({ focus: 'upcoming', year: 2026 });
    expect(n.notices).toEqual([]);
  });

  it('accepts last year and a valid focus', () => {
    const n = normaliseShowArguments({ focus: 'impact', year: 2025 }, TODAY);
    expect(n.request).toEqual({ focus: 'impact', year: 2025 });
    expect(n.notices).toEqual([]);
  });

  it('reports an unknown focus, a far-past, future, fractional and non-number year', () => {
    expect(fields(normaliseShowArguments({ focus: 'everything' }, TODAY))).toEqual(['focus']);
    for (const year of [1999, 2030, 2025.5, '2025', Number.NaN]) {
      const n = normaliseShowArguments({ year }, TODAY);
      expect(n.request.year).toBe(2026);
      expect(fields(n)).toEqual(['year']);
    }
  });

  it('explains years inside the 3-year bound that the demo does not hold', () => {
    const n = normaliseShowArguments({ year: 2024 }, TODAY);
    expect(n.request.year).toBe(2026);
    expect(n.notices[0].message).toContain('only holds records for 2025 and 2026');
  });
});

describe('normaliseLogArguments', () => {
  it('prefills valid values and upper-cases ids', () => {
    const n = normaliseLogArguments({ opportunityId: 'opp-03', charityId: 'ch-01', date: '2026-03-07', hours: 3, timeType: 'personalTime' }, TODAY);
    expect(n.notices).toEqual([]);
    expect(n.draft).toEqual({ activityId: 'OPP-03', charityId: 'CH-01', date: '2026-03-07', hours: 3, timeType: 'personalTime' });
  });

  it('keeps out-of-range hours visible rather than clamping, with a notice', () => {
    for (const hours of [99, 0, 0.25, 2.75, -1]) {
      const n = normaliseLogArguments({ hours }, TODAY);
      expect(n.draft.hours).toBe(hours);
      expect(fields(n)).toEqual(['hours']);
    }
    expect(fields(normaliseLogArguments({ hours: 'three' }, TODAY))).toEqual(['hours']);
    expect(normaliseLogArguments({ hours: 'three' }, TODAY).draft.hours).toBeUndefined();
    expect(normaliseLogArguments({ hours: 16 }, TODAY).notices).toEqual([]);
    expect(normaliseLogArguments({ hours: 0.5 }, TODAY).notices).toEqual([]);
  });

  it('leaves an invalid, future or too-old date empty with a notice', () => {
    for (const date of ['tomorrow', '2026-03-11', '2024-12-31']) {
      const n = normaliseLogArguments({ date }, TODAY);
      expect(n.draft.date).toBeUndefined();
      expect(fields(n)).toEqual(['date']);
    }
    expect(normaliseLogArguments({ date: '2025-01-01' }, TODAY).draft.date).toBe('2025-01-01');
    expect(normaliseLogArguments({ date: TODAY }, TODAY).draft.date).toBe(TODAY);
  });

  it('rejects malformed or overlong ids and unknown enums with notices', () => {
    const n = normaliseLogArguments({ opportunityId: 'Nope', charityId: 'CH-' + '9'.repeat(30), timeType: 'holiday' }, TODAY);
    expect(n.draft).toEqual({});
    expect(fields(n)).toEqual(['opportunityId', 'charityId', 'timeType']);
    expect(n.notices[1].message.length).toBeLessThan(200);
  });

  it('accepts an unknown but well-formed id so the form can show "activity not found"', () => {
    expect(normaliseLogArguments({ opportunityId: 'OPP-99' }, TODAY).draft.activityId).toBe('OPP-99');
  });

  it('treats null and empty strings as absent', () => {
    const n = normaliseLogArguments({ opportunityId: '', hours: null, date: null, timeType: '' }, TODAY);
    expect(n.draft).toEqual({});
    expect(n.notices).toEqual([]);
  });
});

describe('echo', () => {
  it('bounds and single-lines any value', () => {
    expect(echo('a\nb')).toBe('\u201ca b\u201d');
    expect(Array.from(echo('y'.repeat(100))).length).toBeLessThanOrEqual(26);
    expect(echo({})).toBe('\u201cobject\u201d');
  });
});
