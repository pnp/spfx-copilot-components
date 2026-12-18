import { DateOnly, TimeSlot } from './dates';

export const CAUSES = ['environment', 'food', 'mentoring', 'animals', 'community', 'health', 'education'] as const;
export type Cause = (typeof CAUSES)[number];

export const AREAS = ['Northbank', 'Millbrook', 'Eastgate', 'Riverside', 'Hillcrest', 'Virtual'] as const;
export type AreaName = (typeof AREAS)[number];

export const FOCUS_FILTERS = ['recommended', 'weekend', 'team', 'urgentNeed', 'waitlistOpen'] as const;
export type FocusFilter = (typeof FOCUS_FILTERS)[number];

export const MY_FOCUS_VALUES = ['upcoming', 'waitlist', 'hours', 'impact', 'pending'] as const;
export type MyFocus = (typeof MY_FOCUS_VALUES)[number];

export const TIME_TYPES = ['volunteeringLeave', 'personalTime'] as const;
export type TimeType = (typeof TIME_TYPES)[number];

export type TrainingId = 'mentoring';
export type ActivityFormat = 'inPerson' | 'virtual';

export interface Charity {
  id: string;
  name: string;
  cause: Cause;
}

export interface EligibilityRequirements {
  adult: boolean;
  trainingId?: TrainingId;
  backgroundCheck: boolean;
}

export interface Opportunity {
  id: string;
  title: string;
  summary: string;
  cause: Cause;
  charityId: string;
  date: DateOnly;
  start: string;
  end: string;
  area: AreaName;
  format: ActivityFormat;
  outdoors: boolean;
  physical: boolean;
  teamFriendly: boolean;
  individualOnly: boolean;
  capacity: number;
  /** Seeded head-count, including the volunteer when `takenIncludesUser` is true. */
  taken: number;
  takenIncludesUser: boolean;
  minimum: number;
  waitlistOpen: boolean;
  /** Anonymous other people already on the waitlist (never named). */
  waitlistOthers: number;
  requires: EligibilityRequirements;
  /** Sign-up is closed from 00:00 on this date. */
  signUpClosesOn: DateOnly;
  rescheduledFrom?: TimeSlot;
  organiserCancelled: boolean;
}

export type HistoryOutcome = 'attended' | 'completed' | 'noShow' | 'lateCancellation' | 'organiserCancelled';

export interface HistoryActivity {
  id: string;
  title: string;
  charityId: string;
  date: DateOnly;
  start: string;
  end: string;
  outcome: HistoryOutcome;
}

export interface VolunteerProfile {
  /** Fictional demo name. Never published to model context. */
  displayName: string;
  goalHours: number;
  allowanceHours: number;
  over18: boolean;
  trainings: TrainingId[];
  /** Result only. No evidence is ever collected or stored. */
  backgroundCheckCleared: boolean;
}

export type CommitmentStatus = 'confirmed' | 'waitlisted' | 'cancelled' | 'left' | 'organiserCancelled';

export interface Commitment {
  activityId: string;
  status: CommitmentStatus;
  /** Waitlist rank at join time (1 = first). */
  waitlistRank?: number;
  lateCancellation?: boolean;
}

export type LogStatus = 'pendingVerification' | 'verified' | 'needsInformation' | 'rejected' | 'superseded';

export interface HoursLog {
  id: string;
  /** OPP-xx or HIST-xx. Absent for an independent activity. */
  activityId?: string;
  charityId: string;
  date: DateOnly;
  hours: number;
  timeType: TimeType;
  status: LogStatus;
  verifierNote?: string;
  correctionOfId?: string;
}

export interface Seed {
  seedDate: DateOnly;
  charities: Charity[];
  opportunities: Opportunity[];
  history: HistoryActivity[];
  profile: VolunteerProfile;
  commitments: Commitment[];
  logs: HoursLog[];
}

// ----- Receipts -----

export type ReceiptAction = 'signUp' | 'joinWaitlist' | 'leaveWaitlist' | 'cancel' | 'submitHours' | 'acknowledge';
export type ReceiptStatus = 'confirmed' | 'waitlisted' | 'left' | 'cancelled' | 'pendingVerification' | 'acknowledged';

export interface Receipt {
  /** GT-YYYYMMDD-NNNN */
  id: string;
  action: ReceiptAction;
  /** OPP-xx, HIST-xx or LOG-xx */
  subjectId: string;
  subjectTitle: string;
  status: ReceiptStatus;
  /** yyyy-mm-dd hh:mm, local */
  at: string;
  note: string;
}

// ----- Overlay (session state on top of the seed) -----

