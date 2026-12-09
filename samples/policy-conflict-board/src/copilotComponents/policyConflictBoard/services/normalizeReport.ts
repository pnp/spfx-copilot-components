import { normalizeSeverity } from '../components/conflictFilters';
import type { IConflictReport, IPolicyConflict, IStatement } from '../models/IPolicyConflict';

const text = (value: unknown): string => (typeof value === 'string' ? value : value === undefined || value === null ? '' : String(value));

const statement = (value: unknown): IStatement | undefined => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }
  const raw = value as Record<string, unknown>;
  const document = text(raw.document).trim();
  if (!document) {
    return undefined;
  }
  return {
    document,
    url: text(raw.url) || undefined,
    location: text(raw.location),
    quote: text(raw.quote)
  };
};

const slug = (value: string): string =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'conflict';

/**
 * Makes a report safe to display. The JSON is written by an AI skill, so it can
 * vary: entries without two documents are dropped, severity casing is fixed,
 * missing text becomes empty, and repeated ids get a numeric suffix so a
 * decision on one conflict never marks another as resolved. The first use of
 * an id is kept unchanged, so decisions that were already saved still match.
 */
export const normalizeReport = (report: IConflictReport): IConflictReport => {
  const seen = new Map<string, number>();
  const conflicts: IPolicyConflict[] = [];
  for (const entry of report.conflicts || []) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    const a = statement(entry.a);
    const b = statement(entry.b);
    if (!a || !b) {
      continue;
    }
    const topic = text(entry.topic).trim() || `${a.document} / ${b.document}`;
    const baseId = text(entry.id).trim() || slug(topic);
    const count = (seen.get(baseId) || 0) + 1;
    seen.set(baseId, count);
    const newer = entry.newer === 'A' || entry.newer === 'B' ? entry.newer : 'Unknown';
    conflicts.push({
      ...entry,
      id: count === 1 ? baseId : `${baseId}-${count}`,
      topic,
      severity: normalizeSeverity(entry.severity) || 'Medium',
      finding: text(entry.finding).toLowerCase().indexOf('possible') === 0 ? 'Possible conflict' : 'Conflict',
      a,
      b,
      newer,
      effect: text(entry.effect)
    });
  }
  return { ...report, conflicts };
};
