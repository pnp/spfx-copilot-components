import { Clock } from './clock';
import { DateOnly, formatTimestamp, localDateOf } from './dates';
import { buildMyVolunteering, isMyFocus, MyVolunteeringRequest } from './myVolunteering';
import { OverlayStore } from './overlay';
import { searchOpportunities, SearchRequest, validateDateRange } from './query';
import { buildSeed } from './seed';
import { evaluateCancel, evaluateSignUp, findOverlaps, userNotices } from './signUp';
import { buildLogViews, validateHours } from './hours';
import {
  AcknowledgeNoticeRequest,
  CancelRequest,
  failure,
  HoursReceipt,
  IGiveTimeEngine,
  IGiveTimeService,
  ServiceFailure,
  ServiceResult,
  SignUpReceipt,
  SignUpRequest,
  SubmitHoursRequest,
  success,
  WaitlistRequest,
  WriteReceipt
} from './IGiveTimeService';
import {
  AREAS,
  AreaName,
  CancelCheck,
  CAUSES,
  Cause,
  DemoState,
  DemoStatus,
  FOCUS_FILTERS,
  HoursDraft,
  HoursValidation,
  MyVolunteeringModel,
  OpportunityPage,
  OpportunityView,
  Receipt,
  ReceiptAction,
  ReceiptStatus,
  Seed,
  SignUpCheck
} from './types';
import { World, buildOpportunityView, getActivity, getOpportunity, makeWorld, waitlistTotal, getCommitment } from './world';

const KEY_PATTERN = /^[A-Za-z0-9._:-]{1,64}$/;
const MAX_ID_LENGTH = 48;
const MAX_RECEIPTS = 200;

export const DEMO_BANNER = 'Demo data \u2014 fictional charities and opportunities. Nothing here is real.';

interface ReceiptSpec {
  action: ReceiptAction;
  subjectId: string;
  subjectTitle: string;
  status: ReceiptStatus;
  note: string;
}

type Decision = ServiceFailure | { spec: ReceiptSpec; apply: () => void };

const isFailure = (d: Decision): d is ServiceFailure => (d as ServiceFailure).ok === false;

const isId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= MAX_ID_LENGTH;

const pad2 = (n: number): string => (n < 10 ? '0' + n : String(n));

const signUpReceipt = (w: World, receipt: Receipt, replayed: boolean): SignUpReceipt => {
  const opp = getOpportunity(w, receipt.subjectId);
  if (!opp) throw new Error('Opportunity for receipt not found');
  return { receipt, replayed, opportunity: buildOpportunityView(w, opp) };
};

/** Synchronous rules engine over the deterministic seed. Every method returns a result; none throws. */
export class MockGiveTimeEngine implements IGiveTimeEngine {
  protected readonly store: OverlayStore;
  protected readonly clock: Clock;
  private seedCache: Seed | undefined;

  public constructor(store: OverlayStore, clock: Clock) {
    this.store = store;
    this.clock = clock;
  }

  protected seedFor(today: DateOnly): Seed {
    if (!this.seedCache || this.seedCache.seedDate !== today) this.seedCache = buildSeed(today);
    return this.seedCache;
  }

  private begin(): { state: DemoState; w: World } {
    const today = localDateOf(this.clock.now());
    const seed = this.seedFor(today);
    const state = this.store.read(today);
    return { state, w: makeWorld(seed, state, this.clock) };
  }

  private guard<T>(fn: () => ServiceResult<T>): ServiceResult<T> {
    try {
      return fn();
    } catch {
      return failure('serviceError', 'The demo service hit an unexpected error. Your request was not completed.', true);
    }
  }

  // ----- Reads -----

  public getDemoStatus(): ServiceResult<DemoStatus> {
    return this.guard(() => {
      const { state } = this.begin();
      const persistence = this.store.persistence;
      return success({
        banner: DEMO_BANNER,
        persistence,
        notices: this.store.getNotices(),
        changeCount: state.receipts.length
      });
    });
  }

