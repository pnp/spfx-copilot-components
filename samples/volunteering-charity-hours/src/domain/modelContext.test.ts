import { DateOnly } from './dates';
import {
  MODEL_CONTEXT_BUDGET_BYTES,
  TRUNCATION_MARKER,
  buildDiscoverySummary,
  buildHoursDraftSummary,
  buildMyVolunteeringSummary,
  buildReceiptSummary,
  truncateText,
  utf8ByteLength
} from './modelContext';
import { Receipt } from './types';
import { Harness, expectOk, makeHarness, nextKey } from './testing/testSupport.testing';

const D = '2026-03-10';

// Independent reference implementation (Node's) to cross-check utf8ByteLength; test-only.
declare const Buffer: {
  byteLength(text: string, encoding: string): number;
  from(text: string, encoding: string): { toString(encoding: string): string };
};
const DISCOVERY_BROWSING = [
  'GiveTime discovery',
  'source: GiveTime fictional demo data; no profile or user location is used',
  'scope: all areas; 2026-03-10..2026-05-04; filters: any, virtual=no, team=no, focus=recommended',
  'results: 12 shown of 12 match',
  'virtual: 2; teamFriendly: 3; almostFull: 2; fullWithWaitlist: 2; needsVolunteers: 2; signUpClosed: 1; blocked: 1',
  'top: 1) OPP-12 Riverside litter pick Sat 2026-03-14 Riverside 10 spaces left urgent; 2) OPP-09 Community garden day Sat 2026-04-11 Riverside 18 spaces left team-friendly urgent; 3) OPP-05 Dog-walking morning Sun 2026-03-15 Riverside 1 space left; 4) OPP-02 Evening food-bank sorting Wed 2026-04-01 Millbrook 3 spaces left; 5) OPP-08 Digital-skills coaching (online) Fri 2026-04-10 Virtual 6 spaces left team-friendly',
  'selected: none',
  'flow: browsing'
].join('\n');

const DISCOVERY_FILTERED = [
  'GiveTime discovery',
  'source: GiveTime fictional demo data; no profile or user location is used',
  'scope: all areas; 2026-04-01..2026-04-30; filters: any, virtual=yes, team=no, focus=recommended',
  'results: 1 shown of 1 match',
  'virtual: 1; teamFriendly: 1; almostFull: 0; fullWithWaitlist: 0; needsVolunteers: 0; signUpClosed: 0; blocked: 0',
  'top: 1) OPP-08 Digital-skills coaching (online) Fri 2026-04-10 Virtual 6 spaces left team-friendly',
  'selected: none',
  'flow: browsing'
].join('\n');

const MY_VOLUNTEERING = [
  'GiveTime my volunteering',
  'year: 2026; section: upcoming',
  'upcoming: 3; next: OPP-06 Homework mentoring (online) Wed 2026-03-11',
  'waitlisted: 1; OPP-04 Reading buddies position 2 of 3',
  'hours verified: 14; pending: 3; needsInformation: 2; rejected: 1',
  'goal: 24 (58% verified)',
  'allowance: 16 total; verifiedUsed 4; pendingReserved 3; availableAfterPending 9',
  'notices: 2 (organiserCancelled 1, rescheduled 1)',
  'flow: viewing'
].join('\n');

const HOURS_REVIEW = [
  'GiveTime hours draft',
  'status: reviewing',
  'activity: HIST-01 Spring beach clean',
  'date: 2026-03-07; hours: 3; timeType: personalTime',
  'validation: ok',
  'allowanceRemaining: 9'
].join('\n');

const HOURS_ERROR = [
  'GiveTime hours draft',
  'status: error',
  'activity: independent Harbour Food Share',
  'date: 2026-03-08; hours: 10; timeType: volunteeringLeave',
  'validation: 1 issue: leaveExceedsAllowance',
  'allowanceRemaining: 9'
].join('\n');

