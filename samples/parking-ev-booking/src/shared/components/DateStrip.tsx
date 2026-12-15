import * as React from 'react';
import { Button, makeStyles, mergeClasses, shorthands, tokens } from '@fluentui/react-components';
import { ChevronLeft20Regular, ChevronRight20Regular } from '@fluentui/react-icons';
import { scaleLinear, scaleThreshold } from 'd3-scale';

import type { IDayOverview } from '../models/parkingModels';
import { formatDayNumber, formatShortDate } from '../utils/format';

const BAR_WIDTH: number = 34;
const BAR_HEIGHT: number = 44;

const useStyles = makeStyles({
  strip: { display: 'flex', alignItems: 'stretch', columnGap: tokens.spacingHorizontalXS },
  days: {
    display: 'flex',
    flex: '1 1 auto',
    minWidth: 0,
    columnGap: tokens.spacingHorizontalXS,
    overflowX: 'auto',
    scrollSnapType: 'x mandatory',
    paddingBottom: tokens.spacingVerticalXS
  },
  day: {
    flex: '1 0 58px',
    scrollSnapAlign: 'start',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    rowGap: '2px',
    paddingTop: tokens.spacingVerticalS,
    paddingBottom: tokens.spacingVerticalS,
    borderRadius: tokens.borderRadiusLarge,
    ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke2),
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground1,
    fontFamily: tokens.fontFamilyBase,
    cursor: 'pointer',
    boxShadow: tokens.shadow2,
    ':hover': { boxShadow: tokens.shadow8 },
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: tokens.strokeWidthThick, outlineColor: tokens.colorStrokeFocus2 },
    ':disabled': { cursor: 'default', boxShadow: 'none', color: tokens.colorNeutralForegroundDisabled, backgroundColor: tokens.colorNeutralBackground3 }
  },
  selected: {
    backgroundImage: `linear-gradient(160deg, ${tokens.colorBrandBackground2} 0%, ${tokens.colorBrandBackground2Pressed} 100%)`,
    ...shorthands.borderColor(tokens.colorBrandStroke1),
    color: tokens.colorBrandForeground2
  },
  weekday: { fontSize: tokens.fontSizeBase100, textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: tokens.fontWeightSemibold },
  number: { fontSize: tokens.fontSizeBase400, fontWeight: tokens.fontWeightSemibold, fontVariantNumeric: 'tabular-nums' },
  small: { fontSize: tokens.fontSizeBase100 },
  barTrack: { fill: tokens.colorNeutralBackground6 },
  barHigh: { fill: tokens.colorStatusSuccessForeground1 },
  barMid: { fill: tokens.colorStatusWarningForeground1 },
  barLow: { fill: tokens.colorStatusDangerForeground1 },
  mineDot: { fill: tokens.colorBrandForeground1 },
  nav: { alignSelf: 'center' }
});

export interface IDateStripProps {
  days: IDayOverview[];
  selectedDate: string;
  canPrev: boolean;
  canNext: boolean;
  onSelect: (date: string) => void;
  onPrev: () => void;
  onNext: () => void;
}

/** Seven-day strip; mini bars are d3-scale driven by the share of bays still free. */
export function DateStrip(props: IDateStripProps): React.ReactElement {
  const styles = useStyles();
  const y = scaleLinear().domain([0, 1]).range([0, BAR_HEIGHT]);
  // Every open day is coloured by its free share: under 15% busy, under 40% filling up, otherwise plenty.
  const bands: ('barLow' | 'barMid' | 'barHigh')[] = ['barLow', 'barMid', 'barHigh'];
  const band = scaleThreshold<number, 'barLow' | 'barMid' | 'barHigh'>().domain([0.15, 0.4]).range(bands);
  return (
    <div className={styles.strip} role="group" aria-label="Choose a date">
      <Button className={styles.nav} appearance="subtle" icon={<ChevronLeft20Regular />} aria-label="Previous week" disabled={!props.canPrev} onClick={props.onPrev} />
      <div className={styles.days}>
        {props.days.map((day: IDayOverview) => {
          const share: number = day.total === 0 ? 0 : day.free / day.total;
          const height: number = y(share);
          const label: string = day.isOpen
            ? `${formatShortDate(day.date)}, ${day.free} bays free of ${day.total}${day.hasMyBooking ? ', you have a booking' : ''}`
            : `${formatShortDate(day.date)}, closed`;
          return (
            <button
              key={day.date}
              type="button"
              className={mergeClasses(styles.day, day.date === props.selectedDate && styles.selected)}
              aria-pressed={day.date === props.selectedDate}
              aria-label={label}
              disabled={!day.isOpen}
              onClick={() => props.onSelect(day.date)}
            >
              <span className={styles.weekday}>{day.weekday}</span>
              <span className={styles.number}>{formatDayNumber(day.date)}</span>
              {day.isOpen ? (
                <svg width={BAR_WIDTH} height={BAR_HEIGHT} viewBox={`0 0 ${BAR_WIDTH} ${BAR_HEIGHT}`} aria-hidden focusable="false">
                  <rect className={styles.barTrack} x={0} y={0} width={BAR_WIDTH} height={BAR_HEIGHT} rx={4} />
                  <rect className={styles[band(share)]} x={0} y={BAR_HEIGHT - Math.max(height, 4)} width={BAR_WIDTH} height={Math.max(height, 4)} rx={4} />
                </svg>
              ) : (
                <span className={styles.small}>Closed</span>
              )}
              <span className={styles.small}>{day.isOpen ? `${day.free} free` : '\u00a0'}</span>
            </button>
          );
        })}
      </div>
      <Button className={styles.nav} appearance="subtle" icon={<ChevronRight20Regular />} aria-label="Next week" disabled={!props.canNext} onClick={props.onNext} />
    </div>
  );
}
