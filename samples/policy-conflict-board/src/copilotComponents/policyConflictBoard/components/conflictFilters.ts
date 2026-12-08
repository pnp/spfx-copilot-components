import type { IConflictAction, IPolicyConflict, TSeverity } from '../models/IPolicyConflict';

const SEVERITY_ORDER: Record<TSeverity, number> = { High: 0, Medium: 1, Low: 2 };

export interface IConflictFilter {
  severity?: TSeverity;
  /** Free text matched against the topic, both document names, and both quotes. */
  query?: string;
  /** When false, conflicts that already have a decision are left out. */
  showResolved?: boolean;
}

/** The newest decision recorded for a conflict, if any. */
export const latestActionFor = (actions: IConflictAction[], conflictId: string): IConflictAction | undefined =>
  actions
    .filter((action) => action.conflictId === conflictId)
    .sort((x, y) => (y.created || '').localeCompare(x.created || ''))[0];

/** Conflicts sorted by severity (High first), then topic. */
export const sortConflicts = (conflicts: IPolicyConflict[]): IPolicyConflict[] =>
  [...conflicts].sort((x, y) =>
    SEVERITY_ORDER[x.severity] - SEVERITY_ORDER[y.severity] || x.topic.localeCompare(y.topic));

const containsText = (value: string | undefined, query: string): boolean =>
  (value || '').toLowerCase().indexOf(query) !== -1;

/** Applies the severity, text, and decided filters used by both the inline card and the full-screen board. */
export const filterConflicts = (
  conflicts: IPolicyConflict[],
  actions: IConflictAction[],
  filter: IConflictFilter
): IPolicyConflict[] => {
  const query = (filter.query || '').trim().toLowerCase();
  return conflicts.filter((conflict) => {
    if (filter.severity && conflict.severity !== filter.severity) {
      return false;
    }
    if (filter.showResolved === false && latestActionFor(actions, conflict.id)) {
      return false;
    }
    if (!query) {
      return true;
    }
    return containsText(conflict.topic, query) ||
      containsText(conflict.a.document, query) || containsText(conflict.b.document, query) ||
      containsText(conflict.a.quote, query) || containsText(conflict.b.quote, query);
  });
};

/** The conflict the inline card highlights: the first undecided one that matches the requested filters. */
export const selectTopConflict = (
  conflicts: IPolicyConflict[],
  actions: IConflictAction[],
  filter: IConflictFilter
): IPolicyConflict | undefined =>
  filterConflicts(sortConflicts(conflicts), actions, { ...filter, showResolved: false })[0];
