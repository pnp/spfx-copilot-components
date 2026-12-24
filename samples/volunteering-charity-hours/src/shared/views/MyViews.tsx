import * as React from 'react';
import { Button, Field, Select, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { CalendarClockRegular, FullScreenMaximizeRegular } from '@fluentui/react-icons';

import { NormalisedShow } from '../../domain/normalise';
import { buildMyVolunteeringSummary, buildReceiptSummary, MyVolunteeringFlow } from '../../domain/modelContext';
import { CancelCheck, CommitmentView, LogView, MyVolunteeringModel, Receipt, UserNotice, WaitlistView } from '../../domain/types';
import { diffDays, formatShortDate } from '../../domain/dates';
import { ArgNotice } from '../../domain/normalise';
import { MIDDOT, TIME_TYPE_LABELS, displayText, timeRange } from '../format';
import { GLASS_SURFACE, SURFACE_RADIUS } from '../theme';
import { AsyncHandle, useRuntime, usePublish, useServiceData } from '../runtime';
import Hero, { HeroButton } from '../ui/Hero';
import Notice from '../ui/Notice';
import { LogStatusBadge } from '../ui/StatusBadge';
import { AllowanceGauge, ImpactRing, ViewAsTable, fmtHours } from '../ui/Visuals';
import WriteFlow, { FlowKind, FlowReport } from '../ui/WriteFlow';
import { LoadState } from './DiscoverViews';
import { STACKED_LOGS_QUERY, useMedia } from '../useMedia';

export interface MyFlow {
  kind: FlowKind;
  activityId: string;
  title: string;
}

export interface MyController {
  request: { focus: string; year: number };
  notices: ArgNotice[];
  data: AsyncHandle<MyVolunteeringModel>;
  flow?: MyFlow;
  phase: MyVolunteeringFlow;
  receipt?: Receipt;
  setYear: (year: number) => void;
  startFlow: (kind: FlowKind, id: string, title: string) => void;
  onFlowReport: (r: FlowReport) => void;
  onFlowClose: (r: FlowReport) => void;
  headingRef: React.RefObject<HTMLElement>;
}

export function useMyVolunteering(initial: NormalisedShow, active: boolean = true): MyController {
  const runtime = useRuntime();
  const [year, setYear] = React.useState(initial.request.year);
  const [flow, setFlow] = React.useState<MyFlow | undefined>(undefined);
  const [phase, setPhase] = React.useState<MyVolunteeringFlow>('viewing');
  const [receipt, setReceipt] = React.useState<Receipt | undefined>(undefined);
  const headingRef = React.useRef<HTMLElement>(null);
  const request = { focus: initial.request.focus, year };
  const data = useServiceData<MyVolunteeringModel>(() => runtime.service.getMyVolunteering(request), [year]);

  const text = React.useMemo(() => {
    if (!data.data) return undefined;
    return receipt ? buildReceiptSummary(receipt) : buildMyVolunteeringSummary({ model: data.data, flow: phase });
  }, [data.data, receipt, phase]);
  usePublish(text, active);

  return {
    request,
    notices: initial.notices,
    data,
    flow,
    phase,
    receipt,
    setYear: (y) => {
      setYear(y);
      runtime.announce('Showing ' + y + '.', 'info');
    },
    startFlow: (kind, id, title) => {
      setFlow({ kind, activityId: id, title });
      setReceipt(undefined);
    },
    onFlowReport: (r) => {
      if (r.phase === 'review') setPhase('reviewCancel');
      else if (r.phase === 'failed') setPhase('error');
      else if (r.phase === 'done') {
        setReceipt(r.receipt);
        setPhase(r.receipt.action === 'cancel' ? 'cancelled' : 'leftWaitlist');
      } else setPhase('viewing');
    },
    onFlowClose: (r) => {
      setFlow(undefined);
      setReceipt(undefined);
      if (r.phase === 'back') setPhase('viewing');
      window.setTimeout(() => {
        if (headingRef.current) headingRef.current.focus();
      }, 0);
    },
    headingRef
  };
}

const useStyles = makeStyles({
  stack: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, minWidth: 0 },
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
  muted: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase300 },
  strong: { color: tokens.colorNeutralForeground1, fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold, overflowWrap: 'anywhere' },
  ringRow: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalL, alignItems: 'center' },
  legend: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXS, minWidth: 0, flexGrow: 1, flexBasis: '160px', margin: 0, padding: 0, listStyleType: 'none' },
  legendItem: { display: 'flex', flexDirection: 'column' },
  legendLabel: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 },
  legendValue: { fontSize: tokens.fontSizeBase400, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground1 },
  list: { listStyleType: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, minWidth: 0 },
  row: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalS,
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: `${tokens.spacingVerticalS} 0`,
    borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`
  },
  rowText: { display: 'flex', flexDirection: 'column', minWidth: 0, flexGrow: 1, flexBasis: '180px' },
  logRow: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXXS, padding: `${tokens.spacingVerticalS} 0`, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, minWidth: 0 },
  logHead: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, alignItems: 'center', justifyContent: 'space-between' },
  actions: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, alignItems: 'center' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: tokens.fontSizeBase300 },
  th: { textAlign: 'left', padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`, color: tokens.colorNeutralForeground2, fontWeight: tokens.fontWeightSemibold, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1}` },
  td: { padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalS}`, color: tokens.colorNeutralForeground1, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, verticalAlign: 'top', overflowWrap: 'anywhere' },
  tdDate: { whiteSpace: 'nowrap' },
  tdTime: { overflowWrap: 'normal' },
  scroll: { overflowX: 'auto', ':focus-visible': { outlineStyle: 'solid', outlineWidth: tokens.strokeWidthThick, outlineColor: tokens.colorStrokeFocus2, outlineOffset: '2px' } },
  hint: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 }
});

