import * as React from 'react';
import { Button, ToggleButton, makeStyles, mergeClasses, shorthands, tokens } from '@fluentui/react-components';
import {
  ArrowUndo16Regular,
  Building16Regular,
  CalendarLtr16Regular,
  CheckmarkCircle16Filled,
  Clock16Regular,
  ErrorCircle16Filled,
  Flash16Regular,
  Info16Regular
} from '@fluentui/react-icons';

import type { BookingDisplayState, IBookingTicket, IReleaseReceipt } from '../models/parkingModels';
import { DEMO_NOTE } from '../rules/parkingRules';
import { formatShortDate } from '../utils/format';
import { fadeIn, fadeInUp, REDUCED_MOTION } from '../utils/motion';
import { EmptyState } from './AvailabilityStates';
import { GLASS } from './AvailabilityHero';
import { CarParkMotif } from './CarParkMotif';

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalL, minWidth: 0 },
  hero: {
    position: 'relative',
    overflow: 'hidden',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalM,
    padding: tokens.spacingHorizontalL,
    borderRadius: tokens.borderRadiusXLarge,
    boxShadow: tokens.shadow16,
    color: tokens.colorNeutralForegroundOnBrand,
    backgroundImage: `linear-gradient(135deg, ${tokens.colorBrandBackground} 0%, ${tokens.colorBrandBackgroundPressed} 100%)`,
    animationName: fadeInUp,
    animationDuration: tokens.durationSlow,
    animationTimingFunction: tokens.curveDecelerateMid,
    animationFillMode: 'both',
    [REDUCED_MOTION]: { animationName: 'none' }
  },
  eyebrow: { position: 'relative', fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, letterSpacing: '0.12em', textTransform: 'uppercase' },
  heroBody: { position: 'relative', display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalL, rowGap: tokens.spacingVerticalS },
  code: { fontFamily: tokens.fontFamilyMonospace, fontSize: 'clamp(40px, 10vw, 64px)', lineHeight: 1, fontWeight: tokens.fontWeightBold, letterSpacing: '-0.02em' },
  heroText: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXXS, minWidth: 0 },
  heroLine: { fontSize: tokens.fontSizeBase400, fontWeight: tokens.fontWeightSemibold },
  heroSub: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, fontSize: tokens.fontSizeBase200 },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    alignSelf: 'flex-start',
    columnGap: tokens.spacingHorizontalXS,
    paddingTop: '4px',
    paddingBottom: '4px',
    paddingLeft: tokens.spacingHorizontalS,
    paddingRight: tokens.spacingHorizontalM,
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: GLASS,
    fontSize: tokens.fontSizeBase200,
    fontWeight: tokens.fontWeightSemibold
  },
  heroRelease: { position: 'relative', alignSelf: 'flex-start', backgroundColor: tokens.colorNeutralBackground1, color: tokens.colorNeutralForeground1 },
  toolbar: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalS },
  list: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, margin: 0, padding: 0, listStyleType: 'none' },
  card: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalM,
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    boxShadow: tokens.shadow4,
    ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke2),
    borderLeftWidth: tokens.strokeWidthThicker,
    animationName: fadeIn,
    animationDuration: tokens.durationNormal,
    animationFillMode: 'both',
    [REDUCED_MOTION]: { animationName: 'none' }
  },
  cardRow: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalM, flexWrap: 'wrap', rowGap: tokens.spacingVerticalXS },
  cardCode: { fontFamily: tokens.fontFamilyMonospace, fontSize: tokens.fontSizeBase500, fontWeight: tokens.fontWeightBold },
  cardBody: { display: 'flex', flexDirection: 'column', flex: '1 1 160px', minWidth: 0, rowGap: tokens.spacingVerticalXXS, fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 },
  cardMain: { fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground1 },
  meta: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS },
  highlight: { backgroundColor: tokens.colorBrandBackground2, borderTopColor: tokens.colorBrandStroke1, borderRightColor: tokens.colorBrandStroke1, borderBottomColor: tokens.colorBrandStroke1 },
  pill: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, padding: '2px 10px', borderRadius: tokens.borderRadiusCircular, fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold },
  upcoming: { backgroundColor: tokens.colorBrandBackground2, color: tokens.colorBrandForeground2, borderLeftColor: tokens.colorBrandStroke1 },
  inProgress: { backgroundColor: tokens.colorStatusSuccessBackground1, color: tokens.colorStatusSuccessForeground1 },
  completed: { backgroundColor: tokens.colorNeutralBackground3, color: tokens.colorNeutralForeground2 },
  released: { backgroundColor: tokens.colorNeutralBackground3, color: tokens.colorNeutralForeground2 },
  noShow: { backgroundColor: tokens.colorStatusWarningBackground1, color: tokens.colorStatusWarningForeground1 },
  edgeUpcoming: { borderLeftColor: tokens.colorBrandStroke1 },
  edgeInProgress: { borderLeftColor: tokens.colorStatusSuccessBorderActive },
  edgeQuiet: { borderLeftColor: tokens.colorNeutralStroke1 },
  edgeNoShow: { borderLeftColor: tokens.colorStatusWarningBorderActive },
  confirm: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, padding: tokens.spacingHorizontalM, borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorStatusWarningBackground1, color: tokens.colorNeutralForeground1 },
  confirmText: { margin: 0, fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold, ':focus': { outlineStyle: 'none' } },
  actions: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalS },
  receipt: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXS, padding: tokens.spacingHorizontalM, borderRadius: tokens.borderRadiusLarge, backgroundColor: tokens.colorStatusSuccessBackground1, ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorStatusSuccessBorder1) },
  receiptHead: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS, margin: 0, fontSize: tokens.fontSizeBase400, fontWeight: tokens.fontWeightSemibold, color: tokens.colorStatusSuccessForeground1, ':focus': { outlineStyle: 'none' } },
  reference: { fontFamily: tokens.fontFamilyMonospace, fontWeight: tokens.fontWeightBold },
  demo: { margin: 0, fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground3 },
  summary: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalS, padding: tokens.spacingHorizontalM, borderRadius: tokens.borderRadiusLarge, backgroundColor: tokens.colorStatusWarningBackground1, fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground1 },
  error: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS, color: tokens.colorStatusDangerForeground1, fontSize: tokens.fontSizeBase200 }
});