  public searchOpportunities(request: SearchRequest): ServiceResult<OpportunityPage> {
    return this.guard(() => {
      if (typeof request !== 'object' || request === undefined || request === null) {
        return failure('invalidRequest', 'The search request was not valid.');
      }
      const rangeError = validateDateRange(request.dateFrom, request.dateTo);
      if (rangeError) return failure('invalidRequest', rangeError);
      if (request.area !== undefined && AREAS.indexOf(request.area) < 0) {
        return failure('invalidRequest', 'area must be one of: ' + AREAS.join(', ') + '.');
      }
      if (request.cause !== undefined && CAUSES.indexOf(request.cause as Cause) < 0) {
        return failure('invalidRequest', 'cause must be one of: ' + CAUSES.join(', ') + '.');
      }
      if (request.focus !== undefined && FOCUS_FILTERS.indexOf(request.focus) < 0) {
        return failure('invalidRequest', 'focus must be one of: ' + FOCUS_FILTERS.join(', ') + '.');
      }
      if (request.locationLabel !== undefined && typeof request.locationLabel !== 'string') {
        return failure('invalidRequest', 'locationLabel must be text.');
      }
      if (request.area && request.locationLabel) {
        const label = request.locationLabel.trim().toLowerCase();
        if (label !== '' && AREAS.some((a) => a.toLowerCase() === label && a !== (request.area as AreaName))) {
          return failure('invalidRequest', 'area and locationLabel name different areas; use only one.');
        }
      }
      const { w } = this.begin();
      return success(searchOpportunities(w, request));
    });
  }

  public getOpportunity(id: string): ServiceResult<OpportunityView> {
    return this.guard(() => {
      if (!isId(id)) return failure('invalidRequest', 'An opportunity id is required.');
      const { w } = this.begin();
      const opp = getOpportunity(w, id);
      return opp ? success(buildOpportunityView(w, opp)) : failure('notFound', 'That opportunity could not be found.');
    });
  }

  public checkSignUp(opportunityId: string): ServiceResult<SignUpCheck> {
    return this.guard(() => {
      if (!isId(opportunityId)) return failure('invalidRequest', 'An opportunity id is required.');
      const { w } = this.begin();
      const opp = getOpportunity(w, opportunityId);
      return opp ? success(evaluateSignUp(w, opp)) : failure('notFound', 'That opportunity could not be found.');
    });
  }

  public checkCancel(activityId: string): ServiceResult<CancelCheck> {
    return this.guard(() => {
      if (!isId(activityId)) return failure('invalidRequest', 'An activity id is required.');
      const { w } = this.begin();
      return getActivity(w, activityId)
        ? success(evaluateCancel(w, activityId))
        : failure('notFound', 'That activity could not be found.');
    });
  }

  public getMyVolunteering(request: MyVolunteeringRequest): ServiceResult<MyVolunteeringModel> {
    return this.guard(() => {
      const req = request || {};
      const { w } = this.begin();
      const currentYear = Number(w.today.slice(0, 4));
      if (req.year !== undefined && req.year !== currentYear && req.year !== currentYear - 1) {
        return failure('invalidRequest', 'Only ' + currentYear + ' and ' + (currentYear - 1) + ' are available.');
      }
      if (req.focus !== undefined && !isMyFocus(req.focus)) {
        return failure('invalidRequest', 'focus must be one of: upcoming, waitlist, hours, impact, pending.');
      }
      return success(buildMyVolunteering(w, req));
    });
  }

  public validateHours(draft: HoursDraft): ServiceResult<HoursValidation> {
    return this.guard(() => {
      if (typeof draft !== 'object' || draft === undefined || draft === null) {
        return failure('invalidRequest', 'The hours entry was not valid.');
      }
      const { w } = this.begin();
      return success(validateHours(w, draft));
    });
  }

  // ----- Writes -----

  private issueReceipt(state: DemoState, w: World, spec: ReceiptSpec): Receipt {
    const receipt: Receipt = {
      id: 'GT-' + w.today.replace(/-/g, '') + '-' + state.receiptSeq,
      action: spec.action,
      subjectId: spec.subjectId,
      subjectTitle: spec.subjectTitle,
      status: spec.status,
      at: formatTimestamp(w.now),
      note: spec.note
    };
    state.receiptSeq += 1;
    state.receipts.push(receipt);
    if (state.receipts.length > MAX_RECEIPTS) state.receipts.shift();
    return receipt;
  }