export interface SimulatedExternalChanges {
  /** Other volunteers taking places. Only the test-only fake service writes this. */
  takenDelta: Record<string, number>;
  /** Organiser cancelled the activity. Only the test-only fake service writes this. */
  organiserCancelled: string[];
}

export interface DemoState {
  schemaVersion: number;
  seedDate: DateOnly;
  /** Epoch milliseconds of the last write, from the injected clock. */
  updatedAtMs: number;
  /** Next receipt sequence number (starts at 1001). */
  receiptSeq: number;
  commitments: Record<string, Commitment>;
  addedLogs: HoursLog[];
  logStatusOverrides: Record<string, LogStatus>;
  acknowledgedNotices: string[];
  receipts: Receipt[];
  /** idempotency key -> request fingerprint + receipt */
  idempotency: Record<string, { fingerprint: string; receipt: Receipt }>;
  external: SimulatedExternalChanges;
}

export type DemoNoticeCode = 'memoryOnly' | 'staleDiscarded' | 'corruptDiscarded';

export interface DemoNotice {
  code: DemoNoticeCode;
  message: string;
}

export interface DemoStatus {
  banner: string;
  persistence: 'session' | 'memory';
  notices: DemoNotice[];
  changeCount: number;
}

// ----- Views -----

export interface EligibilityItem {
  requirement: 'adult' | 'training' | 'backgroundCheck';
  met: boolean;
  /** Short, evidence-free label, e.g. "18 or over". */
  label: string;
}

export type CapacityState = 'open' | 'almostFull' | 'full' | 'overCapacity';
export type SignUpState = 'open' | 'waitlistOpen' | 'full' | 'closed' | 'cancelled';
export type UserState = 'none' | 'confirmed' | 'waitlisted';

export interface OpportunityView {
  id: string;
  title: string;
  summary: string;
  cause: Cause;
  charityId: string;
  charityName: string;
  date: DateOnly;
  weekday: string;
  start: string;
  end: string;
  area: AreaName;
  format: ActivityFormat;
  outdoors: boolean;
  physical: boolean;
  teamFriendly: boolean;
  individualOnly: boolean;
  capacity: number;
  taken: number;
  spacesLeft: number;
  minimum: number;
  needsVolunteers: boolean;
  capacityState: CapacityState;
  waitlistOpen: boolean;
  waitlistTotal: number;
  /** Position of the signed-in volunteer, when waitlisted. */
  userWaitlistPosition?: number;
  userState: UserState;
  signUpState: SignUpState;
  signUpClosesOn: DateOnly;
  rescheduledFrom?: TimeSlot;
  requires: EligibilityRequirements;
  eligibility: EligibilityItem[];
  eligible: boolean;
}

export interface QueryNotice {
  code: 'locationUnmatched' | 'locationTooLong';
  message: string;
}

export interface OpportunityCounts {
  virtual: number;
  teamFriendly: number;
  almostFull: number;
  fullWithWaitlist: number;
  needsVolunteers: number;
  signUpClosed: number;
  /** Eligibility-blocked only; reasons are never summarised. */
  blocked: number;
}

export interface ResolvedScope {
  area?: AreaName;
  cause?: Cause;
  dateFrom: DateOnly;
  dateTo: DateOnly;
  virtualOnly: boolean;
  teamFriendly: boolean;
  focus: FocusFilter;
  isDefaultWindow: boolean;
  sentence: string;
}

export interface EmptyState {
  message: string;
  widenTo?: { dateFrom: DateOnly; dateTo: DateOnly; label: string };
  canClearFilters: boolean;
}

export interface OpportunityPage {
  items: OpportunityView[];
  total: number;
  scope: ResolvedScope;
  counts: OpportunityCounts;
  areaChoices: AreaName[];
  notices: QueryNotice[];
  emptyState?: EmptyState;
}

export interface AllowanceFigures {
  year: number;
  totalHours: number;
  /** Verified volunteering-leave hours. */
  verifiedUsed: number;
  /** Pending volunteering-leave hours: reserved, not consumed. */
  pendingReserved: number;
  availableAfterPending: number;
}

export interface ImpactFigures {
  year: number;
  goalHours: number;
  verifiedHours: number;
  pendingHours: number;
  needsInformationHours: number;
  rejectedHours: number;
  /** Rounded percentage of the goal reached by verified hours only; may exceed 100. */
  percentVerified: number;
  /** Ring fill, capped at 1. */
  ringFraction: number;
  hasVerifiedHours: boolean;
}

export interface UserNotice {
  id: string;
  kind: 'organiserCancelled' | 'rescheduled';
  activityId: string;
  title: string;
  message: string;
  acknowledged: boolean;
}

