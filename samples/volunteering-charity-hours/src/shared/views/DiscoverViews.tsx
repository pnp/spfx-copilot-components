import * as React from 'react';
import { Button, Spinner, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowRightRegular, FullScreenMaximizeRegular } from '@fluentui/react-icons';

import { ArgNotice, NormalisedFind, normaliseFindArguments } from '../../domain/normalise';
import { SearchRequest } from '../../domain/query';
import { buildDiscoverySummary, buildReceiptSummary, DiscoveryFlow } from '../../domain/modelContext';
import { AreaName, OpportunityPage, OpportunityView, Receipt } from '../../domain/types';
import { detailRows } from '../details';
import { MIDDOT, availabilityCounts, plural, timeRange } from '../format';
import { formatShortDate } from '../../domain/dates';
import { AsyncHandle, useRuntime, usePublish, useServiceData } from '../runtime';
import FilterBar from '../ui/FilterBar';
import Hero, { HeroButton, IHeroChip } from '../ui/Hero';
import Notice from '../ui/Notice';
import OpportunityCard from '../ui/OpportunityCard';
import { StatusBadge } from '../ui/StatusBadge';
import { CapacityRibbon } from '../ui/Visuals';
import { primaryStatus, extraTags } from '../format';
import WriteFlow, { FlowKind, FlowReport } from '../ui/WriteFlow';

export interface ActiveFlow {
  kind: FlowKind;
  activityId: string;
  title: string;
}

export interface DiscoverController {
  request: SearchRequest;
  notices: ArgNotice[];
  page: AsyncHandle<OpportunityPage>;
  flow?: ActiveFlow;
  phase: DiscoveryFlow;
  receipt?: Receipt;
  selectedId?: string;
  change: (patch: Partial<SearchRequest>) => void;
  clear: () => void;
  pickArea: (area: AreaName) => void;
  widen: (to: { dateFrom: string; dateTo: string }) => void;
  startFlow: (kind: FlowKind, opportunity: OpportunityView) => void;
  select: (id: string) => void;
  onFlowReport: (report: FlowReport) => void;
  onFlowClose: (report: FlowReport) => void;
  headingRef: React.RefObject<HTMLElement>;
}

/** All discovery state: the normalised request, the loaded page, the one open write flow and what Copilot is told. */
export function useDiscover(initial: NormalisedFind, active: boolean = true): DiscoverController {
  const runtime = useRuntime();
  const [request, setRequest] = React.useState<SearchRequest>(initial.request);
  const [notices, setNotices] = React.useState<ArgNotice[]>(initial.notices);
  const [flow, setFlow] = React.useState<ActiveFlow | undefined>(undefined);
  const [phase, setPhase] = React.useState<DiscoveryFlow>('browsing');
  const [receipt, setReceipt] = React.useState<Receipt | undefined>(undefined);
  const [selectedId, setSelectedId] = React.useState<string | undefined>(undefined);
  const headingRef = React.useRef<HTMLElement>(null);

  const page = useServiceData<OpportunityPage>(() => runtime.service.searchOpportunities(request), [request]);

  const apply = (patch: Partial<SearchRequest>): void => {
    const raw = { ...request, ...patch };
    // `area` is a UI-only filter (not a tool argument), so the argument normaliser doesn't know it.
    const result = normaliseFindArguments(raw, runtime.today);
    setRequest(raw.area ? { ...result.request, area: raw.area } : result.request);
    setNotices(result.notices);
    if (!flow) setPhase('browsing');
  };

  const selected = page.data ? page.data.items.filter((v) => v.id === selectedId)[0] || page.data.items[0] : undefined;
  const text = React.useMemo(() => {
    if (!page.data) return undefined;
    if (receipt) return buildReceiptSummary(receipt);
    return buildDiscoverySummary({ page: page.data, selected: selected ? { id: selected.id, title: selected.title } : undefined, flow: phase });
  }, [page.data, receipt, selected, phase]);
  usePublish(text, active);

  const focusHeading = (): void => {
    window.setTimeout(() => {
      if (headingRef.current) headingRef.current.focus();
    }, 0);
  };

  const onFlowReport = (r: FlowReport): void => {
    if (r.phase === 'review') setPhase('review');
    else if (r.phase === 'failed') setPhase('error');
    else if (r.phase === 'done') {
      setReceipt(r.receipt);
      setPhase(r.receipt.action === 'signUp' ? 'confirmed' : r.receipt.action === 'joinWaitlist' ? 'waitlisted' : 'cancelled');
    } else setPhase('browsing');
  };

  return {
    request,
    notices,
    page,
    flow,
    phase,
    receipt,
    selectedId,
    change: apply,
    clear: () => {
      setRequest({});
      setNotices([]);
      setPhase('browsing');
      runtime.announce('Filters cleared \u2014 showing recommended opportunities for the next 8 weeks.', 'info');
    },
    pickArea: (area) => {
      apply({ area, locationLabel: undefined });
      runtime.announce('Showing ' + area + '. Demo opportunities use fictional areas.', 'info');
    },
    widen: (to) => {
      apply({ dateFrom: to.dateFrom, dateTo: to.dateTo });
      runtime.announce('Widened the dates to show more opportunities.', 'info');
    },
    startFlow: (kind, opportunity) => {
      setFlow({ kind, activityId: opportunity.id, title: opportunity.title });
      setSelectedId(opportunity.id);
      setReceipt(undefined);
    },
    select: (id) => {
      setSelectedId(id);
      setPhase('browsing');
    },
    onFlowReport,
    onFlowClose: (r) => {
      setFlow(undefined);
      setReceipt(undefined);
      if (r.phase === 'back') setPhase('browsing');
      focusHeading();
    },
    headingRef
  };
}

