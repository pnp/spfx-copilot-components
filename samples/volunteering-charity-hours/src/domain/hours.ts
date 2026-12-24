import { DateOnly, TimeSlot, absoluteMinutes, absoluteMinutesOf, compareDates, formatShortDate, isValidDateOnly, janFirst, slotsOverlap, yearOf } from './dates';
import {
  AllowanceFigures,
  HoursDraft,
  HoursIssue,
  HoursIssueCode,
  HoursLog,
  HoursNote,
  HoursValidation,
  ImpactFigures,
  LogView,
  TIME_TYPES
} from './types';
import { World, allCommitments, allLogs, charityName, getActivity, getCharity, getOpportunity, isOrganiserCancelled } from './world';

export const MIN_HOURS = 0.5;
export const MAX_HOURS_PER_ENTRY = 16;
export const MAX_HOURS_PER_DAY = 16;

export const formatHours = (hours: number): string => {
  const rounded = Math.round(hours * 10) / 10;
  return String(rounded);
};

/** Counts toward day totals and duplicate detection. Rejected and superseded logs are ignored. */
const isLiveLog = (log: HoursLog): boolean => log.status !== 'rejected' && log.status !== 'superseded';

const sumHours = (logs: HoursLog[]): number => logs.reduce((total, log) => total + log.hours, 0);

const inYear = (log: HoursLog, year: number): boolean => yearOf(log.date) === year;

/** D9/D10: verified used, pending reserved and available-after-pending stay separate, per calendar year. */
export const allowanceFor = (w: World, year: number): AllowanceFigures => {
  const leave = allLogs(w).filter((l) => l.timeType === 'volunteeringLeave' && inYear(l, year));
  const verifiedUsed = sumHours(leave.filter((l) => l.status === 'verified'));
  const pendingReserved = sumHours(leave.filter((l) => l.status === 'pendingVerification'));
  const totalHours = w.seed.profile.allowanceHours;
  return {
    year,
    totalHours,
    verifiedUsed,
    pendingReserved,
    availableAfterPending: Math.max(0, totalHours - verifiedUsed - pendingReserved)
  };
};

/** D10: only verified hours count toward impact; pending and needs-information are shown separately. */
export const impactFor = (w: World, year: number): ImpactFigures => {
  const logs = allLogs(w).filter((l) => inYear(l, year));
  const verifiedHours = sumHours(logs.filter((l) => l.status === 'verified'));
  const goalHours = w.seed.profile.goalHours;
  return {
    year,
    goalHours,
    verifiedHours,
    pendingHours: sumHours(logs.filter((l) => l.status === 'pendingVerification')),
    needsInformationHours: sumHours(logs.filter((l) => l.status === 'needsInformation')),
    rejectedHours: sumHours(logs.filter((l) => l.status === 'rejected')),
    percentVerified: goalHours > 0 ? Math.round((verifiedHours / goalHours) * 100) : 0,
    ringFraction: goalHours > 0 ? Math.min(1, verifiedHours / goalHours) : 0,
    hasVerifiedHours: verifiedHours > 0
  };
};

export const hoursYears = (w: World): number[] => {
  const years: number[] = [yearOf(w.today)];
  allLogs(w).forEach((l) => {
    const y = yearOf(l.date);
    if (years.indexOf(y) < 0) years.push(y);
  });
  return years.sort((a, b) => b - a);
};

interface LoggedSlot {
  slot: TimeSlot;
  label: string;
}

/** Slots with known times that overlap-detection can compare against. */
const knownSlots = (w: World, excludeLogId: string | undefined): LoggedSlot[] => {
  const slots: LoggedSlot[] = [];
  allLogs(w).forEach((log) => {
    if (!isLiveLog(log) || log.id === excludeLogId || !log.activityId) return;
    const activity = getActivity(w, log.activityId);
    if (activity) {
      slots.push({ slot: { date: log.date, start: activity.slot.start, end: activity.slot.end }, label: activity.title });
    }
  });
  allCommitments(w).forEach((c) => {
    if (c.status !== 'confirmed') return;
    const opp = getOpportunity(w, c.activityId);
    if (!opp || isOrganiserCancelled(w, opp) || compareDates(opp.date, w.today) > 0) return;
    slots.push({ slot: { date: opp.date, start: opp.start, end: opp.end }, label: opp.title });
  });
  return slots;
};

