import { HoursReceipt, ServiceResult } from './IGiveTimeService';
import { HoursDraft, HoursIssueCode } from './types';
import { buildSeed } from './seed';
import { createFixedClock } from './clock';
import { allowanceFor, impactFor, formatHours } from './hours';
import { emptyState } from './overlay';
import { makeWorld } from './world';
import { Harness, expectFail, expectOk, makeHarness, nextKey } from './testing/testSupport.testing';

const D = '2026-03-10';

const codes = (h: Harness, draft: HoursDraft): HoursIssueCode[] =>
  expectOk(h.engine.validateHours(draft)).issues.map((i) => i.code);

const submit = (h: Harness, draft: HoursDraft, key: string = nextKey()): ServiceResult<HoursReceipt> =>
  h.engine.submitHours({ draft, idempotencyKey: key });

describe('hours validation (D8, D9)', () => {
  it('accepts a valid attended activity and an independent charity entry', () => {
    const h = makeHarness(D);
    const a = expectOk(h.engine.validateHours({ activityId: 'HIST-01', date: '2026-03-07', hours: 3, timeType: 'personalTime' }));
    expect(a).toMatchObject({ ok: true, issues: [] });
    expect(a.activityTitle).toBeTruthy();
    const b = expectOk(h.engine.validateHours({ charityId: 'CH-03', date: '2026-03-08', hours: 2, timeType: 'personalTime' }));
    expect(b.ok).toBe(true);
    expect(b.notes.map((n) => n.code)).toEqual(['overlapNotEvaluable']);
  });

  it('reports every missing field rather than the first', () => {
    const h = makeHarness(D);
    expect(codes(h, {})).toEqual(['activityOrCharityRequired', 'dateMissing', 'hoursMissing', 'timeTypeMissing']);
  });

  it('enforces hour bounds and half-hour steps', () => {
    const h = makeHarness(D);
    const base = { activityId: 'HIST-01', date: '2026-03-07', timeType: 'personalTime' as const };
    expect(codes(h, { ...base, hours: 0.5 })).toEqual([]);
    expect(codes(h, { ...base, hours: 16 })).toEqual([]);
    expect(codes(h, { ...base, hours: 0 })).toEqual(['hoursOutOfRange']);
    expect(codes(h, { ...base, hours: 17 })).toEqual(['hoursOutOfRange']);
    expect(codes(h, { ...base, hours: -1 })).toEqual(['hoursOutOfRange']);
    expect(codes(h, { ...base, hours: NaN })).toEqual(['hoursOutOfRange']);
    expect(codes(h, { ...base, hours: 2.25 })).toEqual(['hoursNotHalfStep']);
  });

  it('validates dates: invalid, future, and too old', () => {
    const h = makeHarness(D);
    const base = { activityId: 'HIST-01', hours: 1, timeType: 'personalTime' as const };
    expect(codes(h, { ...base, date: '2026-02-30' })).toEqual(['dateInvalid']);
    expect(codes(h, { ...base, date: 'yesterday' })).toEqual(['dateInvalid']);
    expect(codes(h, { ...base, date: '2026-03-11' })).toContain('dateFuture');
    expect(codes(h, { ...base, date: '2024-12-31' })).toContain('dateTooOld');
  });

  it('rejects unknown, cancelled and not-yet-happened activities', () => {
    const h = makeHarness(D);
    const base = { date: '2026-03-07', hours: 1, timeType: 'personalTime' as const };
    expect(codes(h, { ...base, activityId: 'NOPE' })).toEqual(['activityNotFound']);
    expect(codes(h, { ...base, charityId: 'CH-99' })).toEqual(['charityNotFound']);
    expect(codes(h, { ...base, activityId: 'HIST-02' })).toContain('activityCancelled');
    expect(codes(h, { ...base, activityId: 'HIST-07' })).toContain('activityCancelled');
    expect(codes(h, { ...base, activityId: 'OPP-02', date: D })).toContain('activityNotYetHappened');
  });

  it('allows a no-show with a note, rather than blocking it', () => {
    const h = makeHarness(D);
    const v = expectOk(h.engine.validateHours({ activityId: 'HIST-06', date: '2026-02-24', hours: 1, timeType: 'personalTime' }));
    expect(v.notes.map((n) => n.code)).toContain('noShow');
  });

  it('detects a duplicate of a live log but not of a rejected one', () => {
    const h = makeHarness(D);
    // LOG-04: CH-05, 2026-02-18, 2 h, verified.
    expect(codes(h, { charityId: 'CH-05', date: '2026-02-18', hours: 2, timeType: 'personalTime' })).toContain('duplicate');
    // LOG-08: CH-03, 2026-03-07, 1 h, rejected.
    expect(codes(h, { charityId: 'CH-03', date: '2026-03-07', hours: 1, timeType: 'personalTime' })).not.toContain('duplicate');
  });

  it('detects same-activity different-hours overlap and an exceeded day total', () => {
    const h = makeHarness(D);
    expect(codes(h, { activityId: 'HIST-03', date: '2026-01-29', hours: 2, timeType: 'personalTime' })).toContain('overlap');
    // 2026-02-10 already has 3 verified hours; 14 more would be 17 > 16.
    expect(codes(h, { charityId: 'CH-01', date: '2026-02-10', hours: 14, timeType: 'personalTime' })).toContain('dayTotalExceeded');
    expect(codes(h, { charityId: 'CH-01', date: '2026-02-10', hours: 13, timeType: 'personalTime' })).not.toContain('dayTotalExceeded');
  });

  it('blocks volunteering leave above the available allowance and shows the figure', () => {
    const h = makeHarness(D);
    const draft = { charityId: 'CH-01', date: '2026-03-08', hours: 10, timeType: 'volunteeringLeave' as const };
    const v = expectOk(h.engine.validateHours(draft));
    expect(v.issues.map((i) => i.code)).toEqual(['leaveExceedsAllowance']);
    expect(v.issues[0].message).toContain('9');
    expect(v.allowance.availableAfterPending).toBe(9);
    expect(codes(h, { ...draft, hours: 9 })).toEqual([]);
    const failed = expectFail(submit(h, draft));
    expect(failed.code).toBe('hoursInvalid');
    expect(failed.hoursValidation?.ok).toBe(false);
    expect(expectOk(h.engine.getDemoStatus()).changeCount).toBe(0);
  });

  it('never auto-switches a rejected leave entry to personal time', () => {
    const h = makeHarness(D);
    const failed = expectFail(submit(h, { charityId: 'CH-01', date: '2026-03-08', hours: 10, timeType: 'volunteeringLeave' }));
    expect(failed.hoursValidation?.issues.every((i) => i.code === 'leaveExceedsAllowance')).toBe(true);
    expect(expectOk(h.engine.getMyVolunteering({})).logs.some((l) => l.hours === 10)).toBe(false);
  });
});

