export type TSeverity = 'High' | 'Medium' | 'Low';
export type TFinding = 'Conflict' | 'Possible conflict';
export type TDecision = 'A is correct' | 'B is correct' | 'Needs review' | 'Intended difference';

/** One side of a conflict: an exact quote from a source document. */
export interface IStatement {
  document: string;
  url?: string;
  location: string;
  quote: string;
}

export interface IPolicyConflict {
  id: string;
  topic: string;
  severity: TSeverity;
  finding: TFinding;
  a: IStatement;
  b: IStatement;
  /** Which statement comes from the newer document. */
  newer: 'A' | 'B' | 'Unknown';
  newerBasis?: string;
  effect: string;
}

/** The JSON companion file written by the policy-conflict-finder skill. */
export interface IConflictReport {
  library: string;
  generated: string;
  documentsRead: number;
  documentsSkipped: number;
  rulesExtracted: number;
  consistentTopics: number;
  reportUrl?: string;
  conflicts: IPolicyConflict[];
}

/** A decision an owner recorded for a conflict (one item in the actions list). */
export interface IConflictAction {
  id?: number;
  conflictId: string;
  topic: string;
  decision: TDecision;
  outdatedDocument?: string;
  note?: string;
  status: 'Open' | 'Done';
  createdBy?: string;
  created?: string;
}
