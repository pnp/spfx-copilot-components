import { GIVETIME_METHODS, SignUpReceipt, ServiceResult } from './IGiveTimeService';
import { FakeGiveTimeService } from './testing/FakeGiveTimeService.testing';
import { Harness, expectFail, expectOk, makeHarness, nextKey } from './testing/testSupport.testing';

const D = '2026-03-10';

const signUp = (h: Harness, id: string, extra: { ack?: boolean; key?: string } = {}): ServiceResult<SignUpReceipt> =>
  h.engine.confirmSignUp({ opportunityId: id, idempotencyKey: extra.key || nextKey(), acknowledgeOverlapWarning: extra.ack });

const fakeFor = (h: Harness): FakeGiveTimeService => new FakeGiveTimeService(h.engine, h.store, h.clock);

describe('sign-up (D1, D2, D3)', () => {
  it('confirms an open place with a receipt, updates capacity and the volunteer\u2019s list', () => {
    const h = makeHarness(D);
    expect(expectOk(h.engine.getOpportunity('OPP-02')).taken).toBe(9);
    const result = expectOk(signUp(h, 'OPP-02'));
    expect(result.receipt).toMatchObject({
      id: 'GT-20260310-1001',
      action: 'signUp',
      subjectId: 'OPP-02',
      status: 'confirmed',
      at: '2026-03-10 09:00'
    });
    expect(result.replayed).toBe(false);
    expect(result.opportunity).toMatchObject({ taken: 10, spacesLeft: 2, userState: 'confirmed' });
    const mine = expectOk(h.engine.getMyVolunteering({}));
    expect(mine.upcoming.map((c) => c.activityId)).toEqual(['OPP-06', 'OPP-01', 'HIST-02', 'OPP-02', 'OPP-11']);
    expect(mine.upcoming.filter((c) => c.status === 'confirmed').map((c) => c.activityId)).toEqual(['OPP-06', 'OPP-01', 'OPP-02', 'OPP-11']);
    expect(expectOk(h.engine.getDemoStatus()).changeCount).toBe(1);
  });

  it('numbers receipts sequentially', () => {
    const h = makeHarness(D);
    expect(expectOk(signUp(h, 'OPP-02')).receipt.id).toBe('GT-20260310-1001');
    expect(expectOk(signUp(h, 'OPP-05')).receipt.id).toBe('GT-20260310-1002');
  });

  it('prevents a duplicate sign-up and a duplicate waitlist join', () => {
    const h = makeHarness(D);
    expectOk(signUp(h, 'OPP-02'));
    const again = expectFail(signUp(h, 'OPP-02'));
    expect(again.code).toBe('blocked');
    expect(again.check?.blockers[0].code).toBe('alreadySignedUp');
    expect(expectFail(signUp(h, 'OPP-01')).check?.blockers[0].code).toBe('alreadySignedUp');
    const waitlisted = expectFail(h.engine.joinWaitlist({ opportunityId: 'OPP-04', idempotencyKey: nextKey() }));
    expect(waitlisted.check?.blockers[0].code).toBe('alreadyWaitlisted');
    expect(expectOk(h.engine.getDemoStatus()).changeCount).toBe(1);
  });

  it('is idempotent: a repeated key returns the same receipt and changes nothing again', () => {
    const h = makeHarness(D);
    const first = expectOk(signUp(h, 'OPP-02', { key: 'double-click' }));
    const second = expectOk(signUp(h, 'OPP-02', { key: 'double-click' }));
    expect(second.replayed).toBe(true);
    expect(second.receipt).toEqual(first.receipt);
    expect(second.opportunity.taken).toBe(10);
    expect(expectOk(h.engine.getDemoStatus()).changeCount).toBe(1);
  });

  it('rejects a key reused for a different action and never stores failures under a key', () => {
    const h = makeHarness(D);
    expectOk(signUp(h, 'OPP-02', { key: 'shared' }));
    const reuse = expectFail(signUp(h, 'OPP-05', { key: 'shared' }));
    expect(reuse.code).toBe('invalidRequest');
    expect(expectOk(h.engine.getOpportunity('OPP-05')).userState).toBe('none');
    // A failed attempt can be retried with the same key once the cause is fixed.
    expectFail(signUp(h, 'OPP-12', { key: 'retry' }));
    expectOk(h.engine.cancelCommitment({ activityId: 'OPP-01', idempotencyKey: nextKey() }));
    expectOk(signUp(h, 'OPP-12', { key: 'retry' }));
  });

  it('rechecks capacity at confirmation and never silently signs up or waitlists', () => {
    const h = makeHarness(D);
    const fake = fakeFor(h);
    expect(expectOk(h.engine.checkSignUp('OPP-05')).action).toBe('signUp');
    fake.fillOpportunity('OPP-05', 1);
    const lost = expectFail(signUp(h, 'OPP-05'));
    expect(lost.code).toBe('capacityLost');
    expect(lost.check?.action).toBe('joinWaitlist');
    expect(lost.message).toMatch(/join the waitlist/);
    expect(expectOk(h.engine.getOpportunity('OPP-05'))).toMatchObject({ userState: 'none', capacityState: 'full', taken: 10 });
    expect(expectOk(h.engine.getDemoStatus()).changeCount).toBe(0);

    fake.fillOpportunity('OPP-02', 3);
    const noList = expectFail(signUp(h, 'OPP-02'));
    expect(noList.code).toBe('capacityLost');
    expect(noList.check?.blockers[0].code).toBe('full');
    expect(noList.message).toMatch(/no waitlist/);

    const waitlistFull = expectFail(signUp(h, 'OPP-03'));
    expect(waitlistFull.code).toBe('capacityLost');
    expect(waitlistFull.check?.action).toBe('joinWaitlist');
    expect(waitlistFull.message).toMatch(/waitlist/);
    expect(expectOk(h.engine.getOpportunity('OPP-03')).userState).toBe('none');
  });

  it('blocks a closed activity and an unknown one', () => {
    const h = makeHarness(D);
    expect(expectFail(signUp(h, 'OPP-10')).check?.blockers[0].code).toBe('signUpClosed');
    expect(expectFail(signUp(h, 'OPP-99')).code).toBe('notFound');
  });

  it('hard-blocks an in-person overlap and names the clash; cancelling the other frees it', () => {
    const h = makeHarness(D);
    const check = expectOk(h.engine.checkSignUp('OPP-12'));
    expect(check.action).toBe('blocked');
    expect(check.blockers[0]).toMatchObject({ code: 'overlap', withActivityId: 'OPP-01' });
    expect(check.blockers[0].message).toContain('Shoreline clean-up');
    expect(expectFail(signUp(h, 'OPP-12')).code).toBe('blocked');
    expectOk(h.engine.cancelCommitment({ activityId: 'OPP-01', idempotencyKey: nextKey() }));
    expect(expectOk(h.engine.checkSignUp('OPP-12')).action).toBe('signUp');
    expectOk(signUp(h, 'OPP-12'));
  });

  it('warns on a virtual overlap and requires explicit acknowledgement', () => {
    const h = makeHarness(D);
    const check = expectOk(h.engine.checkSignUp('OPP-08'));
    expect(check).toMatchObject({ action: 'signUp', requiresAcknowledgement: true });
    expect(check.warnings[0]).toMatchObject({ code: 'virtualOverlap', withActivityId: 'OPP-11' });
    const needsAck = expectFail(signUp(h, 'OPP-08', { key: 'k-ack' }));
    expect(needsAck.code).toBe('acknowledgementRequired');
    expect(expectOk(h.engine.getOpportunity('OPP-08')).userState).toBe('none');
    expect(expectOk(signUp(h, 'OPP-08', { key: 'k-ack', ack: true })).receipt.status).toBe('confirmed');
  });

  it('does not let a waitlisted entry block a sign-up', () => {
    const h = makeHarness(D);
    expectOk(h.engine.joinWaitlist({ opportunityId: 'OPP-03', idempotencyKey: nextKey() }));
    expect(expectOk(h.engine.checkSignUp('OPP-07')).blockers.map((b) => b.code)).toEqual(['notEligible']);
    expect(expectOk(h.engine.checkSignUp('OPP-09')).action).toBe('signUp');
  });

  it('gates eligibility with fixed, evidence-free wording', () => {
    const h = makeHarness(D);
    const blocked = expectOk(h.engine.checkSignUp('OPP-07'));
    expect(blocked.action).toBe('blocked');
    expect(blocked.eligibility.filter((e) => !e.met).map((e) => e.requirement)).toEqual(['backgroundCheck']);
    expect(blocked.blockers[0].message).toBe('Requires a background check \u2014 contact the coordinator');
    expect(JSON.stringify(blocked)).not.toMatch(/evidence|certificate|DBS|medical|upload|passport/i);
    expect(expectFail(signUp(h, 'OPP-07')).code).toBe('blocked');
    expect(expectOk(h.engine.getOpportunity('OPP-06'))).toMatchObject({ userState: 'confirmed', eligible: true });
  });
});