describe('hours submission and verification (D9, D10)', () => {
  it('records a pending log with a receipt that never says verified, and leaves verified impact unchanged', () => {
    const h = makeHarness(D);
    const before = expectOk(h.engine.getMyVolunteering({}));
    expect(before.impact).toMatchObject({ verifiedHours: 14, pendingHours: 3, percentVerified: 58, goalHours: 24 });
    const result = expectOk(submit(h, { activityId: 'HIST-01', date: '2026-03-07', hours: 3, timeType: 'personalTime' }));
    expect(result.receipt).toMatchObject({ action: 'submitHours', status: 'pendingVerification' });
    expect(result.receipt.note).toBe('Pending review. Not counted in your impact until a coordinator reviews it.');
    expect(JSON.stringify(result.receipt)).not.toMatch(/verified/i);
    expect(result.log).toMatchObject({ status: 'pendingVerification', hours: 3, canResubmit: false });
    const after = expectOk(h.engine.getMyVolunteering({}));
    expect(after.impact).toMatchObject({ verifiedHours: 14, pendingHours: 6 });
    expect(after.impact.percentVerified).toBe(58);
    expect(after.allowance).toEqual(before.allowance);
  });

  it('a leave submission reserves allowance as pending, without consuming it', () => {
    const h = makeHarness(D);
    expectOk(submit(h, { charityId: 'CH-01', date: '2026-03-08', hours: 2, timeType: 'volunteeringLeave' }));
    const a = expectOk(h.engine.getMyVolunteering({})).allowance;
    expect(a).toMatchObject({ totalHours: 16, verifiedUsed: 4, pendingReserved: 5, availableAfterPending: 7 });
  });

  it('the UI cannot create a verified log, even with an injected status', () => {
    const h = makeHarness(D);
    const draft = { activityId: 'HIST-01', date: '2026-03-07', hours: 1, timeType: 'personalTime', status: 'verified' } as HoursDraft;
    expect(expectOk(submit(h, draft)).log.status).toBe('pendingVerification');
  });

  it('re-validates at submit and is idempotent per key', () => {
    const h = makeHarness(D);
    const draft = { activityId: 'HIST-01', date: '2026-03-07', hours: 3, timeType: 'personalTime' as const };
    const first = expectOk(submit(h, draft, 'hours-1'));
    const again = expectOk(submit(h, draft, 'hours-1'));
    expect(again.replayed).toBe(true);
    expect(again.receipt).toEqual(first.receipt);
    expect(expectOk(h.engine.getMyVolunteering({})).logs.filter((l) => l.activityId === 'HIST-01')).toHaveLength(1);
    // A new key for the same entry is now a duplicate, not a second silent log.
    expect(expectFail(submit(h, draft, 'hours-2')).hoursValidation?.issues.map((i) => i.code)).toContain('duplicate');
    // Same key, different content.
    expect(expectFail(submit(h, { ...draft, hours: 2 }, 'hours-1')).code).toBe('invalidRequest');
  });

  it('resubmits a needs-information log as a new pending entry and supersedes the original', () => {
    const h = makeHarness(D);
    const mine = expectOk(h.engine.getMyVolunteering({}));
    const needs = mine.logs.filter((l) => l.status === 'needsInformation');
    expect(needs.map((l) => l.id)).toEqual(['LOG-07']);
    expect(needs[0].canResubmit).toBe(true);
    const receipt = expectOk(submit(h, { correctsLogId: 'LOG-07', charityId: 'CH-01', date: '2026-03-05', hours: 2, timeType: 'personalTime' }));
    expect(receipt.log.status).toBe('pendingVerification');
    const after = expectOk(h.engine.getMyVolunteering({}));
    expect(after.logs.find((l) => l.id === 'LOG-07')?.status).toBe('superseded');
    expect(after.impact.needsInformationHours).toBe(0);
    expect(after.impact.pendingHours).toBe(5);
    expect(after.impact.verifiedHours).toBe(14);
  });

  it('does not allow resubmitting a verified, rejected or unknown log', () => {
    const h = makeHarness(D);
    const draft = { charityId: 'CH-01', date: '2026-03-05', hours: 2, timeType: 'personalTime' as const };
    expect(codes(h, { ...draft, correctsLogId: 'LOG-02' })).toContain('notResubmittable');
    expect(codes(h, { ...draft, correctsLogId: 'LOG-08' })).toContain('notResubmittable');
    expect(codes(h, { ...draft, correctsLogId: 'LOG-99' })).toContain('notResubmittable');
  });

  it('shows verifier notes and unlogged attended activities without counting them', () => {
    const h = makeHarness(D);
    const mine = expectOk(h.engine.getMyVolunteering({ focus: 'hours' }));
    expect(mine.focus).toBe('hours');
    expect(mine.logs.find((l) => l.id === 'LOG-07')?.verifierNote).toBeTruthy();
    expect(mine.logs.find((l) => l.id === 'LOG-08')?.status).toBe('rejected');
    expect(mine.unloggedSuggestions.map((s) => s.activityId)).toContain('HIST-01');
    expect(mine.impact.hasVerifiedHours).toBe(true);
  });
});

