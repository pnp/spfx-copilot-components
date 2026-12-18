import { DateOnly, addDays, compareDates, isValidDateOnly, janFirst, yearOf } from './dates';
import { MAX_HOURS_PER_ENTRY, MIN_HOURS } from './hours';
import { MAX_LOCATION_LENGTH, SearchRequest } from './query';
import { cleanText } from './text';
import { CAUSES, Cause, FOCUS_FILTERS, FocusFilter, HoursDraft, MY_FOCUS_VALUES, MyFocus, TIME_TYPES, TimeType } from './types';

/** Tool arguments arrive from a model, so every value is treated as untrusted and of unknown type. */
export type RawArguments = Record<string, unknown>;

export interface ArgNotice {
  /** The argument the notice is about. */
  field: string;
  /** Always shown to the user; an adjusted or ignored value is never silent. */
  message: string;
}

export interface NormalisedFind {
  request: SearchRequest;
  notices: ArgNotice[];
}

export interface NormalisedShow {
  request: { focus: MyFocus; year: number };
  notices: ArgNotice[];
}

export interface NormalisedLog {
  draft: HoursDraft;
  notices: ArgNotice[];
}

export const MAX_FUTURE_DAYS = 180;
export const MAX_ID_LENGTH = 20;
const ECHO_LIMIT = 24;
const ID_PATTERN = /^(OPP|HIST)-\d{1,3}$/;
const CHARITY_PATTERN = /^CH-\d{1,3}$/;

const isAbsent = (value: unknown): boolean =>
  value === undefined || value === null || (typeof value === 'string' && cleanText(value) === '');

/** A short, single-line echo of a value, so a notice stays bounded however long the argument was. */
export const echo = (value: unknown): string => {
  const text = typeof value === 'string' ? cleanText(value) : typeof value === 'number' || typeof value === 'boolean' ? String(value) : typeof value;
  const points = Array.from(text);
  return '\u201c' + (points.length > ECHO_LIMIT ? points.slice(0, ECHO_LIMIT - 1).join('') + '\u2026' : text) + '\u201d';
};

const enumValue = <T extends string>(values: readonly T[], value: unknown): T | undefined => {
  if (typeof value !== 'string') return undefined;
  const lower = cleanText(value).toLowerCase();
  return values.find((v) => v.toLowerCase() === lower);
};

const oneOf = (values: readonly string[]): string => values.join(', ');

type Notify = (field: string, message: string) => void;

const makeNotifier = (): { notices: ArgNotice[]; notify: Notify } => {
  const notices: ArgNotice[] = [];
  return { notices, notify: (field, message) => notices.push({ field, message }) };
};

const readEnum = <T extends string>(
  raw: RawArguments,
  field: string,
  values: readonly T[],
  fallbackText: string,
  notify: Notify
): T | undefined => {
  const value = raw[field];
  if (isAbsent(value)) return undefined;
  const match = enumValue(values, value);
  if (match === undefined) {
    notify(field, field + ' ' + echo(value) + ' isn\u2019t one of ' + oneOf(values) + ', so it wasn\u2019t used. ' + fallbackText);
  }
  return match;
};

const readBoolean = (raw: RawArguments, field: string, fallbackText: string, notify: Notify): boolean | undefined => {
  const value = raw[field];
  if (isAbsent(value)) return undefined;
  if (typeof value === 'boolean') return value;
  notify(field, field + ' ' + echo(value) + ' isn\u2019t true or false, so it wasn\u2019t used. ' + fallbackText);
  return undefined;
};

const readDate = (raw: RawArguments, field: string, notify: Notify): DateOnly | undefined => {
  const value = raw[field];
  if (isAbsent(value)) return undefined;
  const text = typeof value === 'string' ? cleanText(value) : '';
  if (!isValidDateOnly(text)) {
    notify(field, field + ' ' + echo(value) + ' isn\u2019t a real date in YYYY-MM-DD form, so it wasn\u2019t used.');
    return undefined;
  }
  return text;
};