export const relativeDay = (today: string, date: string): string => {
  const d = diffDays(today, date);
  if (d === 0) return 'today';
  if (d === 1) return 'tomorrow';
  if (d < 0) return Math.abs(d) + ' days ago';
  return 'in ' + d + ' days';
};

export function MyHero(props: { c: MyController; compact?: boolean }): React.ReactElement {
  const runtime = useRuntime();
  const m = props.c.data.data;
  const next = m ? m.upcoming.filter((u) => u.status === 'confirmed')[0] : undefined;
  const title = m ? 'Your volunteering in ' + m.year : 'Loading your volunteering\u2026';
  const subtitle = !m
    ? 'Checking your sign-ups and hours.'
    : (next ? 'Next: ' + next.title + ' ' + MIDDOT + ' ' + formatShortDate(next.date) + ' (' + relativeDay(runtime.today, next.date) + ')' : 'Nothing booked yet. Find something to join.');
  return (
    <Hero
      eyebrow="GiveTime"
      title={title}
      subtitle={subtitle}
      compact={props.compact}
      headingRef={props.c.headingRef}
      facts={
        m
          ? props.compact
            ? [
                { label: 'Verified', value: fmtHours(m.impact.verifiedHours) },
                { label: 'Pending', value: fmtHours(m.impact.pendingHours) },
                { label: 'Confirmed sign-ups', value: String(m.upcoming.filter((u) => u.status === 'confirmed').length) }
              ]
            : [
                { label: 'Verified of goal', value: fmtHours(m.impact.verifiedHours) + ' / ' + fmtHours(m.impact.goalHours) },
                { label: 'Pending verification', value: fmtHours(m.impact.pendingHours) },
                { label: 'Allowance after pending', value: fmtHours(m.allowance.availableAfterPending) }
              ]
          : undefined
      }
      factsLabel="Impact at a glance"
      actions={
        runtime.requestFullscreen ? (
          <HeroButton icon={<FullScreenMaximizeRegular />} onClick={runtime.requestFullscreen} aria-label="Open full workspace" title="Open full workspace" />
        ) : undefined
      }
    />
  );
}