const useStyles = makeStyles({
  stack: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, minWidth: 0 },
  list: { listStyleType: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, minWidth: 0 },
  grid: {
    listStyleType: 'none',
    margin: 0,
    padding: 0,
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))',
    gap: tokens.spacingHorizontalM,
    minWidth: 0
  },
  panel: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    padding: tokens.spacingHorizontalL,
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    boxShadow: tokens.shadow4,
    minWidth: 0
  },
  actions: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, alignItems: 'center' },
  areaRow: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, marginTop: tokens.spacingVerticalXS },
  more: { alignSelf: 'flex-start' },
  detailTitle: { margin: 0, fontSize: tokens.fontSizeBase500, lineHeight: tokens.lineHeightBase500, fontWeight: tokens.fontWeightSemibold, overflowWrap: 'anywhere', outlineStyle: 'none' },
  detailMeta: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase300 },
  detailGrid: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', rowGap: tokens.spacingVerticalS, margin: 0 },
  detailLabel: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2, fontWeight: tokens.fontWeightSemibold, textTransform: 'uppercase', letterSpacing: '0.03em' },
  detailValue: { margin: 0, fontSize: tokens.fontSizeBase300, color: tokens.colorNeutralForeground1, overflowWrap: 'anywhere' },
  tags: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalXS },
  placeholder: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase300 }
});

export function heroChips(page: OpportunityPage): IHeroChip[] {
  const c = page.counts;
  const chips: IHeroChip[] = [];
  if (c.virtual > 0) chips.push({ id: 'virtual', text: c.virtual + ' online' });
  if (c.teamFriendly > 0) chips.push({ id: 'team', text: c.teamFriendly + ' team-friendly' });
  if (c.almostFull > 0) chips.push({ id: 'almost', text: c.almostFull + ' almost full' });
  if (c.fullWithWaitlist > 0) chips.push({ id: 'waitlist', text: c.fullWithWaitlist + ' waitlist open' });
  if (c.needsVolunteers > 0) chips.push({ id: 'needs', text: c.needsVolunteers + ' need volunteers' });
  return chips;
}

export function DiscoverHero(props: { c: DiscoverController; compact?: boolean }): React.ReactElement {
  const runtime = useRuntime();
  const page = props.c.page.data;
  const title = !page ? 'Finding opportunities\u2026' : page.total === 0 ? 'No opportunities match' : plural(page.total, 'opportunity', 'opportunities');
  const subtitle = !page ? 'Checking what is open for you.' : page.scope.sentence;
  const avail = page ? availabilityCounts(page.items) : undefined;
  const facts = !props.compact && avail && page && page.total > 0
    ? [
        { label: 'Can sign up now', value: String(avail.joinable) },
        { label: 'Waitlist open', value: String(avail.waitlist) },
        { label: 'Already yours', value: String(avail.yours) },
        { label: 'Not available', value: String(avail.unavailable) }
      ]
    : undefined;
  return (
    <Hero
      eyebrow="GiveTime"
      title={title}
      subtitle={subtitle}
      chips={page ? heroChips(page) : undefined}
      facts={facts}
      factsLabel="Of the opportunities listed"
      compact={props.compact}
      headingRef={props.c.headingRef}
      actions={
        runtime.requestFullscreen ? (
          <HeroButton icon={<FullScreenMaximizeRegular />} onClick={runtime.requestFullscreen}>
            Open full workspace
          </HeroButton>
        ) : undefined
      }
    />
  );
}

