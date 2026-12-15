import * as React from 'react';
import { makeStyles, tokens } from '@fluentui/react-components';
import { arc, type DefaultArcObject } from 'd3-shape';

import { REDUCED_MOTION, ringSweep } from '../utils/motion';

const useStyles = makeStyles({
  svg: {
    display: 'block',
    flexShrink: 0,
    animationName: ringSweep,
    animationDuration: tokens.durationSlower,
    animationTimingFunction: tokens.curveDecelerateMid,
    animationFillMode: 'both',
    [REDUCED_MOTION]: { animationName: 'none' }
  },
  disc: { fill: tokens.colorBrandBackgroundPressed, opacity: 0.55 },
  track: { fill: tokens.colorNeutralForegroundOnBrand, opacity: 0.28 },
  // Teal stays visible on the blue hero in both themes (non-text graphic, 3:1 checked in the evidence run).
  value: { fill: tokens.colorPaletteLightTealBorderActive },
  percent: { fill: tokens.colorNeutralForegroundOnBrand, fontWeight: tokens.fontWeightSemibold, fontVariantNumeric: 'tabular-nums', fontFamily: tokens.fontFamilyBase },
  caption: { fill: tokens.colorNeutralForegroundOnBrand, fontFamily: tokens.fontFamilyBase, textTransform: 'uppercase', letterSpacing: '0.06em' }
});

export interface IOccupancyRingProps {
  /** Share of bookable bays free for the whole window, 0-100. */
  freePercent: number;
  size: number;
  description: string;
}

/** d3-shape arc ring drawn for the hero gradient; the figure is also stated in visible text elsewhere. */
export function OccupancyRing(props: IOccupancyRingProps): React.ReactElement {
  const styles = useStyles();
  const radius: number = props.size / 2;
  const thickness: number = Math.max(5, Math.round(props.size * 0.1));
  const base = { innerRadius: radius - thickness, outerRadius: radius - 1, startAngle: 0, endAngle: 0, padAngle: 0 };
  const generator = arc().cornerRadius(thickness / 2);
  const clamped: number = Math.max(0, Math.min(100, props.freePercent));
  const track: string = generator({ ...base, endAngle: Math.PI * 2 } as DefaultArcObject) ?? '';
  const value: string = clamped > 0 ? generator({ ...base, endAngle: (clamped / 100) * Math.PI * 2 } as DefaultArcObject) ?? '' : '';
  const titleId: string = `ring-title-${props.size}`;
  return (
    <svg className={styles.svg} width={props.size} height={props.size} viewBox={`${-radius} ${-radius} ${props.size} ${props.size}`} role="img" aria-labelledby={titleId}>
      <title id={titleId}>{`${clamped}% of bays free`}</title>
      <desc>{props.description}</desc>
      <circle className={styles.disc} r={radius} />
      <path className={styles.track} d={track} />
      {value && <path className={styles.value} d={value} />}
      <text className={styles.percent} textAnchor="middle" y={props.size >= 90 ? 4 : 5} fontSize={props.size >= 90 ? 22 : 16}>{`${clamped}%`}</text>
      {props.size >= 90 && (
        <text className={styles.caption} textAnchor="middle" y={22} fontSize={10}>
          free
        </text>
      )}
    </svg>
  );
}
