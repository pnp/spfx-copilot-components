import * as React from 'react';
import { Tab, TabList, makeStyles, tokens } from '@fluentui/react-components';
import type { SelectTabData, SelectTabEvent } from '@fluentui/react-components';

import { NormalisedFind, NormalisedLog, NormalisedShow } from '../domain/normalise';
import { MIDDOT } from './format';
import { useRuntime } from './runtime';
import FilterBar from './ui/FilterBar';
import Hero from './ui/Hero';
import Notice from './ui/Notice';
import OpportunityCard from './ui/OpportunityCard';
import WriteFlow from './ui/WriteFlow';
import { DiscoverEmpty, DiscoverHero, DiscoverNotices, LoadState, OpportunityDetail, useDiscover } from './views/DiscoverViews';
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

export type WorkspaceTab = 'discover' | 'my' | 'hours';

export interface IWorkspaceProps {
  initialTab: WorkspaceTab;
  find: NormalisedFind;
  show: NormalisedShow;
  log: NormalisedLog;
}

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL, minWidth: 0, maxWidth: '1560px', marginLeft: 'auto', marginRight: 'auto', width: '100%' },
  tabs: { borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, maxWidth: '100%', overflowX: 'auto' },
  panel: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL, minWidth: 0 },
  discover: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gridTemplateAreas: '"filters" "main" "detail"',
    gap: tokens.spacingHorizontalL,
    alignItems: 'start',
    '@media (min-width: 760px)': { gridTemplateColumns: 'minmax(0, 1fr) 380px', gridTemplateAreas: '"filters filters" "main detail"' }
  },
  filters: {
    gridArea: 'filters',
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground2,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    minWidth: 0
  },
  main: { gridArea: 'main', display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, minWidth: 0 },
  detail: {
    gridArea: 'detail',
    minWidth: 0,
    '@media (min-width: 760px)': { position: 'sticky', top: tokens.spacingVerticalM }
  },
  flowCard: {
    display: 'flex',
    flexDirection: 'column',
    padding: tokens.spacingHorizontalL,
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorBrandStroke1}`,
    boxShadow: tokens.shadow8,
    minWidth: 0
  },
  grid: {
    listStyleType: 'none',
    margin: 0,
    padding: 0,
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
    gap: tokens.spacingHorizontalM,
    minWidth: 0
  },
  placeholder: { padding: tokens.spacingHorizontalL, borderRadius: tokens.borderRadiusLarge, border: `${tokens.strokeWidthThin} dashed ${tokens.colorNeutralStroke1}`, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase300 },
  twoCol: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))',
    gap: tokens.spacingHorizontalL,
    alignItems: 'start'
  },
  col: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, minWidth: 0 }
});

function DiscoverTab(props: { find: NormalisedFind; active: boolean }): React.ReactElement {
  const s = useStyles();
  const runtime = useRuntime();
  const c = useDiscover(props.find, props.active);
  const items = c.page.data ? c.page.data.items : [];
  const selected = items.filter((v) => v.id === c.selectedId)[0] || items[0];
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
                  selected={selected !== undefined && selected.id === v.id}
                  disabledReason={c.flow ? 'A review is already open.' : undefined}
                />
              ))}
            </ul>
          ) : undefined}
        </div>
        <div className={s.detail}>
          {c.flow ? (
            <div className={s.flowCard}>
              <WriteFlow key={c.flow.kind + c.flow.activityId} kind={c.flow.kind} activityId={c.flow.activityId} title={c.flow.title} onReport={c.onFlowReport} onClose={c.onFlowClose} />
            </div>
          ) : selected ? (
            <OpportunityDetail opportunity={selected} c={c} />
          ) : (
            <div className={s.placeholder}>Opportunity details appear here once something matches your filters.</div>
          )}
        </div>
      </div>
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

function HoursTab(props: { c: ReturnType<typeof useMyVolunteering>; log: NormalisedLog; active: boolean }): React.ReactElement {
  const s = useStyles();
  const m = props.c.data.data;
  return (
    <div className={s.panel} data-testid="hours-fullscreen">
      <Hero
        eyebrow="GiveTime"
        title="Hours & impact"
        subtitle={m ? 'Verified ' + fmtHours(m.impact.verifiedHours) + ' of ' + fmtHours(m.impact.goalHours) + ' ' + MIDDOT + ' ' + fmtHours(m.impact.pendingHours) + ' pending verification' : 'Checking your hours\u2026'}
        chips={m ? [{ id: 'allowance', text: fmtHours(m.allowance.availableAfterPending) + ' allowance left after pending' }] : undefined}
        facts={m ? [
          { label: 'Verified impact', value: fmtHours(m.impact.verifiedHours) },
          { label: 'Pending verification', value: fmtHours(m.impact.pendingHours) },
          { label: 'Allowance used (verified)', value: fmtHours(m.allowance.verifiedUsed) },
          { label: 'Allowance after pending', value: fmtHours(m.allowance.availableAfterPending) }
        ] : undefined}
        factsLabel="Hours and allowance at a glance"
      />
      <HoursImpactPanel initialLog={props.log} active={props.active} controller={props.c} />
    </div>
  );
}

/** Fullscreen: a real three-tab workspace. All panels stay mounted so drafts and selections survive a tab change. */
export default function Workspace(props: IWorkspaceProps): React.ReactElement {
  const s = useStyles();
  const [tab, setTab] = React.useState<WorkspaceTab>(props.initialTab);
  const mine = useMyVolunteering(props.show, tab === 'my');
  const narrow = useMedia(NARROW_QUERY);
  return (
    <div className={s.root} data-testid="workspace">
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
      </TabList>
      <div role="tabpanel" id="panel-discover" aria-labelledby="tab-discover" hidden={tab !== 'discover'}>
        <DiscoverTab find={props.find} active={tab === 'discover'} />
      </div>
      <div role="tabpanel" id="panel-my" aria-labelledby="tab-my" hidden={tab !== 'my'}>
        <MyTab c={mine} />
      </div>
      <div role="tabpanel" id="panel-hours" aria-labelledby="tab-hours" hidden={tab !== 'hours'}>
        <HoursTab c={mine} log={props.log} active={tab === 'hours'} />
      </div>
    </div>
  );
}
