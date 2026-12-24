import { Cause, LogStatus, OpportunityView, TimeType } from '../domain/types';
import { formatShortDate } from '../domain/dates';

export type Tone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral' | 'info';

export type StatusKey =
  | 'open'
  | 'almostFull'
  | 'waitlistOpen'
  | 'fullNoWaitlist'
  | 'needsVolunteers'
  | 'closed'
  | 'cancelled'
  | 'rescheduled'
  | 'signedUp'
  | 'onWaitlist'
  | 'notEligible';

export interface StatusTag {
  key: StatusKey;
  text: string;
  tone: Tone;
}

export const EN_DASH = '\u2013';
export const EM_DASH = '\u2014';
export const MIDDOT = '\u00b7';

/** Present service copy without em dashes while leaving the underlying data unchanged. */
export const displayText = (value: string): string => value.replace(/\s*\u2014\s*/g, ': ');

export const timeRange = (start: string, end: string): string => start + EN_DASH + end;

export const whenLabel = (v: { date: string; start: string; end: string }): string =>
  formatShortDate(v.date) + ' ' + MIDDOT + ' ' + timeRange(v.start, v.end);

export const plural = (n: number, one: string, many: string = one + 's'): string => n + ' ' + (n === 1 ? one : many);

export const CAUSE_LABELS: Record<Cause, string> = {
  environment: 'Environment',
  food: 'Food',
  mentoring: 'Mentoring',
  animals: 'Animals',
  community: 'Community',
  health: 'Health',
  education: 'Education'
};

export const FOCUS_LABELS = {
  recommended: 'Recommended',
  weekend: 'Weekend',
  team: 'Team-friendly',
  urgentNeed: 'Urgent need',
  waitlistOpen: 'Waitlist open'
} as const;

/** The one status that heads a card. Always icon + text in the UI, never colour alone. */
export const primaryStatus = (v: OpportunityView): StatusTag => {
  if (v.signUpState === 'cancelled') return { key: 'cancelled', text: 'Cancelled by organiser', tone: 'danger' };
  if (v.userState === 'confirmed') return { key: 'signedUp', text: 'You\u2019re signed up', tone: 'success' };
  if (v.userState === 'waitlisted') {
    return { key: 'onWaitlist', text: 'On waitlist ' + MIDDOT + ' position ' + (v.userWaitlistPosition || '?') + ' of ' + v.waitlistTotal, tone: 'info' };
  }
  if (v.signUpState === 'closed') return { key: 'closed', text: 'Sign-up closed', tone: 'neutral' };
  if (v.signUpState === 'waitlistOpen') return { key: 'waitlistOpen', text: 'Full, waitlist open', tone: 'warning' };
  if (v.signUpState === 'full') return { key: 'fullNoWaitlist', text: 'Full, no waitlist', tone: 'danger' };
  if (v.capacityState === 'almostFull') return { key: 'almostFull', text: 'Almost full', tone: 'warning' };
  if (v.needsVolunteers) return { key: 'needsVolunteers', text: 'Needs volunteers', tone: 'brand' };
  return { key: 'open', text: 'Spaces left', tone: 'success' };
};

export const extraTags = (v: OpportunityView): StatusTag[] => {
  const tags: StatusTag[] = [];
  if (v.rescheduledFrom) tags.push({ key: 'rescheduled', text: 'Rescheduled', tone: 'info' });
  if (!v.eligible && v.userState === 'none') tags.push({ key: 'notEligible', text: 'Requirements not met', tone: 'warning' });
  const primary = primaryStatus(v).key;
  if (v.needsVolunteers && primary !== 'needsVolunteers' && v.signUpState !== 'closed' && v.userState === 'none') {
    tags.push({ key: 'needsVolunteers', text: 'Needs volunteers', tone: 'brand' });
  }
  return tags;
};

export interface CapacityLines {
  confirmed: string;
  remaining: string;
  minimum: string;
}

export const capacityLines = (v: OpportunityView): CapacityLines => {
  const confirmed = v.taken + ' of ' + v.capacity + ' confirmed';
  let remaining: string;
  if (v.signUpState === 'cancelled') remaining = 'Cancelled';
  else if (v.capacityState === 'full' || v.capacityState === 'overCapacity') {
    remaining = v.waitlistOpen ? 'Full, waitlist open (' + v.waitlistTotal + ' waiting)' : 'Full, no waitlist';
  } else remaining = plural(v.spacesLeft, 'space') + ' left';
  const short = v.minimum - v.taken;
  const minimum = v.needsVolunteers
    ? 'Needs ' + short + ' more to go ahead (minimum ' + v.minimum + ')'
    : 'Minimum of ' + v.minimum + ' met';
  return { confirmed, remaining, minimum };
};

export interface AvailabilityCounts {
  /** Eligible, not yet yours, and places are open. */
  joinable: number;
  /** Eligible, not yet yours, full but a waitlist is open. */
  waitlist: number;
  /** Already signed up or on the waitlist. */
  yours: number;
  /** Closed, cancelled, full with no waitlist, or requirements not met. */
  unavailable: number;
}

/** The basis behind a result count: every listed opportunity falls into exactly one bucket. */
export const availabilityCounts = (items: OpportunityView[]): AvailabilityCounts => {
  const out: AvailabilityCounts = { joinable: 0, waitlist: 0, yours: 0, unavailable: 0 };
  items.forEach((v) => {
    if (v.userState !== 'none') out.yours++;
    else if (v.eligible && v.signUpState === 'open') out.joinable++;
    else if (v.eligible && v.signUpState === 'waitlistOpen') out.waitlist++;
    else out.unavailable++;
  });
  return out;
};

export const logStatusText = (status: LogStatus): { text: string; tone: Tone } => {
  switch (status) {
    case 'verified':
      return { text: 'Verified', tone: 'success' };
    case 'pendingVerification':
      return { text: 'Pending verification', tone: 'warning' };
    case 'needsInformation':
      return { text: 'Needs information', tone: 'info' };
    case 'rejected':
      return { text: 'Rejected', tone: 'danger' };
    default:
      return { text: 'Superseded', tone: 'neutral' };
  }
};

export const TIME_TYPE_LABELS: Record<TimeType, string> = {
  volunteeringLeave: 'Volunteering leave',
  personalTime: 'Personal time'
};

export const formatDateRange = (from: string, to: string): string => formatShortDate(from) + ' ' + EN_DASH + ' ' + formatShortDate(to);
