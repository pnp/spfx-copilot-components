import * as React from 'react';
import { makeStyles, mergeClasses, shorthands, tokens } from '@fluentui/react-components';
import { Accessibility16Regular, Flash16Regular, Trophy16Regular, VehicleCarParking20Regular } from '@fluentui/react-icons';
import { scaleLinear } from 'd3-scale';

import type { ILocationComparison } from '../models/parkingModels';
import { fadeInUp, REDUCED_MOTION } from '../utils/motion';
import { formatShortDate } from '../utils/format';
import { GLASS } from './AvailabilityHero';
import { CarParkMotif } from './CarParkMotif';

const useStyles = makeStyles({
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
  strip: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS },
  top: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', columnGap: tokens.spacingHorizontalM },
  eyebrow: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS, fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, letterSpacing: '0.12em', textTransform: 'uppercase' },
  title: { position: 'relative', margin: 0, fontSize: tokens.fontSizeBase500, lineHeight: tokens.lineHeightBase500, fontWeight: tokens.fontWeightSemibold },
  stripTitle: { margin: 0, fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground2 },
  grid: { position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalM },
  card: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalXS,
    textAlign: 'left',
    fontFamily: tokens.fontFamilyBase,
    padding: tokens.spacingHorizontalM,
    borderRadius: tokens.borderRadiusLarge,
    ...shorthands.border(tokens.strokeWidthThick, 'solid', tokens.colorTransparentStroke),
    cursor: 'pointer',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: tokens.strokeWidthThick, outlineColor: tokens.colorStrokeFocus2, outlineOffset: '2px' }
  },
  cardOnBrand: { backgroundColor: GLASS, color: tokens.colorNeutralForegroundOnBrand, boxShadow: tokens.shadow8 },
  cardOnSurface: { backgroundColor: tokens.colorNeutralBackground1, color: tokens.colorNeutralForeground1, boxShadow: tokens.shadow4, ...shorthands.borderColor(tokens.colorNeutralStroke2) },
  winnerOnBrand: { borderTopColor: tokens.colorPaletteLightTealBorderActive, borderRightColor: tokens.colorPaletteLightTealBorderActive, borderBottomColor: tokens.colorPaletteLightTealBorderActive, borderLeftColor: tokens.colorPaletteLightTealBorderActive },
  winnerOnSurface: { borderTopColor: tokens.colorPaletteLightTealBorderActive, borderRightColor: tokens.colorPaletteLightTealBorderActive, borderBottomColor: tokens.colorPaletteLightTealBorderActive, borderLeftColor: tokens.colorPaletteLightTealBorderActive },
  selectedSurface: { backgroundColor: tokens.colorBrandBackground2 },
  head: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', columnGap: tokens.spacingHorizontalS },
  city: { fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalXXS,
    paddingTop: '1px',
    paddingBottom: '1px',
    paddingLeft: tokens.spacingHorizontalS,
    paddingRight: tokens.spacingHorizontalS,
    borderRadius: tokens.borderRadiusCircular,
    fontSize: tokens.fontSizeBase100,
    fontWeight: tokens.fontWeightBold,
    letterSpacing: '0.04em',
    textTransform: 'uppercase'
  },
  badgeOnBrand: { backgroundColor: tokens.colorNeutralForegroundOnBrand, color: tokens.colorBrandBackgroundPressed },
  badgeOnSurface: { backgroundColor: tokens.colorPaletteLightTealBackground2, color: tokens.colorPaletteLightTealForeground2 },
  figure: { display: 'flex', alignItems: 'baseline', columnGap: tokens.spacingHorizontalXS },
  numeral: { fontSize: tokens.fontSizeHero800, lineHeight: 1, fontWeight: tokens.fontWeightBold, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em' },
  of: { fontSize: tokens.fontSizeBase200 },
  barSvg: { display: 'block', width: '100%', height: '8px' },
  barTrackBrand: { fill: tokens.colorNeutralForegroundOnBrand, opacity: 0.25 },
  barTrackSurface: { fill: tokens.colorNeutralBackground5 },
  barFillBrand: { fill: tokens.colorPaletteLightTealBorderActive },
  barFillSurface: { fill: tokens.colorPaletteLightTealForeground2 },
  meta: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalXXS, fontSize: tokens.fontSizeBase200 },
  metaItem: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXXS }
});

