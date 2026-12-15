import * as React from 'react';
import { Button, Skeleton, SkeletonItem, ToggleButton, makeStyles, mergeClasses, shorthands, tokens } from '@fluentui/react-components';
import { ArrowTrendingLines20Regular, CalendarLtr16Regular, ChartMultiple20Regular, Table20Regular, VehicleCarParking16Regular } from '@fluentui/react-icons';
import { scaleLinear } from 'd3-scale';

import type { IInsightDay, IInsightPick, IInsightSeries, IInsights } from '../rules/insights';
import { fadeInUp, REDUCED_MOTION } from '../utils/motion';
import { formatShortDate } from '../utils/format';
import { EmptyState, LoadError } from './AvailabilityStates';
import { GLASS } from './AvailabilityHero';

const BAR_VIEWBOX: number = 100;
const BAR_HEIGHT: number = 9;
const BAR_GAP: number = 3;

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalL },
  hero: {
    position: 'relative',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalS,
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
    [REDUCED_MOTION]: { animationName: 'none' },
    '@media (max-width: 479px)': { paddingLeft: tokens.spacingHorizontalL, paddingRight: tokens.spacingHorizontalL }
  },
  eyebrow: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS, fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, letterSpacing: '0.12em', textTransform: 'uppercase' },
  sentence: { margin: 0, maxWidth: '56ch', fontSize: tokens.fontSizeHero700, lineHeight: tokens.lineHeightHero700, fontWeight: tokens.fontWeightSemibold, letterSpacing: '-0.02em', '@media (max-width: 599px)': { fontSize: tokens.fontSizeBase600, lineHeight: tokens.lineHeightBase600 } },
  heroChips: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalS },
  chip: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, paddingTop: '4px', paddingBottom: '4px', paddingLeft: tokens.spacingHorizontalS, paddingRight: tokens.spacingHorizontalM, borderRadius: tokens.borderRadiusCircular, backgroundColor: GLASS, fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold },
  kpis: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalM },
  kpi: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXS, paddingTop: tokens.spacingVerticalM, paddingBottom: tokens.spacingVerticalM, paddingLeft: tokens.spacingHorizontalL, paddingRight: tokens.spacingHorizontalL, borderRadius: tokens.borderRadiusXLarge, backgroundColor: tokens.colorNeutralBackground1, boxShadow: tokens.shadow4, ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke2) },
  kpiGood: { borderTopWidth: tokens.strokeWidthThicker, borderTopColor: tokens.colorPaletteLightTealBorderActive },
  kpiLabel: { margin: 0, fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, letterSpacing: '0.08em', textTransform: 'uppercase', color: tokens.colorNeutralForeground3 },
  kpiValue: { margin: 0, fontSize: tokens.fontSizeHero800, lineHeight: tokens.lineHeightHero800, fontWeight: tokens.fontWeightBold, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em', color: tokens.colorNeutralForeground1 },
  kpiSub: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 },
  card: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM, padding: tokens.spacingHorizontalL, borderRadius: tokens.borderRadiusXLarge, backgroundColor: tokens.colorNeutralBackground1, boxShadow: tokens.shadow4, ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke2) },
  cardHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalS },
  cardTitle: { margin: 0, fontSize: tokens.fontSizeBase400, fontWeight: tokens.fontWeightSemibold },
  legend: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalL, rowGap: tokens.spacingVerticalXS, margin: 0, padding: 0, listStyleType: 'none', fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 },
  legendItem: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS },
  dot: { display: 'inline-block', width: '10px', height: '10px', borderRadius: tokens.borderRadiusCircular },
  dotFocus: { backgroundColor: tokens.colorBrandForeground1 },
  dotOther: { backgroundColor: tokens.colorPaletteLightTealBorderActive },
  rows: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXS, margin: 0, padding: 0, listStyleType: 'none' },
  row: { display: 'grid', gridTemplateColumns: '64px minmax(0, 1fr) auto', alignItems: 'center', columnGap: tokens.spacingHorizontalM, paddingTop: tokens.spacingVerticalXXS, paddingBottom: tokens.spacingVerticalXXS },
  rowToday: { fontWeight: tokens.fontWeightSemibold },
  day: { display: 'flex', flexDirection: 'column', fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground1 },
  daySub: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXXS, color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase100, fontWeight: tokens.fontWeightRegular },
  mine: { color: tokens.colorBrandForeground1 },
  bars: { display: 'block', width: '100%' },
  track: { fill: tokens.colorNeutralBackground6 },
  fillFocus: { fill: tokens.colorBrandForeground1 },
  fillOther: { fill: tokens.colorPaletteLightTealBorderActive },
  values: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', fontSize: tokens.fontSizeBase200, fontVariantNumeric: 'tabular-nums', color: tokens.colorNeutralForeground1, minWidth: '40px' },
  sr: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', whiteSpace: 'nowrap', clipPath: 'inset(50%)' },
  tableWrap: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: tokens.fontSizeBase300, fontVariantNumeric: 'tabular-nums' },
  th: { textAlign: 'left', paddingTop: tokens.spacingVerticalXS, paddingBottom: tokens.spacingVerticalXS, paddingRight: tokens.spacingHorizontalM, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground2, ...shorthands.borderBottom(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke2) },
  td: { paddingTop: tokens.spacingVerticalXS, paddingBottom: tokens.spacingVerticalXS, paddingRight: tokens.spacingHorizontalM, ...shorthands.borderBottom(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke3) },
  note: { margin: 0, fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground3 }
});

