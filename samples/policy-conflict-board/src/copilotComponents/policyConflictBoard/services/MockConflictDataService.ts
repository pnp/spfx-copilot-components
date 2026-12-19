import { getMockConflictReport } from '../data/mockConflictReport';
import type { IConflictAction, IConflictReport, IPolicyConflict, TDecision } from '../models/IPolicyConflict';
import { getOutdatedDocument, type IConflictDataService } from './IConflictDataService';
import { normalizeReport } from './normalizeReport';

/** In-memory data service. Decisions last until the component is closed. */
export class MockConflictDataService implements IConflictDataService {
  public readonly sourceLabel: string = 'Sample data';
  public readonly isLive: boolean = false;
  private readonly _actions: IConflictAction[] = [];

  public async getReport(): Promise<IConflictReport> {
    return normalizeReport(getMockConflictReport());
  }

  public async getActions(): Promise<IConflictAction[]> {
    return [...this._actions];
  }

  public async saveDecision(conflict: IPolicyConflict, decision: TDecision, note: string): Promise<IConflictAction> {
    const action: IConflictAction = {
      id: this._actions.length + 1,
      conflictId: conflict.id,
      topic: conflict.topic,
      decision,
      outdatedDocument: getOutdatedDocument(conflict, decision),
      note,
      status: decision === 'Intended difference' ? 'Done' : 'Open',
      created: new Date().toISOString()
    };
    this._actions.push(action);
    return action;
  }
}
