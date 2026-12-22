import * as React from 'react';
import { ProgressBar, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';

import { OpportunityView } from '../../domain/types';
import { AllowanceFigures, ImpactFigures } from '../../domain/types';
import { capacityLines, plural } from '../format';

const useStyles = makeStyles({
  // ----- shared -----
  svgFill: { display: 'block', width: '100%' },
  capacityWrap: { position: 'relative' },
  capacityBar: {
    transitionDuration: '200ms',
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0ms' }
  },
  taken: { backgroundColor: '#35c993' },
  takenFull: { backgroundColor: '#e69243' },
  takenLow: { backgroundColor: '#65aee1' },
  capacityMarker: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '2px',
    transform: 'translateX(-50%)',
    backgroundColor: tokens.colorNeutralForeground1,
    boxShadow: `0 0 0 1px ${tokens.colorNeutralForegroundStaticInverted}`,
    pointerEvents: 'none'
  },
  barFrame: {
    borderRadius: tokens.borderRadiusCircular,
    overflow: 'hidden',
    height: '14px',
    backgroundColor: tokens.colorNeutralBackground6
  },
  segVerified: { fill: tokens.colorBrandBackground },
  segPending: { fill: tokens.colorStatusWarningBackground3 },
  segFree: { fill: tokens.colorNeutralBackground6 },
  // ----- ribbon text -----
  ribbonText: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalXXS, marginTop: tokens.spacingVerticalXS, fontSize: tokens.fontSizeBase300, color: tokens.colorNeutralForeground1 },
  ribbonStrong: { fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground1 },
  ribbonLead: { fontSize: tokens.fontSizeBase400 },
  // ----- ring -----
  ringWrap: { position: 'relative', display: 'inline-block', width: '132px', height: '132px', flexShrink: 0 },
  ringSvg: { display: 'block', width: '100%', height: '100%' },
  ringTrack: { stroke: tokens.colorNeutralBackground6, fill: 'none' },
  ringVerified: {
    stroke: tokens.colorBrandStroke1,
    fill: 'none',
    animationName: { from: { strokeDashoffset: 100 }, to: { strokeDashoffset: 0 } },
    animationDuration: '200ms',
    animationTimingFunction: tokens.curveDecelerateMid,
    animationFillMode: 'both',
    '@media (prefers-reduced-motion: reduce)': { animationName: 'none' }
  },
  ringPending: {
    stroke: tokens.colorStatusWarningForeground1,
    fill: 'none',
    opacity: 0.85,
    animationName: { from: { opacity: 0 }, to: { opacity: 0.85 } },
    animationDuration: '200ms',
    animationDelay: '50ms',
    animationFillMode: 'both',
    '@media (prefers-reduced-motion: reduce)': { animationName: 'none' }
  },
  ringCentre: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    lineHeight: 1.1
  },
  ringValue: { fontSize: tokens.fontSizeHero800, fontWeight: tokens.fontWeightBold, color: tokens.colorNeutralForeground1 },
  ringUnit: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 },
  // ----- gauge -----
  figures: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: tokens.spacingHorizontalS, marginTop: tokens.spacingVerticalS, '@media (max-width: 420px)': { gridTemplateColumns: 'minmax(0, 1fr)' } },
  figure: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  figureLabel: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalXS, fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 },
  swatch: { width: '10px', height: '10px', borderRadius: tokens.borderRadiusSmall, flexShrink: 0, border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1}` },
  swatchVerified: { backgroundColor: tokens.colorBrandBackground },
  swatchPending: { backgroundColor: tokens.colorStatusWarningBackground3 },
  swatchFree: { backgroundColor: tokens.colorNeutralBackground5 },
  figureValue: { fontSize: tokens.fontSizeBase500, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground1 },
  // ----- table disclosure -----
  details: { marginTop: tokens.spacingVerticalXS, fontSize: tokens.fontSizeBase200 },
  summary: {
    cursor: 'pointer',
    color: tokens.colorBrandForeground1,
    fontWeight: tokens.fontWeightSemibold,
    borderRadius: tokens.borderRadiusSmall,
    width: 'fit-content',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: tokens.strokeWidthThick, outlineColor: tokens.colorStrokeFocus2, outlineOffset: '2px' }
  },
  table: { borderCollapse: 'collapse', width: '100%', marginTop: tokens.spacingVerticalXS },
  th: { textAlign: 'left', fontWeight: tokens.fontWeightSemibold, padding: `${tokens.spacingVerticalXXS} ${tokens.spacingHorizontalS}`, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1}`, color: tokens.colorNeutralForeground2 },
  td: { padding: `${tokens.spacingVerticalXXS} ${tokens.spacingHorizontalS}`, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, color: tokens.colorNeutralForeground1 }
});