const RECEIPT_SIGN_UP = [
  'GiveTime receipt',
  'id: GT-20260310-1001',
  'action: signUp',
  'subject: OPP-02 Evening food-bank sorting',
  'status: confirmed',
  'at: 2026-03-10 09:00',
  'note: You are signed up. Your place is confirmed.'
].join('\n');

const bytes = (text: string): number => Buffer.byteLength(text, 'utf8');

const PRIVATE = /Alex|Morgan|@|https?:|sharepoint|DBS|medical|safeguard|passport|certificate|evidence/i;

describe('model-context exact summaries', () => {
  it('discovery: exact shape with visible fictional ids, titles, dates, areas, spaces and team/urgent flags', () => {
    const h = makeHarness(D);
    const page = expectOk(h.engine.searchOpportunities({}));
    expect(buildDiscoverySummary({ page, flow: 'browsing' })).toBe(DISCOVERY_BROWSING);
  });

  it('filtered discovery: exact shape states the date range, active filters and only matching opportunities', () => {
    const h = makeHarness(D);
    const page = expectOk(h.engine.searchOpportunities({ dateFrom: '2026-04-01', dateTo: '2026-04-30', virtualOnly: true }));
    expect(buildDiscoverySummary({ page, flow: 'browsing' })).toBe(DISCOVERY_FILTERED);
  });

  it('discovery: states that no profile or user location is used and never names one', () => {
    const h = makeHarness(D);
    const text = buildDiscoverySummary({ page: expectOk(h.engine.searchOpportunities({})), flow: 'browsing' });
    expect(text).toContain('no profile or user location is used');
    expect(text).not.toMatch(/London|Wimbledon/);
  });

  it('waitlist receipt: exact shape with an honest position and no booking claim', () => {
    const h = makeHarness(D);
    const wait = expectOk(h.engine.joinWaitlist({ opportunityId: 'OPP-03', idempotencyKey: nextKey() }));
    expect(buildReceiptSummary(wait.receipt)).toBe(
      [
        'GiveTime receipt',
        'id: GT-20260310-1001',
        'action: joinWaitlist',
        'subject: OPP-03 Weekend meal-pack',
        'status: waitlisted',
        'at: 2026-03-10 09:00',
        "note: Waitlist position 3 of 3. Not a booking; you'll be offered a place if someone cancels."
      ].join('\n')
    );
  });

  it('discovery: a selected opportunity and a review flow are reflected, an empty result is stated', () => {
    const h = makeHarness(D);
    const page = expectOk(h.engine.searchOpportunities({}));
    const review = buildDiscoverySummary({ page, flow: 'review', selected: { id: 'OPP-02', title: 'Evening food-bank sorting' } });
    expect(review).toContain('selected: OPP-02 Evening food-bank sorting');
    expect(review.endsWith('flow: review')).toBe(true);
    const empty = expectOk(h.engine.searchOpportunities({ locationLabel: 'London', virtualOnly: true, cause: 'food' }));
    const text = buildDiscoverySummary({ page: empty, flow: 'browsing' });
    expect(text).toContain('results: 0 shown of 0 match');
    expect(text).toContain('top: none');
    expect(text).not.toMatch(/London/);
  });

  it('my volunteering: exact shape with allowance figures kept separate', () => {
    const h = makeHarness(D);
    const model = expectOk(h.engine.getMyVolunteering({}));
    expect(buildMyVolunteeringSummary({ model, flow: 'viewing' })).toBe(MY_VOLUNTEERING);
  });

  it('hours draft: exact shape for a valid draft and for an invalid one; unchecked is explicit', () => {
    const h = makeHarness(D);
    const ok = { activityId: 'HIST-01', date: '2026-03-07', hours: 3, timeType: 'personalTime' as const };
    const okV = expectOk(h.engine.validateHours(ok));
    expect(
      buildHoursDraftSummary({ draft: ok, status: 'reviewing', subjectTitle: 'Spring beach clean', validation: okV, availableAfterPending: 9 })
    ).toBe(HOURS_REVIEW);
    const bad = { charityId: 'CH-01', date: '2026-03-08', hours: 10, timeType: 'volunteeringLeave' as const };
    const badV = expectOk(h.engine.validateHours(bad));
    expect(
      buildHoursDraftSummary({ draft: bad, status: 'error', subjectTitle: 'Harbour Food Share', validation: badV, availableAfterPending: 9 })
    ).toBe(HOURS_ERROR);
    expect(buildHoursDraftSummary({ draft: {}, status: 'draft', availableAfterPending: 9 })).toContain('validation: not checked');
    expect(buildHoursDraftSummary({ draft: {}, status: 'draft', availableAfterPending: 9 })).toContain('activity: missing');
  });

  it('receipts: exact shape for sign-up, and honest wording for waitlist and pending hours', () => {
    const h = makeHarness(D);
    const signUp = expectOk(h.engine.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: nextKey() }));
    expect(buildReceiptSummary(signUp.receipt)).toBe(RECEIPT_SIGN_UP);
    const wait = expectOk(h.engine.joinWaitlist({ opportunityId: 'OPP-03', idempotencyKey: nextKey() }));
    expect(buildReceiptSummary(wait.receipt)).toContain("note: Waitlist position 3 of 3. Not a booking; you'll be offered a place if someone cancels.");
    const hours = expectOk(
      h.engine.submitHours({ draft: { activityId: 'HIST-01', date: '2026-03-07', hours: 3, timeType: 'personalTime' }, idempotencyKey: nextKey() })
    );
    const text = buildReceiptSummary(hours.receipt);
    expect(text).toContain('status: pendingVerification');
    expect(text).not.toMatch(/verified/i);
  });
});

