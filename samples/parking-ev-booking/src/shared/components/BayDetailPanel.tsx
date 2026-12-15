import * as React from 'react';
import { Button, makeStyles, mergeClasses, shorthands, tokens } from '@fluentui/react-components';
import {
  Accessibility16Regular,
  CalendarClock16Regular,
  Clock16Regular,
  Dismiss20Regular,
  Flash16Regular,
  PlugConnected16Regular,
  VehicleCar16Regular,
  VehicleMotorcycle16Regular,
  WeatherSunny16Regular
} from '@fluentui/react-icons';
import { scaleLinear } from 'd3-scale';

import type { IAvailabilitySnapshot, IBayTile } from '../models/parkingModels';
import { toMinutes, toTime } from '../rules/parkingRules';
import { fadeIn, REDUCED_MOTION } from '../utils/motion';
import { formatRange } from '../utils/format';
import { CoveredIcon, STATE_LABEL, StateIcon, TYPE_LABEL, freeText, useStateStyles } from './bayVisuals';

const useStyles = makeStyles({
  panel: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalM,
    padding: tokens.spacingHorizontalL,
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground1,
    borderRadius: tokens.borderRadiusXLarge,
    ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke2),
    borderTopWidth: tokens.strokeWidthThickest,
    borderTopColor: tokens.colorPaletteLightTealBorderActive,
    animationName: fadeIn,
    animationDuration: tokens.durationNormal,
    animationFillMode: 'both',
    [REDUCED_MOTION]: { animationName: 'none' }
  },
  persistent: { position: 'sticky', top: tokens.spacingVerticalM, boxShadow: tokens.shadow8 },
  drawer: { position: 'fixed', top: tokens.spacingVerticalXL, right: tokens.spacingHorizontalL, width: '340px', maxHeight: '80vh', overflowY: 'auto', boxShadow: tokens.shadow28, zIndex: 10 },
  sheet: {
    position: 'fixed',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '70vh',
    overflowY: 'auto',
    boxShadow: tokens.shadow28,
    zIndex: 10,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0
  },
  header: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', columnGap: tokens.spacingHorizontalS },
  code: { margin: 0, fontFamily: tokens.fontFamilyMonospace, fontSize: tokens.fontSizeHero700, lineHeight: tokens.lineHeightHero700, fontWeight: tokens.fontWeightBold },
  sub: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200 },
  pill: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, alignSelf: 'flex-start', padding: '2px 10px', borderRadius: tokens.borderRadiusCircular, fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold },
  facts: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, margin: 0 },
  fact: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS },
  factIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: '28px',
    height: '28px',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground2
  },
  factText: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  term: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase100, textTransform: 'uppercase', letterSpacing: '0.06em' },
  def: { margin: 0, fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold },
  empty: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase300 },
  timeline: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXS },
  timelineHeading: { margin: 0, fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground2 },
  track: { overflow: 'hidden', borderRadius: tokens.borderRadiusMedium, height: '16px', display: 'flex' },
  svgFill: { display: 'block', width: '100%', height: '16px' },
  segFree: { fill: tokens.colorStatusSuccessForeground1 },
  segBusy: { fill: tokens.colorNeutralBackground5 },
  ticks: { display: 'flex', justifyContent: 'space-between', fontSize: tokens.fontSizeBase100, color: tokens.colorNeutralForeground3, fontVariantNumeric: 'tabular-nums' },
  key: { display: 'flex', columnGap: tokens.spacingHorizontalM, fontSize: tokens.fontSizeBase100, color: tokens.colorNeutralForeground2 },
  keyItem: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXXS },
  keyFree: { width: '10px', height: '10px', borderRadius: tokens.borderRadiusSmall, backgroundColor: tokens.colorStatusSuccessForeground1 },
  keyBusy: { width: '10px', height: '10px', borderRadius: tokens.borderRadiusSmall, backgroundColor: tokens.colorNeutralBackground5 }
});

export interface IBayDetailPanelProps {
  tile?: IBayTile;
  snapshot: IAvailabilitySnapshot;
  variant: 'persistent' | 'drawer' | 'sheet';
  onClose: () => void;
  /** Starts the booking flow with this bay; absent when booking is unavailable. */
  onBook?: (bayId: string) => void;
}

const TIMELINE_WIDTH: number = 240;

function typeGlyph(bay: IBayTile['bay']): React.ReactElement {
  switch (bay.bayType) {
    case 'ev':
      return <Flash16Regular aria-hidden />;
    case 'accessible':
      return <Accessibility16Regular aria-hidden />;
    case 'motorcycle':
      return <VehicleMotorcycle16Regular aria-hidden />;
    default:
      return <VehicleCar16Regular aria-hidden />;
  }
}

/** Booked spans are the window minus the free ranges. */
function busyRanges(tile: IBayTile, window: { start: string; end: string }): { start: number; end: number }[] {
  const busy: { start: number; end: number }[] = [];
  let cursor: number = toMinutes(window.start);
  const end: number = toMinutes(window.end);
  [...tile.freeRanges]
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))
    .forEach((range) => {
      if (toMinutes(range.start) > cursor) {
        busy.push({ start: cursor, end: toMinutes(range.start) });
      }
      cursor = Math.max(cursor, toMinutes(range.end));
    });
  if (cursor < end) {
    busy.push({ start: cursor, end });
  }
  return busy;
}