export function ImpactCard(props: { m: MyVolunteeringModel }): React.ReactElement {
  const s = useStyles();
  const i = props.m.impact;
  return (
    <section className={s.card} aria-label="Impact" data-testid="impact-card" tabIndex={-1}>
      <h3 className={s.cardTitle}>Verified impact in {i.year}</h3>
      <div className={s.ringRow}>
        <ImpactRing impact={i} />
        <ul className={s.legend}>
          <li className={s.legendItem}>
            <span className={s.legendLabel}>Verified: counts toward your goal</span>
            <span className={s.legendValue} data-testid="verified-hours">{fmtHours(i.verifiedHours)} {MIDDOT} {i.percentVerified}% of {i.goalHours}</span>
          </li>
          <li className={s.legendItem}>
            <span className={s.legendLabel}>Pending verification: not counted yet</span>
            <span className={s.legendValue} data-testid="pending-hours">{fmtHours(i.pendingHours)}</span>
          </li>
          {i.needsInformationHours > 0 ? (
            <li className={s.legendItem}>
              <span className={s.legendLabel}>Needs information</span>
              <span className={s.legendValue}>{fmtHours(i.needsInformationHours)}</span>
            </li>
          ) : undefined}
          {i.rejectedHours > 0 ? (
            <li className={s.legendItem}>
              <span className={s.legendLabel}>Rejected: not counted</span>
              <span className={s.legendValue}>{fmtHours(i.rejectedHours)}</span>
            </li>
          ) : undefined}
        </ul>
      </div>
      {!i.hasVerifiedHours ? <span className={s.muted}>{props.m.hoursSummary}</span> : undefined}
      <ViewAsTable
        summary="View impact as table"
        caption={'Impact in ' + i.year}
        rows={[
          { label: 'Verified hours', value: String(i.verifiedHours) },
          { label: 'Pending verification', value: String(i.pendingHours) },
          { label: 'Needs information', value: String(i.needsInformationHours) },
          { label: 'Rejected', value: String(i.rejectedHours) },
          { label: 'Goal', value: String(i.goalHours) },
          { label: 'Verified share of goal', value: i.percentVerified + '%' }
        ]}
      />
    </section>
  );
}

export function AllowanceCard(props: { m: MyVolunteeringModel }): React.ReactElement {
  const s = useStyles();
  const a = props.m.allowance;
  return (
    <section className={s.card} aria-label="Volunteering allowance" data-testid="allowance-card">
      <h3 className={s.cardTitle}>Volunteering leave allowance {MIDDOT} {fmtHours(a.totalHours)}</h3>
      <AllowanceGauge allowance={a} />
      <span className={s.hint}>Pending hours are reserved, not used yet. They count against your allowance only once verified.</span>
      <ViewAsTable
        summary="View allowance as table"
        caption={'Allowance for ' + a.year}
        rows={[
          { label: 'Total allowance', value: String(a.totalHours) },
          { label: 'Verified used', value: String(a.verifiedUsed) },
          { label: 'Pending reserved', value: String(a.pendingReserved) },
          { label: 'Available after pending', value: String(a.availableAfterPending) }
        ]}
      />
    </section>
  );
}

export function NextCommitmentCard(props: { m: MyVolunteeringModel; c: MyController; onCancel: (id: string, title: string) => void }): React.ReactElement | undefined {
  const s = useStyles();
  const runtime = useRuntime();
  const next = props.m.upcoming.filter((u) => u.status === 'confirmed')[0];
  const nextId = next ? next.activityId : undefined;
  const check = useServiceData<CancelCheck | undefined>(
    () => (nextId ? runtime.service.checkCancel(nextId) : Promise.resolve({ ok: true as const, data: undefined })),
    [nextId]
  );
  if (!next) return undefined;
  const late = check.data ? check.data.late : false;
  return (
    <section className={s.card} aria-label="Next commitment" data-testid="next-commitment">
      <h3 className={s.cardTitle}>Next commitment</h3>
      <span className={s.strong}>{next.title}</span>
      <span className={s.muted}>
        {next.charityName} {MIDDOT} {formatShortDate(next.date)} {MIDDOT} {timeRange(next.start, next.end)} {MIDDOT} {relativeDay(runtime.today, next.date)}
        {next.format === 'virtual' ? ' ' + MIDDOT + ' online' : next.area ? ' ' + MIDDOT + ' ' + next.area : ''}
      </span>
      {late ? (
        <Notice tone="warning" title="Starts within 48 hours" testId="late-cancel-note">
          If you cancel now it will be recorded as a late cancellation.
        </Notice>
      ) : undefined}
      <div className={s.actions}>
        {next.canCancel ? (
          <Button appearance="secondary" disabled={!!props.c.flow} onClick={() => props.onCancel(next.activityId, next.title)}>
            Cancel sign-up
          </Button>
        ) : (
          <span className={s.muted}>{next.cancelBlockedReason}</span>
        )}
      </div>
    </section>
  );
}