export interface CommitmentView {
  activityId: string;
  title: string;
  charityName: string;
  date: DateOnly;
  weekday: string;
  start: string;
  end: string;
  area?: AreaName;
  format?: ActivityFormat;
  status: CommitmentStatus;
  rescheduledFrom?: TimeSlot;
  canCancel: boolean;
  /** Why the cancel control is absent, when canCancel is false. */
  cancelBlockedReason?: string;
}

export interface WaitlistView {
  activityId: string;
  title: string;
  date: DateOnly;
  weekday: string;
  position: number;
  total: number;
  note: string;
}

export interface LogView {
  id: string;
  activityId?: string;
  charityId: string;
  title: string;
  charityName: string;
  date: DateOnly;
  hours: number;
  timeType: TimeType;
  status: LogStatus;
  verifierNote?: string;
  canResubmit: boolean;
}

export interface HistoryView {
  id: string;
  title: string;
  charityName: string;
  date: DateOnly;
  outcome: HistoryOutcome;
  hoursLogged: boolean;
}

export interface UnloggedSuggestion {
  activityId: string;
  title: string;
  charityId: string;
  date: DateOnly;
}

/** An activity the log form can offer. Non-loggable ones are listed with the reason, never hidden. */
export interface LogChoice {
  activityId: string;
  title: string;
  charityId: string;
  date: DateOnly;
  loggable: boolean;
  /** Why it cannot be logged against, when loggable is false. */
  reason?: string;
}

export interface CharityChoice {
  id: string;
  name: string;
}

export interface MyVolunteeringModel {
  /** Past activities for the log form's picker. */
  logChoices: LogChoice[];
  /** Independent-charity choices for the log form. */
  charityChoices: CharityChoice[];
  /** Which part the caller asked to emphasise. A prompt value only ever focuses; it never writes. */
  focus: MyFocus;
  year: number;
  availableYears: number[];
  upcoming: CommitmentView[];
  waitlist: WaitlistView[];
  notices: UserNotice[];
  history: HistoryView[];
  logs: LogView[];
  impact: ImpactFigures;
  allowance: AllowanceFigures;
  priorYearVerifiedHours: number;
  unloggedSuggestions: UnloggedSuggestion[];
  /** Truthful empty-state sentence, e.g. "No verified hours yet in 2026." */
  hoursSummary: string;
}

export type SignUpAction = 'signUp' | 'joinWaitlist' | 'blocked';

export type BlockerCode =
  | 'cancelledByOrganiser'
  | 'signUpClosed'
  | 'alreadySignedUp'
  | 'alreadyWaitlisted'
  | 'notEligible'
  | 'full'
  | 'overlap';

export interface Blocker {
  code: BlockerCode;
  message: string;
  withActivityId?: string;
}

export interface SignUpWarning {
  code: 'virtualOverlap';
  message: string;
  withActivityId: string;
}

export interface SignUpCheck {
  opportunityId: string;
  title: string;
  action: SignUpAction;
  blockers: Blocker[];
  warnings: SignUpWarning[];
  requiresAcknowledgement: boolean;
  eligibility: EligibilityItem[];
  spacesLeft: number;
  capacityState: CapacityState;
  /** Set when action is joinWaitlist. */
  waitlistIfJoined?: { position: number; total: number; note: string };
}

export interface CancelCheck {
  activityId: string;
  title: string;
  allowed: boolean;
  /** Why not, when not allowed. */
  reason?: string;
  late: boolean;
  consequence: string;
  waitlistNote?: string;
}

export type HoursIssueCode =
  | 'activityOrCharityRequired'
  | 'activityNotFound'
  | 'charityNotFound'
  | 'activityCancelled'
  | 'activityNotYetHappened'
  | 'dateMissing'
  | 'dateInvalid'
  | 'dateFuture'
  | 'dateTooOld'
  | 'hoursMissing'
  | 'hoursOutOfRange'
  | 'hoursNotHalfStep'
  | 'timeTypeMissing'
  | 'dayTotalExceeded'
  | 'duplicate'
  | 'overlap'
  | 'leaveExceedsAllowance'
  | 'notResubmittable';

export interface HoursIssue {
  code: HoursIssueCode;
  message: string;
}

export interface HoursNote {
  code: 'noShow' | 'overlapNotEvaluable';
  message: string;
}

export interface HoursDraft {
  activityId?: string;
  charityId?: string;
  date?: string;
  hours?: number;
  timeType?: TimeType;
  /** Resubmitting a needs-information log. */
  correctsLogId?: string;
}

export interface HoursValidation {
  ok: boolean;
  issues: HoursIssue[];
  notes: HoursNote[];
  allowance: AllowanceFigures;
  activityTitle?: string;
  charityName?: string;
}