describe('model-context byte budget (UTF-8)', () => {
  it('uses a 2,048-byte internal budget, well below the 10 KB host limit', () => {
    expect(MODEL_CONTEXT_BUDGET_BYTES).toBe(2048);
    expect(MODEL_CONTEXT_BUDGET_BYTES).toBeLessThan(10240);
  });

  it('utf8ByteLength matches Buffer.byteLength for ASCII, accents, CJK, emoji and lone surrogates', () => {
    ['', 'plain', 'caf\u00e9 \u00fcber', '\u30dc\u30e9\u30f3\u30c6\u30a3\u30a2', 'party \ud83c\udf89', 'mix \u00e9\u4e2d\ud83c\udf89!'].forEach((s) => {
      expect(utf8ByteLength(s)).toBe(bytes(s));
    });
    expect(utf8ByteLength('a\ud83cb')).toBe(bytes('a\ufffdb'));
  });

  it('truncateText never splits a surrogate pair and ends with an ellipsis', () => {
    const out = truncateText('\ud83c\udf89'.repeat(10), 5);
    expect(Array.from(out)).toHaveLength(5);
    expect(out.endsWith('...')).toBe(true);
    expect(out).not.toMatch(/[\ud800-\udbff](?![\udc00-\udfff])/);
    expect(truncateText('short', 60)).toBe('short');
  });

  it('stays within budget and valid UTF-8 for worst-case, multi-byte titles in every shape', () => {
    const h = makeHarness(D);
    const page = expectOk(h.engine.searchOpportunities({}));
    const wide = '\ud83c\udf89\u4e2d\u00e9'.repeat(40);
    const noisy = { ...page, items: page.items.map((v) => ({ ...v, title: wide })) };
    const model = expectOk(h.engine.getMyVolunteering({}));
    const noisyModel = {
      ...model,
      upcoming: model.upcoming.map((c) => ({ ...c, title: wide })),
      waitlist: model.waitlist.map((c) => ({ ...c, title: wide }))
    };
    const receipt: Receipt = {
      id: 'GT-20260310-1001', action: 'signUp', subjectId: 'OPP-02', subjectTitle: wide, status: 'confirmed', at: '2026-03-10 09:00', note: wide
    };
    const outputs = [
      buildDiscoverySummary({ page: noisy, flow: 'review', selected: { id: 'OPP-02', title: wide } }),
      buildMyVolunteeringSummary({ model: noisyModel, flow: 'viewing' }),
      buildHoursDraftSummary({ draft: { activityId: 'HIST-01', date: '2026-03-07', hours: 3, timeType: 'personalTime' }, status: 'draft', subjectTitle: wide, availableAfterPending: 9 }),
      buildReceiptSummary(receipt)
    ];
    outputs.forEach((text) => {
      expect(bytes(text)).toBeLessThanOrEqual(MODEL_CONTEXT_BUDGET_BYTES);
      expect(utf8ByteLength(text)).toBe(bytes(text));
      expect(Buffer.from(text, 'utf8').toString('utf8')).toBe(text);
      expect(text).not.toContain('\ufffd');
    });
  });

  it('degrades by dropping detail and marks the truncation, never exceeding a small budget', () => {
    const h = makeHarness(D);
    const page = expectOk(h.engine.searchOpportunities({}));
    [600, 450, 380, 300, 200, 120].forEach((budget) => {
      const text = buildDiscoverySummary({ page, flow: 'browsing' }, budget);
      expect(bytes(text)).toBeLessThanOrEqual(budget);
      if (text !== DISCOVERY_BROWSING) expect(text.endsWith(TRUNCATION_MARKER)).toBe(true);
    });
    expect(buildDiscoverySummary({ page, flow: 'browsing' }, 520)).toContain('top: 1)');
    expect(buildDiscoverySummary({ page, flow: 'browsing' }, 600)).toContain('flow: browsing');
  });
});

