import { DateOnly, addDays, compareDates, formatShortDate, isValidDateOnly, isWeekend } from './dates';
import {
  AREAS,
  AreaName,
  Cause,
  EmptyState,
  FocusFilter,
  OpportunityCounts,
  OpportunityPage,
  OpportunityView,
  QueryNotice,
  ResolvedScope
} from './types';
import { World, buildOpportunityView, isOrganiserCancelled } from './world';
import { cleanText } from './text';

export const DEFAULT_WINDOW_DAYS = 55;
export const MAX_LOCATION_LENGTH = 60;

export interface SearchRequest {
  /** Free text from the user. Never inferred; only an exact fictional area name is accepted. */
  locationLabel?: string;
  area?: AreaName;
  cause?: Cause;
  dateFrom?: string;
  dateTo?: string;
  virtualOnly?: boolean;
  teamFriendly?: boolean;
  focus?: FocusFilter;
}

export const cleanLabel = cleanText;

export interface LocationResolution {
  area?: AreaName;
  notices: QueryNotice[];
}

/** Real places (London, "near me", a postcode) are never mapped to fictional areas. */
export const resolveLocation = (label: string | undefined): LocationResolution => {
  if (label === undefined) return { notices: [] };
  const cleaned = cleanLabel(label);
  if (cleaned === '') return { notices: [] };
  if (cleaned.length > MAX_LOCATION_LENGTH) {
    return {
      notices: [
        {
          code: 'locationTooLong',
          message:
            'That place name is longer than ' + MAX_LOCATION_LENGTH + ' characters, so it was not used. Showing recommended opportunities in all areas \u2014 pick an area below.'
        }
      ]
    };
  }
  const lower = cleaned.toLowerCase();
  const match = AREAS.find((a) => a.toLowerCase() === lower);
  if (match) return { area: match, notices: [] };
  return {
    notices: [
      {
        code: 'locationUnmatched',
        message:
          'Demo opportunities use fictional areas, so \u201c' + cleaned + '\u201d can\u2019t be matched. Showing recommended opportunities in all areas \u2014 pick an area below.'
      }
    ]
  };
};

const FOCUS_WORDS: Record<FocusFilter, string> = {
  recommended: 'recommended',
  weekend: 'weekend',
  team: 'team-friendly',
  urgentNeed: 'urgent-need',
  waitlistOpen: 'waitlist-open'
};

export const defaultWindow = (today: DateOnly): { dateFrom: DateOnly; dateTo: DateOnly } => ({
  dateFrom: today,
  dateTo: addDays(today, DEFAULT_WINDOW_DAYS)
});

export const resolveScope = (w: World, request: SearchRequest, area: AreaName | undefined): ResolvedScope => {
  const base = defaultWindow(w.today);
  let dateFrom = base.dateFrom;
  let dateTo = base.dateTo;
  if (request.dateFrom && request.dateTo) {
    dateFrom = request.dateFrom;
    dateTo = request.dateTo;
  } else if (request.dateFrom) {
    dateFrom = request.dateFrom;
    dateTo = addDays(request.dateFrom, DEFAULT_WINDOW_DAYS);
  } else if (request.dateTo) {
    dateTo = request.dateTo;
  }
  const isDefaultWindow = dateFrom === base.dateFrom && dateTo === base.dateTo;
  const focus: FocusFilter = request.focus || 'recommended';
  const virtualOnly = !!request.virtualOnly;
  const teamFriendly = !!request.teamFriendly;
  const parts: string[] = [];
  if (virtualOnly) parts.push('virtual');
  if (teamFriendly && focus !== 'team') parts.push('team-friendly');
  parts.push(FOCUS_WORDS[focus]);
  if (request.cause) parts.push(request.cause);
  const window = isDefaultWindow ? 'next 8 weeks' : formatShortDate(dateFrom) + ' to ' + formatShortDate(dateTo);
  const scope: ResolvedScope = {
    dateFrom,
    dateTo,
    virtualOnly,
    teamFriendly,
    focus,
    isDefaultWindow,
    sentence: 'Showing ' + parts.join(' ') + ' opportunities in ' + (area ? area : 'all areas') + ', ' + window + '.'
  };
  if (area) scope.area = area;
  if (request.cause) scope.cause = request.cause;
  return scope;
};