  /**
   * One shape for every write: validate the key, replay a repeated key, decide, apply, receipt, commit.
   * A failure returns before anything is changed or stored.
   */
  private execute<T extends WriteReceipt>(
    key: unknown,
    fingerprint: string,
    decide: (w: World, state: DemoState) => Decision,
    build: (w: World, receipt: Receipt, replayed: boolean) => T
  ): ServiceResult<T> {
    return this.guard(() => {
      if (typeof key !== 'string' || !KEY_PATTERN.test(key)) {
        return failure('invalidRequest', 'A request id (idempotencyKey) of 1-64 letters, digits or . _ : - is required.');
      }
      const { state, w } = this.begin();
      const existing = state.idempotency[key];
      if (existing) {
        if (existing.fingerprint !== fingerprint) {
          return failure('invalidRequest', 'This request id was already used for a different action.');
        }
        return success(build(w, existing.receipt, true));
      }
      const decision = decide(w, state);
      if (isFailure(decision)) return decision;
      decision.apply();
      const receipt = this.issueReceipt(state, w, decision.spec);
      state.idempotency[key] = { fingerprint, receipt };
      this.store.commit(state);
      return success(build(makeWorld(w.seed, state, this.clock), receipt, false));
    });
  }

  private blockedFailure(check: SignUpCheck): ServiceFailure {
    const first = check.blockers[0];
    return failure('blocked', first ? first.message : 'This request is not allowed.', false, { check });
  }

  public confirmSignUp(request: SignUpRequest): ServiceResult<SignUpReceipt> {
    const req = request || ({} as SignUpRequest);
    if (!isId(req.opportunityId)) return failure('invalidRequest', 'An opportunity id is required.');
    const id = req.opportunityId;
    const acknowledged = req.acknowledgeOverlapWarning === true;
    return this.execute<SignUpReceipt>(
      req.idempotencyKey,
      'signUp:' + id + ':' + (acknowledged ? 'ack' : 'noack'),
      (w, state) => {
        const opp = getOpportunity(w, id);
        if (!opp) return failure('notFound', 'That opportunity could not be found.');
        const check = evaluateSignUp(w, opp);
        if (check.action === 'blocked') {
          if (check.blockers.some((b) => b.code === 'full')) {
            return failure('capacityLost', 'This activity is full, so you were not signed up. It has no waitlist.', false, { check });
          }
          return this.blockedFailure(check);
        }
        if (check.action === 'joinWaitlist') {
          return failure(
            'capacityLost',
            'This activity is full, so you were not signed up. You can join the waitlist instead.',
            false,
            { check }
          );
        }
        if (check.requiresAcknowledgement && !acknowledged) {
          return failure('acknowledgementRequired', check.warnings[0].message, false, { check });
        }
        return {
          spec: {
            action: 'signUp',
            subjectId: opp.id,
            subjectTitle: opp.title,
            status: 'confirmed',
            note: 'You are signed up. Your place is confirmed.'
          },
          apply: () => {
            state.commitments[opp.id] = { activityId: opp.id, status: 'confirmed' };
          }
        };
      },
      (w, receipt, replayed) => signUpReceipt(w, receipt, replayed)
    );
  }

  public joinWaitlist(request: WaitlistRequest): ServiceResult<SignUpReceipt> {
    const req = request || ({} as WaitlistRequest);
    if (!isId(req.opportunityId)) return failure('invalidRequest', 'An opportunity id is required.');
    const id = req.opportunityId;
    return this.execute<SignUpReceipt>(
      req.idempotencyKey,
      'joinWaitlist:' + id,
      (w, state) => {
        const opp = getOpportunity(w, id);
        if (!opp) return failure('notFound', 'That opportunity could not be found.');
        const check = evaluateSignUp(w, opp);
        if (check.action === 'blocked') return this.blockedFailure(check);
        if (check.action === 'signUp') {
          return failure('capacityAvailable', 'Places are available now, so there is no waitlist to join. Sign up instead.', false, { check });
        }
        const position = waitlistTotal(w, opp) + 1;
        return {
          spec: {
            action: 'joinWaitlist',
            subjectId: opp.id,
            subjectTitle: opp.title,
            status: 'waitlisted',
            note: 'Waitlist position ' + position + ' of ' + position + ". Not a booking; you'll be offered a place if someone cancels."
          },
          apply: () => {
            state.commitments[opp.id] = { activityId: opp.id, status: 'waitlisted', waitlistRank: position };
          }
        };
      },
      (w, receipt, replayed) => signUpReceipt(w, receipt, replayed)
    );
  }

