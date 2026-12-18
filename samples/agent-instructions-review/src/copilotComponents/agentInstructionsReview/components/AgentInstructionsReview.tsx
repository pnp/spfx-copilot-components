import * as React from 'react';
import {
  Badge,
  Body1,
  Button,
  Caption1,
  FluentProvider,
  IdPrefixProvider,
  MessageBar,
  MessageBarBody,
  ProgressBar,
  Subtitle2,
  Textarea,
  Tooltip,
  makeStyles,
  shorthands,
  tokens,
  webDarkTheme,
  webLightTheme
} from '@fluentui/react-components';
import {
  ArrowClockwise20Regular,
  ArrowExpand20Regular,
  ArrowMinimize20Regular,
  ChevronRight16Regular,
  LockClosed16Regular
} from '@fluentui/react-icons';

import { fireAndForget } from '../core/promises';
import { sortByStatus } from '../core/reviewInstructions';
import { WEAK_SAMPLE_INSTRUCTIONS } from '../core/sampleInstructions';
import CheckRow from './CheckRow';
import type { IAgentInstructionsReviewProps } from './IAgentInstructionsReviewProps';

/** How many open checks the inline card lists before pointing to fullscreen. */
const INLINE_CHECK_LIMIT: number = 4;

const useStyles = makeStyles({
  root: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap(tokens.spacingVerticalM),
    ...shorthands.padding(tokens.spacingVerticalM, tokens.spacingHorizontalM),
    boxSizing: 'border-box',
    minHeight: '100%',
    backgroundColor: tokens.colorNeutralBackground2
  },
  header: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    ...shorthands.gap(tokens.spacingHorizontalS)
  },
  headerText: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap(tokens.spacingVerticalXXS),
    minWidth: 0
  },
  title: {
    fontWeight: tokens.fontWeightSemibold
  },
  muted: {
    color: tokens.colorNeutralForeground3
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap(tokens.spacingVerticalS),
    ...shorthands.padding(tokens.spacingVerticalM, tokens.spacingHorizontalM),
    ...shorthands.borderRadius(tokens.borderRadiusLarge),
    ...shorthands.border('1px', 'solid', tokens.colorNeutralStroke2),
    backgroundColor: tokens.colorNeutralBackground1
  },
  score: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...shorthands.gap(tokens.spacingHorizontalS)
  },
  list: {
    display: 'flex',
    flexDirection: 'column'
  },
  stats: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap(tokens.spacingHorizontalXS)
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap(tokens.spacingVerticalS)
  },
  sectionHeading: {
    color: tokens.colorNeutralForeground2
  },
  editor: {
    width: '100%',
    fontFamily: tokens.fontFamilyMonospace
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap(tokens.spacingHorizontalS),
    flexWrap: 'wrap'
  },
  note: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap(tokens.spacingHorizontalXS),
    color: tokens.colorNeutralForeground3
  }
});

