import * as React from 'react';
import { Button, Dialog, DialogTitle, DialogTrigger, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import {
  DismissRegular,
  GlobeRegular,
  LocationRegular,
  PeopleRegular
} from '@fluentui/react-icons';

import { OpportunityView } from '../../domain/types';
import { formatShortDate } from '../../domain/dates';
import { CAUSE_LABELS, MIDDOT, displayText, extraTags, primaryStatus, timeRange } from '../format';
import { CapacityRibbon } from './Visuals';
import { GLASS_SURFACE, SURFACE_RADIUS, usePrimaryStyles } from '../theme';
import { StatusBadge } from './StatusBadge';
import { FlowKind } from './WriteFlow';
import VisibleDialogSurface from './VisibleDialogSurface';

const useStyles = makeStyles({
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalM}`,
    borderRadius: SURFACE_RADIUS,
    ...GLASS_SURFACE,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    boxShadow: tokens.shadow2,
    minWidth: 0,
    listStyleType: 'none',
    transitionProperty: 'transform, opacity',
    transitionDuration: '160ms',
    transitionTimingFunction: 'ease-out',
    ':hover': { transform: 'translateY(-2px)', boxShadow: tokens.shadow8 },
    animationName: { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
    animationDuration: '200ms',
    animationFillMode: 'backwards',
    ':nth-child(2)': { animationDelay: '50ms' },
    ':nth-child(3)': { animationDelay: '100ms' },
    ':nth-child(4)': { animationDelay: '150ms' },
    ':nth-child(5)': { animationDelay: '200ms' },
    ':nth-child(n+6)': { animationDelay: '250ms' },
    '@media (prefers-reduced-motion: reduce)': { animationName: 'none', transitionProperty: 'none', ':hover': { transform: 'none' } }
  },
  head: { display: 'flex', gap: tokens.spacingHorizontalM, alignItems: 'flex-start', minWidth: 0 },
  glyph: {
    flexShrink: 0,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '48px',
    height: '48px',
    borderRadius: '12px',
    padding: '4px',
    boxSizing: 'border-box',
    textAlign: 'center',
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground1,
    fontSize: tokens.fontSizeBase200,
    fontWeight: tokens.fontWeightSemibold
  },
  titles: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  title: { margin: 0, fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground1, overflowWrap: 'anywhere' },
  charity: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2, overflowWrap: 'anywhere' },
  meta: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalXXS, fontSize: tokens.fontSizeBase300, color: tokens.colorNeutralForeground1 },
  metaItem: { display: 'inline-flex', alignItems: 'center', gap: tokens.spacingHorizontalXS, whiteSpace: 'nowrap', maxWidth: '100%' },
  metaOnline: { color: tokens.colorPaletteTealForeground2, fontWeight: tokens.fontWeightSemibold },
  tags: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalXS },
  actions: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, alignItems: 'center', marginTop: 'auto' },
  dialogHeader: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: tokens.spacingHorizontalM, marginBottom: tokens.spacingVerticalM },
  note: { fontSize: tokens.fontSizeBase300, color: tokens.colorNeutralForeground1 },
  cta: { fontWeight: tokens.fontWeightSemibold }
});

export interface IOpportunityCardProps {
  opportunity: OpportunityView;
  /** Starts a write flow. Absent on read-only presentations. */
  onFlow?: (kind: FlowKind, opportunity: OpportunityView) => void;
  /** Records the selection for follow-up context. */
  onSelect?: (opportunity: OpportunityView) => void;
  renderDetails: (close: () => void) => React.ReactNode;
  /** Suppress write buttons while a flow is open, so only one flow runs at a time. */
  disabledReason?: string;
}

export default function OpportunityCard(props: IOpportunityCardProps): React.ReactElement {
  const s = useStyles();
  const primaryStyles = usePrimaryStyles();
  const v = props.opportunity;
  const [open, setOpen] = React.useState(false);
  const status = primaryStatus(v);
  const tags = extraTags(v);
  const flow = props.onFlow;
  const busy = props.disabledReason;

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
        <Button appearance="primary" className={mergeClasses(s.cta, primaryStyles.primary)} disabled={!!busy} onClick={() => flow('signUp', v)}>
          Review sign-up
        </Button>
      );
    }
    if (v.signUpState === 'waitlistOpen') {
      return (
        <Button appearance="primary" className={mergeClasses(s.cta, primaryStyles.primary)} disabled={!!busy} onClick={() => flow('joinWaitlist', v)}>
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
    else if (!v.eligible) note = unmet.map((e) => displayText(e.label)).join('; ') + ' not met. Nothing needs to be uploaded. Ask the charity coordinator about next steps.';
    else if (v.signUpState === 'full') note = 'This activity is full and has no waitlist, so you can\u2019t sign up.';
  }

  return (
    <li className={s.card} data-testid="opportunity-card" data-opportunity-id={v.id} aria-label={v.title}>
      <div className={s.head}>
        <span className={s.glyph} aria-hidden="true">{formatShortDate(v.date)}</span>
        <div className={s.titles}>
          <h3 className={s.title}>{v.title}</h3>
          <span className={s.charity}>{v.charityName} {MIDDOT} {CAUSE_LABELS[v.cause]}</span>
        </div>
      </div>
      <div className={s.tags}>
        <StatusBadge tag={status} />
        {tags.map((t) => <StatusBadge key={t.key} tag={t} />)}
      </div>
      <div className={s.meta}>
        <span className={s.metaItem}>{timeRange(v.start, v.end)}</span>
        <span className={mergeClasses(s.metaItem, v.format === 'virtual' && s.metaOnline)}>
          {v.format === 'virtual' ? <GlobeRegular aria-hidden="true" /> : <LocationRegular aria-hidden="true" />}
          {v.format === 'virtual' ? 'Online' : v.area}
        </span>
        {v.teamFriendly ? <span className={s.metaItem}><PeopleRegular aria-hidden="true" />Team-friendly</span> : undefined}
      </div>
      <CapacityRibbon opportunity={v} compact />
      {note ? <span className={s.note} data-testid="card-note">{note}</span> : undefined}
      <div className={s.actions}>
        {primary}
        <Dialog open={open} onOpenChange={(_event, data) => setOpen(data.open)}>
          <DialogTrigger disableButtonEnhancement>
            <Button appearance="secondary" disabled={!!busy} onClick={() => props.onSelect && props.onSelect(v)}>
              {props.onSelect ? 'View details' : 'Show details'}
            </Button>
          </DialogTrigger>
          <VisibleDialogSurface open={open} testId="detail-dialog">
            <div className={s.dialogHeader}>
              <DialogTitle>{v.title}</DialogTitle>
              <DialogTrigger action="close"><Button appearance="subtle" icon={<DismissRegular />} aria-label="Close details" title="Close details" /></DialogTrigger>
            </div>
            {props.renderDetails(() => setOpen(false))}
          </VisibleDialogSurface>
        </Dialog>
      </div>
    </li>
  );
}
