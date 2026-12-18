import * as React from 'react';
import { makeStyles, mergeClasses, shorthands, tokens } from '@fluentui/react-components';
import { Flash16Regular, Accessibility16Regular, ChevronRight16Regular, VehicleCarParking20Regular } from '@fluentui/react-icons';

import type { IAvailabilitySnapshot } from '../models/parkingModels';
import { freePercent } from '../mappers/parkingMappers';
import { fadeInUp, REDUCED_MOTION } from '../utils/motion';
import { formatShortDate } from '../utils/format';
import { useCountUp } from '../utils/useCountUp';
import { CarParkMotif } from './CarParkMotif';
import { OccupancyRing } from './OccupancyRing';

// Static brand tokens do not flip with the theme, so white text stays above 4.5:1 on the hero in light and dark.
export const HERO_GRADIENT: string = `linear-gradient(135deg, ${tokens.colorBrandBackground3Static} 0%, ${tokens.colorBrandBackground4Static} 100%)`;
// Solid (not translucent) surface for chips and the ticket so the motif can never show through text.
export const HERO_SURFACE: string = tokens.colorBrandBackground4Static;
const HERO_EDGE: string = `color-mix(in srgb, ${tokens.colorNeutralForegroundOnBrand} 22%, transparent)`;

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
    backgroundImage: HERO_GRADIENT,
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
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightBold,
    letterSpacing: '0.1em',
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
  label: { fontSize: tokens.fontSizeBase500, lineHeight: tokens.lineHeightBase500, fontWeight: tokens.fontWeightBold },
  sub: { fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold },
  ringBlock: { display: 'flex', flexDirection: 'column', alignItems: 'center', rowGap: tokens.spacingVerticalXXS },
  ringBasis: { fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
  srOnly: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' },
  chips: { position: 'relative', display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalS },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalXS,
    paddingTop: '6px',
    paddingBottom: '6px',
    paddingLeft: tokens.spacingHorizontalS,
    paddingRight: tokens.spacingHorizontalM,
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: HERO_SURFACE,
    ...shorthands.border(tokens.strokeWidthThin, 'solid', HERO_EDGE),
    color: tokens.colorNeutralForegroundOnBrand,
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightSemibold,
    boxShadow: tokens.shadow4
  },
  chipIcon: { color: tokens.colorPaletteLightTealBorderActive, display: 'inline-flex' },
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
    backgroundColor: HERO_SURFACE,
    color: tokens.colorNeutralForegroundOnBrand,
    boxShadow: tokens.shadow8,
    textAlign: 'left',
    fontFamily: tokens.fontFamilyBase,
    boxSizing: 'border-box',
    width: '100%',
    ...shorthands.border(tokens.strokeWidthThin, 'solid', HERO_EDGE),
    // Perforated edge like a paper ticket stub.
    borderLeftWidth: tokens.strokeWidthThicker,
    borderLeftStyle: 'dashed',
    borderLeftColor: tokens.colorPaletteLightTealBorderActive
  },
  ticketAction: {
    cursor: 'pointer',
    transitionProperty: 'box-shadow, transform',
    transitionDuration: tokens.durationFast,
    transitionTimingFunction: tokens.curveEasyEase,
    ':hover': { boxShadow: tokens.shadow16, transform: 'translateY(-1px)' },
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: tokens.strokeWidthThick, outlineColor: tokens.colorNeutralForegroundOnBrand, outlineOffset: '2px' },
    [REDUCED_MOTION]: { transitionDuration: '0ms' }
  },
  ticketCode: { fontFamily: tokens.fontFamilyMonospace, fontWeight: tokens.fontWeightBold, fontSize: tokens.fontSizeBase500, color: tokens.colorNeutralForegroundOnBrand },
  ticketBody: { display: 'flex', flexDirection: 'column', flex: '1 1 140px', minWidth: 0 },
  ticketTitle: { fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightBold },
  ticketText: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXXS, fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold },
  ticketView: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXXS, fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightBold, color: tokens.colorNeutralForegroundOnBrand }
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
  const shownHeadline: number = useCountUp(headline);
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
          <p className={mergeClasses(styles.numeral, compact && styles.numeralCompact)} aria-hidden>
            {shownHeadline}
          </p>
          <span className={styles.srOnly} aria-live="polite">{`${headline} ${label}`}</span>
          <span className={styles.label} aria-hidden>{label}</span>
          <span className={styles.sub}>
            {empty ? 'Nothing left to book today' : `${snapshot.window.start}\u2013${snapshot.window.end} \u00b7 ${snapshot.counts.partly} partly free`}
          </span>
        </div>
        <div className={styles.ringBlock}>
          <OccupancyRing key={`${snapshot.location.id}-${snapshot.date}`} freePercent={percent} size={compact ? 88 : 108} description={ringText} />
          <span className={styles.ringBasis}>{`${free} of ${snapshot.counts.total} bays free`}</span>
        </div>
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