describe('waitlist (D4)', () => {
  it('joins at the back with an honest position and a not-a-booking receipt', () => {
    const h = makeHarness(D);
    const check = expectOk(h.engine.checkSignUp('OPP-03'));
    expect(check).toMatchObject({ action: 'joinWaitlist', waitlistIfJoined: { position: 3, total: 3 } });
    const joined = expectOk(h.engine.joinWaitlist({ opportunityId: 'OPP-03', idempotencyKey: nextKey() }));
    expect(joined.receipt.status).toBe('waitlisted');
    expect(joined.receipt.note).toBe("Waitlist position 3 of 3. Not a booking; you'll be offered a place if someone cancels.");
    expect(joined.opportunity).toMatchObject({ userState: 'waitlisted', userWaitlistPosition: 3, waitlistTotal: 3, taken: 30 });
  });

  it('leaving does not claim a booking, frees the position, and rejoining goes to the back', () => {
    const h = makeHarness(D);
    expectOk(h.engine.joinWaitlist({ opportunityId: 'OPP-03', idempotencyKey: nextKey() }));
    const left = expectOk(h.engine.leaveWaitlist({ opportunityId: 'OPP-03', idempotencyKey: nextKey() }));
    expect(left.receipt).toMatchObject({ action: 'leaveWaitlist', status: 'left' });
    expect(left.opportunity).toMatchObject({ userState: 'none', waitlistTotal: 2 });
    const rejoined = expectOk(h.engine.joinWaitlist({ opportunityId: 'OPP-03', idempotencyKey: nextKey() }));
    expect(rejoined.opportunity.userWaitlistPosition).toBe(3);
  });

  it('shows the seeded waitlist position and lets the volunteer leave it', () => {
    const h = makeHarness(D);
    const mine = expectOk(h.engine.getMyVolunteering({ focus: 'waitlist' }));
    expect(mine.waitlist).toEqual([
      expect.objectContaining({ activityId: 'OPP-04', position: 2, total: 3 })
    ]);
    expectOk(h.engine.leaveWaitlist({ opportunityId: 'OPP-04', idempotencyKey: nextKey() }));
    expect(expectOk(h.engine.getMyVolunteering({})).waitlist).toEqual([]);
    expect(expectFail(h.engine.leaveWaitlist({ opportunityId: 'OPP-04', idempotencyKey: nextKey() })).code).toBe('blocked');
  });

  it('refuses to join a waitlist when places are open, or when the activity has no waitlist', () => {
    const h = makeHarness(D);
    expect(expectFail(h.engine.joinWaitlist({ opportunityId: 'OPP-02', idempotencyKey: nextKey() })).code).toBe('capacityAvailable');
    const fake = fakeFor(h);
    fake.fillOpportunity('OPP-02', 3);
    const noWaitlist = expectFail(h.engine.joinWaitlist({ opportunityId: 'OPP-02', idempotencyKey: nextKey() }));
    expect(noWaitlist.code).toBe('blocked');
    expect(noWaitlist.check?.blockers[0].code).toBe('full');
  });
});

