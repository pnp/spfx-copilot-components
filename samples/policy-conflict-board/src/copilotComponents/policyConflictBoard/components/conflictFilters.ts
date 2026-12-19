import type { IConflictAction, IPolicyConflict, TSeverity } from '../models/IPolicyConflict';

const SEVERITY_ORDER: Record<TSeverity, number> = { High: 0, Medium: 1, Low: 2 };

export interface IConflictFilter {
  severity?: TSeverity;
  /** Matched against the conflict topic only. */
  topic?: string;
  /** Matched against the names of the two documents only. */
  document?: string;
  /** Free text matched against the topic, both document names, and both quotes. */
  query?: string;
  /** When false, conflicts that already have a decision are left out. */
  showResolved?: boolean;
}

/** Turns "high", " HIGH " and similar into a known severity, or undefined. */
export const normalizeSeverity = (value: unknown): TSeverity | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }
  const lower = value.trim().toLowerCase();
  return (Object.keys(SEVERITY_ORDER) as TSeverity[]).find((level) => level.toLowerCase() === lower);
};

/** The newest decision recorded for a conflict, if any. */
export const latestActionFor = (actions: IConflictAction[], conflictId: string): IConflictAction | undefined =>
  actions
    .filter((action) => action.conflictId === conflictId)
    .sort((x, y) => (y.created || '').localeCompare(x.created || ''))[0];

/** Conflicts sorted by severity (High first), then topic. */
export const sortConflicts = (conflicts: IPolicyConflict[]): IPolicyConflict[] =>
  [...conflicts].sort((x, y) =>
    (SEVERITY_ORDER[x.severity] ?? 3) - (SEVERITY_ORDER[y.severity] ?? 3) || (x.topic || '').localeCompare(y.topic || ''));

const normalizeText = (value: string | undefined): string => (value || '').trim().toLowerCase();

const containsText = (value: string | undefined, query: string): boolean =>
  (value || '').toLowerCase().indexOf(query) !== -1;

/** Applies every supplied filter; all of them must match. Used by both the inline card and the full-screen board. */
export const filterConflicts = (
  conflicts: IPolicyConflict[],
  actions: IConflictAction[],
  filter: IConflictFilter
): IPolicyConflict[] => {
  const severity = normalizeSeverity(filter.severity);
  const topic = normalizeText(filter.topic);
  const document = normalizeText(filter.document);
  const query = normalizeText(filter.query);
  return conflicts.filter((conflict) => {
    if (severity && conflict.severity !== severity) {
      return false;
    }
    if (filter.showResolved === false && latestActionFor(actions, conflict.id)) {
      return false;
    }
    if (topic && !containsText(conflict.topic, topic)) {
      return false;
    }
    if (document && !containsText(conflict.a?.document, document) && !containsText(conflict.b?.document, document)) {
      return false;
    }
    if (!query) {
      return true;
    }
    return containsText(conflict.topic, query) ||
      containsText(conflict.a?.document, query) || containsText(conflict.b?.document, query) ||
      containsText(conflict.a?.quote, query) || containsText(conflict.b?.quote, query);
  });
};

/** True when any filter that can hide conflicts is set. */
export const hasActiveFilter = (filter: IConflictFilter): boolean =>
  Boolean(normalizeSeverity(filter.severity) || normalizeText(filter.topic) || normalizeText(filter.document) || normalizeText(filter.query));

/** The conflict the inline card highlights: the first undecided one that matches the requested filters. */
export const selectTopConflict = (
  conflicts: IPolicyConflict[],
  actions: IConflictAction[],
  filter: IConflictFilter
): IPolicyConflict | undefined =>
  filterConflicts(sortConflicts(conflicts), actions, { ...filter, showResolved: false })[0];
