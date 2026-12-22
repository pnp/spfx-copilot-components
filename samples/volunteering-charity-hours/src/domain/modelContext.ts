import { formatWeekdayIso } from './dates';
import { formatHours } from './hours';
import {
  HoursDraft,
  HoursValidation,
  MyVolunteeringModel,
  OpportunityPage,
  OpportunityView,
  Receipt
} from './types';

import { cleanText, isLoneSurrogate } from './text';

/** Internal budget. The host limit is larger, so this leaves headroom. */
export const MODEL_CONTEXT_BUDGET_BYTES = 2048;
export const TRUNCATION_MARKER = '\u2026(truncated)';
const TITLE_MAX = 60;
const TITLE_MAX_SHORT = 24;
const SCOPE_MAX_SHORT = 40;
const ELLIPSIS = '...';

/** UTF-8 length without TextEncoder (jsdom/older hosts). Lone surrogates count as U+FFFD (3 bytes). */
export const utf8ByteLength = (text: string): number => {
  let bytes = 0;
  Array.from(text).forEach((ch) => {
    if (isLoneSurrogate(ch)) {
      bytes += 3;
      return;
    }
    const cp = ch.codePointAt(0) as number;
    bytes += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  });
  return bytes;
};

/** Truncates by code points (never splits a surrogate pair) to at most `max` code points, ending "...". */
export const truncateText = (text: string, max: number): string => {
  const points = Array.from(cleanText(text));
  if (points.length <= max) return points.join('');
  return points.slice(0, Math.max(0, max - ELLIPSIS.length)).join('') + ELLIPSIS;
};

interface Level {
  top: number;
  title: number;
  scope: number;
}

const LEVELS: Level[] = [
  { top: 5, title: TITLE_MAX, scope: Infinity },
  { top: 4, title: TITLE_MAX, scope: Infinity },
  { top: 3, title: TITLE_MAX, scope: Infinity },
  { top: 2, title: TITLE_MAX, scope: Infinity },
  { top: 1, title: TITLE_MAX, scope: Infinity },
  { top: 0, title: TITLE_MAX, scope: Infinity },
  { top: 0, title: TITLE_MAX_SHORT, scope: Infinity },
  { top: 0, title: TITLE_MAX_SHORT, scope: SCOPE_MAX_SHORT }
];

/**
 * Renders at the least-lossy level that fits. Any loss appends the truncation marker, and the final
 * fallback cuts by code points, so the result is always within budget and valid UTF-8.
 */
const fit = (render: (level: Level) => string[], budgetBytes: number): string => {
  for (let i = 0; i < LEVELS.length; i++) {
    const text = render(LEVELS[i]).join('\n');
    if (i === 0) {
      if (utf8ByteLength(text) <= budgetBytes) return text;
      continue;
    }
    const withMarker = text + '\n' + TRUNCATION_MARKER;
    if (utf8ByteLength(withMarker) <= budgetBytes) return withMarker;
  }
  const points = Array.from(render(LEVELS[LEVELS.length - 1]).join('\n'));
  const markerBytes = utf8ByteLength('\n' + TRUNCATION_MARKER);
  let used = 0;
  const kept: string[] = [];
  for (let i = 0; i < points.length; i++) {
    const size = utf8ByteLength(points[i]);
    if (used + size + markerBytes > budgetBytes) break;
    used += size;
    kept.push(points[i]);
  }
  return kept.join('') + '\n' + TRUNCATION_MARKER;
};

const clip = (text: string, max: number): string => (max === Infinity ? cleanText(text) : truncateText(text, max));

const clipLine = (text: string, max: number): string => (max === Infinity || text.length <= max ? text : truncateText(text, max));

const spacesLabel = (v: OpportunityView): string => {
  if (v.signUpState === 'closed') return 'closed';
  if (v.signUpState === 'cancelled') return 'cancelled';
  if (v.signUpState === 'waitlistOpen') return 'full (waitlist open)';
  if (v.signUpState === 'full') return 'full';
  return v.spacesLeft + (v.spacesLeft === 1 ? ' space left' : ' spaces left');
};

// ----- Discovery -----

export type DiscoveryFlow = 'browsing' | 'review' | 'confirmed' | 'waitlisted' | 'cancelled' | 'error';

export interface DiscoverySummaryInput {
  page: OpportunityPage;
  selected?: { id: string; title: string };
  flow: DiscoveryFlow;
}

export const buildDiscoverySummary = (
  input: DiscoverySummaryInput,
  budgetBytes: number = MODEL_CONTEXT_BUDGET_BYTES
): string => {
  const { page } = input;
  const scope = page.scope;
  const counts = page.counts;
  return fit(
    (level) => {
      const top = page.items.slice(0, level.top).map(
        (v, i) =>
          i + 1 + ') ' + v.id + ' ' + clip(v.title, level.title) + ' ' + formatWeekdayIso(v.date) + ' ' + v.area + ' ' + spacesLabel(v) +
          (v.teamFriendly ? ' team-friendly' : '') + (v.needsVolunteers ? ' urgent' : '')
      );
      const scopeText =
        'scope: ' + (scope.area ? scope.area : 'all areas') + '; ' + scope.dateFrom + '..' + scope.dateTo +
        '; filters: ' + (scope.cause ? scope.cause : 'any') + ', virtual=' + (scope.virtualOnly ? 'yes' : 'no') +
        ', team=' + (scope.teamFriendly ? 'yes' : 'no') + ', focus=' + scope.focus;
      return [
        'GiveTime discovery',
        'source: GiveTime fictional demo data; no profile or user location is used',
        clipLine(scopeText, level.scope),
        'results: ' + page.items.length + ' shown of ' + page.total + ' match',
        'virtual: ' + counts.virtual + '; teamFriendly: ' + counts.teamFriendly + '; almostFull: ' + counts.almostFull +
          '; fullWithWaitlist: ' + counts.fullWithWaitlist + '; needsVolunteers: ' + counts.needsVolunteers +
          '; signUpClosed: ' + counts.signUpClosed + '; blocked: ' + counts.blocked,
        'top: ' + (top.length > 0 ? top.join('; ') : 'none'),
        'selected: ' + (input.selected ? input.selected.id + ' ' + clip(input.selected.title, level.title) : 'none'),
        'flow: ' + input.flow
      ];
    },
    budgetBytes
  );
};

