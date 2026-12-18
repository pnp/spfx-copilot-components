import * as React from 'react';
import { Body1, Button, Caption1, makeStyles, mergeClasses, shorthands, tokens } from '@fluentui/react-components';
import {
  CheckmarkCircle20Filled,
  DismissCircle20Filled,
  Open16Regular,
  Warning20Filled
} from '@fluentui/react-icons';

import type { CheckStatus, ICheckResult } from '../core/reviewInstructions';
import type { IAgentInstructionsReviewStrings } from './IAgentInstructionsReviewProps';

const useStyles = makeStyles({
  row: {
    display: 'flex',
    alignItems: 'flex-start',
    ...shorthands.gap(tokens.spacingHorizontalS),
    ...shorthands.padding(tokens.spacingVerticalS, 0)
  },
  icon: {
    flexShrink: 0,
    marginTop: '1px'
  },
  pass: { color: tokens.colorPaletteGreenForeground1 },
  warn: { color: tokens.colorPaletteMarigoldForeground1 },
  fail: { color: tokens.colorPaletteRedForeground1 },
  text: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap(tokens.spacingVerticalXXS),
    minWidth: 0,
    flexGrow: 1
  },
  title: {
    fontWeight: tokens.fontWeightSemibold
  },
  detail: {
    color: tokens.colorNeutralForeground2
  }
});

const ID_TO_KEY: Record<string, string> = {
  length: 'Length',
  purpose: 'Purpose',
  structure: 'Structure',
  outputContract: 'OutputContract',
  fallback: 'Fallback',
  namedTools: 'NamedTools',
  positiveFraming: 'PositiveFraming',
  examples: 'Examples',
  instructionsInKnowledge: 'InstructionsInKnowledge'
};

const STATUS_TO_KEY: Record<CheckStatus, string> = { pass: 'Pass', warn: 'Warn', fail: 'Fail' };

function lookup(strings: IAgentInstructionsReviewStrings, key: string): string {
  return (strings as unknown as Record<string, string>)[key] || key;
}

function format(template: string, values: string[]): string {
  return template.replace(/\{(\d+)\}/g, (match, index: string) => values[Number(index)] ?? match);
}

export function checkTitle(check: ICheckResult, strings: IAgentInstructionsReviewStrings): string {
  return lookup(strings, `${ID_TO_KEY[check.id]}Title`);
}

export function checkDetail(check: ICheckResult, strings: IAgentInstructionsReviewStrings): string {
  let values = check.values;

  // the output contract check returns part keys; show them as a localized list
  if (check.id === 'outputContract') {
    const names: Record<string, string> = {
      tone: strings.OutputPartTone,
      format: strings.OutputPartFormat,
      verbosity: strings.OutputPartVerbosity
    };
    values = [values.map((value) => names[value] || value).join(', ')];
  }

  return format(lookup(strings, `${ID_TO_KEY[check.id]}${STATUS_TO_KEY[check.status]}`), values);
}

export function StatusIcon(props: { status: CheckStatus }): JSX.Element {
  const styles = useStyles();

  if (props.status === 'pass') {
    return <CheckmarkCircle20Filled className={mergeClasses(styles.icon, styles.pass)} />;
  }
  if (props.status === 'warn') {
    return <Warning20Filled className={mergeClasses(styles.icon, styles.warn)} />;
  }
  return <DismissCircle20Filled className={mergeClasses(styles.icon, styles.fail)} />;
}

export interface ICheckRowProps {
  check: ICheckResult;
  showDetail: boolean;
  strings: IAgentInstructionsReviewStrings;
  onOpenLink: (url: string) => void;
}

const CheckRow: React.FunctionComponent<ICheckRowProps> = ({ check, showDetail, strings, onOpenLink }) => {
  const styles = useStyles();
  const statusLabel = lookup(strings, `Status${STATUS_TO_KEY[check.status]}`);

  return (
    <div className={styles.row} role="listitem" aria-label={`${statusLabel}: ${checkTitle(check, strings)}`}>
      <StatusIcon status={check.status} />
      <div className={styles.text}>
        <Body1 className={styles.title}>{checkTitle(check, strings)}</Body1>
        {showDetail ? <Caption1 className={styles.detail}>{checkDetail(check, strings)}</Caption1> : undefined}
      </div>
      {showDetail ? (
        <Button
          appearance="subtle"
          size="small"
          icon={<Open16Regular />}
          iconPosition="after"
          onClick={() => onOpenLink(check.learnUrl)}
        >
          {strings.LearnMoreLabel}
        </Button>
      ) : undefined}
    </div>
  );
};

export default CheckRow;
