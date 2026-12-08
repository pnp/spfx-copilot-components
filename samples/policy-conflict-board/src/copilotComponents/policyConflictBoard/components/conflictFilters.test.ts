import { getMockConflictReport } from '../data/mockConflictReport';
import type { IConflictAction } from '../models/IPolicyConflict';
import { filterConflicts, selectTopConflict, sortConflicts } from './conflictFilters';

describe('Policy Conflict Board filters', () => {
  const conflicts = getMockConflictReport().conflicts;

  it('shows no top conflict when the requested severity has no matches', () => {
    expect(conflicts.some((conflict) => conflict.severity === 'Low')).toBe(false);
    expect(selectTopConflict(conflicts, [], { severity: 'Low' })).toBeUndefined();
  });

  it('picks the top conflict from the requested severity only', () => {
    const top = selectTopConflict(conflicts, [], { severity: 'Medium' });
    expect(top).toBeDefined();
    expect(top?.severity).toBe('Medium');
  });

  it('applies the requested topic or document text to the top conflict', () => {
    const top = selectTopConflict(conflicts, [], { query: 'handbook' });
    expect(top).toBeDefined();
    expect(`${top?.a.document} ${top?.b.document}`.toLowerCase()).toContain('handbook');
  });

  it('skips conflicts that already have a decision', () => {
    const first = sortConflicts(conflicts)[0];
    const decided: IConflictAction[] = [{ conflictId: first.id, topic: first.topic, decision: 'A is correct', status: 'Open' }];
    expect(selectTopConflict(conflicts, decided, {})?.id).not.toBe(first.id);
    expect(filterConflicts(conflicts, decided, { showResolved: false }).some((conflict) => conflict.id === first.id)).toBe(false);
  });

  it('returns every conflict when no filter is set', () => {
    expect(filterConflicts(conflicts, [], {})).toHaveLength(conflicts.length);
  });
});
