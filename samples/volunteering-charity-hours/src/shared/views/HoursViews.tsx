import * as React from 'react';
import { makeStyles, tokens } from '@fluentui/react-components';
import { FullScreenMaximizeRegular } from '@fluentui/react-icons';

import { NormalisedLog } from '../../domain/normalise';
import { MIDDOT } from '../format';
import { GLASS_SURFACE, SURFACE_RADIUS } from '../theme';
import { useRuntime } from '../runtime';
import Hero, { HeroButton } from '../ui/Hero';
import { fmtHours } from '../ui/Visuals';
import { LoadState } from './DiscoverViews';
import { LogDraftPanel, LogPrefill, prefillFromLog } from './LogWorkflow';
import { AllowanceCard, ImpactCard, LogsCard, MyController, MyNotices, NoticesCard, YearPicker, useMyVolunteering } from './MyViews';
import { NormalisedShow } from '../../domain/normalise';

const useStyles = makeStyles({
  stack: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, minWidth: 0 },
  pair: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: tokens.spacingVerticalM,
    alignItems: 'start',
    minWidth: 0,
    '@media (min-width: 1000px)': { gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)' }
  },
  pairWide: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: tokens.spacingVerticalM,
    alignItems: 'start',
    minWidth: 0,
    '@media (min-width: 1200px)': { gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 2fr)' }
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalL,
    borderRadius: SURFACE_RADIUS,
    ...GLASS_SURFACE,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    boxShadow: tokens.shadow2,
    minWidth: 0
  },
  cardTitle: { margin: 0, fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground1 },
  facts: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalXXS, margin: 0, fontSize: tokens.fontSizeBase300 },
  dt: { color: tokens.colorNeutralForeground2 },
  dd: { margin: 0, color: tokens.colorNeutralForeground1, overflowWrap: 'anywhere' },
  list: { margin: 0, paddingLeft: tokens.spacingHorizontalXL, color: tokens.colorNeutralForeground1, fontSize: tokens.fontSizeBase300 },
  row: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, alignItems: 'center', justifyContent: 'space-between', padding: `${tokens.spacingVerticalXS} 0` },
  muted: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase300 },
  hint: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200 },
  unlogged: { listStyleType: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXS }
});

/** Fullscreen Hours & impact tab: the numbers, the log, and the log-hours workflow. */
export function HoursImpactPanel(props: { initialLog: NormalisedLog; active: boolean; controller: MyController; logOnly: boolean }): React.ReactElement {
  const s = useStyles();
  const c = props.controller;
  const m = c.data.data;
  const [prefill, setPrefill] = React.useState<LogPrefill | undefined>(undefined);
  return (
    <div className={s.stack} data-testid="hours-panel">
      <MyNotices c={c} />
      <LoadState handle={c.data} what="your hours" />
      {m ? (
        <>
          <NoticesCard m={m} />
          <YearPicker c={c} m={m} />
          <div hidden={props.logOnly}>
            <div className={s.pair}>
              <ImpactCard m={m} />
              <AllowanceCard m={m} />
            </div>
          </div>
          <div className={props.logOnly ? s.stack : s.pairWide}>
            <div hidden={props.logOnly}>
              <LogsCard m={m} table onResubmit={(l) => setPrefill(prefillFromLog(l, (prefill ? prefill.nonce : 0) + 1))} />
            </div>
            <LogDraftPanel initial={props.initialLog} model={m} active={props.active} prefill={prefill} showCorrections={false} />
          </div>
        </>
      ) : undefined}
    </div>
  );
}

/** Inline for LogVolunteeringHours: the draft plus the allowance it would draw on. */
export function LogInline(props: { initial: NormalisedLog; showInitial: NormalisedShow }): React.ReactElement {
  const s = useStyles();
  const runtime = useRuntime();
  const c = useMyVolunteering(props.showInitial, false);
  const m = c.data.data;
  return (
    <div className={s.stack} data-testid="log-inline">
      <Hero
        eyebrow="GiveTime"
        title="Log volunteering hours"
        subtitle={m ? 'Verified ' + fmtHours(m.impact.verifiedHours) + ' ' + MIDDOT + ' pending ' + fmtHours(m.impact.pendingHours) + ' ' + MIDDOT + ' allowance left ' + fmtHours(m.allowance.availableAfterPending) : 'Checking your allowance\u2026'}
        compact
        actions={
          runtime.requestFullscreen ? (
            <HeroButton icon={<FullScreenMaximizeRegular />} onClick={runtime.requestFullscreen} aria-label="Open full workspace" title="Open full workspace" />
          ) : undefined
        }
      />
      <LogDraftPanel initial={props.initial} model={m} />
      {m ? <AllowanceCard m={m} /> : undefined}
    </div>
  );
}
