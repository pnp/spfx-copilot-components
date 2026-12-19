import * as React from 'react';
import {
  Badge,
  Button,
  Field,
  FluentProvider,
  IdPrefixProvider,
  Input,
  Link,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Spinner,
  Switch,
  Text,
  Textarea,
  ToggleButton,
  makeStyles,
  mergeClasses,
  tokens,
  webDarkTheme,
  webLightTheme
} from '@fluentui/react-components';
import {
  ArrowExpand20Regular,
  CheckmarkCircle16Filled,
  ChatSparkle20Regular,
  Dismiss12Regular,
  DocumentText20Regular,
  Open16Regular,
  Search20Regular
} from '@fluentui/react-icons';

import type {
  IConflictAction,
  IConflictReport,
  IPolicyConflict,
  IStatement,
  TDecision,
  TSeverity
} from '../models/IPolicyConflict';
import type { IPolicyConflictBoardProps } from './IPolicyConflictBoardProps';
import { filterConflicts, hasActiveFilter, latestActionFor, normalizeSeverity, selectTopConflict, sortConflicts, type IConflictFilter } from './conflictFilters';
const SEVERITY_COLOR: Record<TSeverity, 'danger' | 'warning' | 'informative'> = {
  High: 'danger',
  Medium: 'warning',
  Low: 'informative'
};

