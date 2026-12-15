import * as React from 'react';
import { makeStyles, mergeClasses, shorthands, tokens } from '@fluentui/react-components';
import { Flash16Regular, Accessibility16Regular, ChevronRight16Regular, VehicleCarParking20Regular } from '@fluentui/react-icons';

import type { IAvailabilitySnapshot } from '../models/parkingModels';
import { freePercent } from '../mappers/parkingMappers';
import { fadeInUp, REDUCED_MOTION } from '../utils/motion';
import { formatShortDate } from '../utils/format';
import { CarParkMotif } from './CarParkMotif';
import { OccupancyRing } from './OccupancyRing';

// Frosted surface: a 16% on-brand tint over the gradient keeps white text above 4.5:1 in both themes.
export const GLASS: string = `color-mix(in srgb, ${tokens.colorNeutralForegroundOnBrand} 16%, transparent)`;

const useStyles = makeStyles({
  hero: {
    position: 'relative',
    overflow: 'hidden',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalM,
    paddingTop: tokens.spacingVerticalXL,
    paddingBottom: tokens.spacingVerticalXL,
    paddingLeft: tokens.spacingHorizontalXL,
    paddingRight: tokens.spacingHorizontalXL,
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
  compact: { paddingTop: tokens.spacingVerticalL, paddingBottom: tokens.spacingVerticalL, paddingLeft: tokens.spacingHorizontalL, paddingRight: tokens.spacingHorizontalL },
  top: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', columnGap: tokens.spacingHorizontalM },
  eyebrow: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalS,
    fontSize: tokens.fontSizeBase200,
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '0.12em',
    textTransform: 'uppercase'
  },
  body: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', columnGap: tokens.spacingHorizontalL, flexWrap: 'wrap', rowGap: tokens.spacingVerticalM },
  figure: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXXS },
  numeral: {
    margin: 0,
    fontFamily: tokens.fontFamilyBase,
    fontSize: 'clamp(56px, 12vw, 88px)',
    lineHeight: 1,
    fontWeight: tokens.fontWeightBold,
    fontVariantNumeric: 'tabular-nums',
    letterSpacing: '-0.03em'
  },
  numeralCompact: { fontSize: 'clamp(48px, 11vw, 64px)' },
  label: { fontSize: tokens.fontSizeBase400, fontWeight: tokens.fontWeightSemibold },
  sub: { fontSize: tokens.fontSizeBase300, opacity: 0.92 },
  chips: { position: 'relative', display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalS },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalXS,
    paddingTop: '4px',
    paddingBottom: '4px',
    paddingLeft: tokens.spacingHorizontalS,
    paddingRight: tokens.spacingHorizontalM,
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: GLASS,
    color: tokens.colorNeutralForegroundOnBrand,
    fontSize: tokens.fontSizeBase200,
    fontWeight: tokens.fontWeightSemibold,
    boxShadow: tokens.shadow4
  },
  chipIcon: { color: tokens.colorNeutralForegroundOnBrand, display: 'inline-flex' },
  ticket: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: tokens.spacingHorizontalM,
    rowGap: tokens.spacingVerticalXXS,
    paddingTop: tokens.spacingVerticalS,
    paddingBottom: tokens.spacingVerticalS,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: GLASS,
    color: tokens.colorNeutralForegroundOnBrand,
    boxShadow: tokens.shadow8,
    textAlign: 'left',
    fontFamily: tokens.fontFamilyBase,
    boxSizing: 'border-box',
    width: '100%',
    ...shorthands.borderWidth(0),
    // Perforated edge like a paper ticket stub.
    borderLeftWidth: tokens.strokeWidthThicker,
    borderLeftStyle: 'dashed',
    borderLeftColor: tokens.colorPaletteLightTealBorderActive
  },
  ticketAction: {
    cursor: 'pointer',
    ':hover': { boxShadow: tokens.shadow16 },
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: tokens.strokeWidthThick, outlineColor: tokens.colorNeutralForegroundOnBrand, outlineOffset: '2px' }
  },
  ticketCode: { fontFamily: tokens.fontFamilyMonospace, fontWeight: tokens.fontWeightBold, fontSize: tokens.fontSizeBase400, color: tokens.colorNeutralForegroundOnBrand },
  ticketBody: { display: 'flex', flexDirection: 'column', flex: '1 1 140px', minWidth: 0 },
  ticketTitle: { fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold },
  ticketText: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXXS, fontSize: tokens.fontSizeBase200 },
  ticketView: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXXS, fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForegroundOnBrand }
});