const AgentInstructionsReview: React.FunctionComponent<IAgentInstructionsReviewProps> = (props) => {
  const styles = useStyles();
  const {
    agentName,
    instructions,
    result,
    onReview,
    hostContext,
    bridge,
    onRequestDisplayMode,
    targetDocument,
    strings
  } = props;

  const [draft, setDraft] = React.useState<string>(instructions);

  // a new review from Copilot replaces the draft
  React.useEffect(() => {
    setDraft(instructions);
  }, [instructions]);

  const theme = hostContext.theme === 'dark' ? webDarkTheme : webLightTheme;
  const isFullscreen = hostContext.displayMode === 'fullscreen';

  // sandboxed iframe: window.open isn't reliable, use the host bridge
  const openLink = React.useCallback(
    (url: string): void => {
      fireAndForget(bridge.openLinkAsync(url));
    },
    [bridge]
  );

  const sortedChecks = React.useMemo(() => (result ? sortByStatus(result.checks) : []), [result]);
  const openChecks = sortedChecks.filter((check) => check.status !== 'pass');

  function renderHeader(): JSX.Element {
    return (
      <div className={styles.header}>
        <div className={styles.headerText}>
          <Body1 className={styles.title}>{strings.ComponentTitle}</Body1>
          {agentName ? <Caption1 className={styles.muted}>{agentName}</Caption1> : undefined}
        </div>

        <Tooltip
          content={isFullscreen ? strings.CollapseToInlineTitle : strings.ExpandToFullscreenTitle}
          relationship="label"
          withArrow
        >
          <Button
            appearance="subtle"
            icon={isFullscreen ? <ArrowMinimize20Regular /> : <ArrowExpand20Regular />}
            aria-label={isFullscreen ? strings.CollapseButtonLabel : strings.ExpandButtonLabel}
            onClick={() => {
              fireAndForget(onRequestDisplayMode(isFullscreen ? 'inline' : 'fullscreen'));
            }}
          />
        </Tooltip>
      </div>
    );
  }

  function renderScore(): JSX.Element | undefined {
    if (!result) {
      return undefined;
    }

    const total = result.checks.length;
    const hasFail = result.checks.some((check) => check.status === 'fail');

    return (
      <div className={styles.section}>
        <div className={styles.score}>
          <Subtitle2>
            {strings.ScoreLabel.replace('{0}', String(result.passCount)).replace('{1}', String(total))}
          </Subtitle2>
          {isFullscreen ? (
            <div className={styles.stats}>
              <Badge appearance="tint" color="informative">
                {strings.StatsCharacters.replace('{0}', result.stats.characters.toLocaleString())}
              </Badge>
              <Badge appearance="tint" color="informative">
                {strings.StatsWords.replace('{0}', String(result.stats.words))}
              </Badge>
              <Badge appearance="tint" color="informative">
                {strings.StatsHeadings.replace('{0}', String(result.stats.headings))}
              </Badge>
              <Badge appearance="tint" color="informative">
                {strings.StatsBullets.replace('{0}', String(result.stats.bullets))}
              </Badge>
              <Badge appearance="tint" color="informative">
                {strings.StatsSteps.replace('{0}', String(result.stats.numberedSteps))}
              </Badge>
            </div>
          ) : undefined}
        </div>
        <ProgressBar
          value={result.passCount / total}
          thickness="large"
          color={hasFail ? 'error' : result.passCount === total ? 'success' : 'warning'}
        />
      </div>
    );
  }

  function renderInlineChecks(): JSX.Element {
    if (openChecks.length === 0) {
      return (
        <MessageBar intent="success">
          <MessageBarBody>{strings.AllPassMessage}</MessageBarBody>
        </MessageBar>
      );
    }

    return (
      <>
        <div className={styles.list} role="list">
          {openChecks.slice(0, INLINE_CHECK_LIMIT).map((check) => (
            <CheckRow key={check.id} check={check} showDetail={false} strings={strings} onOpenLink={openLink} />
          ))}
        </div>
        <div>
          <Button
            appearance="subtle"
            size="small"
            icon={<ChevronRight16Regular />}
            iconPosition="after"
            onClick={() => {
              fireAndForget(onRequestDisplayMode('fullscreen'));
            }}
          >
            {strings.SeeAllChecksLabel.replace('{0}', String(sortedChecks.length))}
          </Button>
        </div>
      </>
    );
  }

  function renderEditor(): JSX.Element {
    return (
      <section className={styles.section}>
        <Subtitle2 className={styles.sectionHeading}>
          {result ? strings.EditSectionTitle : strings.EmptyMessage}
        </Subtitle2>
        <Textarea
          className={styles.editor}
          value={draft}
          placeholder={strings.EditPlaceholder}
          resize="vertical"
          rows={isFullscreen ? 12 : 6}
          onChange={(_event, data) => setDraft(data.value)}
        />
        <div className={styles.actions}>
          <Button
            appearance="primary"
            icon={<ArrowClockwise20Regular />}
            disabled={draft.trim().length === 0}
            onClick={() => onReview(draft)}
          >
            {strings.ReviewButtonLabel}
          </Button>
          {result ? undefined : (
            <Button appearance="secondary" onClick={() => onReview(WEAK_SAMPLE_INSTRUCTIONS)}>
              {strings.TrySampleLabel}
            </Button>
          )}
          <Caption1 className={styles.note}>
            <LockClosed16Regular />
            {strings.LocalOnlyNote}
          </Caption1>
        </div>
      </section>
    );
  }

  function renderBody(): React.ReactNode {
    if (!result) {
      return renderEditor();
    }

    if (!isFullscreen) {
      return (
        <div className={styles.card}>
          {renderScore()}
          {renderInlineChecks()}
        </div>
      );
    }

    return (
      <>
        <div className={styles.card}>
          {renderScore()}
          <div className={styles.list} role="list">
            {sortedChecks.map((check) => (
              <CheckRow key={check.id} check={check} showDetail={true} strings={strings} onOpenLink={openLink} />
            ))}
          </div>
        </div>
        {renderEditor()}
      </>
    );
  }

  return (
    <IdPrefixProvider value="agent-instructions-review-">
      <FluentProvider theme={theme} targetDocument={targetDocument} style={{ minHeight: '100%' }}>
        <div className={styles.root}>
          {renderHeader()}
          {renderBody()}
        </div>
      </FluentProvider>
    </IdPrefixProvider>
  );
};

export default AgentInstructionsReview;
