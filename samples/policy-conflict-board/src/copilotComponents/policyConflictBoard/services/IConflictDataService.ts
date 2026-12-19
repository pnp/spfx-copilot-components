import type { IConflictAction, IConflictReport, IPolicyConflict, TDecision } from '../models/IPolicyConflict';

export interface IConflictDataService {
  readonly sourceLabel: string;
  readonly isLive: boolean;
  getReport(): Promise<IConflictReport>;
  getActions(): Promise<IConflictAction[]>;
  saveDecision(conflict: IPolicyConflict, decision: TDecision, note: string): Promise<IConflictAction>;
}

/** The document that needs updating for a decision, if the decision names one. */
export const getOutdatedDocument = (conflict: IPolicyConflict, decision: TDecision): string | undefined => {
  if (decision === 'A is correct') {
    return conflict.b.document;
  }
  if (decision === 'B is correct') {
    return conflict.a.document;
  }
  return undefined;
};