export const fmtHours = (n: number): string => {
  const rounded = Math.round(n * 10) / 10;
  return rounded + (rounded === 1 ? ' hour' : ' hours');
};
const num = (n: number): string => String(Math.round(n * 10) / 10);

export interface ITableRow {
  label: string;
  value: string;
}

/** Native disclosure: keyboard operable, announces its state, and gives the figures behind any graphic as text. */
export function ViewAsTable(props: { summary: string; caption: string; rows: ITableRow[] }): React.ReactElement {
  const s = useStyles();
  return (
    <details className={s.details}>
      <summary className={s.summary}>{props.summary}</summary>
      <table className={s.table}>
        <caption className={s.ringUnit}>{props.caption}</caption>
        <thead>
          <tr>
            <th className={s.th} scope="col">Measure</th>
            <th className={s.th} scope="col">Value</th>
          </tr>
        </thead>
        <tbody>
          {props.rows.map((r) => (
            <tr key={r.label}>
              <th className={mergeClasses(s.td)} scope="row">{r.label}</th>
              <td className={s.td}>{r.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Capacity ribbon: confirmed share, the minimum-needed marker, and the same facts as text. */
export function CapacityRibbon(props: { opportunity: OpportunityView; withTable?: boolean; compact?: boolean }): React.ReactElement {
  const s = useStyles();
  const v = props.opportunity;
  const lines = capacityLines(v);
  const remaining = props.compact ? plural(v.spacesLeft, 'space') + ' left' : lines.remaining;
  const total = Math.max(v.capacity, 1);
  const marker = Math.min(v.minimum, total) / total * 100;
  const tone = v.signUpState === 'waitlistOpen' ? s.takenLow : v.needsVolunteers || v.capacityState === 'almostFull' ? s.takenFull : s.taken;
  return (
    <div data-testid="capacity-ribbon">
      <div className={s.capacityWrap}>
        <ProgressBar
          thickness="large"
          value={Math.min(Math.max(v.taken, 0), total)}
          max={total}
          aria-label={'Capacity for ' + v.title}
          aria-valuetext={props.compact ? remaining : lines.confirmed + '. ' + lines.remaining + '. The tick marks the minimum of ' + v.minimum + ' volunteers needed to go ahead.'}
          bar={{ className: mergeClasses(s.capacityBar, tone) }}
        />
        {!props.compact ? <span className={s.capacityMarker} style={{ left: marker + '%' }} aria-hidden="true" /> : undefined}
      </div>
      <div className={s.ribbonText}>
        <span className={mergeClasses(s.ribbonStrong, s.ribbonLead)}>{remaining}</span>
        {!props.compact ? <span>{lines.confirmed}</span> : undefined}
        {!props.compact ? <span>{lines.minimum}</span> : undefined}
      </div>
      {props.withTable ? (
        <ViewAsTable
          summary="View capacity as table"
          caption={'Capacity for ' + v.title}
          rows={[
            { label: 'Confirmed', value: v.taken + ' of ' + v.capacity },
            { label: 'Spaces left', value: String(v.spacesLeft) },
            { label: 'Minimum to go ahead', value: String(v.minimum) },
            { label: 'Waitlist', value: v.waitlistOpen ? v.waitlistTotal + ' waiting' : 'Not available' }
          ]}
        />
      ) : undefined}
    </div>
  );
}

const RADIUS = 52;

/** Impact ring: verified hours only fill the ring; pending hours are a separate, labelled arc. */
export function ImpactRing(props: { impact: ImpactFigures }): React.ReactElement {
  const s = useStyles();
  const i = props.impact;
  const goal = Math.max(i.goalHours, 1);
  const verified = Math.min(i.verifiedHours / goal, 1) * 100;
  const pending = Math.min(i.pendingHours / goal, Math.max(1 - i.verifiedHours / goal, 0)) * 100;
  return (
    <div className={s.ringWrap} data-testid="impact-ring" role="img" aria-label={num(i.verifiedHours) + ' verified hours of a ' + num(i.goalHours) + ' hour goal. ' + num(i.pendingHours) + ' more hours pending verification.'}>
      <svg className={s.ringSvg} viewBox="0 0 132 132" aria-hidden="true" focusable="false">
        <g transform="rotate(-90 66 66)">
          <circle className={s.ringTrack} cx="66" cy="66" r={RADIUS} strokeWidth="12" />
          {pending > 0 ? (
            <circle
              className={s.ringPending}
              cx="66"
              cy="66"
              r={RADIUS}
              strokeWidth="6"
              pathLength="100"
              strokeDasharray={pending + ' ' + 200}
              strokeDashoffset={-verified}
            />
          ) : undefined}
          {verified > 0 ? (
            <circle
              className={s.ringVerified}
              cx="66"
              cy="66"
              r={RADIUS}
              strokeWidth="12"
              strokeLinecap="butt"
              pathLength="100"
              strokeDasharray={verified + ' ' + 200}
              strokeDashoffset="0"
            />
          ) : undefined}
        </g>
      </svg>
      <div className={s.ringCentre} aria-hidden="true">
        <span className={s.ringValue}>{num(i.verifiedHours)}</span>
        <span className={s.ringUnit}>of {num(i.goalHours)} h verified</span>
      </div>
    </div>
  );
}

/** Allowance gauge. Three separate figures; pending hours are reserved, never described as consumed. */
export function AllowanceGauge(props: { allowance: AllowanceFigures }): React.ReactElement {
  const s = useStyles();
  const a = props.allowance;
  const total = Math.max(a.totalHours, 1);
  const used = Math.min(a.verifiedUsed, total) / total * 100;
  const reserved = Math.min(a.pendingReserved, Math.max(total - a.verifiedUsed, 0)) / total * 100;
  return (
    <div data-testid="allowance-gauge">
      <div className={s.barFrame}>
        <svg className={s.svgFill} viewBox="0 0 100 10" preserveAspectRatio="none" height="10" aria-hidden="true" focusable="false">
          <rect className={s.segFree} x="0" y="0" width="100" height="10" />
          <rect className={s.segVerified} x="0" y="0" width={used} height="10" />
          <rect className={s.segPending} x={used} y="0" width={reserved} height="10" />
        </svg>
      </div>
      <div className={s.figures}>
        <div className={s.figure}>
          <span className={s.figureLabel}><span className={mergeClasses(s.swatch, s.swatchVerified)} aria-hidden="true" />Verified used</span>
          <span className={s.figureValue} data-testid="allowance-used">{fmtHours(a.verifiedUsed)}</span>
        </div>
        <div className={s.figure}>
          <span className={s.figureLabel}><span className={mergeClasses(s.swatch, s.swatchPending)} aria-hidden="true" />Pending reserved</span>
          <span className={s.figureValue} data-testid="allowance-reserved">{fmtHours(a.pendingReserved)}</span>
        </div>
        <div className={s.figure}>
          <span className={s.figureLabel}><span className={mergeClasses(s.swatch, s.swatchFree)} aria-hidden="true" />Available after pending</span>
          <span className={s.figureValue} data-testid="allowance-available">{fmtHours(a.availableAfterPending)}</span>
        </div>
      </div>
    </div>
  );
}