const useStyles = makeStyles({
  provider: {
    backgroundColor: 'transparent',
    height: '100%'
  },
  inline: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalM
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    flexWrap: 'wrap'
  },
  spread: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalS
  },
  stats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
    gap: tokens.spacingHorizontalS
  },
  stat: {
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalS}`,
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXXS
  },
  statValue: {
    fontSize: tokens.fontSizeBase500,
    fontWeight: tokens.fontWeightSemibold,
    lineHeight: tokens.lineHeightBase500
  },
  muted: {
    color: tokens.colorNeutralForeground3
  },
  sides: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: tokens.spacingHorizontalS
  },
  statement: {
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    padding: tokens.spacingHorizontalS,
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    backgroundColor: tokens.colorNeutralBackground1
  },
  statementNewer: {
    border: `1px solid ${tokens.colorBrandStroke1}`
  },
  quote: {
    borderLeft: `3px solid ${tokens.colorNeutralStroke1}`,
    paddingLeft: tokens.spacingHorizontalS,
    fontStyle: 'italic'
  },
  full: {
    display: 'grid',
    gridTemplateColumns: 'minmax(260px, 340px) 1fr',
    gridTemplateRows: 'auto 1fr',
    gap: tokens.spacingHorizontalM,
    height: '100%',
    boxSizing: 'border-box',
    padding: tokens.spacingHorizontalM,
    overflow: 'hidden'
  },
  header: {
    gridColumn: '1 / -1',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS
  },
  sidebar: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    overflow: 'hidden',
    minHeight: 0
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    overflowY: 'auto',
    minHeight: 0,
    paddingRight: tokens.spacingHorizontalXS
  },
  listItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: tokens.spacingVerticalXXS,
    textAlign: 'left',
    padding: tokens.spacingHorizontalS,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground1,
    cursor: 'pointer',
    color: tokens.colorNeutralForeground1,
    fontFamily: tokens.fontFamilyBase,
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground1Hover
    }
  },
  listItemSelected: {
    border: `1px solid ${tokens.colorBrandStroke1}`,
    backgroundColor: tokens.colorBrandBackground2,
    ':hover': {
      backgroundColor: tokens.colorBrandBackground2Hover
    }
  },
  detail: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    overflowY: 'auto',
    minHeight: 0,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    padding: tokens.spacingHorizontalM
  },
  effect: {
    backgroundColor: tokens.colorNeutralBackground2,
    borderRadius: tokens.borderRadiusMedium,
    padding: tokens.spacingHorizontalS
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalS
  },
  history: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS
  }
});

const severityCounts = (conflicts: IPolicyConflict[]): Record<TSeverity, number> =>
  conflicts.reduce<Record<TSeverity, number>>((acc, conflict) => {
    acc[conflict.severity] += 1;
    return acc;
  }, { High: 0, Medium: 0, Low: 0 });

const formatDate = (value: string | undefined): string => {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  return isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

interface IStatementCardProps {
  label: 'A' | 'B';
  statement: IStatement;
  isNewer: boolean;
  newerLabel: string;
}

const StatementCard: React.FC<IStatementCardProps> = ({ label, statement, isNewer, newerLabel }) => {
  const styles = useStyles();
  return (
    <div className={mergeClasses(styles.statement, isNewer && styles.statementNewer)}>
      <div className={styles.spread}>
        <div className={styles.row}>
          <Badge appearance="outline" shape="circular">{label}</Badge>
          {statement.url
            ? <Link href={statement.url} target="_blank" rel="noreferrer"><Text weight="semibold">{statement.document}</Text> <Open16Regular /></Link>
            : <Text weight="semibold">{statement.document}</Text>}
        </div>
        {isNewer && <Badge appearance="tint" color="brand">{newerLabel}</Badge>}
      </div>
      <Text size={200} className={styles.muted}>{statement.location}</Text>
      <Text className={styles.quote}>&ldquo;{statement.quote}&rdquo;</Text>
    </div>
  );
};

const PolicyConflictBoard: React.FC<IPolicyConflictBoardProps> = (props) => {
  const { dataService, hostContext, strings } = props;
  const styles = useStyles();
  const isFullscreen = hostContext.displayMode === 'fullscreen';
  const theme = hostContext.theme === 'dark' ? webDarkTheme : webLightTheme;

  const [report, setReport] = React.useState<IConflictReport | undefined>();
  const [actions, setActions] = React.useState<IConflictAction[]>([]);
  const [error, setError] = React.useState<string | undefined>();
  const [loading, setLoading] = React.useState<boolean>(true);

  // Copilot's topic and document are kept apart from the free-text search box so both apply.
  const [search, setSearch] = React.useState<string>('');
  const [topic, setTopic] = React.useState<string>(props.topic || '');
  const [documentName, setDocumentName] = React.useState<string>(props.document || '');
  const [severity, setSeverity] = React.useState<TSeverity | undefined>(normalizeSeverity(props.severity));

  // The host can render again with new tool properties; follow them.
  React.useEffect(() => { setTopic(props.topic || ''); }, [props.topic]);
  React.useEffect(() => { setDocumentName(props.document || ''); }, [props.document]);
  React.useEffect(() => { setSeverity(normalizeSeverity(props.severity)); }, [props.severity]);
  const [showResolved, setShowResolved] = React.useState<boolean>(true);
  const [selectedId, setSelectedId] = React.useState<string | undefined>();
  const [note, setNote] = React.useState<string>('');
  const [saving, setSaving] = React.useState<boolean>(false);
  const [saveMessage, setSaveMessage] = React.useState<string | undefined>();
  const [saveError, setSaveError] = React.useState<string | undefined>();

  React.useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<void> => {
      setLoading(true);
      setError(undefined);
      try {
        const [loadedReport, loadedActions] = await Promise.all([dataService.getReport(), dataService.getActions()]);
        if (!cancelled) {
          setReport(loadedReport);
          setActions(loadedActions);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : String(loadError));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    load().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [dataService]);

  const sorted = React.useMemo<IPolicyConflict[]>(() => sortConflicts(report?.conflicts || []), [report]);

  const filtered = React.useMemo<IPolicyConflict[]>(
    () => filterConflicts(sorted, actions, { severity, topic, document: documentName, query: search, showResolved }),
    [sorted, search, topic, documentName, severity, showResolved, actions]);

  const selected = filtered.find((conflict) => conflict.id === selectedId) || filtered[0];
  const unresolved = sorted.filter((conflict) => !latestActionFor(actions, conflict.id));
  const counts = severityCounts(sorted);

  React.useEffect(() => {
    setNote('');
    setSaveMessage(undefined);
    setSaveError(undefined);
  }, [selected?.id]);

  const decide = async (conflict: IPolicyConflict, decision: TDecision): Promise<void> => {
    setSaving(true);
    setSaveMessage(undefined);
    setSaveError(undefined);
    try {
      const action = await dataService.saveDecision(conflict, decision, note.trim());
      setActions((current) => [action, ...current]);
      setNote('');
      const savedLabel = dataService.isLive ? strings.SavedLabel : strings.SampleSavedLabel;
      const taskLabel = dataService.isLive ? strings.TaskCreatedLabel : strings.SampleTaskLabel;
      setSaveMessage(action.outdatedDocument
        ? `${savedLabel}. ${taskLabel} ${action.outdatedDocument}.`
        : `${savedLabel}.`);
    } catch (decisionError) {
      setSaveError(decisionError instanceof Error ? decisionError.message : String(decisionError));
    } finally {
      setSaving(false);
    }
  };

  const draftOwnerUpdate = (conflict: IPolicyConflict): void => {
    const action = latestActionFor(actions, conflict.id);
    const target = action?.outdatedDocument || `${conflict.a.document} or ${conflict.b.document}`;
    props.onSendFollowUp(
      `Draft a short, polite message to the owner of ${target} about the "${conflict.topic}" conflict. ` +
      `${conflict.a.document} (${conflict.a.location}) says: "${conflict.a.quote}". ` +
      `${conflict.b.document} (${conflict.b.location}) says: "${conflict.b.quote}". ` +
      (action ? `The decision recorded was: ${action.decision}${action.note ? ` (${action.note})` : ''}. ` : '') +
      'Ask them to update the document and do not give legal advice.'
    ).catch(() => undefined);
  };

  const summarizeDecisions = (): void => {
    const lines = sorted.map((conflict) => {
      const action = latestActionFor(actions, conflict.id);
      return `- ${conflict.topic} (${conflict.severity}): ${action ? action.decision : 'undecided'}`;
    });
    props.onSendFollowUp(`Summarize these policy conflict decisions for the document owners:\n${lines.join('\n')}`)
      .catch(() => undefined);
  };

  const wrap = (content: React.ReactNode): React.ReactElement => (
    <IdPrefixProvider value="policy-conflict-board-">
      <FluentProvider theme={theme} targetDocument={props.targetDocument} className={styles.provider}>
        {content}
      </FluentProvider>
    </IdPrefixProvider>
  );

  if (loading) {
    return wrap(<div className={styles.inline}><Spinner size="small" label={strings.LoadingLabel} /></div>);
  }

  if (error || !report) {
    return wrap(
      <div className={styles.inline}>
        <MessageBar intent="error">
          <MessageBarBody>
            <MessageBarTitle>{strings.ErrorTitle}</MessageBarTitle>
            {error}
          </MessageBarBody>
        </MessageBar>
      </div>
    );
  }

  const sourceBadge = (
    <Badge appearance="tint" color={dataService.isLive ? 'success' : 'subtle'}>
      {dataService.isLive ? strings.LiveDataLabel : strings.SampleDataLabel}
    </Badge>
  );

  const severityBadges = (
    <div className={styles.row}>
      {(['High', 'Medium', 'Low'] as TSeverity[]).map((level) => (
        <Badge key={level} appearance="filled" color={SEVERITY_COLOR[level]}>{counts[level]} {level}</Badge>
      ))}
    </div>
  );

  if (!isFullscreen) {
    const requested: IConflictFilter = { severity, topic, document: documentName };
    const top = selectTopConflict(sorted, actions, requested);
    const hasFilter = hasActiveFilter(requested);
    return wrap(
      <div className={styles.inline}>
        <div className={styles.spread}>
          <div className={styles.row}>
            <DocumentText20Regular />
            <Text weight="semibold" size={400}>{strings.Title}</Text>
            {sourceBadge}
          </div>
          <Button appearance="primary" icon={<ArrowExpand20Regular />} onClick={() => { props.onRequestDisplayMode('fullscreen').catch(() => undefined); }}>
            {strings.ReviewAllLabel}
          </Button>
        </div>
        <Text size={200} className={styles.muted}>{report.library} · {formatDate(report.generated)}</Text>
        {sorted.length === 0
          ? <Text>{strings.NoConflictsLabel}</Text>
          : <>
            {severityBadges}
            <div className={styles.stats}>
              <div className={styles.stat}><span className={styles.statValue}>{report.documentsRead}</span><Text size={200} className={styles.muted}>{strings.DocumentsReadLabel}</Text></div>
              <div className={styles.stat}><span className={styles.statValue}>{unresolved.length}</span><Text size={200} className={styles.muted}>{strings.UnresolvedLabel}</Text></div>
              <div className={styles.stat}><span className={styles.statValue}>{sorted.length - unresolved.length}</span><Text size={200} className={styles.muted}>{strings.ResolvedLabel}</Text></div>
            </div>
            {!top && hasFilter && <Text className={styles.muted}>{strings.NoMatchesLabel}</Text>}
            {top && <>
              <div className={styles.row}>
                <Text weight="semibold">{strings.TopConflictLabel}: {top.topic}</Text>
                <Badge appearance="filled" color={SEVERITY_COLOR[top.severity]}>{top.severity}</Badge>
              </div>
              <div className={styles.sides}>
                <StatementCard label="A" statement={top.a} isNewer={top.newer === 'A'} newerLabel={strings.NewerLabel} />
                <StatementCard label="B" statement={top.b} isNewer={top.newer === 'B'} newerLabel={strings.NewerLabel} />
              </div>
            </>}
          </>}
        {!dataService.isLive && <Text size={200} className={styles.muted}>{strings.SampleNotice}</Text>}
      </div>
    );
  }

  const selectedAction = selected ? latestActionFor(actions, selected.id) : undefined;
  const selectedHistory = selected ? actions.filter((action) => action.conflictId === selected.id) : [];

  return wrap(
    <div className={styles.full}>
      <div className={styles.header}>
        <div className={styles.spread}>
          <div className={styles.row}>
            <DocumentText20Regular />
            <Text weight="semibold" size={500}>{strings.Title}</Text>
            {sourceBadge}
            {severityBadges}
          </div>
          <div className={styles.row}>
            {report.reportUrl && (
              <Link href={report.reportUrl} target="_blank" rel="noreferrer">{strings.OpenReportLabel} <Open16Regular /></Link>
            )}
            <Button icon={<ChatSparkle20Regular />} onClick={summarizeDecisions}>{strings.SummarizeLabel}</Button>
          </div>
        </div>
        <div className={styles.stats}>
          <div className={styles.stat}><span className={styles.statValue}>{report.documentsRead}</span><Text size={200} className={styles.muted}>{strings.DocumentsReadLabel}</Text></div>
          <div className={styles.stat}><span className={styles.statValue}>{report.rulesExtracted}</span><Text size={200} className={styles.muted}>{strings.RulesLabel}</Text></div>
          <div className={styles.stat}><span className={styles.statValue}>{report.consistentTopics}</span><Text size={200} className={styles.muted}>{strings.ConsistentLabel}</Text></div>
          <div className={styles.stat}><span className={styles.statValue}>{unresolved.length}</span><Text size={200} className={styles.muted}>{strings.UnresolvedLabel}</Text></div>
          <div className={styles.stat}><span className={styles.statValue}>{sorted.length - unresolved.length}</span><Text size={200} className={styles.muted}>{strings.ResolvedLabel}</Text></div>
        </div>
        <Text size={200} className={styles.muted}>{report.library} · {formatDate(report.generated)} · {dataService.isLive ? strings.ReadOnlyNotice : strings.SampleReadOnlyNotice}</Text>
      </div>

      <div className={styles.sidebar}>
        <Input
          contentBefore={<Search20Regular />}
          placeholder={strings.SearchPlaceholder}
          value={search}
          onChange={(_, data) => setSearch(data.value)}
        />
        {(topic || documentName) && (
          <div className={styles.row}>
            {topic && (
              <Button size="small" appearance="outline" icon={<Dismiss12Regular />} iconPosition="after" aria-label={`${strings.ClearFilterLabel}: ${strings.TopicFilterLabel} ${topic}`} onClick={() => setTopic('')}>
                {strings.TopicFilterLabel}: {topic}
              </Button>
            )}
            {documentName && (
              <Button size="small" appearance="outline" icon={<Dismiss12Regular />} iconPosition="after" aria-label={`${strings.ClearFilterLabel}: ${strings.DocumentFilterLabel} ${documentName}`} onClick={() => setDocumentName('')}>
                {strings.DocumentFilterLabel}: {documentName}
              </Button>
            )}
          </div>
        )}
        <div className={styles.row}>
          <ToggleButton size="small" checked={!severity} onClick={() => setSeverity(undefined)}>{strings.AllSeveritiesLabel}</ToggleButton>
          {(['High', 'Medium', 'Low'] as TSeverity[]).map((level) => (
            <ToggleButton key={level} size="small" checked={severity === level} onClick={() => setSeverity(level)}>{level}</ToggleButton>
          ))}
        </div>
        <Switch checked={showResolved} label={strings.ShowResolvedLabel} onChange={(_, data) => setShowResolved(data.checked)} />
        <div className={styles.list} role="listbox" aria-label={strings.Title}>
          {filtered.length === 0 && <Text className={styles.muted}>{sorted.length ? strings.NoMatchesLabel : strings.NoConflictsLabel}</Text>}
          {filtered.map((conflict) => {
            const action = latestActionFor(actions, conflict.id);
            const isSelected = selected?.id === conflict.id;
            return (
              <button
                key={conflict.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={mergeClasses(styles.listItem, isSelected && styles.listItemSelected)}
                onClick={() => setSelectedId(conflict.id)}
              >
                <div className={styles.spread}>
                  <Text weight="semibold">{conflict.topic}</Text>
                  <Badge appearance="filled" color={SEVERITY_COLOR[conflict.severity]}>{conflict.severity}</Badge>
                </div>
                <Text size={200} className={styles.muted}>{conflict.a.document} vs {conflict.b.document}</Text>
                {action && (
                  <div className={styles.row}>
                    <CheckmarkCircle16Filled primaryFill={tokens.colorPaletteGreenForeground1} />
                    <Text size={200}>{action.decision}</Text>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.detail}>
        {selected ? <>
          <div className={styles.spread}>
            <Text weight="semibold" size={500}>{selected.topic}</Text>
            <div className={styles.row}>
              <Badge appearance="outline">{selected.finding === 'Conflict' ? strings.ConflictLabel : strings.PossibleConflictLabel}</Badge>
              <Badge appearance="filled" color={SEVERITY_COLOR[selected.severity]}>{selected.severity}</Badge>
            </div>
          </div>
          <div className={styles.sides}>
            <StatementCard label="A" statement={selected.a} isNewer={selected.newer === 'A'} newerLabel={strings.NewerLabel} />
            <StatementCard label="B" statement={selected.b} isNewer={selected.newer === 'B'} newerLabel={strings.NewerLabel} />
          </div>
          {selected.newerBasis && <Text size={200} className={styles.muted}>{strings.NewerBasisLabel}: {selected.newerBasis}</Text>}
          <div className={styles.effect}>
            <Text weight="semibold" block>{strings.EffectLabel}</Text>
            <Text>{selected.effect}</Text>
          </div>

          <Field label={strings.DecisionLabel}>
            <Textarea
              value={note}
              placeholder={strings.NotePlaceholder}
              onChange={(_, data) => setNote(data.value)}
              resize="vertical"
            />
          </Field>
          <div className={styles.actions}>
            <Button appearance="primary" disabled={saving} onClick={() => { decide(selected, 'A is correct').catch(() => undefined); }}>{strings.DecisionAButton}</Button>
            <Button appearance="primary" disabled={saving} onClick={() => { decide(selected, 'B is correct').catch(() => undefined); }}>{strings.DecisionBButton}</Button>
            <Button disabled={saving} onClick={() => { decide(selected, 'Needs review').catch(() => undefined); }}>{strings.NeedsReviewButton}</Button>
            <Button disabled={saving} onClick={() => { decide(selected, 'Intended difference').catch(() => undefined); }}>{strings.IntendedButton}</Button>
            <Button appearance="subtle" icon={<ChatSparkle20Regular />} onClick={() => draftOwnerUpdate(selected)}>{strings.DraftUpdateLabel}</Button>
          </div>
          {saving && <Spinner size="tiny" label={strings.SavingLabel} />}
          {saveMessage && <MessageBar intent="success"><MessageBarBody>{saveMessage}</MessageBarBody></MessageBar>}
          {saveError && <MessageBar intent="error"><MessageBarBody>{saveError}</MessageBarBody></MessageBar>}

          {selectedHistory.length > 0 && (
            <div className={styles.history}>
              {selectedHistory.map((action, index) => (
                <Text key={`${action.id ?? index}`} size={200} className={index === 0 ? undefined : styles.muted}>
                  <strong>{action.decision}</strong>
                  {action.outdatedDocument ? ` · ${dataService.isLive ? strings.TaskCreatedLabel : strings.FixNeededLabel} ${action.outdatedDocument}` : ''}
                  {action.createdBy ? ` · ${strings.DecidedByLabel} ${action.createdBy}` : ''}
                  {action.created ? ` · ${formatDate(action.created)}` : ''}
                  {action.note ? ` · "${action.note}"` : ''}
                </Text>
              ))}
            </div>
          )}
          {!selectedAction && !dataService.isLive && <Text size={200} className={styles.muted}>{strings.SampleNotice}</Text>}
        </> : <Text className={styles.muted}>{strings.NoMatchesLabel}</Text>}
      </div>
    </div>
  );
};

export default PolicyConflictBoard;
