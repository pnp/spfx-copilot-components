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
  const entries = (report.conflicts || []).filter((entry) => entry && typeof entry === 'object');
  // Every id the report already uses is reserved, so a generated suffix never takes another entry's own id.
  const reserved = new Set<string>(entries.map((entry) => text(entry.id).trim()).filter(Boolean));
  const used = new Set<string>();
  const uniqueId = (baseId: string, isOwnId: boolean): string => {
    if (!used.has(baseId) && (isOwnId || !reserved.has(baseId))) {
      return baseId;
    }
    let n = 2;
    while (used.has(`${baseId}-${n}`) || reserved.has(`${baseId}-${n}`)) {
      n += 1;
    }
    return `${baseId}-${n}`;
  };

  const conflicts: IPolicyConflict[] = [];
  for (const entry of entries) {
    const a = statement(entry.a);
    const b = statement(entry.b);
    if (!a || !b) {
      continue;
    }
    const topic = text(entry.topic).trim() || `${a.document} / ${b.document}`;
    const ownId = text(entry.id).trim();
    const id = uniqueId(ownId || slug(topic), Boolean(ownId));
    used.add(id);
    const newer = entry.newer === 'A' || entry.newer === 'B' ? entry.newer : 'Unknown';
    conflicts.push({
      ...entry,
      id,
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