/** Returns an error message, or undefined when the date range is usable. */
export const validateDateRange = (dateFrom: string | undefined, dateTo: string | undefined): string | undefined => {
  if (dateFrom !== undefined && !isValidDateOnly(dateFrom)) return 'dateFrom must be a real date in yyyy-mm-dd form.';
  if (dateTo !== undefined && !isValidDateOnly(dateTo)) return 'dateTo must be a real date in yyyy-mm-dd form.';
  if (dateFrom !== undefined && dateTo !== undefined && compareDates(dateFrom, dateTo) > 0) {
    return 'dateFrom must not be after dateTo.';
  }
  return undefined;
};

const tierOf = (v: OpportunityView): number => {
  if (v.userState !== 'none') return 1;
  if (v.signUpState === 'closed') return 4;
  if (!v.eligible) return 3;
  if (v.signUpState === 'waitlistOpen' || v.signUpState === 'full') return 2;
  return 0;
};

export const compareRelevance = (a: OpportunityView, b: OpportunityView): number => {
  const ta = tierOf(a);
  const tb = tierOf(b);
  if (ta !== tb) return ta - tb;
  if (ta === 0 && a.needsVolunteers !== b.needsVolunteers) return a.needsVolunteers ? -1 : 1;
  const byDate = compareDates(a.date, b.date);
  if (byDate !== 0) return byDate;
  if (a.start !== b.start) return a.start < b.start ? -1 : 1;
  return a.id < b.id ? -1 : 1;
};

const matchesFocus = (v: OpportunityView, focus: FocusFilter): boolean => {
  if (focus === 'weekend') return isWeekend(v.date);
  if (focus === 'team') return v.teamFriendly;
  if (focus === 'urgentNeed') return v.needsVolunteers;
  if (focus === 'waitlistOpen') return v.waitlistOpen && (v.capacityState === 'full' || v.capacityState === 'overCapacity');
  return true;
};

export const countsFor = (items: OpportunityView[]): OpportunityCounts => ({
  virtual: items.filter((v) => v.format === 'virtual').length,
  teamFriendly: items.filter((v) => v.teamFriendly).length,
  almostFull: items.filter((v) => v.capacityState === 'almostFull').length,
  fullWithWaitlist: items.filter(
    (v) => (v.capacityState === 'full' || v.capacityState === 'overCapacity') && v.waitlistOpen
  ).length,
  needsVolunteers: items.filter((v) => v.needsVolunteers).length,
  signUpClosed: items.filter((v) => v.signUpState === 'closed').length,
  blocked: items.filter((v) => !v.eligible).length
});

const hasActiveFilters = (scope: ResolvedScope): boolean =>
  !!scope.area || !!scope.cause || scope.virtualOnly || scope.teamFriendly || scope.focus !== 'recommended';

const buildEmptyState = (w: World, scope: ResolvedScope): EmptyState => {
  const base = defaultWindow(w.today);
  const state: EmptyState = {
    message: hasActiveFilters(scope)
      ? 'No opportunities match these filters.'
      : 'There are no opportunities in the next 8 weeks.',
    canClearFilters: hasActiveFilters(scope)
  };
  if (!scope.isDefaultWindow) {
    state.widenTo = { dateFrom: base.dateFrom, dateTo: base.dateTo, label: 'Widen to 8 weeks' };
    state.message = state.message.replace(/\.$/, '') + ' in ' + formatShortDate(scope.dateFrom) + ' to ' + formatShortDate(scope.dateTo) + '.';
  }
  return state;
};

export const searchOpportunities = (w: World, request: SearchRequest): OpportunityPage => {
  const location = resolveLocation(request.locationLabel);
  const area = request.area || location.area;
  const scope = resolveScope(w, request, area);

  const items = w.seed.opportunities
    .filter((opp) => !isOrganiserCancelled(w, opp))
    .map((opp) => buildOpportunityView(w, opp))
    .filter((v) => compareDates(v.date, scope.dateFrom) >= 0 && compareDates(v.date, scope.dateTo) <= 0)
    .filter((v) => !scope.area || v.area === scope.area)
    .filter((v) => !scope.cause || v.cause === scope.cause)
    .filter((v) => !scope.virtualOnly || v.format === 'virtual')
    .filter((v) => !scope.teamFriendly || v.teamFriendly)
    .filter((v) => matchesFocus(v, scope.focus))
    .sort(compareRelevance);

  const page: OpportunityPage = {
    items,
    total: items.length,
    scope,
    counts: countsFor(items),
    areaChoices: AREAS.slice(),
    notices: location.notices
  };
  if (items.length === 0) page.emptyState = buildEmptyState(w, scope);
  return page;
};
