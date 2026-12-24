import { absoluteMinutes, absoluteMinutesOf, formatShortDate, slotsOverlap } from './dates';
import {
  Blocker,
  CancelCheck,
  Opportunity,
  SignUpCheck,
  SignUpWarning,
  UserNotice
} from './types';
import {
  ConfirmedSlot,
  World,
  allCommitments,
  buildOpportunityView,
  eligibilityMessage,
  getActivity,
  getCommitment,
  getOpportunity,
  confirmedSlots,
  isOrganiserCancelled
} from './world';

const LATE_CANCELLATION_MINUTES = 48 * 60;

export const WAITLIST_NOTE = "not a booking; you'll be offered a place if someone cancels";

const describeSlot = (c: ConfirmedSlot): string =>
  '\u201c' + c.title + '\u201d (' + formatShortDate(c.slot.date) + ' ' + c.slot.start + '\u2013' + c.slot.end + ')';

export interface OverlapResult {
  hard?: Blocker;
  warnings: SignUpWarning[];
}

/** D3: compare against confirmed commitments only; in-person pairs hard-block, any virtual pair warns. */
export const findOverlaps = (w: World, opp: Opportunity): OverlapResult => {
  const result: OverlapResult = { warnings: [] };
  const slot = { date: opp.date, start: opp.start, end: opp.end };
  confirmedSlots(w, opp.id).forEach((other) => {
    if (!slotsOverlap(slot, other.slot)) return;
    if (opp.format === 'inPerson' && other.format === 'inPerson') {
      if (!result.hard) {
        result.hard = {
          code: 'overlap',
          message: 'This overlaps your commitment ' + describeSlot(other) + '. Cancel one of them first.',
          withActivityId: other.activityId
        };
      }
    } else {
      result.warnings.push({
        code: 'virtualOverlap',
        message: 'This overlaps your commitment ' + describeSlot(other) + '. One of the two is virtual, so you can attend both only if you plan for it.',
        withActivityId: other.activityId
      });
    }
  });
  return result;
};

/**
 * D1/D2/D3/D5: everything that decides whether a sign-up or waitlist join is possible right now.
 * Used for the review step and again, unchanged, at confirmation time.
 */
export const evaluateSignUp = (w: World, opp: Opportunity): SignUpCheck => {
  const view = buildOpportunityView(w, opp);
  const blockers: Blocker[] = [];
  const commitment = getCommitment(w, opp.id);

  if (isOrganiserCancelled(w, opp)) {
    blockers.push({ code: 'cancelledByOrganiser', message: 'The organiser cancelled this activity.' });
  } else if (view.signUpState === 'closed') {
    blockers.push({ code: 'signUpClosed', message: 'Sign-up has closed for this activity.' });
  }
  if (commitment && commitment.status === 'confirmed') {
    blockers.push({ code: 'alreadySignedUp', message: "You're already signed up for this activity." });
  } else if (commitment && commitment.status === 'waitlisted') {
    blockers.push({ code: 'alreadyWaitlisted', message: "You're already on the waitlist for this activity." });
  }
  view.eligibility.forEach((item) => {
    if (!item.met) blockers.push({ code: 'notEligible', message: eligibilityMessage(item) });
  });

  const isFull = view.capacityState === 'full' || view.capacityState === 'overCapacity';
  const warnings: SignUpWarning[] = [];
  let waitlistIfJoined: SignUpCheck['waitlistIfJoined'];
  if (blockers.length === 0) {
    if (isFull) {
      if (opp.waitlistOpen) {
        const position = view.waitlistTotal + 1;
        waitlistIfJoined = {
          position,
          total: position,
          note: 'Position ' + position + ' of ' + position + ' \u2014 ' + WAITLIST_NOTE
        };
      } else {
        blockers.push({ code: 'full', message: 'This activity is full and has no waitlist.' });
      }
    } else {
      const overlaps = findOverlaps(w, opp);
      if (overlaps.hard) blockers.push(overlaps.hard);
      overlaps.warnings.forEach((warning) => warnings.push(warning));
    }
  }

  const action = blockers.length > 0 ? 'blocked' : waitlistIfJoined ? 'joinWaitlist' : 'signUp';
  const check: SignUpCheck = {
    opportunityId: opp.id,
    title: opp.title,
    action,
    blockers,
    warnings: action === 'signUp' ? warnings : [],
    requiresAcknowledgement: action === 'signUp' && warnings.length > 0,
    eligibility: view.eligibility,
    spacesLeft: view.spacesLeft,
    capacityState: view.capacityState
  };
  if (action === 'joinWaitlist') check.waitlistIfJoined = waitlistIfJoined;
  return check;
};

