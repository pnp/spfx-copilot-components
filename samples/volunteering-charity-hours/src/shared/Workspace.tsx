import * as React from 'react';
import { Dialog, DialogContent, Tab, TabList, makeStyles, tokens } from '@fluentui/react-components';
import type { SelectTabData, SelectTabEvent } from '@fluentui/react-components';

import { NormalisedFind, NormalisedLog, NormalisedShow } from '../domain/normalise';
import { MIDDOT } from './format';
import { SURFACE_RADIUS } from './theme';
import { useRuntime } from './runtime';
import FilterBar from './ui/FilterBar';
import Hero from './ui/Hero';
import Notice from './ui/Notice';
import OpportunityCard from './ui/OpportunityCard';
import WriteFlow from './ui/WriteFlow';
import VisibleDialogSurface from './ui/VisibleDialogSurface';
import { DiscoverController, DiscoverEmpty, DiscoverHero, DiscoverNotices, LoadState, OpportunityDetail, useDiscover } from './views/DiscoverViews';
import { HoursImpactPanel } from './views/HoursViews';
import {
  AllowanceCard,
  ImpactCard,
  MyFlowPanel,
  MyHero,
  MyNotices,
  NextCommitmentCard,
  NoticesCard,
  UpcomingCard,
  WaitlistCard,
  YearPicker,
  useMyVolunteering
} from './views/MyViews';
import { fmtHours } from './ui/Visuals';
import { NARROW_QUERY, useMedia } from './useMedia';

export type WorkspaceTab = 'discover' | 'my' | 'hours' | 'log';

export interface IWorkspaceProps {
  initialTab: WorkspaceTab;
  find: NormalisedFind;
  show: NormalisedShow;
  log: NormalisedLog;
}

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL, minWidth: 0, maxWidth: '1560px', marginLeft: 'auto', marginRight: 'auto', width: '100%' },
  content: { minWidth: 0, display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL },
  tabs: { borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, maxWidth: '100%', overflowX: 'auto' },
  panel: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL, minWidth: 0 },
  discover: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gridTemplateAreas: '"filters" "main"',
    gap: tokens.spacingHorizontalL,
    alignItems: 'start',
  },
  filters: {
    gridArea: 'filters',
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    borderRadius: SURFACE_RADIUS,
    backgroundColor: tokens.colorNeutralBackground2,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    minWidth: 0
  },
  main: { gridArea: 'main', display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, minWidth: 0 },
  flowContent: { overflowY: 'auto', minHeight: 0 },
  grid: {
    listStyleType: 'none',
    margin: 0,
    padding: 0,
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
    gap: tokens.spacingHorizontalM,
    minWidth: 0
  },
  twoCol: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))',
    gap: tokens.spacingHorizontalL,
    alignItems: 'start'
  },
  col: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, minWidth: 0 }
});

function DiscoverTab(props: { c: DiscoverController }): React.ReactElement {
  const s = useStyles();
  const runtime = useRuntime();
  const c = props.c;
  const items = c.page.data ? c.page.data.items : [];
  return (
    <div className={s.panel} data-testid="discover-fullscreen">
      <DiscoverHero c={c} />
      <div className={s.discover}>
        <aside className={s.filters} aria-label="Filters">
          <FilterBar request={c.request} today={runtime.today} onChange={c.change} onClear={c.clear} idPrefix="full" />
        </aside>
        <div className={s.main}>
          <DiscoverNotices c={c} />
          <LoadState handle={c.page} what="opportunities" />
          <DiscoverEmpty c={c} />
          {c.flow ? <Notice tone="info" testId="flow-open-note">Finish or go back from the open review before starting another change.</Notice> : undefined}
          {c.page.status === 'ready' && items.length > 0 ? (
            <ul className={s.grid} aria-label="Volunteering opportunities">
              {items.map((v) => (
                <OpportunityCard
                  key={v.id}
                  opportunity={v}
                  onFlow={c.startFlow}
                  onSelect={(o) => c.select(o.id)}
                  renderDetails={(close) => <OpportunityDetail opportunity={v} c={c} close={close} />}
                  disabledReason={c.flow ? 'A review is already open.' : undefined}
                />
              ))}
            </ul>
          ) : undefined}
        </div>
      </div>
      {c.flow ? (
        <Dialog open modalType="alert">
          <VisibleDialogSurface open testId="review-dialog" label="Volunteering review">
            <DialogContent className={s.flowContent}>
              <WriteFlow key={c.flow.kind + c.flow.activityId} kind={c.flow.kind} activityId={c.flow.activityId} title={c.flow.title} onReport={c.onFlowReport} onClose={c.onFlowClose} inDialog />
            </DialogContent>
          </VisibleDialogSurface>
        </Dialog>
      ) : undefined}
    </div>
  );
}

