import { compareDates, weekdayName, yearOf } from './dates';
import { evaluateCancel, userNotices } from './signUp';
import { allowanceFor, buildLogViews, formatHours, hoursYears, impactFor } from './hours';
import {
  CommitmentView,
  HistoryView,
  LogChoice,
  MY_FOCUS_VALUES,
  MyFocus,
  MyVolunteeringModel,
  UnloggedSuggestion,
  WaitlistView
} from './types';
import {
  World,
  allCommitments,
  allLogs,
  buildOpportunityView,
  charityName,
  getActivity,
  getOpportunity
} from './world';

export interface MyVolunteeringRequest {
  year?: number;
  focus?: MyFocus;
}

export const isMyFocus = (value: unknown): value is MyFocus =>
  typeof value === 'string' && MY_FOCUS_VALUES.indexOf(value as MyFocus) >= 0;

const byDateTime = (a: { date: string; start: string }, b: { date: string; start: string }): number => {
  const byDate = compareDates(a.date, b.date);
  return byDate !== 0 ? byDate : a.start < b.start ? -1 : a.start > b.start ? 1 : 0;
};

const hoursSummary = (verified: number, pending: number, year: number): string => {
  const head =
    verified > 0 ? formatHours(verified) + ' verified hours in ' + year + '.' : 'No verified hours yet in ' + year + '.';
  return pending > 0 ? head + ' ' + formatHours(pending) + ' more pending review.' : head;
};

export const buildMyVolunteering = (w: World, request: MyVolunteeringRequest): MyVolunteeringModel => {
  const year = request.year === undefined ? yearOf(w.today) : request.year;
  const focus: MyFocus = request.focus || 'upcoming';
  const commitments = allCommitments(w);

  const upcoming: CommitmentView[] = [];
  const waitlist: WaitlistView[] = [];
  commitments.forEach((c) => {
    const activity = getActivity(w, c.activityId);
    if (!activity || compareDates(activity.slot.date, w.today) < 0) return;
    if (c.status === 'confirmed' || c.status === 'organiserCancelled') {
      const opp = getOpportunity(w, c.activityId);
      const cancel = c.status === 'confirmed' ? evaluateCancel(w, c.activityId) : undefined;
      const view: CommitmentView = {
        activityId: c.activityId,
        title: activity.title,
        charityName: charityName(w, activity.charityId),
        date: activity.slot.date,
        weekday: weekdayName(activity.slot.date),
        start: activity.slot.start,
        end: activity.slot.end,
        status: c.status,
        canCancel: !!cancel && cancel.allowed
      };
      if (activity.area) view.area = activity.area;
      if (activity.format) view.format = activity.format;
      if (opp && opp.rescheduledFrom && c.status === 'confirmed') view.rescheduledFrom = opp.rescheduledFrom;
      if (cancel && !cancel.allowed && cancel.reason) view.cancelBlockedReason = cancel.reason;
      upcoming.push(view);
    } else if (c.status === 'waitlisted') {
      const opp = getOpportunity(w, c.activityId);
      if (!opp) return;
      const view = buildOpportunityView(w, opp);
      const position = view.userWaitlistPosition || view.waitlistTotal;
      waitlist.push({
        activityId: c.activityId,
        title: activity.title,
        date: activity.slot.date,
        weekday: weekdayName(activity.slot.date),
        position,
        total: view.waitlistTotal,
        note: "Not a booking; you'll be offered a place if someone cancels."
      });
    }
  });
  upcoming.sort(byDateTime);
  waitlist.sort((a, b) => compareDates(a.date, b.date));

  const logs = allLogs(w);
  const logged = (activityId: string): boolean =>
    logs.some((l) => l.activityId === activityId && l.status !== 'rejected' && l.status !== 'superseded');

  const history: HistoryView[] = w.seed.history
    .filter((h) => (compareDates(h.date, w.today) <= 0 || h.outcome === 'organiserCancelled') && yearOf(h.date) === year)
    .sort((a, b) => compareDates(b.date, a.date))
    .map((h) => ({
      id: h.id,
      title: h.title,
      charityName: charityName(w, h.charityId),
      date: h.date,
      outcome: h.outcome,
      hoursLogged: logged(h.id)
    }));

  const unloggedSuggestions: UnloggedSuggestion[] = w.seed.history
    .filter(
      (h) =>
        (h.outcome === 'attended' || h.outcome === 'completed') &&
        compareDates(h.date, w.today) <= 0 &&
        yearOf(h.date) === year &&
        !logged(h.id)
    )
    .sort((a, b) => compareDates(b.date, a.date))
    .map((h) => ({ activityId: h.id, title: h.title, charityId: h.charityId, date: h.date }));

  const logChoices: LogChoice[] = w.seed.history
    .filter((h) => compareDates(h.date, w.today) <= 0 || h.outcome === 'organiserCancelled')
    .sort((a, b) => compareDates(b.date, a.date))
    .map((h) => {
      const choice: LogChoice = { activityId: h.id, title: h.title, charityId: h.charityId, date: h.date, loggable: true };
      if (h.outcome === 'organiserCancelled') {
        choice.loggable = false;
        choice.reason = 'Cancelled by the organiser, so there is nothing to log.';
      } else if (h.outcome === 'lateCancellation') {
        choice.loggable = false;
        choice.reason = 'You cancelled this activity, so there is nothing to log.';
      }
      return choice;
    });
  const charityChoices = w.seed.charities.map((c) => ({ id: c.id, name: c.name }));

  const impact = impactFor(w, year);
  const priorYear = impactFor(w, year - 1);
  const availableYears = hoursYears(w);

  return {
    focus,
    year,
    availableYears,
    upcoming,
    waitlist,
    notices: userNotices(w),
    history,
    logs: buildLogViews(w, year),
    impact,
    allowance: allowanceFor(w, year),
    priorYearVerifiedHours: priorYear.verifiedHours,
    unloggedSuggestions,
    logChoices,
    charityChoices,
    hoursSummary: hoursSummary(impact.verifiedHours, impact.pendingHours, year)
  };
};