// ----- My volunteering -----

export type MyVolunteeringFlow = 'viewing' | 'reviewCancel' | 'cancelled' | 'leftWaitlist' | 'error';

export interface MyVolunteeringSummaryInput {
  model: MyVolunteeringModel;
  flow: MyVolunteeringFlow;
}

export const buildMyVolunteeringSummary = (
  input: MyVolunteeringSummaryInput,
  budgetBytes: number = MODEL_CONTEXT_BUDGET_BYTES
): string => {
  const m = input.model;
  const confirmed = m.upcoming.filter((c) => c.status === 'confirmed');
  const open = m.notices.filter((n) => !n.acknowledged);
  return fit(
    (level) => {
      const next = confirmed[0];
      const waitFirst = m.waitlist[0];
      return [
        'GiveTime my volunteering',
        'year: ' + m.year + '; section: ' + m.focus,
        'upcoming: ' + confirmed.length + '; next: ' +
          (next ? next.activityId + ' ' + clip(next.title, level.title) + ' ' + formatWeekdayIso(next.date) : 'none'),
        'waitlisted: ' + m.waitlist.length + '; ' +
          (waitFirst
            ? waitFirst.activityId + ' ' + clip(waitFirst.title, level.title) + ' position ' + waitFirst.position + ' of ' + waitFirst.total
            : 'none'),
        'hours verified: ' + formatHours(m.impact.verifiedHours) + '; pending: ' + formatHours(m.impact.pendingHours) +
          '; needsInformation: ' + formatHours(m.impact.needsInformationHours) + '; rejected: ' + formatHours(m.impact.rejectedHours),
        'goal: ' + formatHours(m.impact.goalHours) + ' (' + m.impact.percentVerified + '% verified)',
        'allowance: ' + formatHours(m.allowance.totalHours) + ' total; verifiedUsed ' + formatHours(m.allowance.verifiedUsed) +
          '; pendingReserved ' + formatHours(m.allowance.pendingReserved) +
          '; availableAfterPending ' + formatHours(m.allowance.availableAfterPending),
        'notices: ' + open.length + ' (organiserCancelled ' + open.filter((n) => n.kind === 'organiserCancelled').length +
          ', rescheduled ' + open.filter((n) => n.kind === 'rescheduled').length + ')',
        'flow: ' + input.flow
      ];
    },
    budgetBytes
  );
};

// ----- Hours draft -----

export type HoursDraftStatus = 'draft' | 'reviewing' | 'submitted' | 'error';

export interface HoursDraftSummaryInput {
  draft: HoursDraft;
  status: HoursDraftStatus;
  /** Title of the chosen activity or independent charity, when one is chosen. */
  subjectTitle?: string;
  validation?: HoursValidation;
  availableAfterPending: number;
}

export const buildHoursDraftSummary = (
  input: HoursDraftSummaryInput,
  budgetBytes: number = MODEL_CONTEXT_BUDGET_BYTES
): string => {
  const d = input.draft;
  const v = input.validation;
  const subject = d.activityId
    ? d.activityId + ' ' + (input.subjectTitle || '')
    : d.charityId
      ? 'independent ' + (input.subjectTitle || '')
      : 'missing';
  const validation = !v
    ? 'not checked'
    : v.ok
      ? 'ok'
      : v.issues.length + (v.issues.length === 1 ? ' issue' : ' issues') + ': ' + v.issues.map((i) => i.code).join(',');
  return fit(
    (level) => [
      'GiveTime hours draft',
      'status: ' + input.status,
      'activity: ' + (d.activityId || d.charityId ? clip(subject, level.title + 12) : subject),
      'date: ' + (d.date ? cleanText(String(d.date)).slice(0, 10) : 'missing') + '; hours: ' +
        (d.hours !== undefined && typeof d.hours === 'number' && isFinite(d.hours) ? formatHours(d.hours) : 'missing') +
        '; timeType: ' + (d.timeType ? d.timeType : 'missing'),
      'validation: ' + validation,
      'allowanceRemaining: ' + formatHours(input.availableAfterPending)
    ],
    budgetBytes
  );
};

// ----- Receipt -----

export const buildReceiptSummary = (receipt: Receipt, budgetBytes: number = MODEL_CONTEXT_BUDGET_BYTES): string =>
  fit(
    (level) => [
      'GiveTime receipt',
      'id: ' + receipt.id,
      'action: ' + receipt.action,
      'subject: ' + receipt.subjectId + ' ' + clip(receipt.subjectTitle, level.title),
      'status: ' + receipt.status,
      'at: ' + receipt.at,
      'note: ' + clip(receipt.note, 120)
    ],
    budgetBytes
  );
