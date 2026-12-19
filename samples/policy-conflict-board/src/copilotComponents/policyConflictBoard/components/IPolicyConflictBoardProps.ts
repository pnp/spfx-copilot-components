import type {
  ICopilotComponentHostContext,
  SPCopilotDisplayMode
} from '@microsoft/sp-copilot-component';
import type { IConflictDataService } from '../services/IConflictDataService';

export interface IPolicyConflictBoardStrings {
  Title: string;
  ReviewAllLabel: string;
  LoadingLabel: string;
  ErrorTitle: string;
  NoConflictsLabel: string;
  NoMatchesLabel: string;
  SampleDataLabel: string;
  LiveDataLabel: string;
  DocumentsReadLabel: string;
  RulesLabel: string;
  ConsistentLabel: string;
  UnresolvedLabel: string;
  ResolvedLabel: string;
  TopConflictLabel: string;
  NewerLabel: string;
  NewerBasisLabel: string;
  EffectLabel: string;
  SearchPlaceholder: string;
  AllSeveritiesLabel: string;
  ShowResolvedLabel: string;
  DecisionLabel: string;
  DecisionAButton: string;
  DecisionBButton: string;
  NeedsReviewButton: string;
  IntendedButton: string;
  NotePlaceholder: string;
  SavingLabel: string;
  SavedLabel: string;
  TaskCreatedLabel: string;
  DecidedByLabel: string;
  DraftUpdateLabel: string;
  SummarizeLabel: string;
  OpenReportLabel: string;
  SampleNotice: string;
  ConflictLabel: string;
  PossibleConflictLabel: string;
  ReadOnlyNotice: string;
  SampleReadOnlyNotice: string;
  SampleSavedLabel: string;
  SampleTaskLabel: string;
  FixNeededLabel: string;
  TopicFilterLabel: string;
  DocumentFilterLabel: string;
  ClearFilterLabel: string;
}

export interface IPolicyConflictBoardProps {
  dataService: IConflictDataService;
  severity?: string;
  topic?: string;
  document?: string;
  hostContext: ICopilotComponentHostContext;
  onRequestDisplayMode: (mode: SPCopilotDisplayMode) => Promise<void>;
  onSendFollowUp: (message: string) => Promise<boolean>;
  targetDocument: Document | undefined;
  strings: IPolicyConflictBoardStrings;
}