  public leaveWaitlist(request: WaitlistRequest): ServiceResult<SignUpReceipt> {
    const req = request || ({} as WaitlistRequest);
    if (!isId(req.opportunityId)) return failure('invalidRequest', 'An opportunity id is required.');
    const id = req.opportunityId;
    return this.execute<SignUpReceipt>(
      req.idempotencyKey,
      'leaveWaitlist:' + id,
      (w, state) => {
        const opp = getOpportunity(w, id);
        if (!opp) return failure('notFound', 'That opportunity could not be found.');
        const commitment = getCommitment(w, id);
        if (!commitment || commitment.status !== 'waitlisted') {
          return failure('blocked', "You're not on the waitlist for this activity.");
        }
        return {
          spec: {
            action: 'leaveWaitlist',
            subjectId: opp.id,
            subjectTitle: opp.title,
            status: 'left',
            note: "You've left the waitlist. Nothing else changed."
          },
          apply: () => {
            state.commitments[opp.id] = { activityId: opp.id, status: 'left' };
          }
        };
      },
      (w, receipt, replayed) => signUpReceipt(w, receipt, replayed)
    );
  }

  public cancelCommitment(request: CancelRequest): ServiceResult<WriteReceipt> {
    const req = request || ({} as CancelRequest);
    if (!isId(req.activityId)) return failure('invalidRequest', 'An activity id is required.');
    const id = req.activityId;
    return this.execute<WriteReceipt>(
      req.idempotencyKey,
      'cancel:' + id,
      (w, state) => {
        const activity = getActivity(w, id);
        if (!activity) return failure('notFound', 'That activity could not be found.');
        const check = evaluateCancel(w, id);
        if (!check.allowed) {
          return failure('blocked', check.reason || 'This commitment cannot be cancelled.', false, { cancelCheck: check });
        }
        return {
          spec: {
            action: 'cancel',
            subjectId: id,
            subjectTitle: activity.title,
            status: 'cancelled',
            note: check.late ? 'Recorded as a late cancellation.' : 'Your place has been released.'
          },
          apply: () => {
            state.commitments[id] = { activityId: id, status: 'cancelled', lateCancellation: check.late };
          }
        };
      },
      (_w, receipt, replayed) => ({ receipt, replayed })
    );
  }

  public submitHours(request: SubmitHoursRequest): ServiceResult<HoursReceipt> {
    const req = request || ({} as SubmitHoursRequest);
    if (typeof req.draft !== 'object' || req.draft === undefined || req.draft === null) {
      return failure('invalidRequest', 'The hours entry was not valid.');
    }
    const draft = req.draft;
    return this.execute<HoursReceipt>(
      req.idempotencyKey,
      'hours:' + JSON.stringify([draft.activityId, draft.charityId, draft.date, draft.hours, draft.timeType, draft.correctsLogId]),
      (w, state) => {
        const validation = validateHours(w, draft);
        if (!validation.ok) {
          return failure('hoursInvalid', validation.issues[0].message, false, { hoursValidation: validation });
        }
        const logId = 'LOG-' + pad2(w.seed.logs.length + state.addedLogs.length + 1);
        const charityId = draft.activityId ? (getActivity(w, draft.activityId) as { charityId: string }).charityId : (draft.charityId as string);
        return {
          spec: {
            action: 'submitHours',
            subjectId: logId,
            subjectTitle: validation.activityTitle || validation.charityName || 'Independent volunteering',
            status: 'pendingVerification',
            note: 'Pending review. Not counted in your impact until a coordinator reviews it.'
          },
          apply: () => {
            const log = {
              id: logId,
              charityId,
              date: draft.date as string,
              hours: draft.hours as number,
              timeType: draft.timeType as 'volunteeringLeave' | 'personalTime',
              status: 'pendingVerification' as const
            } as DemoState['addedLogs'][number];
            if (draft.activityId) log.activityId = draft.activityId;
            if (draft.correctsLogId) {
              log.correctionOfId = draft.correctsLogId;
              state.logStatusOverrides[draft.correctsLogId] = 'superseded';
            }
            state.addedLogs.push(log);
          }
        };
      },
      (w, receipt, replayed) => {
        const view = ((): HoursReceipt['log'] => {
          const years = [Number(w.today.slice(0, 4)), Number(w.today.slice(0, 4)) - 1];
          for (const year of years) {
            const found = buildLogViews(w, year).find((l) => l.id === receipt.subjectId);
            if (found) return found;
          }
          throw new Error('Submitted log not found');
        })();
        return { receipt, replayed, log: view };
      }
    );
  }