describe('impact and allowance figures (D10, D11)', () => {
  it('keeps used, reserved and available as three separate figures', () => {
    const h = makeHarness(D);
    const a = expectOk(h.engine.getMyVolunteering({})).allowance;
    expect(a).toEqual({ year: 2026, totalHours: 16, verifiedUsed: 4, pendingReserved: 3, availableAfterPending: 9 });
    expect(a.verifiedUsed + a.pendingReserved + a.availableAfterPending).toBe(a.totalHours);
  });

  it('keeps the allowance separate from total impact: personal-time hours count toward impact only', () => {
    const h = makeHarness(D);
    const m = expectOk(h.engine.getMyVolunteering({}));
    expect(m.impact.verifiedHours).toBe(14);
    expect(m.allowance.verifiedUsed).toBe(4);
    expect(m.impact.ringFraction).toBeCloseTo(14 / 24, 5);
  });

  it('reports the previous year separately and rejects other years', () => {
    const h = makeHarness(D);
    const prior = expectOk(h.engine.getMyVolunteering({ year: 2025 }));
    expect(prior.impact.verifiedHours).toBe(5);
    expect(prior.allowance.verifiedUsed).toBe(0);
    expect(prior.availableYears).toEqual([2026, 2025]);
    expect(expectFail(h.engine.getMyVolunteering({ year: 2024 })).code).toBe('invalidRequest');
    expect(expectFail(h.engine.getMyVolunteering({ year: 2026.5 })).code).toBe('invalidRequest');
  });

  it('is truthful when there are no verified hours, and when the goal is exceeded', () => {
    const seed = buildSeed(D);
    const clock = createFixedClock(D, '09:00');
    const empty = makeWorld({ ...seed, logs: [] }, emptyState(D, clock.now().getTime()), clock);
    const none = impactFor(empty, 2026);
    expect(none).toMatchObject({ verifiedHours: 0, hasVerifiedHours: false, percentVerified: 0, ringFraction: 0 });
    expect(allowanceFor(empty, 2026)).toMatchObject({ verifiedUsed: 0, pendingReserved: 0, availableAfterPending: 16 });

    const over = makeWorld(
      { ...seed, logs: [{ id: 'LOG-X', charityId: 'CH-01', date: '2026-02-01', hours: 15, timeType: 'personalTime', status: 'verified' }, { id: 'LOG-Y', charityId: 'CH-01', date: '2026-02-02', hours: 15, timeType: 'personalTime', status: 'verified' }] },
      emptyState(D, clock.now().getTime()),
      clock
    );
    expect(impactFor(over, 2026)).toMatchObject({ verifiedHours: 30, percentVerified: 125, ringFraction: 1 });
  });

  it('formats hours without trailing zeros', () => {
    expect(formatHours(3)).toBe('3');
    expect(formatHours(2.5)).toBe('2.5');
    expect(formatHours(0.5)).toBe('0.5');
  });
});