export const validateHours = (w: World, draft: HoursDraft): HoursValidation => {
  const issues: HoursIssue[] = [];
  const notes: HoursNote[] = [];
  const add = (code: HoursIssueCode, message: string): void => {
    issues.push({ code, message });
  };
  const today = w.today;
  const logs = allLogs(w);
  const corrected = draft.correctsLogId ? logs.find((l) => l.id === draft.correctsLogId) : undefined;
  let activityTitle: string | undefined;
  let charity: string | undefined;
  let slot: TimeSlot | undefined;

  if (draft.correctsLogId && (!corrected || corrected.status !== 'needsInformation')) {
    add('notResubmittable', 'Only a log marked as needing information can be corrected and resubmitted.');
  }

  // Activity or independent charity
  if (!draft.activityId && !draft.charityId) {
    add('activityOrCharityRequired', 'Choose the activity you took part in, or an independent charity.');
  } else if (draft.activityId) {
    const activity = getActivity(w, draft.activityId);
    if (!activity) {
      add('activityNotFound', 'That activity could not be found.');
    } else {
      activityTitle = activity.title;
      charity = charityName(w, activity.charityId);
      const history = w.seed.history.find((h) => h.id === activity.id);
      if (activity.organiserCancelled) {
        add('activityCancelled', 'The organiser cancelled this activity, so there is nothing to log.');
      } else if (history && history.outcome === 'lateCancellation') {
        add('activityCancelled', 'You cancelled this activity, so there is nothing to log.');
      } else if (absoluteMinutes(activity.slot.date, activity.slot.start) > absoluteMinutesOf(w.now)) {
        add('activityNotYetHappened', 'This activity has not happened yet. Log hours after you have taken part.');
      } else {
        slot = activity.slot;
        if (history && history.outcome === 'noShow') {
          notes.push({
            code: 'noShow',
            message: 'This activity is recorded as a no-show. You can still submit; a coordinator will review it.'
          });
        }
      }
    }
  } else if (draft.charityId) {
    const found = getCharity(w, draft.charityId);
    if (!found) {
      add('charityNotFound', 'That charity could not be found.');
    } else {
      charity = found.name;
      notes.push({
        code: 'overlapNotEvaluable',
        message: 'This is an independent activity, so overlaps with your other hours cannot be checked.'
      });
    }
  }

  // Date
  let date: DateOnly | undefined;
  if (draft.date === undefined || draft.date === '') {
    add('dateMissing', 'Choose the date you volunteered.');
  } else if (!isValidDateOnly(draft.date)) {
    add('dateInvalid', 'Enter the date as a real calendar date, for example 2026-03-14.');
  } else if (compareDates(draft.date, today) > 0) {
    add('dateFuture', "You can't log hours for a future date.");
  } else if (compareDates(draft.date, janFirst(yearOf(today) - 1)) < 0) {
    add('dateTooOld', 'Hours can only be logged for this year or last year.');
  } else {
    date = draft.date;
  }

  // Hours
  let hours: number | undefined;
  if (draft.hours === undefined) {
    add('hoursMissing', 'Enter the number of hours.');
  } else if (typeof draft.hours !== 'number' || !isFinite(draft.hours) || draft.hours < MIN_HOURS || draft.hours > MAX_HOURS_PER_ENTRY) {
    add('hoursOutOfRange', 'Hours must be between ' + MIN_HOURS + ' and ' + MAX_HOURS_PER_ENTRY + '.');
  } else if ((draft.hours * 2) % 1 !== 0) {
    add('hoursNotHalfStep', 'Hours must be in half-hour steps, for example 2 or 2.5.');
  } else {
    hours = draft.hours;
  }

  // Time type
  if (!draft.timeType || TIME_TYPES.indexOf(draft.timeType) < 0) {
    add('timeTypeMissing', 'Choose whether this was volunteering leave or your own time.');
  }

  const excludeId = corrected && corrected.status === 'needsInformation' ? corrected.id : undefined;
  const year = date ? yearOf(date) : yearOf(today);

  if (date && hours !== undefined) {
    const others = logs.filter((l) => isLiveLog(l) && l.id !== excludeId);

    const dayTotal = sumHours(others.filter((l) => l.date === date)) + hours;
    if (dayTotal > MAX_HOURS_PER_DAY) {
      add(
        'dayTotalExceeded',
        'That would make ' + formatHours(dayTotal) + ' hours on ' + formatShortDate(date) + '; the daily limit is ' + MAX_HOURS_PER_DAY + '.'
      );
    }

    const duplicate = others.some((l) =>
      draft.activityId
        ? l.activityId === draft.activityId && l.date === date && l.hours === hours
        : !l.activityId && l.charityId === draft.charityId && l.date === date && l.hours === hours
    );
    if (duplicate) {
      add('duplicate', 'You have already logged these hours for ' + (activityTitle || charity || 'this activity') + ' on ' + formatShortDate(date) + '.');
    }

    if (slot) {
      const candidate: TimeSlot = { date, start: slot.start, end: slot.end };
      const clash = knownSlots(w, excludeId).find((other) => slotsOverlap(candidate, other.slot));
      if (clash && !duplicate) {
        add('overlap', 'These hours overlap \u201c' + clash.label + '\u201d on ' + formatShortDate(date) + '.');
      }
    }
  }

  const allowance = allowanceFor(w, year);
  if (hours !== undefined && draft.timeType === 'volunteeringLeave' && hours > allowance.availableAfterPending) {
    add(
      'leaveExceedsAllowance',
      'You have ' + formatHours(allowance.availableAfterPending) + ' volunteering-leave hours available after pending hours; log this as personal time or change the hours.'
    );
  }

  const result: HoursValidation = { ok: issues.length === 0, issues, notes, allowance };
  if (activityTitle) result.activityTitle = activityTitle;
  if (charity) result.charityName = charity;
  return result;
};

export const buildLogViews = (w: World, year: number): LogView[] =>
  allLogs(w)
    .filter((l) => inYear(l, year))
    .map((log) => {
      const activity = log.activityId ? getActivity(w, log.activityId) : undefined;
      const view: LogView = {
        id: log.id,
        charityId: log.charityId,
        title: activity ? activity.title : 'Independent volunteering',
        charityName: charityName(w, log.charityId),
        date: log.date,
        hours: log.hours,
        timeType: log.timeType,
        status: log.status,
        canResubmit: log.status === 'needsInformation'
      };
      if (log.activityId) view.activityId = log.activityId;
      if (log.verifierNote) view.verifierNote = log.verifierNote;
      return view;
    })
    .sort((a, b) => (a.date === b.date ? (a.id < b.id ? 1 : -1) : a.date < b.date ? 1 : -1));