/** Notices from argument normalisation and from the service. Nothing that was adjusted or ignored is hidden. */
export function DiscoverNotices(props: { c: DiscoverController }): React.ReactElement {
  const s = useStyles();
  const { c } = props;
  const page = c.page.data;
  return (
    <>
      {c.notices.map((n) => (
        <Notice key={n.field + n.message} tone="warning" testId="arg-notice">{n.message}</Notice>
      ))}
      {page && page.notices.map((n) => (
        <Notice key={n.code} tone="warning" testId={'query-notice-' + n.code} title={n.code === 'locationUnmatched' ? 'Demo areas are fictional' : 'Location too long'}>
          {n.message}
          {n.code === 'locationUnmatched' && page.areaChoices.length > 0 ? (
            <span className={s.areaRow} role="group" aria-label="Choose a demo area">
              {page.areaChoices.map((a) => (
                <Button key={a} size="small" appearance="secondary" onClick={() => c.pickArea(a)} data-testid={'pick-area-' + a}>
                  {a}
                </Button>
              ))}
            </span>
          ) : undefined}
        </Notice>
      ))}
    </>
  );
}

export function DiscoverEmpty(props: { c: DiscoverController }): React.ReactElement | undefined {
  const s = useStyles();
  const { c } = props;
  const page = c.page.data;
  if (!page || page.items.length > 0) return undefined;
  const e = page.emptyState;
  return (
    <div className={s.panel} data-testid="empty-state">
      <Notice tone="info" title="Nothing matches yet">{e ? e.message : 'No opportunities match these filters.'}</Notice>
      <div className={s.actions}>
        {e && e.widenTo ? (
          <Button appearance="primary" onClick={() => c.widen(e.widenTo as { dateFrom: string; dateTo: string })} data-testid="widen">
            {'Widen to ' + e.widenTo.label}
          </Button>
        ) : undefined}
        {e && e.canClearFilters ? (
          <Button appearance="secondary" onClick={c.clear} data-testid="clear-from-empty">
            Clear filters
          </Button>
        ) : undefined}
      </div>
    </div>
  );
}

export function LoadState(props: { handle: AsyncHandle<unknown>; what: string }): React.ReactElement | undefined {
  const h = props.handle;
  if (h.status === 'loading') return <Spinner size="small" label={'Loading ' + props.what + '\u2026'} labelPosition="after" data-testid="loading" />;
  if (h.status === 'error') {
    return (
      <Notice tone="error" role="alert" title={'Couldn\u2019t load ' + props.what} testId="load-error" action={h.retryable ? <Button size="small" onClick={h.reload}>Try again</Button> : undefined}>
        {h.message}
      </Notice>
    );
  }
  return undefined;
}

const INLINE_INITIAL = 3;

