import { createFixedClock } from './clock';
import {
  DateOnly,
  FRI,
  SAT,
  addDays,
  diffDays,
  firstOfNextMonth,
  isValidDateOnly,
  isWeekend,
  lastOfNextMonth,
  nthWeekdayOfNextMonth,
  slotsOverlap,
  weekdayName
} from './dates';
import { allowanceFor, impactFor, validateHours } from './hours';
import { searchOpportunities } from './query';
import { buildSeed } from './seed';
import { emptyState } from './overlay';
import { evaluateCancel, evaluateSignUp, findOverlaps } from './signUp';
import { World, getOpportunity, makeWorld } from './world';

const worldFor = (date: DateOnly, time: string = '09:00'): World => {
  const clock = createFixedClock(date, time);
  return makeWorld(buildSeed(date), emptyState(date, clock.now().getTime()), clock);
};

const eachDay = (from: DateOnly, to: DateOnly): DateOnly[] => {
  const days: DateOnly[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
};

// Every day of a leap year and a non-leap year, plus the dates most likely to break month maths.
const MATRIX: DateOnly[] = eachDay('2024-01-01', '2025-12-31').concat(['2026-12-17', '2026-01-02', '2027-02-28']);

describe('date helpers', () => {
  it('validates real calendar dates only', () => {
    expect(isValidDateOnly('2024-02-29')).toBe(true);
    expect(isValidDateOnly('2025-02-29')).toBe(false);
    expect(isValidDateOnly('2026-13-01')).toBe(false);
    expect(isValidDateOnly('2026-3-1')).toBe(false);
    expect(isValidDateOnly(20260301)).toBe(false);
  });

  it('computes weekdays, differences and next-month anchors across year ends', () => {
    expect(weekdayName('2026-03-10')).toBe('Tue');
    expect(diffDays('2024-02-28', '2024-03-01')).toBe(2);
    expect(firstOfNextMonth('2026-12-17')).toBe('2027-01-01');
    expect(lastOfNextMonth('2024-01-31')).toBe('2024-02-29');
    expect(nthWeekdayOfNextMonth('2026-03-10', FRI, 1)).toBe('2026-04-03');
    expect(nthWeekdayOfNextMonth('2026-03-10', SAT, 3)).toBe('2026-04-18');
  });

  it('treats touching time slots as not overlapping', () => {
    const a = { date: '2026-03-10', start: '09:00', end: '10:00' };
    expect(slotsOverlap(a, { date: '2026-03-10', start: '10:00', end: '11:00' })).toBe(false);
    expect(slotsOverlap(a, { date: '2026-03-10', start: '09:59', end: '11:00' })).toBe(true);
    expect(slotsOverlap(a, { date: '2026-03-11', start: '09:00', end: '10:00' })).toBe(false);
  });
});

describe('seed determinism', () => {
  it('is identical for the same date and different across dates', () => {
    expect(buildSeed('2026-03-10')).toEqual(buildSeed('2026-03-10'));
    expect(buildSeed('2026-03-10').opportunities[0].date).not.toBe(buildSeed('2026-03-17').opportunities[0].date);
  });

  it('has 12 fictional opportunities, 7 charities and the required state mix', () => {
    const seed = buildSeed('2026-03-10');
    expect(seed.opportunities).toHaveLength(12);
    expect(seed.charities).toHaveLength(7);
    const w = worldFor('2026-03-10');
    const views = searchOpportunities(w, {}).items;
    expect(views.filter((v) => v.format === 'virtual').map((v) => v.id).sort()).toEqual(['OPP-06', 'OPP-08']);
    expect(views.filter((v) => v.teamFriendly).map((v) => v.id).sort()).toEqual(['OPP-01', 'OPP-08', 'OPP-09']);
    expect(views.filter((v) => v.capacityState === 'almostFull').map((v) => v.id).sort()).toEqual(['OPP-05', 'OPP-11']);
    expect(views.filter((v) => v.capacityState === 'full' && v.waitlistOpen).map((v) => v.id).sort()).toEqual(['OPP-03', 'OPP-04']);
    expect(views.filter((v) => v.needsVolunteers).map((v) => v.id).sort()).toEqual(['OPP-09', 'OPP-12']);
    expect(views.filter((v) => !v.eligible).map((v) => v.id)).toEqual(['OPP-07']);
    expect(views.filter((v) => v.requires.trainingId === 'mentoring' && v.eligible).map((v) => v.id)).toEqual(['OPP-06']);
    expect(views.filter((v) => v.signUpState === 'closed').map((v) => v.id)).toEqual(['OPP-10']);
    expect(views.filter((v) => !!v.rescheduledFrom).map((v) => v.id)).toEqual(['OPP-11']);
  });

  it('starts with the documented commitments and fictional profile', () => {
    const seed = buildSeed('2026-03-10');
    expect(seed.commitments.map((c) => c.activityId + ':' + c.status)).toEqual([
      'OPP-06:confirmed',
      'OPP-01:confirmed',
      'OPP-11:confirmed',
      'OPP-04:waitlisted',
      'HIST-02:organiserCancelled'
    ]);
    expect(seed.profile.over18).toBe(true);
    expect(seed.profile.backgroundCheckCleared).toBe(false);
  });
});

describe('seed invariants on every date in the matrix', () => {
  it('keeps "next month" and the 8-week window useful, and the fixtures stable, on every run date', () => {
    const problems: string[] = [];
    MATRIX.forEach((date) => {
      const w = worldFor(date);
      const ids = w.seed.opportunities.map((o) => o.id);
      if (new Set(ids).size !== 12) problems.push(date + ': duplicate opportunity ids');
      w.seed.opportunities.forEach((o) => {
        if (diffDays(date, o.date) < 1 || diffDays(date, o.date) > 51) problems.push(date + ': ' + o.id + ' outside D+1..D+51');
      });

      const eightWeeks = searchOpportunities(w, {});
      if (eightWeeks.total !== 12) problems.push(date + ': 8-week window holds ' + eightWeeks.total);
      if (eightWeeks.emptyState) problems.push(date + ': default starter is empty');

      const from = firstOfNextMonth(date);
      const to = lastOfNextMonth(date);
      const nextMonth = searchOpportunities(w, { dateFrom: from, dateTo: to });
      if (nextMonth.total < 6) problems.push(date + ': next month has ' + nextMonth.total);
      if (nextMonth.items.filter((v) => isWeekend(v.date)).length < 2) problems.push(date + ': <2 weekend next month');
      if (nextMonth.items.filter((v) => v.teamFriendly).length < 2) problems.push(date + ': <2 team-friendly next month');
      if (nextMonth.items.filter((v) => v.format === 'virtual').length < 1) problems.push(date + ': no virtual next month');
      const nearTerm = eightWeeks.items.filter((v) => diffDays(date, v.date) <= 14);
      if (nearTerm.length < 5) problems.push(date + ': too few near-term opportunities (' + nearTerm.length + ')');

      const opp10 = getOpportunity(w, 'OPP-10');
      if (!opp10 || evaluateSignUp(w, opp10).blockers[0].code !== 'signUpClosed') problems.push(date + ': OPP-10 not closed');

      const o01 = getOpportunity(w, 'OPP-01');
      const o12 = getOpportunity(w, 'OPP-12');
      const o08 = getOpportunity(w, 'OPP-08');
      const o11 = getOpportunity(w, 'OPP-11');
      if (!o01 || !o12 || !slotsOverlap(o01, o12)) problems.push(date + ': OPP-01/OPP-12 do not overlap');
      if (!o08 || !o11 || !slotsOverlap(o08, o11)) problems.push(date + ': OPP-08/OPP-11 do not overlap');
      if (o12 && findOverlaps(w, o12).hard === undefined) problems.push(date + ': OPP-12 not hard-blocked by OPP-01');
      if (o08) {
        const warn = findOverlaps(w, o08);
        if (warn.hard || warn.warnings.length !== 1) problems.push(date + ': OPP-08 should warn once about OPP-11');
      }

      const year = Number(date.slice(0, 4));
      const allowance = allowanceFor(w, year);
      const impact = impactFor(w, year);
      if (allowance.verifiedUsed !== 4 || allowance.pendingReserved !== 3 || allowance.availableAfterPending !== 9) {
        problems.push(date + ': allowance ' + JSON.stringify(allowance));
      }
      if (impact.verifiedHours !== 14 || impact.pendingHours !== 3 || impact.needsInformationHours !== 2 || impact.rejectedHours !== 1) {
        problems.push(date + ': impact ' + JSON.stringify(impact));
      }
      if (impactFor(w, year - 1).verifiedHours !== 5) problems.push(date + ': prior-year hours');

      // D6 demo guarantees: a late cancellation is reachable at any time of day, and another confirmed
      // commitment stays cancellable without a late mark.
      ['00:00', '23:59'].forEach((time) => {
        const timed = worldFor(date, time);
        const late = evaluateCancel(timed, 'OPP-06');
        const normal = evaluateCancel(timed, 'OPP-11');
        if (!late.allowed || !late.late) problems.push(date + ' ' + time + ': OPP-06 cancellation is not late');
        if (!normal.allowed || normal.late) problems.push(date + ' ' + time + ': OPP-11 cancellation should be normal');
      });
      if (w.seed.commitments.filter((c) => c.status === 'confirmed').length !== 3) problems.push(date + ': expected 3 confirmed commitments');

      // History keeps its order, and early in the year still spreads over several days where possible.
      const histDates = ['HIST-03', 'HIST-04', 'HIST-05', 'HIST-06', 'HIST-07'].map(
        (id) => w.seed.history.filter((h) => h.id === id)[0].date
      );
      const elapsed = diffDays(year + '-01-01', date);
      for (let i = 1; i < histDates.length; i++) {
        if (histDates[i] < histDates[i - 1]) problems.push(date + ': history out of order');
      }
      if (new Set(histDates).size < Math.min(3, elapsed + 1)) problems.push(date + ': history dates identical (' + histDates.join(',') + ')');
      if (histDates[0] < year + '-01-01') problems.push(date + ': history before 1 January');

      w.seed.logs.forEach((log) => {
        if (log.date > date) problems.push(date + ': ' + log.id + ' is in the future');
      });
      w.seed.history.forEach((h) => {
        if (h.date > date && h.id !== 'HIST-02') problems.push(date + ': ' + h.id + ' is in the future');
      });

      const hist01 = w.seed.history.filter((h) => h.id === 'HIST-01')[0];
      const check = validateHours(w, { activityId: 'HIST-01', date: hist01.date, hours: 3, timeType: 'personalTime' });
      const unexpected = check.issues.filter((i) => i.code !== 'dayTotalExceeded' && i.code !== 'overlap' && i.code !== 'dateTooOld');
      if (unexpected.length > 0) problems.push(date + ': HIST-01 ' + unexpected.map((i) => i.code).join(','));
    });
    expect(problems).toEqual([]);
  });
});
