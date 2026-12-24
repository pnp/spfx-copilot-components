import { Clock } from './clock';
import {
  DateOnly,
  TimeSlot,
  absoluteMinutes,
  absoluteMinutesOf,
  compareDates,
  localDateOf,
  weekdayName
} from './dates';
import {
  AreaName,
  ActivityFormat,
  CapacityState,
  Charity,
  Commitment,
  DemoState,
  EligibilityItem,
  EligibilityRequirements,
  HistoryActivity,
  HoursLog,
  Opportunity,
  OpportunityView,
  Seed,
  SignUpState,
  UserState,
  VolunteerProfile
} from './types';

/** The seed plus the session overlay, resolved at one instant. */
export interface World {
  seed: Seed;
  state: DemoState;
  now: Date;
  today: DateOnly;
}

export const makeWorld = (seed: Seed, state: DemoState, clock: Clock): World => {
  const now = clock.now();
  return { seed, state, now, today: localDateOf(now) };
};

export const getOpportunity = (w: World, id: string): Opportunity | undefined =>
  w.seed.opportunities.find((o) => o.id === id);

export const getHistory = (w: World, id: string): HistoryActivity | undefined => w.seed.history.find((h) => h.id === id);

export const getCharity = (w: World, id: string): Charity | undefined => w.seed.charities.find((c) => c.id === id);

export const charityName = (w: World, id: string): string => {
  const charity = getCharity(w, id);
  return charity ? charity.name : id;
};

const recordedCommitment = (w: World, activityId: string): Commitment | undefined =>
  w.state.commitments[activityId] || w.seed.commitments.find((c) => c.activityId === activityId);

export const isOrganiserCancelled = (w: World, opp: Opportunity): boolean =>
  opp.organiserCancelled || w.state.external.organiserCancelled.indexOf(opp.id) >= 0;

/** The volunteer's current commitment record; an organiser cancellation overrides an active one. */
export const getCommitment = (w: World, activityId: string): Commitment | undefined => {
  const recorded = recordedCommitment(w, activityId);
  if (!recorded || (recorded.status !== 'confirmed' && recorded.status !== 'waitlisted')) return recorded;
  const opp = w.seed.opportunities.find((o) => o.id === activityId);
  return opp && isOrganiserCancelled(w, opp) ? { ...recorded, status: 'organiserCancelled' } : recorded;
};

/** Every commitment the volunteer has a record for (seed overlaid with session changes). */
export const allCommitments = (w: World): Commitment[] => {
  const ids: string[] = w.seed.commitments.map((c) => c.activityId);
  Object.keys(w.state.commitments).forEach((id) => {
    if (ids.indexOf(id) < 0) ids.push(id);
  });
  return ids.map((id) => getCommitment(w, id) as Commitment);
};

export const isActiveCommitment = (c: Commitment | undefined): boolean =>
  !!c && (c.status === 'confirmed' || c.status === 'waitlisted');

export const effectiveTaken = (w: World, opp: Opportunity): number => {
  const commitment = recordedCommitment(w, opp.id);
  const userNow = commitment && commitment.status === 'confirmed' ? 1 : 0;
  const userSeeded = opp.takenIncludesUser ? 1 : 0;
  const external = w.state.external.takenDelta[opp.id] || 0;
  return Math.max(0, opp.taken + external + userNow - userSeeded);
};

export const waitlistTotal = (w: World, opp: Opportunity): number => {
  const commitment = recordedCommitment(w, opp.id);
  return opp.waitlistOthers + (commitment && commitment.status === 'waitlisted' ? 1 : 0);
};

export const capacityStateOf = (taken: number, capacity: number): CapacityState => {
  if (taken > capacity) return 'overCapacity';
  if (taken === capacity) return 'full';
  return capacity - taken <= Math.max(1, Math.ceil(capacity * 0.1)) ? 'almostFull' : 'open';
};

export const isSignUpClosed = (w: World, opp: Opportunity): boolean =>
  compareDates(w.today, opp.signUpClosesOn) >= 0 || absoluteMinutes(opp.date, opp.start) <= absoluteMinutesOf(w.now);

export const eligibilityItems = (profile: VolunteerProfile, requires: EligibilityRequirements): EligibilityItem[] => {
  const items: EligibilityItem[] = [];
  if (requires.adult) items.push({ requirement: 'adult', met: profile.over18, label: '18 or over' });
  if (requires.trainingId) {
    items.push({
      requirement: 'training',
      met: profile.trainings.indexOf(requires.trainingId) >= 0,
      label: 'Mentoring training'
    });
  }
  if (requires.backgroundCheck) {
    items.push({ requirement: 'backgroundCheck', met: profile.backgroundCheckCleared, label: 'Background check' });
  }
  return items;
};