export type BookingsFocus = 'upcoming' | 'history';

export interface IReleaseState {
  /** The booking awaiting a Release / Keep decision. */
  confirmingId?: string;
  busy: boolean;
  error?: string;
  receipt?: IReleaseReceipt;
  /** Booking the receipt belongs to, so the receipt renders in place. */
  receiptBookingId?: string;
}

export interface IMyBookingsViewProps {
  tickets: IBookingTicket[];
  status: 'loading' | 'ready' | 'error';
  focus: BookingsFocus;
  /** Optional date from the prompt; the matching ticket is highlighted. */
  highlightDate?: string;
  release: IReleaseState;
  density: 'compact' | 'regular';
  onFocus: (focus: BookingsFocus) => void;
  onAskRelease: (bookingId: string) => void;
  onKeep: () => void;
  onConfirmRelease: (bookingId: string) => void;
  onRetry: () => void;
}

const STATE_TEXT: { [state in BookingDisplayState]: string } = {
  upcoming: 'Upcoming',
  inProgress: 'In progress',
  completed: 'Completed',
  released: 'Released',
  cancelled: 'Cancelled',
  noShow: 'No-show'
};

function isLive(ticket: IBookingTicket): boolean {
  return ticket.state === 'upcoming' || ticket.state === 'inProgress';
}

function Pill(props: { state: BookingDisplayState }): React.ReactElement {
  const styles = useStyles();
  const tone: string = props.state === 'upcoming' ? styles.upcoming : props.state === 'inProgress' ? styles.inProgress : props.state === 'noShow' ? styles.noShow : styles.completed;
  const icon: React.ReactNode = props.state === 'noShow' ? <ErrorCircle16Filled aria-hidden /> : props.state === 'inProgress' || props.state === 'upcoming' ? <Clock16Regular aria-hidden /> : <CheckmarkCircle16Filled aria-hidden />;
  return (
    <span className={mergeClasses(styles.pill, tone)}>
      {icon}
      {STATE_TEXT[props.state]}
    </span>
  );
}