describe('model-context workflow states', () => {
  const NAMES = /Alex|Morgan|@|https?:|sharepoint/i;
  const SENSITIVE = /DBS|background|medical|safeguard|passport|certificate|evidence|verifier|Please say|attendance record|meeting point|payroll|payslip|salary|payment|invoice|iban|user notes|private note/i;
  const lines = (text: string): string[] => text.split('\n');
  const guard = (text: string): void => {
    expect(text).not.toMatch(NAMES);
    expect(text).not.toMatch(SENSITIVE);
    expect(bytes(text)).toBeLessThanOrEqual(MODEL_CONTEXT_BUDGET_BYTES);
    expect(utf8ByteLength(text)).toBe(bytes(text));
    expect(text).not.toContain('\ufffd');
  };
  const receiptText = (id: string, action: string, subject: string, status: string, note: string): string =>
    ['GiveTime receipt', 'id: ' + id, 'action: ' + action, 'subject: ' + subject, 'status: ' + status, 'at: 2026-03-10 09:00', 'note: ' + note].join('\n');
  const charityOf = (h: Harness): { id: string; name: string } => expectOk(h.engine.getMyVolunteering({})).charityChoices[0];

  it('log draft, log review, pending receipt and corrected receipt have exact shapes and no verifier notes', () => {
    const h = makeHarness(D);
    const c = charityOf(h);
    const draft = { charityId: c.id, date: '2026-03-09', hours: 2, timeType: 'personalTime' as const };
    const validation = expectOk(h.engine.validateHours(draft));
    expect(validation.ok).toBe(true);
    const body = (status: string): string =>
      [
        'GiveTime hours draft',
        'status: ' + status,
        'activity: independent ' + c.name,
        'date: 2026-03-09; hours: 2; timeType: personalTime',
        'validation: ok',
        'allowanceRemaining: 9'
      ].join('\n');
    const input = { draft, subjectTitle: c.name, validation, availableAfterPending: 9 };
    expect(buildHoursDraftSummary({ ...input, status: 'draft' })).toBe(body('draft'));
    expect(buildHoursDraftSummary({ ...input, status: 'reviewing' })).toBe(body('reviewing'));

    const pending = expectOk(h.engine.submitHours({ draft, idempotencyKey: nextKey() }));
    const pendingText = buildReceiptSummary(pending.receipt);
    expect(pendingText).toBe(
      receiptText('GT-20260310-1001', 'submitHours', pending.receipt.subjectId + ' ' + c.name, 'pendingVerification', 'Pending review. Not counted in your impact until a coordinator reviews it.')
    );
    expect(pendingText).not.toMatch(/verified/i);

    const h2 = makeHarness(D);
    const fixed = expectOk(
      h2.engine.submitHours({ draft: { correctsLogId: 'LOG-07', charityId: 'CH-01', date: '2026-03-05', hours: 2, timeType: 'personalTime' }, idempotencyKey: nextKey() })
    );
    const fixedText = buildReceiptSummary(fixed.receipt);
    const ch01 = expectOk(h2.engine.getMyVolunteering({})).charityChoices.filter((x) => x.id === 'CH-01')[0].name;
    expect(lines(fixedText).slice(0, 4)).toEqual(['GiveTime receipt', 'id: GT-20260310-1001', 'action: submitHours', 'subject: ' + fixed.receipt.subjectId + ' ' + ch01]);
    expect(lines(fixedText)[4]).toBe('status: pendingVerification');
    expect(fixedText).not.toMatch(/superseded|LOG-07/);
    [body('draft'), body('reviewing'), pendingText, fixedText].forEach(guard);
  });

  it('log draft summaries report validation issues by code only, never the free-text message', () => {
    const h = makeHarness(D);
    const c = charityOf(h);
    const cases = [
      { draft: { charityId: c.id, date: '2026-03-09', hours: 17, timeType: 'personalTime' as const }, code: 'hoursOutOfRange' },
      { draft: { charityId: c.id, date: '2026-03-09', hours: 0.3, timeType: 'personalTime' as const }, code: 'hoursNotHalfStep' },
      { draft: { charityId: c.id, date: '2026-03-11', hours: 2, timeType: 'personalTime' as const }, code: 'dateFuture' },
      { draft: { charityId: c.id, date: '2026-03-09', hours: 10, timeType: 'volunteeringLeave' as const }, code: 'leaveExceedsAllowance' },
      { draft: { charityId: 'CH-05', date: '2026-02-18', hours: 2, timeType: 'personalTime' as const }, code: 'duplicate' }
    ];
    cases.forEach((k) => {
      const validation = expectOk(h.engine.validateHours(k.draft));
      const text = buildHoursDraftSummary({ draft: k.draft, status: 'error', subjectTitle: c.name, validation, availableAfterPending: 9 });
      expect(lines(text)[4]).toContain(k.code === 'hoursNotHalfStep' ? 'hoursOutOfRange' : k.code);
      expect(text).not.toContain(validation.issues[0].message);
      guard(text);
    });
  });

  it('sign-up and waitlist review summaries name only the selected visible opportunity and the flow', () => {
    const h = makeHarness(D);
    const page = expectOk(h.engine.searchOpportunities({}));
    [
      { id: 'OPP-09', title: 'Community garden day' },
      { id: 'OPP-03', title: 'Weekend meal-pack' }
    ].forEach((selected) => {
      const text = buildDiscoverySummary({ page, flow: 'review', selected });
      const l = lines(text);
      expect(l).toHaveLength(8);
      expect(l[6]).toBe('selected: ' + selected.id + ' ' + selected.title);
      expect(l[7]).toBe('flow: review');
      expect(text.match(/OPP-\d+/g)).toHaveLength(6);
      guard(text);
    });
  });

  it('sign-up and waitlist receipts have exact shapes', () => {
    const h = makeHarness(D);
    const signUp = expectOk(h.engine.confirmSignUp({ opportunityId: 'OPP-09', idempotencyKey: nextKey() }));
    expect(buildReceiptSummary(signUp.receipt)).toBe(
      receiptText('GT-20260310-1001', 'signUp', 'OPP-09 Community garden day', 'confirmed', 'You are signed up. Your place is confirmed.')
    );
    const wait = expectOk(h.engine.joinWaitlist({ opportunityId: 'OPP-03', idempotencyKey: nextKey() }));
    expect(buildReceiptSummary(wait.receipt)).toBe(
      receiptText('GT-20260310-1002', 'joinWaitlist', 'OPP-03 Weekend meal-pack', wait.receipt.status, "Waitlist position 3 of 3. Not a booking; you'll be offered a place if someone cancels.")
    );
    expect(wait.receipt.status).not.toBe('confirmed');
    const left = expectOk(h.engine.leaveWaitlist({ opportunityId: 'OPP-04', idempotencyKey: nextKey() }));
    expect(buildReceiptSummary(left.receipt)).toBe(
      receiptText('GT-20260310-1003', 'leaveWaitlist', 'OPP-04 Reading buddies', left.receipt.status, "You've left the waitlist. Nothing else changed.")
    );
    [signUp, wait, left].forEach((r) => guard(buildReceiptSummary(r.receipt)));
  });

  it('cancellation, late-cancellation and organiser acknowledgement receipts have exact shapes', () => {
    const h = makeHarness(D);
    const late = expectOk(h.engine.cancelCommitment({ activityId: 'OPP-06', idempotencyKey: nextKey() }));
    const lateText = buildReceiptSummary(late.receipt);
    expect(lines(lateText).slice(0, 3)).toEqual(['GiveTime receipt', 'id: GT-20260310-1001', 'action: cancel']);
    expect(lines(lateText)[3]).toMatch(/^subject: OPP-06 Homework mentoring/);
    expect(lines(lateText)[6]).toBe('note: Recorded as a late cancellation.');
    const normal = expectOk(h.engine.cancelCommitment({ activityId: 'OPP-01', idempotencyKey: nextKey() }));
    const normalText = buildReceiptSummary(normal.receipt);
    expect(lines(normalText)[6]).toBe('note: Your place has been released.');
    expect(lines(normalText)[3]).toMatch(/^subject: OPP-01 /);

    const notices = expectOk(h.engine.getMyVolunteering({})).notices;
    expect(notices.length).toBeGreaterThan(0);
    const notice = notices.filter((n) => !n.acknowledged)[0];
    expect(notice).toBeDefined();
    const ack = expectOk(h.engine.acknowledgeNotice({ noticeId: notice.id, idempotencyKey: nextKey() }));
    const ackText = buildReceiptSummary(ack.receipt);
    expect(lines(ackText)[2]).toBe('action: acknowledge');
    expect(lines(ackText)[3]).toBe('subject: ' + notice.activityId + ' ' + notice.title);
    expect(lines(ackText)[6]).toBe(
      notice.kind === 'organiserCancelled' ? 'note: You have acknowledged the organiser cancellation.' : 'note: You have kept your place at the new time.'
    );
    [lateText, normalText, ackText].forEach(guard);
  });

  it('my-volunteering review and result flows stay in shape and budget', () => {
    const h = makeHarness(D);
    const before = expectOk(h.engine.getMyVolunteering({}));
    expectOk(h.engine.cancelCommitment({ activityId: 'OPP-01', idempotencyKey: nextKey() }));
    const after = expectOk(h.engine.getMyVolunteering({}));
    const review = buildMyVolunteeringSummary({ model: before, flow: 'reviewCancel' });
    const done = buildMyVolunteeringSummary({ model: after, flow: 'cancelled' });
    expect(lines(review).slice(-1)).toEqual(['flow: reviewCancel']);
    expect(lines(done).slice(-1)).toEqual(['flow: cancelled']);
    expect(lines(review)[2]).toContain('upcoming: 3');
    expect(lines(done)[2]).toContain('upcoming: 2');
    [review, done].forEach(guard);
  });

  it('stays within budget and valid UTF-8 with wide multi-byte titles in every new state', () => {
    const wide = '\ud83c\udf89\u4e2d\u00e9'.repeat(40);
    const h = makeHarness(D);
    const draft = { charityId: 'CH-01', date: '2026-03-09', hours: 2, timeType: 'personalTime' as const };
    const validation = expectOk(h.engine.validateHours(draft));
    const outputs = [
      buildHoursDraftSummary({ draft, status: 'reviewing', subjectTitle: wide, validation, availableAfterPending: 9 }),
      buildReceiptSummary({ id: 'GT-20260310-1001', action: 'submitHours', subjectId: 'LOG-10', subjectTitle: wide, status: 'pendingVerification', at: '2026-03-10 09:00', note: wide }),
      buildReceiptSummary({ id: 'GT-20260310-1002', action: 'cancel', subjectId: 'OPP-06', subjectTitle: wide, status: 'cancelled', at: '2026-03-10 09:00', note: wide }),
      buildReceiptSummary({ id: 'GT-20260310-1003', action: 'acknowledge', subjectId: 'HIST-02', subjectTitle: wide, status: 'acknowledged', at: '2026-03-10 09:00', note: wide })
    ];
    outputs.forEach((text) => {
      expect(bytes(text)).toBeLessThanOrEqual(MODEL_CONTEXT_BUDGET_BYTES);
      expect(utf8ByteLength(text)).toBe(bytes(text));
      expect(Buffer.from(text, 'utf8').toString('utf8')).toBe(text);
      expect(text).not.toContain('\ufffd');
    });
  });
});