export interface IInsightsViewProps {
  insights?: IInsights;
  status: 'loading' | 'ready' | 'error';
  onRetry: () => void;
  /** Opens the Availability tab on that office and date. */
  onCheckDay: (locationId: string, date: string) => void;
}

function dayFor(series: IInsightSeries, date: string): IInsightDay | undefined {
  return series.days.find((day: IInsightDay) => day.date === date);
}

/** Next two weeks of occupancy for both offices, as a plain sentence, three numbers, a bar chart and the same data as a table. */
export function InsightsView(props: IInsightsViewProps): React.ReactElement {
  const styles = useStyles();
  const [mode, setMode] = React.useState<'chart' | 'table'>('chart');
  if (props.status === 'error') {
    return <LoadError onRetry={props.onRetry} />;
  }
  if (props.status === 'loading' && !props.insights) {
    return (
      <Skeleton aria-label="Loading insights">
        <SkeletonItem size={120} />
        <SkeletonItem size={48} />
      </Skeleton>
    );
  }
  const insights: IInsights | undefined = props.insights;
  if (!insights) {
    return <EmptyState title="No open days to compare yet" text="Insights appear once there are open days in the booking window." />;
  }
  const focus: IInsightSeries = insights.series.find((item: IInsightSeries) => item.locationId === insights.focusId) ?? insights.series[0];
  const x = scaleLinear().domain([0, 100]).range([0, BAR_VIEWBOX]);
  const svgHeight: number = insights.series.length * BAR_HEIGHT + (insights.series.length - 1) * BAR_GAP;
  const seriesClass = (item: IInsightSeries): string => (item.locationId === focus.locationId ? styles.fillFocus : styles.fillOther);
  const dotClass = (item: IInsightSeries): string => (item.locationId === focus.locationId ? styles.dotFocus : styles.dotOther);
  const quiet: IInsightPick = insights.quietest;
  const busy: IInsightPick = insights.busiest;

  return (
    <div className={styles.root}>
      <section className={styles.hero} aria-label="Parking insight">
        <span className={styles.eyebrow}>
          <ArrowTrendingLines20Regular aria-hidden />
          Insights · next two weeks
        </span>
        <p className={styles.sentence}>{insights.sentence}</p>
        <div className={styles.heroChips}>
          <span className={styles.chip}>
            <VehicleCarParking16Regular aria-hidden />
            {focus.title}
          </span>
          <span className={styles.chip}>{focus.averagePercent}% booked on average</span>
        </div>
      </section>

      <div className={styles.kpis}>
        <div className={mergeClasses(styles.kpi, styles.kpiGood)}>
          <p className={styles.kpiLabel}>Quietest day</p>
          <p className={styles.kpiValue}>{100 - quiet.occupiedPercent}% free</p>
          <span className={styles.kpiSub}>{formatShortDate(quiet.date)} at {quiet.title}</span>
          <Button size="small" appearance="primary" icon={<CalendarLtr16Regular />} onClick={() => props.onCheckDay(quiet.locationId, quiet.date)}>
            Check {formatShortDate(quiet.date)}
          </Button>
        </div>
        <div className={styles.kpi}>
          <p className={styles.kpiLabel}>Busiest day</p>
          <p className={styles.kpiValue}>{busy.occupiedPercent}% booked</p>
          <span className={styles.kpiSub}>{formatShortDate(busy.date)} at {busy.title}</span>
          <Button size="small" appearance="secondary" icon={<CalendarLtr16Regular />} onClick={() => props.onCheckDay(busy.locationId, busy.date)}>
            Check {formatShortDate(busy.date)}
          </Button>
        </div>
        {insights.series.map((item: IInsightSeries) => (
          <div key={item.locationId} className={styles.kpi}>
            <p className={styles.kpiLabel}>{item.title} average</p>
            <p className={styles.kpiValue}>{item.averagePercent}% booked</p>
            <span className={styles.kpiSub}>across {item.days.length} open days</span>
          </div>
        ))}
      </div>

      <section className={styles.card} aria-label="Occupancy by day">
        <div className={styles.cardHeader}>
          <h3 className={styles.cardTitle}>Share of bays booked, by day</h3>
          <div role="group" aria-label="Chart or table">
            <ToggleButton size="small" icon={<ChartMultiple20Regular />} checked={mode === 'chart'} onClick={() => setMode('chart')}>
              Chart
            </ToggleButton>
            <ToggleButton size="small" icon={<Table20Regular />} checked={mode === 'table'} onClick={() => setMode('table')}>
              Table
            </ToggleButton>
          </div>
        </div>
        {mode === 'chart' ? (
          <>
            <ul className={styles.legend} aria-label="Offices">
              {insights.series.map((item: IInsightSeries) => (
                <li key={item.locationId} className={styles.legendItem}>
                  <span className={mergeClasses(styles.dot, dotClass(item))} aria-hidden />
                  {item.title}
                </li>
              ))}
            </ul>
            <ul className={styles.rows} aria-label="Booked share per day">
              {insights.dates.map((date: string) => {
                const mine: boolean = !!dayFor(focus, date)?.hasMyBooking;
                return (
                  <li key={date} className={mergeClasses(styles.row, dayFor(focus, date)?.isToday && styles.rowToday)}>
                    <span className={styles.day}>
                      {formatShortDate(date)}
                      {mine && (
                        <span className={mergeClasses(styles.daySub, styles.mine)}>
                          <VehicleCarParking16Regular aria-hidden />
                          Your bay
                        </span>
                      )}
                    </span>
                    <svg className={styles.bars} viewBox={`0 0 ${BAR_VIEWBOX} ${svgHeight}`} preserveAspectRatio="none" height={svgHeight} aria-hidden focusable="false">
                      {insights.series.map((item: IInsightSeries, index: number) => {
                        const day: IInsightDay | undefined = dayFor(item, date);
                        const y: number = index * (BAR_HEIGHT + BAR_GAP);
                        return (
                          <React.Fragment key={item.locationId}>
                            <rect className={styles.track} x={0} y={y} width={BAR_VIEWBOX} height={BAR_HEIGHT} />
                            {day && <rect className={seriesClass(item)} x={0} y={y} width={Math.max(x(day.occupiedPercent), 1)} height={BAR_HEIGHT} />}
                          </React.Fragment>
                        );
                      })}
                    </svg>
                    <span className={styles.values} aria-hidden>
                      {insights.series.map((item: IInsightSeries) => {
                        const day: IInsightDay | undefined = dayFor(item, date);
                        return (
                          <span key={item.locationId} className={styles.legendItem}>
                            <span className={mergeClasses(styles.dot, dotClass(item))} />
                            {day ? `${day.occupiedPercent}%` : '–'}
                          </span>
                        );
                      })}
                    </span>
                    <span className={styles.sr}>
                      {insights.series.map((item: IInsightSeries) => {
                        const day: IInsightDay | undefined = dayFor(item, date);
                        return `${item.title} ${day ? `${day.occupiedPercent}% booked` : 'closed'}. `;
                      })}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption className={styles.sr}>Share of bays booked per open day, by office</caption>
              <thead>
                <tr>
                  <th className={styles.th} scope="col">Day</th>
                  {insights.series.map((item: IInsightSeries) => (
                    <th key={item.locationId} className={styles.th} scope="col">{item.title}</th>
                  ))}
                  <th className={styles.th} scope="col">{focus.title} free</th>
                </tr>
              </thead>
              <tbody>
                {insights.dates.map((date: string) => {
                  const own: IInsightDay | undefined = dayFor(focus, date);
                  return (
                    <tr key={date}>
                      <th className={styles.td} scope="row">{formatShortDate(date)}</th>
                      {insights.series.map((item: IInsightSeries) => {
                        const day: IInsightDay | undefined = dayFor(item, date);
                        return <td key={item.locationId} className={styles.td}>{day ? `${day.occupiedPercent}%` : 'Closed'}</td>;
                      })}
                      <td className={styles.td}>{own ? `${own.free} of ${own.total}` : '–'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className={styles.note}>Booked share uses each day&apos;s default booking window. Demo data, not saved.</p>
      </section>
    </div>
  );
}