describe('cancellation (D6)', () => {
  it('releases a place early without a late-cancellation mark, then allows signing up again', () => {
    const h = makeHarness(D);
    const check = expectOk(h.engine.checkCancel('OPP-01'));
    expect(check).toMatchObject({ allowed: true, late: false });
    const cancelled = expectOk(h.engine.cancelCommitment({ activityId: 'OPP-01', idempotencyKey: nextKey() }));
    expect(cancelled.receipt).toMatchObject({ action: 'cancel', status: 'cancelled', note: 'Your place has been released.' });
    expect(expectOk(h.engine.getOpportunity('OPP-01'))).toMatchObject({ taken: 13, userState: 'none' });
    expect(expectOk(h.engine.getMyVolunteering({})).upcoming.map((c) => c.activityId)).toEqual(['OPP-06', 'HIST-02', 'OPP-11']);
    expect(expectFail(h.engine.cancelCommitment({ activityId: 'OPP-01', idempotencyKey: nextKey() })).code).toBe('blocked');
    expectOk(signUp(h, 'OPP-01'));
    expect(expectOk(h.engine.getOpportunity('OPP-01')).taken).toBe(14);
  });

  it('flags the seeded evening commitment as a late cancellation, says so before and after, and records it', () => {
    const h = makeHarness(D);
    const check = expectOk(h.engine.checkCancel('OPP-06'));
    expect(check).toMatchObject({ allowed: true, late: true });
    expect(check.consequence).toMatch(/late cancellation/);
    const cancelled = expectOk(h.engine.cancelCommitment({ activityId: 'OPP-06', idempotencyKey: nextKey() }));
    expect(cancelled.receipt).toMatchObject({ status: 'cancelled', note: 'Recorded as a late cancellation.' });
    expect(expectOk(h.engine.getOpportunity('OPP-06'))).toMatchObject({ userState: 'none', taken: 5 });
    expect(expectOk(h.engine.checkCancel('OPP-11'))).toMatchObject({ allowed: true, late: false });
  });

  it('refuses to cancel after the start, a waitlist entry, or something not booked, with a reason', () => {
    const h = makeHarness(D, '09:00', undefined, (seed) => {
      seed.opportunities.filter((o) => o.id === 'OPP-01').forEach((o) => (o.date = D));
    });
    expect(expectOk(h.engine.checkCancel('OPP-04')).reason).toMatch(/leave the waitlist/);
    expect(expectOk(h.engine.checkCancel('OPP-02')).reason).toMatch(/not signed up/);
    expect(expectFail(h.engine.cancelCommitment({ activityId: 'OPP-04', idempotencyKey: nextKey() })).code).toBe('blocked');
    expect(expectOk(h.engine.checkCancel('OPP-01')).allowed).toBe(true);
    h.clock.set(D, '09:45');
    const started = expectOk(h.engine.checkCancel('OPP-01'));
    expect(started.allowed).toBe(false);
    expect(started.reason).toMatch(/already started/);
    expect(expectFail(h.engine.cancelCommitment({ activityId: 'OPP-01', idempotencyKey: nextKey() })).code).toBe('blocked');
    expect(expectFail(h.engine.checkCancel('NOPE-1')).code).toBe('notFound');
  });
});