/** Fixed, evidence-free wording; nothing beyond "contact the coordinator" is ever shown. */
export const eligibilityMessage = (item: EligibilityItem): string => {
  if (item.requirement === 'adult') return 'Requires volunteers aged 18 or over \u2014 contact the coordinator';
  if (item.requirement === 'training') return 'Requires completed mentoring training \u2014 contact the coordinator';
  return 'Requires a background check \u2014 contact the coordinator';
};

export const signUpStateOf = (w: World, opp: Opportunity, state: CapacityState): SignUpState => {
  if (isOrganiserCancelled(w, opp)) return 'cancelled';
  if (isSignUpClosed(w, opp)) return 'closed';
  if (state === 'full' || state === 'overCapacity') return opp.waitlistOpen ? 'waitlistOpen' : 'full';
  return 'open';
};

export const buildOpportunityView = (w: World, opp: Opportunity): OpportunityView => {
  const taken = effectiveTaken(w, opp);
  const capacityState = capacityStateOf(taken, opp.capacity);
  const commitment = getCommitment(w, opp.id);
  const userState: UserState =
    commitment && commitment.status === 'confirmed' ? 'confirmed' : commitment && commitment.status === 'waitlisted' ? 'waitlisted' : 'none';
  const eligibility = eligibilityItems(w.seed.profile, opp.requires);
  const total = waitlistTotal(w, opp);
  const view: OpportunityView = {
    id: opp.id,
    title: opp.title,
    summary: opp.summary,
    cause: opp.cause,
    charityId: opp.charityId,
    charityName: charityName(w, opp.charityId),
    date: opp.date,
    weekday: weekdayName(opp.date),
    start: opp.start,
    end: opp.end,
    area: opp.area,
    format: opp.format,
    outdoors: opp.outdoors,
    physical: opp.physical,
    teamFriendly: opp.teamFriendly,
    individualOnly: opp.individualOnly,
    capacity: opp.capacity,
    taken,
    spacesLeft: Math.max(0, opp.capacity - taken),
    minimum: opp.minimum,
    needsVolunteers: taken < opp.minimum,
    capacityState,
    waitlistOpen: opp.waitlistOpen,
    waitlistTotal: total,
    userState,
    signUpState: signUpStateOf(w, opp, capacityState),
    signUpClosesOn: opp.signUpClosesOn,
    requires: opp.requires,
    eligibility,
    eligible: eligibility.every((item) => item.met)
  };
  if (userState === 'waitlisted' && commitment && commitment.waitlistRank) {
    view.userWaitlistPosition = Math.min(commitment.waitlistRank, total);
  }
  if (opp.rescheduledFrom) view.rescheduledFrom = opp.rescheduledFrom;
  return view;
};

export interface ActivityInfo {
  id: string;
  kind: 'opportunity' | 'history';
  title: string;
  charityId: string;
  slot: TimeSlot;
  format?: ActivityFormat;
  area?: AreaName;
  organiserCancelled: boolean;
}

export const getActivity = (w: World, id: string): ActivityInfo | undefined => {
  const opp = getOpportunity(w, id);
  if (opp) {
    return {
      id,
      kind: 'opportunity',
      title: opp.title,
      charityId: opp.charityId,
      slot: { date: opp.date, start: opp.start, end: opp.end },
      format: opp.format,
      area: opp.area,
      organiserCancelled: isOrganiserCancelled(w, opp)
    };
  }
  const hist = getHistory(w, id);
  if (hist) {
    const commitment = getCommitment(w, id);
    return {
      id,
      kind: 'history',
      title: hist.title,
      charityId: hist.charityId,
      slot: { date: hist.date, start: hist.start, end: hist.end },
      organiserCancelled: hist.outcome === 'organiserCancelled' || (!!commitment && commitment.status === 'organiserCancelled')
    };
  }
  return undefined;
};

export interface ConfirmedSlot {
  activityId: string;
  title: string;
  slot: TimeSlot;
  format: ActivityFormat;
}

/** The volunteer's confirmed commitments only. Waitlisted entries never block anything. */
export const confirmedSlots = (w: World, excludeActivityId?: string): ConfirmedSlot[] => {
  const slots: ConfirmedSlot[] = [];
  allCommitments(w).forEach((c) => {
    if (c.status !== 'confirmed' || c.activityId === excludeActivityId) return;
    const opp = getOpportunity(w, c.activityId);
    if (!opp || isOrganiserCancelled(w, opp)) return;
    slots.push({
      activityId: opp.id,
      title: opp.title,
      slot: { date: opp.date, start: opp.start, end: opp.end },
      format: opp.format
    });
  });
  return slots;
};

export const allLogs = (w: World): HoursLog[] => {
  const merged = w.seed.logs.concat(w.state.addedLogs);
  return merged.map((log) => {
    const override = w.state.logStatusOverrides[log.id];
    return override ? { ...log, status: override } : log;
  });
};