const STATUS_TEXT: Record<CommitmentView['status'], string> = {
  confirmed: 'Confirmed',
  waitlisted: 'Waitlisted',
  cancelled: 'Cancelled',
  left: 'Left',
  organiserCancelled: 'Cancelled by organiser'
};

export function UpcomingCard(props: { m: MyVolunteeringModel; c: MyController }): React.ReactElement {
  const s = useStyles();
  const runtime = useRuntime();
  const next = props.m.upcoming.filter((u) => u.status === 'confirmed')[0];
  const items = props.m.upcoming.filter((u) => u !== next);
  return (
    <section className={s.card} aria-label="Also coming up" data-testid="upcoming-card" tabIndex={-1}>
      <h3 className={s.cardTitle}>Also coming up ({items.length})</h3>
      {items.length === 0 ? <span className={s.muted}>No other upcoming sign-ups. Ask Copilot to find volunteering opportunities.</span> : undefined}
      <ul className={s.list}>
        {items.map((u) => (
          <li key={u.activityId} className={s.row} data-testid="upcoming-row" data-activity-id={u.activityId}>
            <div className={s.rowText}>
              <span className={s.strong}>{u.title}</span>
              <span className={s.muted}>
                {formatShortDate(u.date)} {MIDDOT} {timeRange(u.start, u.end)} {MIDDOT} {relativeDay(runtime.today, u.date)} {MIDDOT} {STATUS_TEXT[u.status]}
                {u.rescheduledFrom ? ' ' + MIDDOT + ' rescheduled' : ''}
              </span>
              {!u.canCancel && u.cancelBlockedReason ? <span className={s.hint}>{u.cancelBlockedReason}</span> : undefined}
            </div>
            {u.canCancel ? (
              <Button size="small" appearance="secondary" disabled={!!props.c.flow} onClick={() => props.c.startFlow('cancel', u.activityId, u.title)} aria-label={'Cancel sign-up for ' + u.title}>
                Cancel sign-up
              </Button>
            ) : undefined}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function WaitlistCard(props: { m: MyVolunteeringModel; c: MyController }): React.ReactElement | undefined {
  const s = useStyles();
  const items: WaitlistView[] = props.m.waitlist;
  if (items.length === 0) return undefined;
  return (
    <section className={s.card} aria-label="Waitlist" data-testid="waitlist-card">
      <h3 className={s.cardTitle}>Waitlist ({items.length})</h3>
      <ul className={s.list}>
        {items.map((w) => (
          <li key={w.activityId} className={s.row} data-testid="waitlist-row">
            <div className={s.rowText}>
              <span className={s.strong}>{w.title}</span>
              <span className={s.muted}>{formatShortDate(w.date)} {MIDDOT} position {w.position} of {w.total}</span>
              <span className={s.hint}>{displayText(w.note)}</span>
            </div>
            <Button size="small" appearance="secondary" disabled={!!props.c.flow} onClick={() => props.c.startFlow('leaveWaitlist', w.activityId, w.title)} aria-label={'Leave waitlist for ' + w.title}>
              Leave waitlist
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function NoticesCard(props: { m: MyVolunteeringModel }): React.ReactElement | undefined {
  const runtime = useRuntime();
  const open: UserNotice[] = props.m.notices.filter((n) => !n.acknowledged);
  const [busy, setBusy] = React.useState<string | undefined>(undefined);
  if (open.length === 0) return undefined;
  const ack = async (n: UserNotice): Promise<void> => {
    setBusy(n.id);
    try {
      const r = await runtime.service.acknowledgeNotice({ noticeId: n.id, idempotencyKey: runtime.newKey('ack', n.id) });
      if (r.ok) {
        runtime.announce('Noted: ' + n.title + ' acknowledged. Receipt ' + r.data.receipt.id + '.', 'success');
        runtime.bump();
      } else runtime.announce(r.message, 'error');
    } catch {
      runtime.announce('That couldn\u2019t be saved. Nothing changed. Try again.', 'error');
    } finally {
      setBusy(undefined);
    }
  };
  return (
    <>
      {open.map((n) => (
        <Notice
          key={n.id}
          tone="warning"
          title={n.kind === 'organiserCancelled' ? 'Cancelled by the organiser: ' + n.title : 'Rescheduled: ' + n.title}
          testId="user-notice"
          action={
            <Button size="small" disabled={busy === n.id} onClick={() => { ack(n).catch(() => undefined); }}>
              Acknowledge
            </Button>
          }
        >
          {n.message}
        </Notice>
      ))}
    </>
  );
}

export function LogsCard(props: { m: MyVolunteeringModel; table?: boolean; limit?: number; onResubmit?: (log: LogView) => void }): React.ReactElement {
  const s = useStyles();
  const logs: LogView[] = props.limit ? props.m.logs.slice(0, props.limit) : props.m.logs;
  const stacked = useMedia(STACKED_LOGS_QUERY);
  const asTable = !!props.table && !stacked;
  const resubmit = (l: LogView): React.ReactElement | undefined =>
    l.canResubmit && props.onResubmit ? (
      <Button size="small" appearance="secondary" data-testid="resubmit-log" aria-label={'Correct and resubmit ' + l.title + ' on ' + formatShortDate(l.date)} onClick={() => (props.onResubmit as (log: LogView) => void)(l)}>
        Correct and resubmit
      </Button>
    ) : undefined;
  return (
    <section className={s.card} aria-label="Logged hours" data-testid="logs-card">
      <h3 className={s.cardTitle}>Logged hours ({props.m.logs.length})</h3>
      {logs.length === 0 ? <span className={s.muted}>{props.m.hoursSummary}</span> : undefined}
      {asTable && logs.length > 0 ? (
        <div className={s.scroll} role="region" aria-label="Logged hours table, scrollable" tabIndex={0}>
          <table className={s.table}>
            <caption className={s.hint}>Hours you have logged, with their verification status</caption>
            <thead>
              <tr>
                <th className={s.th} scope="col">Activity</th>
                <th className={s.th} scope="col">Date</th>
                <th className={s.th} scope="col">Hours</th>
                <th className={s.th} scope="col">Time used</th>
                <th className={s.th} scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} data-testid="log-row">
                  <td className={s.td}>
                    {l.title}
                    <br />
                    <span className={s.hint}>{l.charityName}{l.verifierNote ? ' ' + MIDDOT + ' ' + l.verifierNote : ''}</span>
                  </td>
                  <td className={mergeClasses(s.td, s.tdDate)}>{formatShortDate(l.date)}</td>
                  <td className={s.td}>{l.hours}</td>
                  <td className={mergeClasses(s.td, s.tdTime)}>{TIME_TYPE_LABELS[l.timeType]}</td>
                  <td className={s.td}><LogStatusBadge status={l.status} />{resubmit(l)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : undefined}
      {!asTable ? (
        <ul className={s.list}>
          {logs.map((l) => (
            <li key={l.id} className={s.logRow} data-testid="log-row">
              <div className={s.logHead}>
                <span className={s.strong}>{l.title}</span>
                <LogStatusBadge status={l.status} />
              </div>
              <span className={s.muted}>{formatShortDate(l.date)} {MIDDOT} {l.hours} h {MIDDOT} {TIME_TYPE_LABELS[l.timeType]}</span>
              <span className={s.hint}>{l.charityName}{l.verifierNote ? ' ' + MIDDOT + ' ' + l.verifierNote : ''}</span>
              {resubmit(l)}
            </li>
          ))}
        </ul>
      ) : undefined}
    </section>
  );
}

export function YearPicker(props: { c: MyController; m: MyVolunteeringModel }): React.ReactElement | undefined {
  if (props.m.availableYears.length < 2) return undefined;
  return (
    <Field label="Year">
      <Select value={String(props.m.year)} onChange={(_e, d) => props.c.setYear(parseInt(d.value, 10))} data-testid="year-select">
        {props.m.availableYears.map((y) => (
          <option key={y} value={String(y)}>{y}</option>
        ))}
      </Select>
    </Field>
  );
}

export function MyNotices(props: { c: MyController }): React.ReactElement {
  const runtime = useRuntime();
  const [dismissed, setDismissed] = React.useState<string[]>([]);
  const currentYear = parseInt(runtime.today.slice(0, 4), 10);
  return (
    <>
      {props.c.notices.filter((n) => dismissed.indexOf(n.field + n.message) < 0).map((n) => (
        <Notice
          key={n.field + n.message}
          tone="warning"
          testId="arg-notice"
          action={
            n.field === 'year' && n.message.indexOf('only holds records') >= 0 ? (
              <Button
                size="small"
                data-testid="show-current-year"
                onClick={() => {
                  setDismissed(dismissed.concat([n.field + n.message]));
                  if (props.c.request.year === currentYear) runtime.announce('Showing ' + currentYear + '.', 'info');
                  else props.c.setYear(currentYear);
                }}
              >
                {'Show ' + currentYear}
              </Button>
            ) : undefined
          }
        >
          {n.message}
        </Notice>
      ))}
    </>
  );
}

export function MyFlowPanel(props: { c: MyController }): React.ReactElement | undefined {
  const s = useStyles();
  const { c } = props;
  if (!c.flow) return undefined;
  return (
    <div className={s.card}>
      <WriteFlow key={c.flow.kind + c.flow.activityId} kind={c.flow.kind} activityId={c.flow.activityId} title={c.flow.title} onReport={c.onFlowReport} onClose={c.onFlowClose} />
    </div>
  );
}

const SECTION_ORDER: Record<string, string[]> = {
  upcoming: ['next', 'upcoming', 'waitlist', 'impact', 'allowance', 'logs'],
  waitlist: ['waitlist', 'next', 'upcoming', 'impact', 'allowance', 'logs'],
  hours: ['impact', 'allowance', 'logs', 'next', 'upcoming', 'waitlist'],
  impact: ['impact', 'allowance', 'next', 'upcoming', 'waitlist', 'logs'],
  pending: ['allowance', 'logs', 'impact', 'next', 'upcoming', 'waitlist']
};

/** Inline: the focus argument only reorders sections; it never changes any data. */
export function MyVolunteeringInline(props: { initial: NormalisedShow }): React.ReactElement {
  const s = useStyles();
  const c = useMyVolunteering(props.initial);
  const m = c.data.data;
  const order = SECTION_ORDER[c.request.focus] || SECTION_ORDER.upcoming;
  const sections: Record<string, React.ReactElement | undefined> = m
    ? {
        next: <NextCommitmentCard key="next" m={m} c={c} onCancel={(id, title) => c.startFlow('cancel', id, title)} />,
        upcoming: <UpcomingCard key="upcoming" m={m} c={c} />,
        waitlist: <WaitlistCard key="waitlist" m={m} c={c} />,
        impact: <ImpactCard key="impact" m={m} />,
        allowance: <AllowanceCard key="allowance" m={m} />,
        logs: <LogsCard key="logs" m={m} limit={3} />
      }
    : {};
  return (
    <div className={s.stack} data-testid="my-inline">
      <MyHero c={c} compact />
      <MyNotices c={c} />
      <LoadState handle={c.data} what="your volunteering" />
      {c.flow ? (
        <MyFlowPanel c={c} />
      ) : m ? (
        <>
          <NoticesCard m={m} />
          <YearPicker c={c} m={m} />
          {order.map((k) => sections[k])}
          <span className={mergeClasses(s.hint)}>
            <CalendarClockRegular aria-hidden="true" /> To log hours, ask Copilot to log volunteering hours.
          </span>
        </>
      ) : undefined}
    </div>
  );
}