describe('organiser cancellation and rescheduling (D7)', () => {
  it('starts with the seeded organiser cancellation and reschedule notices', () => {
    const h = makeHarness(D);
    const mine = expectOk(h.engine.getMyVolunteering({}));
    expect(mine.notices.map((n) => n.kind + ':' + n.activityId + ':' + n.acknowledged).sort()).toEqual([
      'organiserCancelled:HIST-02:false',
      'rescheduled:OPP-11:false'
    ]);
    expect(mine.notices.find((n) => n.kind === 'rescheduled')?.message).toContain('from 10:00\u201311:00 to 12:00\u201313:00');
    const moved = mine.upcoming.find((c) => c.activityId === 'OPP-11');
    expect(moved?.rescheduledFrom).toEqual({ date: '2026-04-10', start: '10:00', end: '11:00' });
    expect(mine.upcoming.find((c) => c.activityId === 'HIST-02')).toMatchObject({ status: 'organiserCancelled', canCancel: false });
  });

  it('acknowledging a notice gives a receipt and clears the pending state exactly once', () => {
    const h = makeHarness(D);
    const receipt = expectOk(h.engine.acknowledgeNotice({ noticeId: 'NOTICE-OPP-11-rescheduled', idempotencyKey: nextKey() }));
    expect(receipt.receipt).toMatchObject({ action: 'acknowledge', status: 'acknowledged', subjectId: 'OPP-11' });
    const notices = expectOk(h.engine.getMyVolunteering({})).notices;
    expect(notices.find((n) => n.activityId === 'OPP-11')?.acknowledged).toBe(true);
    expect(expectFail(h.engine.acknowledgeNotice({ noticeId: 'NOTICE-OPP-11-rescheduled', idempotencyKey: nextKey() })).code).toBe('blocked');
    expect(expectFail(h.engine.acknowledgeNotice({ noticeId: 'NOTICE-NOPE', idempotencyKey: nextKey() })).code).toBe('notFound');
  });

  it('acknowledges every seeded notice, including the longest notice id (organiser cancellation)', () => {
    const h = makeHarness(D);
    const notices = expectOk(h.engine.getMyVolunteering({})).notices;
    expect(notices.length).toBe(2);
    for (const n of notices) {
      const receipt = expectOk(h.engine.acknowledgeNotice({ noticeId: n.id, idempotencyKey: nextKey() }));
      expect(receipt.receipt.action).toBe('acknowledge');
    }
    expect(expectOk(h.engine.getMyVolunteering({})).notices.every((n) => n.acknowledged)).toBe(true);
  });

  it('applies the overlap rule to a rescheduled commitment and asks for acknowledgement', () => {
    const h = makeHarness(D);
    expectOk(signUp(h, 'OPP-08', { ack: true }));
    const blocked = expectFail(h.engine.acknowledgeNotice({ noticeId: 'NOTICE-OPP-11-rescheduled', idempotencyKey: nextKey() }));
    expect(blocked.code).toBe('acknowledgementRequired');
    expect(blocked.message).toContain('Digital-skills coaching');
    const ok = expectOk(
      h.engine.acknowledgeNotice({ noticeId: 'NOTICE-OPP-11-rescheduled', idempotencyKey: nextKey(), acknowledgeOverlapWarning: true })
    );
    expect(ok.receipt.status).toBe('acknowledged');
  });

  it('handles an organiser cancelling after the volunteer signed up, without losing the commitment record', () => {
    const h = makeHarness(D);
    const fake = fakeFor(h);
    fake.organiserCancel('OPP-01');
    const mine = expectOk(h.engine.getMyVolunteering({}));
    expect(mine.upcoming.find((c) => c.activityId === 'OPP-01')).toMatchObject({ status: 'organiserCancelled', canCancel: false });
    expect(mine.notices.some((n) => n.kind === 'organiserCancelled' && n.activityId === 'OPP-01')).toBe(true);
    expect(expectOk(h.engine.searchOpportunities({})).items.some((v) => v.id === 'OPP-01')).toBe(false);
    expect(expectOk(h.engine.checkSignUp('OPP-01')).blockers[0].code).toBe('cancelledByOrganiser');
    expect(expectFail(h.engine.cancelCommitment({ activityId: 'OPP-01', idempotencyKey: nextKey() })).code).toBe('blocked');
    expect(expectOk(h.engine.checkSignUp('OPP-12')).action).toBe('signUp');
    expect(expectOk(h.engine.validateHours({ activityId: 'OPP-01', date: D, hours: 2, timeType: 'personalTime' })).issues.map((i) => i.code)).toContain('activityCancelled');
  });
});

