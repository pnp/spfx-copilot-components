import { createGiveTimeService } from './createService';
import { MockGiveTimeEngine } from './MockGiveTimeService';
import { OVERLAY_STORAGE_KEY, OVERLAY_TTL_MS, OverlayStore } from './overlay';
import { MemoryStorage, MutableClock, ThrowingStorage, expectOk, makeHarness, nextKey } from './testing/testSupport.testing';

const D = '2026-03-10';

describe('session overlay', () => {
  it('is shared by two engines on the same storage (inline and fullscreen see the same state)', () => {
    const storage = new MemoryStorage();
    const a = makeHarness(D, '09:00', storage);
    const b = makeHarness(D, '09:00', storage);
    expectOk(a.engine.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: nextKey() }));
    expect(expectOk(b.engine.getOpportunity('OPP-02'))).toMatchObject({ userState: 'confirmed', taken: 10 });
    expect(expectOk(b.engine.getDemoStatus()).changeCount).toBe(1);
  });

  it('reset clears every change, removes the stored key and reports how many were cleared', () => {
    const h = makeHarness(D);
    expectOk(h.engine.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: nextKey() }));
    expectOk(h.engine.confirmSignUp({ opportunityId: 'OPP-05', idempotencyKey: nextKey() }));
    expect(h.storage.getItem(OVERLAY_STORAGE_KEY)).not.toBeNull();
    expect(expectOk(h.engine.resetDemo()).cleared).toBe(2);
    expect(h.storage.getItem(OVERLAY_STORAGE_KEY)).toBeNull();
    expect(expectOk(h.engine.getOpportunity('OPP-02'))).toMatchObject({ userState: 'none', taken: 9 });
    expect(expectOk(h.engine.getDemoStatus()).changeCount).toBe(0);
    expect(expectOk(h.engine.resetDemo()).cleared).toBe(0);
    expect(expectOk(h.engine.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: nextKey() })).receipt.id).toBe('GT-20260310-1001');
  });

  it('expires after the TTL since the last write, tells the user, and each write refreshes the TTL', () => {
    const h = makeHarness(D, '00:10');
    expectOk(h.engine.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: nextKey() }));
    h.clock.advanceMinutes(OVERLAY_TTL_MS / 60000 - 1);
    expect(expectOk(h.engine.getOpportunity('OPP-02')).userState).toBe('confirmed');
    expectOk(h.engine.confirmSignUp({ opportunityId: 'OPP-05', idempotencyKey: nextKey() }));
    h.clock.advanceMinutes(OVERLAY_TTL_MS / 60000 - 1);
    expect(expectOk(h.engine.getOpportunity('OPP-02')).userState).toBe('confirmed');
    h.clock.advanceMinutes(2);
    expect(expectOk(h.engine.getOpportunity('OPP-02')).userState).toBe('none');
    const status = expectOk(h.engine.getDemoStatus());
    expect(status.notices.map((n) => n.code)).toEqual(['staleDiscarded']);
    expect(status.notices[0].message).toMatch(/reset/);
  });

  it('discards state saved for a different seed date, with a notice', () => {
    const storage = new MemoryStorage();
    const today = makeHarness(D, '23:30', storage);
    expectOk(today.engine.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: nextKey() }));
    const tomorrow = makeHarness('2026-03-11', '00:30', storage);
    expect(expectOk(tomorrow.engine.getDemoStatus()).changeCount).toBe(0);
    expect(expectOk(tomorrow.engine.getDemoStatus()).notices.map((n) => n.code)).toEqual(['staleDiscarded']);
  });

  it('discards corrupt or wrongly-shaped storage with a visible notice and keeps working', () => {
    ['{not json', '{"schemaVersion":1}', '[]', '"text"'].forEach((raw) => {
      const storage = new MemoryStorage();
      storage.setItem(OVERLAY_STORAGE_KEY, raw);
      const h = makeHarness(D, '09:00', storage);
      expect(expectOk(h.engine.getDemoStatus()).notices.map((n) => n.code)).toEqual(['corruptDiscarded']);
      expect(expectOk(h.engine.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: nextKey() })).receipt.status).toBe('confirmed');
      expect(expectOk(h.engine.getDemoStatus()).notices).toEqual([]);
    });
  });

  it('falls back to memory with a visible notice when storage throws or is missing, and still works', () => {
    const throwing = makeHarness(D, '09:00', new ThrowingStorage());
    expectOk(throwing.engine.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: nextKey() }));
    expect(expectOk(throwing.engine.getOpportunity('OPP-02')).userState).toBe('confirmed');
    const status = expectOk(throwing.engine.getDemoStatus());
    expect(status).toMatchObject({ persistence: 'memory' });
    expect(status.notices.map((n) => n.code)).toEqual(['memoryOnly']);

    const clock = new MutableClock(D, '09:00');
    const none = new MockGiveTimeEngine(new OverlayStore(undefined, clock), clock);
    expect(expectOk(none.getDemoStatus())).toMatchObject({ persistence: 'memory' });
    expect(expectOk(none.getDemoStatus()).notices.map((n) => n.code)).toEqual(['memoryOnly']);
    expect(expectOk(none.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: nextKey() })).receipt.status).toBe('confirmed');
    expect(expectOk(none.getOpportunity('OPP-02')).userState).toBe('confirmed');
  });

  it('stores only fictional demo state: no name, email, URL or free text', () => {
    const h = makeHarness(D);
    expectOk(h.engine.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: nextKey() }));
    expectOk(h.engine.submitHours({ draft: { charityId: 'CH-01', date: '2026-03-08', hours: 2, timeType: 'personalTime' }, idempotencyKey: nextKey() }));
    const raw = h.storage.getItem(OVERLAY_STORAGE_KEY) as string;
    expect(raw).toBeTruthy();
    expect(raw).not.toMatch(/Alex|Morgan|@|https?:|sharepoint/i);
  });

  it('is deterministic: the same clock and storage give an identical page', () => {
    const a = makeHarness(D);
    const b = makeHarness(D);
    expect(expectOk(a.engine.searchOpportunities({}))).toEqual(expectOk(b.engine.searchOpportunities({})));
    expect(expectOk(a.engine.getMyVolunteering({}))).toEqual(expectOk(b.engine.getMyVolunteering({})));
  });
});

describe('createGiveTimeService (production wiring)', () => {
  beforeEach(() => window.sessionStorage.clear());

  it('uses session storage and the service interface', async () => {
    const service = createGiveTimeService();
    const status = expectOk(await service.getDemoStatus());
    expect(status.persistence).toBe('session');
    expect(status.banner).toMatch(/fictional/i);
    const page = expectOk(await service.searchOpportunities({}));
    expect(page.total).toBe(12);
  });

  it('two services in one tab share state through session storage', async () => {
    const inline = createGiveTimeService();
    const fullscreen = createGiveTimeService();
    const page = expectOk(await inline.searchOpportunities({}));
    const open = page.items.find((v) => v.userState === 'none' && v.signUpState === 'open' && v.eligible && v.id === 'OPP-02');
    expect(open).toBeTruthy();
    expectOk(await inline.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: nextKey() }));
    expect(expectOk(await fullscreen.getOpportunity('OPP-02')).userState).toBe('confirmed');
  });
});