export interface ILocationComparisonProps {
  items: ILocationComparison[];
  selectedId?: string;
  /** hero sits on the brand gradient (inline); strip sits on the page surface (fullscreen). */
  variant: 'hero' | 'strip';
  onPick?: (locationId: string) => void;
  action?: React.ReactNode;
}

const BAR_WIDTH: number = 100;

/** Side-by-side office comparison. The winner carries a text badge and a teal edge, so colour is never the only cue. */
export function LocationComparison(props: ILocationComparisonProps): React.ReactElement {
  const styles = useStyles();
  const onBrand: boolean = props.variant === 'hero';
  const first: ILocationComparison | undefined = props.items[0];
  const bestCount: number = props.items.filter((item: ILocationComparison) => item.isBest).length;
  const tie: boolean = bestCount > 1;
  const headline: string = tie ? 'These offices are level' : 'Most free bays';
  const date: string = first ? formatShortDate(first.date) : '';

  const cards: React.ReactNode = props.items.map((item: ILocationComparison) => {
    const total: number = Math.max(1, item.counts.total);
    const x = scaleLinear().domain([0, total]).range([0, BAR_WIDTH]);
    const winner: boolean = item.isBest && !tie;
    const selected: boolean = props.selectedId === item.location.id;
    const label: string = `${item.location.title}: ${item.counts.free} of ${item.counts.total} bays free, ${item.ev.free} EV and ${item.accessible.free} accessible free${winner ? ', the most free' : ''}`;
    return (
      <button
        key={item.location.id}
        type="button"
        className={mergeClasses(
          styles.card,
          onBrand ? styles.cardOnBrand : styles.cardOnSurface,
          winner && (onBrand ? styles.winnerOnBrand : styles.winnerOnSurface),
          !onBrand && selected && styles.selectedSurface
        )}
        aria-label={label}
        aria-pressed={selected}
        onClick={() => props.onPick?.(item.location.id)}
      >
        <span className={styles.head}>
          <span className={styles.city}>{item.location.city}</span>
          {winner && (
            <span className={mergeClasses(styles.badge, onBrand ? styles.badgeOnBrand : styles.badgeOnSurface)}>
              <Trophy16Regular aria-hidden />
              Most free
            </span>
          )}
        </span>
        <span className={styles.figure}>
          <span className={styles.numeral}>{item.counts.free}</span>
          <span className={styles.of}>{`of ${item.counts.total} free`}</span>
        </span>
        <svg className={styles.barSvg} viewBox={`0 0 ${BAR_WIDTH} 8`} preserveAspectRatio="none" aria-hidden focusable="false">
          <rect className={onBrand ? styles.barTrackBrand : styles.barTrackSurface} x={0} y={0} width={BAR_WIDTH} height={8} rx={4} />
          <rect className={onBrand ? styles.barFillBrand : styles.barFillSurface} x={0} y={0} width={Math.max(4, x(item.counts.free))} height={8} rx={4} />
        </svg>
        <span className={styles.meta}>
          <span className={styles.metaItem}>
            <Flash16Regular aria-hidden />
            {`${item.ev.free} EV`}
          </span>
          <span className={styles.metaItem}>
            <Accessibility16Regular aria-hidden />
            {`${item.accessible.free} accessible`}
          </span>
        </span>
      </button>
    );
  });

  if (!onBrand) {
    return (
      <section className={styles.strip} aria-label="Office comparison">
        <h3 className={styles.stripTitle}>{`${headline} \u00b7 ${date}`}</h3>
        <div className={styles.grid}>{cards}</div>
      </section>
    );
  }
  return (
    <section className={styles.hero} aria-label="Office comparison">
      <CarParkMotif locationId={first?.location.id ?? 'london'} />
      <div className={styles.top}>
        <span className={styles.eyebrow}>
          <VehicleCarParking20Regular aria-hidden />
          {`Compare offices \u00b7 ${date.toUpperCase()}`}
        </span>
        {props.action}
      </div>
      <h3 className={styles.title}>{headline}</h3>
      <div className={styles.grid}>{cards}</div>
    </section>
  );
}