/** The user's own tickets. Release is two-step (ask, then confirm) and ends in a receipt; nothing is released by a single click. */
export function MyBookingsView(props: IMyBookingsViewProps): React.ReactElement {
  const styles = useStyles();
  const confirmRef = React.useRef<HTMLParagraphElement>(null);
  const receiptRef = React.useRef<HTMLHeadingElement>(null);
  const { release } = props;
  const live: IBookingTicket[] = props.tickets.filter(isLive);
  const history: IBookingTicket[] = props.tickets.filter((ticket: IBookingTicket) => !isLive(ticket));
  const noShows: number = history.filter((ticket: IBookingTicket) => ticket.state === 'noShow').length;
  const next: IBookingTicket | undefined = live[0];
  const shown: IBookingTicket[] = props.focus === 'upcoming' ? live : history;
  const compact: boolean = props.density === 'compact';

  React.useEffect(() => {
    if (release.confirmingId) {
      confirmRef.current?.focus();
    }
  }, [release.confirmingId]);
  React.useEffect(() => {
    if (release.receipt) {
      receiptRef.current?.focus();
    }
  }, [release.receipt]);

  if (props.status === 'loading' && props.tickets.length === 0) {
    return (
      <p role="status" className={styles.demo}>
        Loading your bookings…
      </p>
    );
  }
  if (props.status === 'error') {
    return (
      <div className={styles.error} role="alert">
        <ErrorCircle16Filled aria-hidden />
        <span>Your bookings could not be loaded.</span>
        <Button size="small" onClick={props.onRetry}>
          Try again
        </Button>
      </div>
    );
  }

  const renderCard = (ticket: IBookingTicket): React.ReactNode => {
    const confirming: boolean = release.confirmingId === ticket.bookingId;
    const highlighted: boolean = !!props.highlightDate && ticket.date === props.highlightDate;
    const edge: string = ticket.state === 'upcoming' ? styles.edgeUpcoming : ticket.state === 'inProgress' ? styles.edgeInProgress : ticket.state === 'noShow' ? styles.edgeNoShow : styles.edgeQuiet;
    return (
      <li key={ticket.bookingId} className={mergeClasses(styles.card, edge, highlighted && styles.highlight)} aria-current={highlighted ? 'date' : undefined}>
        <div className={styles.cardRow}>
          <span className={styles.cardCode}>{ticket.bayCode}</span>
          <span className={styles.cardBody}>
            <span className={styles.cardMain}>{`${formatShortDate(ticket.date)} \u00b7 ${ticket.startTime}\u2013${ticket.endTime}`}</span>
            <span className={styles.meta}>
              <Building16Regular aria-hidden />
              {ticket.locationTitle}
              {ticket.isEv && (
                <>
                  <Flash16Regular aria-hidden />
                  EV
                </>
              )}
            </span>
            <span>{ticket.reference}</span>
          </span>
          <Pill state={ticket.state} />
          {ticket.canRelease && !confirming && (
            <Button size="small" appearance="secondary" icon={<ArrowUndo16Regular />} aria-label={`Release bay ${ticket.bayCode} on ${formatShortDate(ticket.date)}`} onClick={() => props.onAskRelease(ticket.bookingId)}>
              Release
            </Button>
          )}
        </div>
        {confirming && (
          <div className={styles.confirm} role="group" aria-label="Confirm release">
            <p className={styles.confirmText} tabIndex={-1} ref={confirmRef}>{`Release bay ${ticket.bayCode} on ${formatShortDate(ticket.date)}, ${ticket.startTime}\u2013${ticket.endTime}? Others will be able to book it.`}</p>
            {release.error && (
              <span className={styles.error} role="alert">
                <ErrorCircle16Filled aria-hidden />
                {release.error}
              </span>
            )}
            <div className={styles.actions}>
              <Button appearance="primary" disabled={release.busy} onClick={() => props.onConfirmRelease(ticket.bookingId)}>
                {release.busy ? 'Releasing…' : 'Release bay'}
              </Button>
              <Button appearance="secondary" disabled={release.busy} onClick={props.onKeep}>
                Keep it
              </Button>
            </div>
          </div>
        )}
      </li>
    );
  };

  const receiptTicket: IBookingTicket | undefined = release.receipt ? props.tickets.filter((ticket: IBookingTicket) => ticket.bookingId === release.receiptBookingId)[0] : undefined;

  return (
    <div className={styles.root}>
      {release.receipt && (
        <div className={styles.receipt} role="status">
          <h4 className={styles.receiptHead} tabIndex={-1} ref={receiptRef}>
            <CheckmarkCircle16Filled aria-hidden />
            {`Bay ${receiptTicket?.bayCode ?? ''} released`}
          </h4>
          <span className={styles.reference}>{release.receipt.reference}</span>
          <p className={styles.demo}>{release.receipt.note || DEMO_NOTE}</p>
        </div>
      )}
      <section className={styles.hero} aria-label="Next booking">
        <CarParkMotif locationId={next ? (next.locationTitle.toLowerCase().indexOf('edinburgh') >= 0 ? 'edinburgh' : 'london') : 'london'} />
        <span className={styles.eyebrow}>{next ? 'Your next bay' : 'My bookings'}</span>
        {next ? (
          <>
            <div className={styles.heroBody}>
              <span className={styles.code}>{next.bayCode}</span>
              <span className={styles.heroText}>
                <span className={styles.heroLine}>{`${formatShortDate(next.date)} \u00b7 ${next.startTime}\u2013${next.endTime}`}</span>
                <span className={styles.heroSub}>
                  <CalendarLtr16Regular aria-hidden />
                  {next.locationTitle}
                </span>
              </span>
            </div>
            <span className={styles.chip}>
              {next.isEv ? <Flash16Regular aria-hidden /> : <Clock16Regular aria-hidden />}
              {`${next.isEv ? 'EV charging \u00b7 ' : ''}${STATE_TEXT[next.state]}`}
            </span>
            {next.canRelease && release.confirmingId !== next.bookingId && (
              <Button className={styles.heroRelease} size="small" icon={<ArrowUndo16Regular />} aria-label={`Release bay ${next.bayCode}`} onClick={() => props.onAskRelease(next.bookingId)}>
                Release this bay
              </Button>
            )}
          </>
        ) : (
          <span className={styles.heroLine}>No upcoming bookings</span>
        )}
      </section>

      <div className={styles.toolbar} role="group" aria-label="Bookings view">
        <ToggleButton size="small" shape="circular" checked={props.focus === 'upcoming'} onClick={() => props.onFocus('upcoming')}>
          {`Upcoming (${live.length})`}
        </ToggleButton>
        <ToggleButton size="small" shape="circular" checked={props.focus === 'history'} onClick={() => props.onFocus('history')}>
          {`History (${history.length})`}
        </ToggleButton>
      </div>

      {props.focus === 'history' && noShows > 0 && (
        <div className={styles.summary} role="status">
          <Info16Regular aria-hidden />
          <span>{`${noShows} no-show${noShows === 1 ? '' : 's'} in your history. Release a bay you will not use so a colleague can have it.`}</span>
        </div>
      )}

      {shown.length === 0 ? (
        <EmptyState title={props.focus === 'upcoming' ? 'No upcoming bookings' : 'No past bookings'} text={props.focus === 'upcoming' ? 'Book a bay and it will appear here.' : 'Completed, released and missed bookings will appear here.'} />
      ) : (
        <ul className={styles.list} aria-label={props.focus === 'upcoming' ? 'Upcoming bookings' : 'Booking history'}>
          {(compact ? shown.slice(0, 4) : shown).map(renderCard)}
        </ul>
      )}
    </div>
  );
}