function DayTimeline(props: { tile: IBayTile; window: { start: string; end: string } }): React.ReactElement {
  const styles = useStyles();
  const start: number = toMinutes(props.window.start);
  const end: number = toMinutes(props.window.end);
  if (end <= start || props.tile.state === 'outOfService') {
    return <></>;
  }
  const x = scaleLinear().domain([start, end]).range([0, TIMELINE_WIDTH]);
  const busy = busyRanges(props.tile, props.window);
  const mid: string = toTime(Math.round((start + end) / 2 / 30) * 30);
  const summary: string = `Free ${props.tile.freeRanges.map((r) => formatRange(r.start, r.end)).join(', ') || 'never'}; booked ${busy.map((r) => formatRange(toTime(r.start), toTime(r.end))).join(', ') || 'never'}.`;
  return (
    <div className={styles.timeline}>
      <h4 className={styles.timelineHeading}>Day timeline</h4>
      <div className={styles.track}>
        <svg className={styles.svgFill} viewBox={`0 0 ${TIMELINE_WIDTH} 16`} preserveAspectRatio="none" role="img" aria-label={summary}>
          <rect className={styles.segFree} x={0} y={0} width={TIMELINE_WIDTH} height={16} />
          {busy.map((range) => (
            <rect key={range.start} className={styles.segBusy} x={x(range.start)} y={0} width={x(range.end) - x(range.start)} height={16} />
          ))}
        </svg>
      </div>
      <div className={styles.ticks} aria-hidden>
        <span>{props.window.start}</span>
        <span>{mid}</span>
        <span>{props.window.end}</span>
      </div>
      <div className={styles.key}>
        <span className={styles.keyItem}>
          <span className={styles.keyFree} />
          Free
        </span>
        <span className={styles.keyItem}>
          <span className={styles.keyBusy} />
          Booked
        </span>
      </div>
    </div>
  );
}

/** Bay facts and free times; Book this bay hands over to the booking flow. */
export function BayDetailPanel(props: IBayDetailPanelProps): React.ReactElement {
  const styles = useStyles();
  const stateStyles = useStateStyles();
  const variantClass: string = props.variant === 'persistent' ? styles.persistent : props.variant === 'drawer' ? styles.drawer : styles.sheet;
  const { tile } = props;
  if (!tile) {
    return (
      <aside className={mergeClasses(styles.panel, variantClass)} aria-label="Bay details">
        <p className={styles.empty}>Select a bay on the plan to see its details and free times.</p>
      </aside>
    );
  }
  const { bay } = tile;
  const free: string = freeText(tile);
  const facts: { term: string; value: string; icon: React.ReactElement }[] = [
    { term: 'Type', value: TYPE_LABEL[bay.bayType], icon: typeGlyph(bay) },
    ...(bay.chargerKw ? [{ term: 'Charger', value: `${bay.chargerKw} kW`, icon: <PlugConnected16Regular aria-hidden /> }] : []),
    { term: 'Cover', value: bay.covered ? 'Covered' : 'Open air', icon: bay.covered ? <CoveredIcon /> : <WeatherSunny16Regular aria-hidden /> },
    { term: 'Window', value: `${props.snapshot.window.start}\u2013${props.snapshot.window.end}`, icon: <Clock16Regular aria-hidden /> },
    { term: 'Free times', value: free || 'None in this window', icon: <CalendarClock16Regular aria-hidden /> }
  ];
  return (
    <aside className={mergeClasses(styles.panel, variantClass)} aria-label={`Details for bay ${bay.bayCode}`}>
      <div className={styles.header}>
        <div>
          <h3 className={styles.code}>{bay.bayCode}</h3>
          <span className={styles.sub}>{`${props.snapshot.location.title} \u00b7 Zone ${bay.zone}`}</span>
        </div>
        <Button appearance="subtle" icon={<Dismiss20Regular />} aria-label="Close bay details" onClick={props.onClose} />
      </div>
      <span className={mergeClasses(styles.pill, stateStyles[tile.state])}>
        <StateIcon state={tile.state} />
        {STATE_LABEL[tile.state]}
      </span>
      <DayTimeline tile={tile} window={props.snapshot.window} />
      <dl className={styles.facts}>
        {facts.map((fact) => (
          <div key={fact.term} className={styles.fact}>
            <span className={styles.factIcon}>{fact.icon}</span>
            <span className={styles.factText}>
              <dt className={styles.term}>{fact.term}</dt>
              <dd className={styles.def}>{fact.value}</dd>
            </span>
          </div>
        ))}
      </dl>
      {props.onBook && (tile.state === 'free' || tile.state === 'partly') && (
        <Button appearance="primary" onClick={() => props.onBook?.(bay.id)}>
          Book this bay
        </Button>
      )}
    </aside>
  );
}