describe('model-context privacy', () => {
  const states = (h: Harness): string[] => {
    const out: string[] = [];
    const page = expectOk(h.engine.searchOpportunities({ locationLabel: 'near me' }));
    out.push(buildDiscoverySummary({ page, flow: 'browsing' }));
    const blocked = expectOk(h.engine.searchOpportunities({ area: 'Hillcrest' }));
    out.push(buildDiscoverySummary({ page: blocked, flow: 'browsing', selected: { id: 'OPP-07', title: 'Youth mentoring drop-in' } }));
    out.push(buildMyVolunteeringSummary({ model: expectOk(h.engine.getMyVolunteering({})), flow: 'viewing' }));
    const bad = { charityId: 'CH-01', date: '2026-03-08', hours: 10, timeType: 'volunteeringLeave' as const };
    out.push(buildHoursDraftSummary({ draft: bad, status: 'error', subjectTitle: 'Harbour Food Share', validation: expectOk(h.engine.validateHours(bad)), availableAfterPending: 9 }));
    // OPP-02 can fall on the evening after "today" and overlap the virtual commitment, which only warns.
    out.push(
      buildReceiptSummary(
        expectOk(h.engine.confirmSignUp({ opportunityId: 'OPP-02', idempotencyKey: nextKey(), acknowledgeOverlapWarning: true })).receipt
      )
    );
    return out;
  };

  it('never contains the profile name, contact data, links, evidence or eligibility reasons, on many dates', () => {
    const dates: DateOnly[] = ['2026-01-02', '2026-03-10', '2026-12-17', '2028-02-29', '2027-07-04'];
    dates.forEach((date) => {
      states(makeHarness(date)).forEach((text) => {
        expect(text).not.toMatch(PRIVATE);
        expect(text).not.toMatch(/background/i);
      });
    });
  });

  it('does not echo a user-typed location or filter text', () => {
    const h = makeHarness(D);
    const page = expectOk(h.engine.searchOpportunities({ locationLabel: 'my house at 12 Privet Drive' }));
    const text = buildDiscoverySummary({ page, flow: 'browsing' });
    expect(text).not.toMatch(/Privet|house/);
  });

  it('only contains opportunity ids and titles for at most five visible fictional opportunities', () => {
    const h = makeHarness(D);
    const page = expectOk(h.engine.searchOpportunities({}));
    const text = buildDiscoverySummary({ page, flow: 'browsing' });
    expect(text.match(/OPP-\d+/g)).toHaveLength(5);
  });
});