/** Inline: a complete task surface. Filters, cards, review, confirm and receipt all happen here. */
export function DiscoverInline(props: { initial: NormalisedFind }): React.ReactElement {
  const s = useStyles();
  const c = useDiscover(props.initial);
  const runtime = useRuntime();
  const [showAll, setShowAll] = React.useState(false);
  // A card you just changed stays visible (first) until the filters change, so a sign-up never looks like it vanished.
  const [pinned, setPinned] = React.useState<{ id: string; request: SearchRequest } | undefined>(undefined);
  const items = c.page.data ? c.page.data.items : [];
  const pinnedItem = pinned && pinned.request === c.request ? items.filter((v) => v.id === pinned.id)[0] : undefined;
  const rest = pinnedItem ? items.filter((v) => v !== pinnedItem) : items;
  const limit = pinnedItem ? INLINE_INITIAL - 1 : INLINE_INITIAL;
  const visible = showAll ? (pinnedItem ? [pinnedItem].concat(rest) : rest) : (pinnedItem ? [pinnedItem] : []).concat(rest.slice(0, limit));
  const hidden = items.length - visible.length;
  const report = (r: FlowReport): void => {
    c.onFlowReport(r);
    if (r.phase === 'done' && (r.receipt.action === 'signUp' || r.receipt.action === 'joinWaitlist')) {
      setPinned({ id: r.receipt.subjectId, request: c.request });
    }
  };

  return (
    <div className={s.stack} data-testid="discover-inline">
      <DiscoverHero c={c} compact />
      {c.flow ? (
        <div className={s.panel}>
          <WriteFlow
            key={c.flow.kind + c.flow.activityId}
            kind={c.flow.kind}
            activityId={c.flow.activityId}
            title={c.flow.title}
            onReport={report}
            onClose={c.onFlowClose}
          />
        </div>
      ) : (
        <>
          <FilterBar request={c.request} today={runtime.today} onChange={c.change} onClear={c.clear} collapsible idPrefix="inline" />
          <DiscoverNotices c={c} />
          <LoadState handle={c.page} what="opportunities" />
          <DiscoverEmpty c={c} />
          {c.page.status === 'ready' && items.length > 0 ? (
            <ul className={s.list} aria-label="Volunteering opportunities">
              {visible.map((v) => (
                <OpportunityCard key={v.id} opportunity={v} onFlow={c.startFlow} expandable />
              ))}
            </ul>
          ) : undefined}
          {hidden > 0 || (showAll && items.length > INLINE_INITIAL) ? (
            <Button className={s.more} appearance="secondary" icon={<ArrowRightRegular />} aria-expanded={showAll} onClick={() => setShowAll(!showAll)} data-testid="show-more">
              {showAll ? 'Show fewer' : 'Show ' + hidden + ' more'}
            </Button>
          ) : undefined}
          {c.page.data && c.page.data.total > items.length && showAll ? (
            <span className={s.placeholder}>
              {'Showing ' + items.length + ' of ' + c.page.data.total + '.'} Narrow the filters to see the rest.
            </span>
          ) : undefined}
        </>
      )}
    </div>
  );
}

/** The detail panel: everything a person needs before they sign up. */
export function OpportunityDetail(props: { opportunity: OpportunityView; c: DiscoverController }): React.ReactElement {
  const s = useStyles();
  const v = props.opportunity;
  const { c } = props;
  const status = primaryStatus(v);
  const rows = detailRows(v);
  const flow = (kind: FlowKind): void => c.startFlow(kind, v);
  let action: React.ReactElement | undefined;
  if (v.userState === 'confirmed') action = <Button appearance="secondary" onClick={() => flow('cancel')}>Cancel sign-up</Button>;
  else if (v.userState === 'waitlisted') action = <Button appearance="secondary" onClick={() => flow('leaveWaitlist')}>Leave waitlist</Button>;
  else if (v.eligible && v.signUpState === 'open') action = <Button appearance="primary" onClick={() => flow('signUp')}>Review sign-up</Button>;
  else if (v.eligible && v.signUpState === 'waitlistOpen') action = <Button appearance="primary" onClick={() => flow('joinWaitlist')}>Join waitlist</Button>;
  return (
    <section className={s.panel} aria-label={'Details for ' + v.title} data-testid="detail-panel">
      <h3 className={s.detailTitle}>{v.title}</h3>
      <span className={s.detailMeta}>{v.charityName} {MIDDOT} {formatShortDate(v.date)} {MIDDOT} {timeRange(v.start, v.end)}</span>
      <div className={s.tags}>
        <StatusBadge tag={status} />
        {extraTags(v).map((t) => (
          <StatusBadge key={t.key} tag={t} />
        ))}
      </div>
      <CapacityRibbon opportunity={v} withTable />
      <dl className={s.detailGrid}>
        {rows.map((r) => (
          <div key={r.label}>
            <dt className={s.detailLabel}>{r.label}</dt>
            <dd className={s.detailValue}>{r.value}</dd>
          </div>
        ))}
      </dl>
      {action ? <div className={s.actions}>{action}</div> : undefined}
    </section>
  );
}

export { useStyles as useDiscoverStyles };