/** D6: what cancelling would do, and whether it is allowed at all. */
export const evaluateCancel = (w: World, activityId: string): CancelCheck => {
  const activity = getActivity(w, activityId);
  const commitment = getCommitment(w, activityId);
  const base = { activityId, title: activity ? activity.title : activityId, late: false, consequence: '' };
  if (!activity) {
    return { ...base, allowed: false, reason: 'This activity could not be found.' };
  }
  if (!commitment || commitment.status === 'cancelled' || commitment.status === 'left') {
    return {
      ...base,
      allowed: false,
      reason: commitment ? 'This commitment is already cancelled.' : "You're not signed up for this activity."
    };
  }
  if (commitment.status === 'organiserCancelled') {
    return { ...base, allowed: false, reason: 'The organiser already cancelled this activity.' };
  }
  if (commitment.status === 'waitlisted') {
    return { ...base, allowed: false, reason: "You're on the waitlist \u2014 leave the waitlist instead of cancelling." };
  }
  const minutesToStart = absoluteMinutes(activity.slot.date, activity.slot.start) - absoluteMinutesOf(w.now);
  if (minutesToStart <= 0) {
    return { ...base, allowed: false, reason: "This activity has already started or finished, so it can't be cancelled." };
  }
  const late = minutesToStart < LATE_CANCELLATION_MINUTES;
  const opp = getOpportunity(w, activityId);
  const view = opp ? buildOpportunityView(w, opp) : undefined;
  const result: CancelCheck = {
    ...base,
    allowed: true,
    late,
    consequence: late
      ? 'This is within 48 hours of the start, so it will be recorded as a late cancellation.'
      : 'Your place will be released. This is not a late cancellation.'
  };
  if (view && view.waitlistOpen && view.waitlistTotal > 0) {
    result.waitlistNote = 'A place may be offered to the next person on the waitlist.';
  }
  return result;
};

export const noticeId = (activityId: string, kind: UserNotice['kind']): string => 'NOTICE-' + activityId + '-' + kind;

/** D7: organiser cancellations and reschedules the volunteer has not yet acknowledged. */
export const userNotices = (w: World): UserNotice[] => {
  const notices: UserNotice[] = [];
  const acknowledged = (id: string): boolean => w.state.acknowledgedNotices.indexOf(id) >= 0;
  allCommitments(w).forEach((c) => {
    const activity = getActivity(w, c.activityId);
    if (!activity) return;
    if (c.status === 'organiserCancelled') {
      const id = noticeId(c.activityId, 'organiserCancelled');
      notices.push({
        id,
        kind: 'organiserCancelled',
        activityId: c.activityId,
        title: activity.title,
        message:
          'The organiser cancelled \u201c' + activity.title + '\u201d on ' + formatShortDate(activity.slot.date) +
          '. Nothing can be logged against it.',
        acknowledged: acknowledged(id)
      });
      return;
    }
    const opp = getOpportunity(w, c.activityId);
    if (c.status === 'confirmed' && opp && opp.rescheduledFrom) {
      const id = noticeId(c.activityId, 'rescheduled');
      notices.push({
        id,
        kind: 'rescheduled',
        activityId: c.activityId,
        title: opp.title,
        message:
          'The organiser moved \u201c' + opp.title + '\u201d on ' + formatShortDate(opp.date) + ' from ' +
          opp.rescheduledFrom.start + '\u2013' + opp.rescheduledFrom.end + ' to ' + opp.start + '\u2013' + opp.end +
          '. Keep your place or cancel.',
        acknowledged: acknowledged(id)
      });
    }
  });
  return notices;
};