  public acknowledgeNotice(request: AcknowledgeNoticeRequest): ServiceResult<WriteReceipt> {
    const req = request || ({} as AcknowledgeNoticeRequest);
    if (!isId(req.noticeId)) return failure('invalidRequest', 'A notice id is required.');
    const id = req.noticeId;
    const acknowledged = req.acknowledgeOverlapWarning === true;
    return this.execute<WriteReceipt>(
      req.idempotencyKey,
      'ack:' + id + ':' + (acknowledged ? 'ack' : 'noack'),
      (w, state) => {
        const notice = userNotices(w).find((n) => n.id === id);
        if (!notice) return failure('notFound', 'That notice could not be found.');
        if (notice.acknowledged) return failure('blocked', 'You have already acknowledged this notice.');
        if (notice.kind === 'rescheduled') {
          const opp = getOpportunity(w, notice.activityId);
          if (opp) {
            const overlaps = findOverlaps(w, opp);
            if (overlaps.hard) {
              return failure('blocked', overlaps.hard.message, false);
            }
            if (overlaps.warnings.length > 0 && !acknowledged) {
              return failure('acknowledgementRequired', overlaps.warnings[0].message);
            }
          }
        }
        return {
          spec: {
            action: 'acknowledge',
            subjectId: notice.activityId,
            subjectTitle: notice.title,
            status: 'acknowledged',
            note:
              notice.kind === 'rescheduled'
                ? 'You have kept your place at the new time.'
                : 'You have acknowledged the organiser cancellation.'
          },
          apply: () => {
            state.acknowledgedNotices.push(notice.id);
          }
        };
      },
      (_w, receipt, replayed) => ({ receipt, replayed })
    );
  }

  public resetDemo(): ServiceResult<{ cleared: number }> {
    return this.guard(() => {
      const today = localDateOf(this.clock.now());
      return success({ cleared: this.store.reset(today) });
    });
  }
}

/** Promise-based service over the synchronous engine, matching the live-service contract. */
export class MockGiveTimeService implements IGiveTimeService {
  protected readonly engine: IGiveTimeEngine;

  public constructor(engine: IGiveTimeEngine) {
    this.engine = engine;
  }

  public getDemoStatus(): ReturnType<IGiveTimeService['getDemoStatus']> {
    return Promise.resolve(this.engine.getDemoStatus());
  }
  public searchOpportunities(request: SearchRequest): ReturnType<IGiveTimeService['searchOpportunities']> {
    return Promise.resolve(this.engine.searchOpportunities(request));
  }
  public getOpportunity(id: string): ReturnType<IGiveTimeService['getOpportunity']> {
    return Promise.resolve(this.engine.getOpportunity(id));
  }
  public checkSignUp(opportunityId: string): ReturnType<IGiveTimeService['checkSignUp']> {
    return Promise.resolve(this.engine.checkSignUp(opportunityId));
  }
  public confirmSignUp(request: SignUpRequest): ReturnType<IGiveTimeService['confirmSignUp']> {
    return Promise.resolve(this.engine.confirmSignUp(request));
  }
  public joinWaitlist(request: WaitlistRequest): ReturnType<IGiveTimeService['joinWaitlist']> {
    return Promise.resolve(this.engine.joinWaitlist(request));
  }
  public leaveWaitlist(request: WaitlistRequest): ReturnType<IGiveTimeService['leaveWaitlist']> {
    return Promise.resolve(this.engine.leaveWaitlist(request));
  }
  public checkCancel(activityId: string): ReturnType<IGiveTimeService['checkCancel']> {
    return Promise.resolve(this.engine.checkCancel(activityId));
  }
  public cancelCommitment(request: CancelRequest): ReturnType<IGiveTimeService['cancelCommitment']> {
    return Promise.resolve(this.engine.cancelCommitment(request));
  }
  public getMyVolunteering(request: MyVolunteeringRequest): ReturnType<IGiveTimeService['getMyVolunteering']> {
    return Promise.resolve(this.engine.getMyVolunteering(request));
  }
  public validateHours(draft: HoursDraft): ReturnType<IGiveTimeService['validateHours']> {
    return Promise.resolve(this.engine.validateHours(draft));
  }
  public submitHours(request: SubmitHoursRequest): ReturnType<IGiveTimeService['submitHours']> {
    return Promise.resolve(this.engine.submitHours(request));
  }
  public acknowledgeNotice(request: AcknowledgeNoticeRequest): ReturnType<IGiveTimeService['acknowledgeNotice']> {
    return Promise.resolve(this.engine.acknowledgeNotice(request));
  }
  public resetDemo(): ReturnType<IGiveTimeService['resetDemo']> {
    return Promise.resolve(this.engine.resetDemo());
  }
}