describe('failure handling never claims success', () => {
  it('validates request shape without touching state', () => {
    const h = makeHarness(D);
    expect(expectFail(h.engine.confirmSignUp({ opportunityId: '', idempotencyKey: 'k1' })).code).toBe('invalidRequest');
    expect(expectFail(h.engine.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: '' })).code).toBe('invalidRequest');
    expect(expectFail(h.engine.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: 'has space' })).code).toBe('invalidRequest');
    expect(expectFail(h.engine.confirmSignUp({ opportunityId: 'x'.repeat(49), idempotencyKey: 'k2' })).code).toBe('invalidRequest');
    expect(expectFail(h.engine.getMyVolunteering({ year: 2019 })).code).toBe('invalidRequest');
    expect(expectFail(h.engine.getMyVolunteering({ focus: 'everything' as never })).code).toBe('invalidRequest');
    expect(expectOk(h.engine.getDemoStatus()).changeCount).toBe(0);
  });

  it('turns an unexpected exception into a retryable failure with no receipt', () => {
    const h = makeHarness(D);
    h.store.read = () => {
      throw new Error('boom');
    };
    const result = expectFail(signUp(h, 'OPP-02'));
    expect(result).toMatchObject({ code: 'serviceError', retryable: true });
    expect(result).not.toHaveProperty('receipt');
    expect(result.message).not.toContain('boom');
  });

  it('a timeout after the change was applied is recoverable by retrying with the same key', async () => {
    const h = makeHarness(D);
    const fake = fakeFor(h);
    fake.failNext('confirmSignUp', 'afterApply');
    await expect(fake.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: 'timeout-1' })).rejects.toThrow(/timeout/);
    const retry = expectOk(await fake.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: 'timeout-1' }));
    expect(retry.replayed).toBe(true);
    expect(retry.opportunity.taken).toBe(10);
    expect(expectOk(h.engine.getDemoStatus()).changeCount).toBe(1);
  });

  it('a failure before the change was applied leaves nothing behind, and a held call resolves in order', async () => {
    const h = makeHarness(D);
    const fake = fakeFor(h);
    fake.failNext('confirmSignUp', 'beforeApply');
    await expect(fake.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: 'net-1' })).rejects.toThrow(/network/);
    expect(expectOk(h.engine.getOpportunity('OPP-02')).userState).toBe('none');
    const release = fake.hold('getMyVolunteering');
    const pending = fake.getMyVolunteering({});
    let settled = false;
    pending.then(() => {
      settled = true;
    }, () => undefined);
    await Promise.resolve();
    expect(settled).toBe(false);
    release();
    expect(expectOk(await pending).year).toBe(2026);
    expect(fake.calls).toEqual(['confirmSignUp', 'getMyVolunteering']);
  });

  it('the test-only fake implements every service method and logs the calls', async () => {
    const h = makeHarness(D);
    const fake = fakeFor(h);
    GIVETIME_METHODS.forEach((method) => expect(typeof fake[method]).toBe('function'));
    expectOk(await fake.getDemoStatus());
    expectOk(await fake.searchOpportunities({}));
    expect(fake.calls).toEqual(['getDemoStatus', 'searchOpportunities']);
  });

  it('the async service wrapper returns the engine results', async () => {
    const h = makeHarness(D);
    const result = expectOk(await h.service.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: nextKey() }));
    expect(result.receipt.status).toBe('confirmed');
    expect(expectOk(await h.service.getOpportunity('OPP-02')).userState).toBe('confirmed');
  });
});
