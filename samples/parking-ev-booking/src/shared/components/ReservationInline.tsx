import * as React from 'react';
import { Button, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowMaximize20Regular, Beaker16Regular, VehicleCarParking20Regular } from '@fluentui/react-icons';

import type { IAvailabilitySnapshot } from '../models/parkingModels';
import { formatShortDate } from '../utils/format';
import { fadeInUp, REDUCED_MOTION } from '../utils/motion';
import { CancelledNotice } from './CancelledNotice';
import { CarParkMotif } from './CarParkMotif';

const useStyles = makeStyles({
  root: { boxSizing: 'border-box', width: '100%', maxWidth: '760px', display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalL, padding: tokens.spacingHorizontalM },
  header: {
    position: 'relative',
    overflow: 'hidden',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: tokens.spacingHorizontalM,
    padding: tokens.spacingHorizontalL,
    borderRadius: tokens.borderRadiusXLarge,
    boxShadow: tokens.shadow16,
    color: tokens.colorNeutralForegroundOnBrand,
    backgroundImage: `linear-gradient(135deg, ${tokens.colorBrandBackground3Static} 0%, ${tokens.colorBrandBackground4Static} 100%)`,
    animationName: fadeInUp,
    animationDuration: tokens.durationSlow,
    animationTimingFunction: tokens.curveDecelerateMid,
    animationFillMode: 'both',
    [REDUCED_MOTION]: { animationName: 'none' }
  },
  titleBlock: { position: 'relative', display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXXS, minWidth: 0 },
  eyebrow: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS, fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, letterSpacing: '0.12em', textTransform: 'uppercase' },
  title: { margin: 0, fontSize: tokens.fontSizeBase600, lineHeight: tokens.lineHeightBase600, fontWeight: tokens.fontWeightSemibold },
  expand: {
    position: 'relative',
    color: tokens.colorNeutralForegroundOnBrand,
    ':hover': { color: tokens.colorNeutralForegroundOnBrand, backgroundColor: tokens.colorBrandBackgroundHover }
  },
  notice: { margin: 0, fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 },
  footer: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: tokens.spacingVerticalS, columnGap: tokens.spacingHorizontalM },
  demo: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground3 }
});

function Demo(): React.ReactElement {
  const styles = useStyles();
  return (
    <span className={styles.demo}>
      <Beaker16Regular aria-hidden />
      Demo mode &middot; sample data
    </span>
  );
}

export interface IReservationInlineProps {
  snapshot: IAvailabilitySnapshot;
  /** The booking panel, already wired to the flow. */
  panel: React.ReactNode;
  /** Shown instead of the panel after Cancel; the draft is already gone. */
  cancelled?: boolean;
  onStartAgain?: () => void;
  onRequestFullscreen?: () => void;
}

/** Inline booking card: a slim header and the same panel as fullscreen. Nothing is written until Confirm. */
export function ReservationInline(props: IReservationInlineProps): React.ReactElement {
  const styles = useStyles();
  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <CarParkMotif locationId={props.snapshot.location.id} />
        <div className={styles.titleBlock}>
          <span className={styles.eyebrow}>
            <VehicleCarParking20Regular aria-hidden />
            {`${props.snapshot.location.city.toUpperCase()} \u00b7 ${formatShortDate(props.snapshot.date).toUpperCase()}`}
          </span>
          <h2 className={styles.title}>Reserve a bay</h2>
        </div>
        {props.onRequestFullscreen && <Button className={styles.expand} appearance="subtle" icon={<ArrowMaximize20Regular />} aria-label="Open full workspace" onClick={props.onRequestFullscreen} />}
      </header>
      {props.snapshot.notices.map((text: string) => (
        <p key={text} className={styles.notice} role="status">
          {text}
        </p>
      ))}
      {props.cancelled ? (
        <>
          <CancelledNotice />
          {props.onStartAgain && (
            <div className={styles.footer}>
              <Button appearance="primary" onClick={props.onStartAgain}>
                Start again
              </Button>
            </div>
          )}
        </>
      ) : (
        props.panel
      )}
      <div className={styles.footer}>
        <Demo />
      </div>
    </div>
  );
}

export interface IBookingsInlineProps {
  view: React.ReactNode;
  onRequestFullscreen?: () => void;
}

/** Inline My bookings: the compact ticket list with a way to open the full workspace. */
export function BookingsInline(props: IBookingsInlineProps): React.ReactElement {
  const styles = useStyles();
  return (
    <div className={styles.root}>
      {props.view}
      <div className={styles.footer}>
        <Demo />
        {props.onRequestFullscreen && (
          <Button appearance="primary" onClick={props.onRequestFullscreen}>
            Open full workspace
          </Button>
        )}
      </div>
    </div>
  );
}