export const normaliseFindArguments = (raw: RawArguments, today: DateOnly): NormalisedFind => {
  const { notices, notify } = makeNotifier();
  const request: SearchRequest = {};

  const cause = readEnum<Cause>(raw, 'cause', CAUSES, 'Showing all causes.', notify);
  if (cause) request.cause = cause;

  const focus = readEnum<FocusFilter>(raw, 'focus', FOCUS_FILTERS, 'Showing recommended opportunities.', notify);
  if (focus) request.focus = focus;

  const virtualOnly = readBoolean(raw, 'virtualOnly', 'Showing virtual and in-person opportunities.', notify);
  if (virtualOnly !== undefined) request.virtualOnly = virtualOnly;
  const teamFriendly = readBoolean(raw, 'teamFriendly', 'Showing all opportunities.', notify);
  if (teamFriendly !== undefined) request.teamFriendly = teamFriendly;

  const location = raw.locationLabel;
  if (!isAbsent(location)) {
    if (typeof location !== 'string') {
      notify('locationLabel', 'locationLabel ' + echo(location) + ' isn\u2019t text, so it wasn\u2019t used. Pick an area below.');
    } else if (cleanText(location).length > MAX_LOCATION_LENGTH) {
      notify(
        'locationLabel',
        'The place name is longer than ' + MAX_LOCATION_LENGTH + ' characters, so it wasn\u2019t used. Showing recommended opportunities in all areas \u2014 pick an area below.'
      );
    } else {
      // The domain matches it to a fictional area, or returns its own visible "fictional areas" notice.
      request.locationLabel = cleanText(location);
    }
  }

  let dateFrom = readDate(raw, 'dateFrom', notify);
  let dateTo = readDate(raw, 'dateTo', notify);
  const latest = addDays(today, MAX_FUTURE_DAYS);

  if (dateFrom && dateTo && compareDates(dateFrom, dateTo) > 0) {
    notify('dateFrom', 'dateFrom ' + dateFrom + ' was after dateTo ' + dateTo + ', so the two dates were swapped.');
    const swap = dateFrom;
    dateFrom = dateTo;
    dateTo = swap;
  }
  if (dateFrom && compareDates(dateFrom, latest) > 0) {
    notify('dateFrom', 'dateFrom ' + dateFrom + ' is more than ' + MAX_FUTURE_DAYS + ' days away, so it wasn\u2019t used.');
    dateFrom = undefined;
  }
  if (dateFrom && compareDates(dateFrom, today) < 0) {
    notify('dateFrom', 'dateFrom ' + dateFrom + ' is in the past, so the search starts today (' + today + ').');
    dateFrom = today;
  }
  if (dateTo && compareDates(dateTo, today) < 0) {
    notify('dateTo', 'dateTo ' + dateTo + ' is in the past, so it wasn\u2019t used.');
    dateTo = undefined;
  }
  if (dateTo && compareDates(dateTo, latest) > 0) {
    notify('dateTo', 'dateTo ' + dateTo + ' is more than ' + MAX_FUTURE_DAYS + ' days away, so the search ends on ' + latest + '.');
    dateTo = latest;
  }
  if (dateFrom && dateTo && compareDates(dateFrom, dateTo) > 0) {
    notify('dateFrom', 'The date range was empty after adjusting, so dateTo wasn\u2019t used.');
    dateTo = undefined;
  }
  if (dateFrom) request.dateFrom = dateFrom;
  if (dateTo) request.dateTo = dateTo;

  return { request, notices };
};

/** The demo holds records for this year and last year, so earlier years get a visible fallback. */
export const SUPPORTED_YEAR_SPAN = 1;
export const MAX_YEARS_BACK = 3;

