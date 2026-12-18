import * as React from 'react';
import { Button, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import {
  AnimalDogRegular,
  CalendarRegular,
  EyeRegular,
  FoodRegular,
  GlobeRegular,
  HatGraduationRegular,
  HeartPulseRegular,
  LocationRegular,
  PeopleCommunityRegular,
  PeopleRegular,
  PlantGrassRegular
} from '@fluentui/react-icons';

import { Cause, OpportunityView } from '../../domain/types';
import { formatShortDate } from '../../domain/dates';
import { CAUSE_LABELS, MIDDOT, extraTags, primaryStatus, timeRange } from '../format';
import { detailRows } from '../details';
import { CapacityRibbon } from './Visuals';
import { StatusBadge } from './StatusBadge';
import { FlowKind } from './WriteFlow';

const CAUSE_ICONS: Record<Cause, React.ReactElement> = {
  environment: <PlantGrassRegular />,
  food: <FoodRegular />,
  mentoring: <PeopleRegular />,
  animals: <AnimalDogRegular />,
  community: <PeopleCommunityRegular />,
  health: <HeartPulseRegular />,
  education: <HatGraduationRegular />
};

const useStyles = makeStyles({
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalL,
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    boxShadow: tokens.shadow2,
    minWidth: 0,
    listStyleType: 'none',
    animationName: { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
    animationDuration: '240ms',
    animationFillMode: 'both',
    '@media (prefers-reduced-motion: reduce)': { animationName: 'none' }
  },
  selected: { borderTopColor: tokens.colorBrandStroke1, borderRightColor: tokens.colorBrandStroke1, borderBottomColor: tokens.colorBrandStroke1, borderLeftColor: tokens.colorBrandStroke1, boxShadow: tokens.shadow8 },
  head: { display: 'flex', gap: tokens.spacingHorizontalM, alignItems: 'flex-start', minWidth: 0 },
  glyph: {
    flexShrink: 0,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '40px',
    height: '40px',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground2,
    fontSize: tokens.fontSizeBase600
  },
  titles: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  title: { margin: 0, fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground1, overflowWrap: 'anywhere' },
  charity: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2, overflowWrap: 'anywhere' },
  meta: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalXXS, fontSize: tokens.fontSizeBase300, color: tokens.colorNeutralForeground1 },
  metaItem: { display: 'inline-flex', alignItems: 'center', gap: tokens.spacingHorizontalXS },
  summary: { margin: 0, fontSize: tokens.fontSizeBase300, color: tokens.colorNeutralForeground2 },
  tags: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalXS },
  actions: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, alignItems: 'center' },
  note: { fontSize: tokens.fontSizeBase300, color: tokens.colorNeutralForeground1 },
  noteMuted: { fontSize: tokens.fontSizeBase300, color: tokens.colorNeutralForeground2 },
  detailList: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', rowGap: tokens.spacingVerticalXS, margin: 0 },
  detailLabel: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2, fontWeight: tokens.fontWeightSemibold },
  detailValue: { margin: 0, fontSize: tokens.fontSizeBase300, color: tokens.colorNeutralForeground1, overflowWrap: 'anywhere' },
  // Cards use a brand-outlined button so a column of cards doesn't compete; the filled button is kept for review/confirm and the detail panel.
  cta: {
    color: tokens.colorBrandForeground1,
    fontWeight: tokens.fontWeightSemibold,
    borderTopColor: tokens.colorBrandStroke1,
    borderRightColor: tokens.colorBrandStroke1,
    borderBottomColor: tokens.colorBrandStroke1,
    borderLeftColor: tokens.colorBrandStroke1
  }
});

export interface IOpportunityCardProps {
  opportunity: OpportunityView;
  /** Starts a write flow. Absent on read-only presentations. */
  onFlow?: (kind: FlowKind, opportunity: OpportunityView) => void;
  /** Fullscreen: makes the card open the detail panel. */
  onSelect?: (opportunity: OpportunityView) => void;
  selected?: boolean;
  /** Inline: show or hide the detail rows under the card. */
  expandable?: boolean;
  /** Suppress write buttons while a flow is open, so only one flow runs at a time. */
  disabledReason?: string;
}