function MyTab(props: { c: ReturnType<typeof useMyVolunteering> }): React.ReactElement {
  const s = useStyles();
  const { c } = props;
  const m = c.data.data;
  return (
    <div className={s.panel} data-testid="my-fullscreen">
      <MyHero c={c} />
      <MyNotices c={c} />
      <LoadState handle={c.data} what="your volunteering" />
      {c.flow ? <MyFlowPanel c={c} /> : undefined}
      {m ? (
        <>
          <NoticesCard m={m} />
          <YearPicker c={c} m={m} />
          <div className={s.twoCol}>
            <div className={s.col}>
              <NextCommitmentCard m={m} c={c} onCancel={(id, title) => c.startFlow('cancel', id, title)} />
              <UpcomingCard m={m} c={c} />
              <WaitlistCard m={m} c={c} />
            </div>
            <div className={s.col}>
              <ImpactCard m={m} />
              <AllowanceCard m={m} />
            </div>
          </div>
        </>
      ) : undefined}
    </div>
  );
}

function HoursTab(props: { c: ReturnType<typeof useMyVolunteering>; log: NormalisedLog; active: boolean; logOnly: boolean }): React.ReactElement {
  const s = useStyles();
  const m = props.c.data.data;
  return (
    <div className={s.panel} data-testid="hours-fullscreen">
      <Hero
        eyebrow="GiveTime"
        title={props.logOnly ? 'Log hours' : 'Hours & impact'}
        subtitle={props.logOnly ? 'Review your hours before submitting them for verification.' : m ? 'Verified ' + fmtHours(m.impact.verifiedHours) + ' of ' + fmtHours(m.impact.goalHours) + ' ' + MIDDOT + ' ' + fmtHours(m.impact.pendingHours) + ' pending verification' : 'Checking your hours\u2026'}
        facts={!props.logOnly && m ? [
          { label: 'Verified impact', value: fmtHours(m.impact.verifiedHours) },
          { label: 'Pending verification', value: fmtHours(m.impact.pendingHours) },
          { label: 'Allowance after pending', value: fmtHours(m.allowance.availableAfterPending) }
        ] : undefined}
        factsLabel="Hours and allowance at a glance"
      />
      <HoursImpactPanel initialLog={props.log} active={props.active} controller={props.c} logOnly={props.logOnly} />
    </div>
  );
}

/** All panels stay mounted so drafts and selections survive a tab change. */
export default function Workspace(props: IWorkspaceProps): React.ReactElement {
  const s = useStyles();
  const [tab, setTab] = React.useState<WorkspaceTab>(props.initialTab);
  const discover = useDiscover(props.find, tab === 'discover');
  const mine = useMyVolunteering(props.show, tab === 'my');
  const narrow = useMedia(NARROW_QUERY);
  return (
    <div className={s.root} data-testid="workspace">
      <div className={s.content}>
      <TabList
        className={s.tabs}
        selectedValue={tab}
        onTabSelect={(_e: SelectTabEvent, d: SelectTabData) => setTab(d.value as WorkspaceTab)}
        aria-label="GiveTime workspace"
        size={narrow ? 'small' : 'large'}
      >
        <Tab value="discover" id="tab-discover" aria-controls="panel-discover">Discover</Tab>
        <Tab value="my" id="tab-my" aria-controls="panel-my">My volunteering</Tab>
        <Tab value="hours" id="tab-hours" aria-controls="panel-hours">Hours &amp; impact</Tab>
        <Tab value="log" id="tab-log" aria-controls="panel-hours">Log hours</Tab>
      </TabList>
      <div role="tabpanel" id="panel-discover" aria-labelledby="tab-discover" tabIndex={-1} hidden={tab !== 'discover'}>
        <DiscoverTab c={discover} />
      </div>
      <div role="tabpanel" id="panel-my" aria-labelledby="tab-my" hidden={tab !== 'my'}>
        <MyTab c={mine} />
      </div>
      <div role="tabpanel" id="panel-hours" aria-labelledby={tab === 'log' ? 'tab-log' : 'tab-hours'} hidden={tab !== 'hours' && tab !== 'log'}>
        <HoursTab c={mine} log={props.log} active={tab === 'hours' || tab === 'log'} logOnly={tab === 'log'} />
      </div>
      </div>
    </div>
  );
}
