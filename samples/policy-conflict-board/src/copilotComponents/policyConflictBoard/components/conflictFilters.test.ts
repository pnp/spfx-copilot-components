import { getMockConflictReport } from '../data/mockConflictReport';
import type { IConflictAction } from '../models/IPolicyConflict';
import { filterConflicts, hasActiveFilter, latestActionFor, normalizeSeverity, selectTopConflict, sortConflicts } from './conflictFilters';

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

  it('applies the requested document to the top conflict', () => {
    const top = selectTopConflict(conflicts, [], { document: 'handbook' });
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

  it('applies topic and document together', () => {
    expect(filterConflicts(conflicts, [], { topic: 'expense', document: 'Employee Handbook' })).toHaveLength(0);
    expect(selectTopConflict(conflicts, [], { topic: 'expense', document: 'Employee Handbook' })).toBeUndefined();
    expect(filterConflicts(conflicts, [], { topic: 'expense', document: 'Finance Expense SOP' }).map((c) => c.id))
      .toEqual(['expense-claim-deadline']);
  });

  it('applies severity, topic and document together', () => {
    expect(filterConflicts(sortConflicts(conflicts), [], { severity: 'Medium', topic: 'premium', document: 'Employee Handbook' }).map((c) => c.id))
      .toEqual(['premium-economy-threshold']);
  });

  it('matches the topic filter against topics only', () => {
    const results = filterConflicts(conflicts, [], { topic: 'travel' });
    expect(results.length).toBeGreaterThan(0);
    results.forEach((c) => expect(c.topic.toLowerCase()).toContain('travel'));
    expect(selectTopConflict(conflicts, [], { topic: 'expense' })?.id).toBe('expense-claim-deadline');
  });

  it('matches the document filter against document names only', () => {
    const results = filterConflicts(conflicts, [], { document: 'finance expense sop' });
    expect(results.length).toBeGreaterThan(0);
    results.forEach((c) => expect([c.a.document, c.b.document]).toContain('Finance Expense SOP'));
  });

  it('keeps free-text search across topics, documents and quotes', () => {
    expect(filterConflicts(conflicts, [], { query: 'line manager' }).map((c) => c.id)).toEqual(['international-approver']);
  });

  it('accepts severity in any casing', () => {
    expect(normalizeSeverity(' high ')).toBe('High');
    expect(normalizeSeverity('MEDIUM')).toBe('Medium');
    expect(normalizeSeverity('urgent')).toBeUndefined();
    expect(filterConflicts(conflicts, [], { severity: 'high' as never }).length).toBe(3);
  });

  it('ignores blank filters', () => {
    expect(filterConflicts(conflicts, [], { topic: '   ', document: '', query: ' ' })).toHaveLength(conflicts.length);
    expect(hasActiveFilter({ topic: '  ' })).toBe(false);
    expect(hasActiveFilter({ document: 'x' })).toBe(true);
  });

  it('uses the newest decision for a conflict', () => {
    const actions: IConflictAction[] = [
      { conflictId: 'a', topic: 't', decision: 'A is correct', status: 'Open', created: '2026-12-01T10:00:00Z' },
      { conflictId: 'a', topic: 't', decision: 'B is correct', status: 'Open', created: '2026-12-02T10:00:00Z' }
    ];
    expect(latestActionFor(actions, 'a')?.decision).toBe('B is correct');
  });
});