export const normaliseShowArguments = (raw: RawArguments, today: DateOnly): NormalisedShow => {
  const { notices, notify } = makeNotifier();
  const current = yearOf(today);
  const focus = readEnum<MyFocus>(raw, 'focus', MY_FOCUS_VALUES, 'Showing upcoming volunteering.', notify) || 'upcoming';

  let year = current;
  const value = raw.year;
  if (!isAbsent(value)) {
    if (typeof value !== 'number' || !isFinite(value) || Math.floor(value) !== value) {
      notify('year', 'year ' + echo(value) + ' isn\u2019t a whole calendar year, so it wasn\u2019t used. Showing ' + current + '.');
    } else if (value > current) {
      notify('year', 'year ' + value + ' is in the future, so it wasn\u2019t used. Showing ' + current + '.');
    } else if (value < current - MAX_YEARS_BACK) {
      notify('year', 'year ' + value + ' is more than ' + MAX_YEARS_BACK + ' years ago, so it wasn\u2019t used. Showing ' + current + '.');
    } else if (value < current - SUPPORTED_YEAR_SPAN) {
      notify('year', 'This demo only holds records for ' + (current - SUPPORTED_YEAR_SPAN) + ' and ' + current + ', so ' + value + ' wasn\u2019t used. Showing ' + current + '.');
    } else {
      year = value;
    }
  }
  return { request: { focus, year }, notices };
};

export const normaliseLogArguments = (raw: RawArguments, today: DateOnly): NormalisedLog => {
  const { notices, notify } = makeNotifier();
  const draft: HoursDraft = {};

  const readId = (field: 'opportunityId' | 'charityId', pattern: RegExp, example: string): string | undefined => {
    const value = raw[field];
    if (isAbsent(value)) return undefined;
    const text = typeof value === 'string' ? cleanText(value) : '';
    if (typeof value !== 'string' || text.length > MAX_ID_LENGTH || !pattern.test(text.toUpperCase())) {
      notify(field, field + ' ' + echo(value) + ' isn\u2019t a valid id such as ' + example + ', so it wasn\u2019t used. Choose it in the form.');
      return undefined;
    }
    return text.toUpperCase();
  };
  const activityId = readId('opportunityId', ID_PATTERN, 'OPP-03');
  if (activityId) draft.activityId = activityId;
  const charityId = readId('charityId', CHARITY_PATTERN, 'CH-01');
  if (charityId) draft.charityId = charityId;

  const date = readDate(raw, 'date', notify);
  if (date) {
    if (compareDates(date, today) > 0) {
      notify('date', 'date ' + date + ' is in the future, so it wasn\u2019t used. Hours can only be logged after the time was given.');
    } else if (compareDates(date, janFirst(yearOf(today) - 1)) < 0) {
      notify('date', 'date ' + date + ' is before ' + janFirst(yearOf(today) - 1) + ', so it wasn\u2019t used. Hours can be logged for this year or last year.');
    } else {
      draft.date = date;
    }
  }

  const hours = raw.hours;
  if (!isAbsent(hours)) {
    if (typeof hours !== 'number' || !isFinite(hours)) {
      notify('hours', 'hours ' + echo(hours) + ' isn\u2019t a number, so it wasn\u2019t used. Enter hours in the form.');
    } else {
      draft.hours = hours;
      if (hours < MIN_HOURS || hours > MAX_HOURS_PER_ENTRY || Math.round(hours * 2) !== hours * 2) {
        notify(
          'hours',
          'hours ' + echo(hours) + ' must be between ' + MIN_HOURS + ' and ' + MAX_HOURS_PER_ENTRY + ' in half-hour steps. It is shown unchanged in the form so you can correct it; nothing is submitted.'
        );
      }
    }
  }

  const timeType = readEnum<TimeType>(raw, 'timeType', TIME_TYPES, 'Choose the time type in the form.', notify);
  if (timeType) draft.timeType = timeType;

  return { draft, notices };
};