export default function OpportunityCard(props: IOpportunityCardProps): React.ReactElement {
  const s = useStyles();
  const v = props.opportunity;
  const [open, setOpen] = React.useState(false);
  const status = primaryStatus(v);
  const tags = extraTags(v);
  const flow = props.onFlow;
  const busy = props.disabledReason;
  const detailsId = 'details-' + v.id;

  const primary: React.ReactElement | undefined = (() => {
    if (!flow) return undefined;
    if (v.userState === 'confirmed') {
      return (
        <Button appearance="secondary" disabled={!!busy} onClick={() => flow('cancel', v)}>
          Cancel sign-up
        </Button>
      );
    }
    if (v.userState === 'waitlisted') {
      return (
        <Button appearance="secondary" disabled={!!busy} onClick={() => flow('leaveWaitlist', v)}>
          Leave waitlist
        </Button>
      );
    }
    if (!v.eligible || v.signUpState === 'cancelled' || v.signUpState === 'closed') return undefined;
    if (v.signUpState === 'open') {
      return (
        <Button appearance="outline" className={s.cta} disabled={!!busy} onClick={() => flow('signUp', v)}>
          Review sign-up
        </Button>
      );
    }
    if (v.signUpState === 'waitlistOpen') {
      return (
        <Button appearance="outline" className={s.cta} disabled={!!busy} onClick={() => flow('joinWaitlist', v)}>
          Join waitlist
        </Button>
      );
    }
    return undefined;
  })();

  const unmet = v.eligibility.filter((e) => !e.met);
  let note: string | undefined;
  if (v.userState === 'none') {
    if (v.signUpState === 'cancelled') note = 'The organiser cancelled this activity, so it can\u2019t be booked.';
    else if (v.signUpState === 'closed') note = 'Sign-up closed. It closes on ' + formatShortDate(v.signUpClosesOn) + ' or when the activity starts.';
    else if (!v.eligible) note = 'You can\u2019t sign up yet: ' + unmet.map((e) => e.label).join('; ') + ' not met. Nothing needs to be uploaded here. Next step: ask the charity\u2019s coordinator how to meet it.';
    else if (v.signUpState === 'full') note = 'This activity is full and has no waitlist, so you can\u2019t sign up.';
  }

  return (
    <li className={mergeClasses(s.card, props.selected && s.selected)} data-testid="opportunity-card" data-opportunity-id={v.id} aria-label={v.title}>
      <div className={s.head}>
        <span className={s.glyph} aria-hidden="true">{CAUSE_ICONS[v.cause]}</span>
        <div className={s.titles}>
          <h3 className={s.title}>{v.title}</h3>
          <span className={s.charity}>{v.charityName} {MIDDOT} {CAUSE_LABELS[v.cause]}</span>
        </div>
      </div>
      <div className={s.meta}>
        <span className={s.metaItem}><CalendarRegular aria-hidden="true" />{formatShortDate(v.date)} {MIDDOT} {timeRange(v.start, v.end)}</span>
        <span className={s.metaItem}>
          {v.format === 'virtual' ? <GlobeRegular aria-hidden="true" /> : <LocationRegular aria-hidden="true" />}
          {v.format === 'virtual' ? 'Online' : v.area}
        </span>
        {v.teamFriendly ? <span className={s.metaItem}><PeopleRegular aria-hidden="true" />Team-friendly</span> : undefined}
      </div>
      <div className={s.tags}>
        <StatusBadge tag={status} />
        {tags.map((t) => (
          <StatusBadge key={t.key} tag={t} />
        ))}
      </div>
      <CapacityRibbon opportunity={v} />
      {v.rescheduledFrom ? (
        <span className={s.noteMuted}>Rescheduled from {formatShortDate(v.rescheduledFrom.date)} {timeRange(v.rescheduledFrom.start, v.rescheduledFrom.end)}.</span>
      ) : undefined}
      {note ? <span className={s.note} data-testid="card-note">{note}</span> : undefined}
      <div className={s.actions}>
        {primary}
        {props.onSelect ? (
          <Button appearance="secondary" icon={props.selected ? <EyeRegular /> : undefined} aria-pressed={props.selected === true} onClick={() => props.onSelect && props.onSelect(v)}>
            {props.selected ? 'Showing details' : 'View details'}
          </Button>
        ) : undefined}
        {props.expandable ? (
          <Button appearance="subtle" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen(!open)}>
            {open ? 'Hide details' : 'Show details'}
          </Button>
        ) : undefined}
      </div>
      {props.expandable && open ? (
        <dl id={detailsId} className={s.detailList} data-testid="inline-details">
          {detailRows(v).map((r) => (
            <div key={r.label}>
              <dt className={s.detailLabel}>{r.label}</dt>
              <dd className={s.detailValue}>{r.value}</dd>
            </div>
          ))}
        </dl>
      ) : undefined}
    </li>
  );
}
