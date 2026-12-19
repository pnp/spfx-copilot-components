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
  empty: { margin: 0, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase300 },
  glanceTitle: { margin: 0, fontSize: tokens.fontSizeBase500, lineHeight: tokens.lineHeightBase500, fontWeight: tokens.fontWeightSemibold },
  zoneList: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXS, margin: 0, padding: 0, listStyleType: 'none' },
  zoneItem: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: tokens.fontSizeBase300,
    paddingBottom: tokens.spacingVerticalXS,
    borderBottomWidth: tokens.strokeWidthThin,
    borderBottomStyle: 'dashed',
    borderBottomColor: tokens.colorNeutralStroke2
  },
  zoneFree: { fontWeight: tokens.fontWeightSemibold, fontVariantNumeric: 'tabular-nums' },
  next: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', rowGap: tokens.spacingVerticalXXS, padding: tokens.spacingHorizontalM, borderRadius: tokens.borderRadiusLarge, backgroundColor: tokens.colorBrandBackground2 },
  timeline: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXS },
  timelineHeading: { margin: 0, fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground2 },
  track: { overflow: 'hidden', borderRadius: tokens.borderRadiusMedium, height: '16px', display: 'flex' },
  svgFill: { display: 'block', width: '100%', height: '16px' },
  segFree: { fill: tokens.colorStatusSuccessForeground1 },
  segBusy: { fill: tokens.colorNeutralStroke1 },
  ticks: { display: 'flex', justifyContent: 'space-between', fontSize: tokens.fontSizeBase100, color: tokens.colorNeutralForeground3, fontVariantNumeric: 'tabular-nums' },
  key: { display: 'flex', columnGap: tokens.spacingHorizontalM, fontSize: tokens.fontSizeBase100, color: tokens.colorNeutralForeground2 },
  keyItem: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXXS },
  keyFree: { width: '10px', height: '10px', borderRadius: tokens.borderRadiusSmall, backgroundColor: tokens.colorStatusSuccessForeground1 },
  keyBusy: { width: '10px', height: '10px', borderRadius: tokens.borderRadiusSmall, backgroundColor: tokens.colorNeutralStroke1 },
});

export interface IBayDetailPanelProps {
  tile?: IBayTile;
  snapshot: IAvailabilitySnapshot;
  variant: 'persistent' | 'drawer' | 'sheet';
  onClose: () => void;
  /** Selects a bay from the empty-state shortcut. */
  onPick?: (bayId: string) => void;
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

/** Earliest bay that is free for the whole window, shown when no bay is selected. */
function nextFreeBay(snapshot: IAvailabilitySnapshot): IBayTile | undefined {
  return snapshot.zones
    .reduce((all: IBayTile[], row) => all.concat(row.tiles), [])
    .filter((item: IBayTile) => item.state === 'free')[0];
}

/** Placeholder-free empty state: zone counts, EV/accessible availability and a shortcut to the first free bay. */
function GlanceDetails(props: { snapshot: IAvailabilitySnapshot; onPick?: (bayId: string) => void }): React.ReactElement {
  const styles = useStyles();
  const { snapshot } = props;
  const next: IBayTile | undefined = nextFreeBay(snapshot);
  const facts: { term: string; value: string; icon: React.ReactElement }[] = [
    { term: 'Free all window', value: `${snapshot.counts.free} of ${snapshot.counts.total} bays`, icon: <VehicleCar16Regular aria-hidden /> },
    { term: 'EV charging', value: `${snapshot.ev.free} of ${snapshot.ev.total} free`, icon: <Flash16Regular aria-hidden /> },
    { term: 'Accessible', value: `${snapshot.accessible.free} of ${snapshot.accessible.total} free`, icon: <Accessibility16Regular aria-hidden /> }
  ];
  return (
    <>
      <div>
        <h3 className={styles.glanceTitle}>At a glance</h3>
        <span className={styles.sub}>{`${snapshot.location.title} \u00b7 ${snapshot.window.start}\u2013${snapshot.window.end}`}</span>
      </div>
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
      <ul className={styles.zoneList} aria-label="Free bays by zone">
        {snapshot.zones.map((row) => (
          <li key={row.zone} className={styles.zoneItem}>
            <span>{`Zone ${row.zone}`}</span>
            <span className={styles.zoneFree}>{`${row.tiles.filter((item: IBayTile) => item.state === 'free').length} free of ${row.tiles.length}`}</span>
          </li>
        ))}
      </ul>
      {next ? (
        <div className={styles.next}>
          <span className={styles.term}>Next available bay</span>
          <span className={styles.def}>{`${next.bay.bayCode} \u00b7 ${TYPE_LABEL[next.bay.bayType]}`}</span>
          {props.onPick && (
            <Button appearance="secondary" size="small" onClick={() => props.onPick?.(next.bay.id)}>
              {`Show ${next.bay.bayCode}`}
            </Button>
          )}
        </div>
      ) : (
        <p className={styles.empty}>No bay is free for the whole window. Try another day or a shorter window.</p>
      )}
      <p className={styles.empty}>Select a bay on the plan to see its day timeline and attributes.</p>
    </>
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
        <GlanceDetails snapshot={props.snapshot} onPick={props.onPick} />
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
