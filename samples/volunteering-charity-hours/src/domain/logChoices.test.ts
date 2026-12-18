import { DateOnly } from './dates';
import { MyVolunteeringModel } from './types';
import { Harness, expectFail, expectOk, makeHarness, nextKey } from './testing/testSupport.testing';

const D = '2026-03-10';
const DATES: DateOnly[] = ['2026-01-02', '2026-03-10', '2026-12-17', '2028-02-29'];

const model = (h: Harness, year?: number): MyVolunteeringModel => expectOk(h.engine.getMyVolunteering(year === undefined ? {} : { year }));

describe('log choices and charity choices', () => {
  it('are deterministic: the same date always yields the same choices, newest first', () => {
    DATES.forEach((date) => {
      const a = model(makeHarness(date));
      const b = model(makeHarness(date));
      expect(JSON.stringify([a.logChoices, a.charityChoices])).toBe(JSON.stringify([b.logChoices, b.charityChoices]));
      const dates = a.logChoices.map((c) => c.date);
      expect(dates.slice().sort().reverse()).toEqual(dates);
    });
  });

  it('are bounded, fictional-shaped and free of tenant, contact or profile values on every date', () => {
    DATES.forEach((date) => {
      const m = model(makeHarness(date));
      expect(m.logChoices.length).toBeGreaterThan(0);
      expect(m.logChoices.length).toBeLessThanOrEqual(12);
      expect(m.charityChoices.length).toBeGreaterThanOrEqual(5);
      expect(m.charityChoices.length).toBeLessThanOrEqual(12);
      m.logChoices.forEach((c) => {
        expect(c.activityId).toMatch(/^HIST-\d{2}$/);
        expect(c.title.length).toBeLessThanOrEqual(60);
        expect(c.date <= date || !c.loggable).toBe(true);
      });
      m.charityChoices.forEach((c) => {
        expect(c.id).toMatch(/^CH-\d{2}$/);
        expect(c.name.length).toBeLessThanOrEqual(60);
      });
      const text = JSON.stringify([m.logChoices, m.charityChoices]);
      expect(text).not.toMatch(/@|https?:|sharepoint|\.com|tenant|Alex|Morgan/i);
      expect(new Set(m.logChoices.map((c) => c.activityId)).size).toBe(m.logChoices.length);
      expect(new Set(m.charityChoices.map((c) => c.id)).size).toBe(m.charityChoices.length);
    });
  });

  it('keep linked activity, charity and log consistent', () => {
    const h = makeHarness(D);
    const current = model(h);
    const charityIds = current.charityChoices.map((c) => c.id);
    current.logChoices.forEach((c) => expect(charityIds).toContain(c.charityId));
    [current, model(h, 2025)].forEach((m) => {
      m.logs.forEach((log) => {
        expect(charityIds).toContain(log.charityId);
        if (log.activityId) {
          const choice = current.logChoices.filter((c) => c.activityId === log.activityId)[0];
          expect(choice).toBeDefined();
          expect(choice.charityId).toBe(log.charityId);
        }
      });
    });
    expect(current.logs.some((l) => !l.activityId)).toBe(true);
  });

  it('mark organiser-cancelled and self-cancelled history as not loggable, with a reason, and validation agrees', () => {
    const h = makeHarness(D);
    const choices = model(h).logChoices;
    const cancelled = choices.filter((c) => !c.loggable);
    expect(cancelled.map((c) => c.activityId).sort()).toEqual(['HIST-02', 'HIST-07']);
    cancelled.forEach((c) => {
      expect(c.reason).toBeTruthy();
      const v = expectOk(h.engine.validateHours({ activityId: c.activityId, date: '2026-03-07', hours: 1, timeType: 'personalTime' }));
      expect(v.ok).toBe(false);
      expect(v.issues.map((i) => i.code)).toContain('activityCancelled');
    });
    choices.filter((c) => c.loggable).forEach((c) => expect(c.reason).toBeUndefined());
  });

  it('handle unknown or stale ids visibly and write nothing', () => {
    const h = makeHarness(D);
    const base = { date: '2026-03-07', hours: 1, timeType: 'personalTime' as const };
    const unknownActivity = expectOk(h.engine.validateHours({ ...base, activityId: 'HIST-99' }));
    expect(unknownActivity.ok).toBe(false);
    expect(unknownActivity.issues.map((i) => i.code)).toEqual(['activityNotFound']);
    expect(unknownActivity.issues[0].message).toBeTruthy();
    const unknownCharity = expectOk(h.engine.validateHours({ ...base, charityId: 'CH-99' }));
    expect(unknownCharity.issues.map((i) => i.code)).toEqual(['charityNotFound']);
    const failed = expectFail(h.engine.submitHours({ draft: { ...base, activityId: 'HIST-99' }, idempotencyKey: nextKey() }));
    expect(failed.code).toBe('hoursInvalid');
    expect(failed.message).toBeTruthy();
    expect(expectOk(h.engine.getDemoStatus()).changeCount).toBe(0);
  });

  it('a submitted log carries the charity of its linked activity', () => {
    const h = makeHarness(D);
    const choice = model(h).logChoices.filter((c) => c.activityId === 'HIST-01')[0];
    const result = expectOk(
      h.engine.submitHours({ draft: { activityId: 'HIST-01', date: choice.date, hours: 3, timeType: 'personalTime' }, idempotencyKey: nextKey() })
    );
    expect(result.log.charityId).toBe(choice.charityId);
    expect(result.log.activityId).toBe('HIST-01');
  });
});