export interface IHeroTicket {
  bayId: string;
  bayCode: string;
  startTime: string;
  endTime: string;
  /** e.g. "EV charging \u00b7 11 kW \u00b7 Zone C". */
  detail: string;
  ev: boolean;
}

export interface IAvailabilityHeroProps {
  snapshot: IAvailabilitySnapshot;
  ticket?: IHeroTicket;
  /** When set, the ticket row is a button that opens the bay. */
  onViewTicket?: (bayId: string) => void;
  density?: 'compact' | 'regular';
  /** Top-right slot for the expand action. */
  action?: React.ReactNode;
  /** Visible emphasis for the focus prompt, e.g. EV. */
  emphasis?: 'ev' | 'accessible';
}

/** Shared by the inline card and the fullscreen header strip. */
export function AvailabilityHero(props: IAvailabilityHeroProps): React.ReactElement {
  const styles = useStyles();
  const { snapshot } = props;
  const compact: boolean = props.density === 'compact';
  const city: string = snapshot.location.city.toUpperCase();
  const empty: boolean = snapshot.window.start === snapshot.window.end;
  const free: number = snapshot.counts.free;
  const emphasisEv: boolean = props.emphasis === 'ev';
  const emphasisAccessible: boolean = props.emphasis === 'accessible';
  const headline: number = emphasisEv ? snapshot.ev.free : emphasisAccessible ? snapshot.accessible.free : free;
  const label: string = emphasisEv ? 'EV bays free' : emphasisAccessible ? 'accessible bays free' : 'bays free';
  const percent: number = freePercent(snapshot.counts);
  const ringText: string = `${free} of ${snapshot.counts.total} bookable bays are free for the whole window, ${percent}%.`;
  const ticket: IHeroTicket | undefined = props.ticket;
  const ticketBody: React.ReactNode = ticket && (
    <>
      <span className={styles.ticketCode}>{ticket.bayCode}</span>
      <span className={styles.ticketBody}>
        <span className={styles.ticketTitle}>{`Your bay \u00b7 ${ticket.startTime}\u2013${ticket.endTime}`}</span>
        <span className={styles.ticketText}>
          {ticket.ev && <Flash16Regular aria-hidden />}
          {ticket.detail}
        </span>
      </span>
      {props.onViewTicket && (
        <span className={styles.ticketView}>
          View
          <ChevronRight16Regular aria-hidden />
        </span>
      )}
    </>
  );

  return (
    <section className={mergeClasses(styles.hero, compact && styles.compact)} aria-label={`${snapshot.location.title} availability`}>
      <CarParkMotif locationId={snapshot.location.id} />
      <div className={styles.top}>
        <span className={styles.eyebrow}>
          <VehicleCarParking20Regular aria-hidden />
          {`${city} \u00b7 ${formatShortDate(snapshot.date).toUpperCase()}`}
        </span>
        {props.action}
      </div>
      <div className={styles.body}>
        <div className={styles.figure}>
          <p className={mergeClasses(styles.numeral, compact && styles.numeralCompact)} aria-live="polite">
            {headline}
          </p>
          <span className={styles.label}>{label}</span>
          <span className={styles.sub}>
            {empty ? 'Nothing left to book today' : `${snapshot.window.start}\u2013${snapshot.window.end} \u00b7 ${snapshot.counts.partly} partly free`}
          </span>
        </div>
        <OccupancyRing freePercent={percent} size={compact ? 84 : 104} description={ringText} />
      </div>
      <div className={styles.chips}>
        <span className={styles.chip}>
          <span className={styles.chipIcon}>
            <Flash16Regular aria-hidden />
          </span>
          {`${snapshot.ev.free} of ${snapshot.ev.total} EV free`}
        </span>
        <span className={styles.chip}>
          <span className={styles.chipIcon}>
            <Accessibility16Regular aria-hidden />
          </span>
          {`${snapshot.accessible.free} of ${snapshot.accessible.total} accessible free`}
        </span>
      </div>
      {ticket &&
        (props.onViewTicket ? (
          <button type="button" className={mergeClasses(styles.ticket, styles.ticketAction)} aria-label={`View your bay ${ticket.bayCode}, ${ticket.startTime} to ${ticket.endTime}`} onClick={() => props.onViewTicket?.(ticket.bayId)}>
            {ticketBody}
          </button>
        ) : (
          <div className={styles.ticket}>{ticketBody}</div>
        ))}
    </section>
  );
}
