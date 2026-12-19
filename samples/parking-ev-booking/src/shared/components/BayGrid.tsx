import * as React from 'react';
import { makeStyles, mergeClasses, shorthands, tokens } from '@fluentui/react-components';

import type { IBayTile, IZoneRow } from '../models/parkingModels';
import { fadeInUp, REDUCED_MOTION, selectPop } from '../utils/motion';
import { STATE_LABEL, STATE_SHORT, CoveredIcon, StateIcon, TypeIcon, TYPE_LABEL, bayAriaLabel, freeText, useStateStyles } from './bayVisuals';

const MAX_COLUMNS: number = 24;
const MIN_TILE: { compact: number; regular: number } = { compact: 40, regular: 60 };
const GAP: number = 4;

const columnSpec: { [key: string]: { gridTemplateColumns: string } } = {};
for (let count: number = 1; count <= MAX_COLUMNS; count++) {
  columnSpec[`cols${count}`] = { gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` };
}
const useColumnStyles = makeStyles(columnSpec);

/** Width of the plan, so each zone can be split into even rows instead of leaving one orphan tile. */
function useWidth(ref: React.RefObject<HTMLElement>): number {
  const [width, setWidth] = React.useState<number>(0);
  React.useEffect(() => {
    const element: HTMLElement | null = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer: ResizeObserver = new ResizeObserver((entries) => setWidth(Math.round(entries[0].contentRect.width)));
    observer.observe(element);
    setWidth(Math.round(element.getBoundingClientRect().width));
    return () => observer.disconnect();
  }, []);
  return width;
}

/** Evenly balanced columns: as many as fit, then reduced so the last row is not left with a single tile. */
export function balancedColumns(count: number, width: number, minTile: number): number {
  const fit: number = width > 0 ? Math.max(1, Math.floor((width + GAP) / (minTile + GAP))) : count;
  const rows: number = Math.ceil(count / Math.min(fit, MAX_COLUMNS));
  return Math.max(1, Math.min(MAX_COLUMNS, Math.ceil(count / rows)));
}

const useStyles = makeStyles({
  plan: { display: 'flex', flexDirection: 'column', margin: 0, padding: 0 },
  zone: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalXS,
    paddingTop: tokens.spacingVerticalS,
    paddingBottom: tokens.spacingVerticalS,
    // The dashed lane between zones is part of the car-park plan metaphor.
    borderTopWidth: tokens.strokeWidthThin,
    borderTopStyle: 'dashed',
    borderTopColor: tokens.colorNeutralStroke2,
    ':first-child': { borderTopStyle: 'none' }
  },
  zoneHeading: {
    display: 'flex',
    alignItems: 'baseline',
    columnGap: tokens.spacingHorizontalS,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground2
  },
  zoneName: { fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground1, letterSpacing: '0.08em', textTransform: 'uppercase' },
  zoneCovered: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXXS, color: tokens.colorNeutralForeground2 },
  tiles: { display: 'grid', gap: tokens.spacingHorizontalXS },
  tile: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'space-between',
    boxSizing: 'border-box',
    minWidth: 0,
    paddingTop: tokens.spacingVerticalXXS,
    paddingBottom: tokens.spacingVerticalXXS,
    // Painted bay lines: solid sides only, open at the front and back.
    borderLeftWidth: tokens.strokeWidthThick,
    borderRightWidth: tokens.strokeWidthThick,
    borderTopWidth: 0,
    borderBottomWidth: 0,
    borderLeftStyle: 'solid',
    borderRightStyle: 'solid',
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: 'none',
    fontFamily: tokens.fontFamilyBase,
    transitionProperty: 'box-shadow, transform, background-color',
    transitionDuration: tokens.durationFast,
    transitionTimingFunction: tokens.curveEasyEase,
    animationName: fadeInUp,
    animationDuration: tokens.durationNormal,
    animationTimingFunction: tokens.curveDecelerateMid,
    animationFillMode: 'backwards',
    [REDUCED_MOTION]: { animationName: 'none', transitionDuration: '0ms' }
  },
  tileCompact: { height: '56px' },
  tileRegular: { height: '78px' },
  interactive: {
    cursor: 'pointer',
    ':hover': { boxShadow: tokens.shadow8, transform: 'translateY(-1px)' },
    ':active': { boxShadow: tokens.shadow4, transform: 'translateY(0)' },
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: tokens.strokeWidthThick, outlineColor: tokens.colorStrokeFocus2, outlineOffset: '2px' }
  },
  selected: {
    outlineStyle: 'solid',
    outlineWidth: tokens.strokeWidthThicker,
    outlineColor: tokens.colorBrandStroke1,
    outlineOffset: '1px',
    boxShadow: tokens.shadow16,
    animationName: selectPop,
    animationDuration: tokens.durationNormal,
    animationDelay: '0ms',
    animationIterationCount: 1,
    [REDUCED_MOTION]: { animationName: 'none' }
  },
  code: { fontFamily: tokens.fontFamilyMonospace, fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightBold, lineHeight: tokens.lineHeightBase300 },
  kw: { fontSize: tokens.fontSizeBase100, lineHeight: tokens.lineHeightBase100 },
  glyphRow: { display: 'flex', alignItems: 'center', justifyContent: 'center', columnGap: '2px', height: '16px' },
  stateWord: { fontSize: tokens.fontSizeBase100, lineHeight: tokens.lineHeightBase100, fontWeight: tokens.fontWeightSemibold },
  delay0: { animationDelay: '0ms' },
  delay1: { animationDelay: '45ms' },
  delay2: { animationDelay: '90ms' },
  delay3: { animationDelay: '135ms' },
  delay4: { animationDelay: '180ms' },
  delay5: { animationDelay: '225ms' },
  delay6: { animationDelay: '270ms' },
  delay7: { animationDelay: '315ms' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: tokens.fontSizeBase300 },
  th: {
    textAlign: 'left',
    padding: tokens.spacingVerticalS,
    fontSize: tokens.fontSizeBase200,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    color: tokens.colorNeutralForeground3,
    borderBottomWidth: tokens.strokeWidthThin,
    borderBottomStyle: 'solid',
    borderBottomColor: tokens.colorNeutralStroke2
  },
  td: {
    padding: tokens.spacingVerticalS,
    borderBottomWidth: tokens.strokeWidthThin,
    borderBottomStyle: 'solid',
    borderBottomColor: tokens.colorNeutralStroke2,
    verticalAlign: 'middle'
  },
  rowButton: {
    fontFamily: tokens.fontFamilyMonospace,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorTransparentBackground,
    ...shorthands.borderWidth(0),
    padding: 0,
    cursor: 'pointer',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: tokens.strokeWidthThick, outlineColor: tokens.colorStrokeFocus2 }
  },
  statePill: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, padding: '2px 8px', borderRadius: tokens.borderRadiusCircular },
  caption: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' }
});

export interface IBayGridProps {
  zones: IZoneRow[];
  density: 'compact' | 'regular';
  /** When omitted, tiles are informational only. */
  onSelect?: (bayId: string) => void;
  selectedBayId?: string;
}

function zoneSummary(row: IZoneRow): string {
  const free: number = row.tiles.filter((tile: IBayTile) => tile.state === 'free').length;
  const kinds: string[] = [];
  row.tiles.forEach((tile: IBayTile) => {
    const label: string = TYPE_LABEL[tile.bay.bayType];
    if (kinds.indexOf(label) < 0) {
      kinds.push(label);
    }
  });
  return `${kinds.join(' / ')} \u00b7 ${free} free`;
}

/** The car-park plan: zone rows, painted-line bay tiles and a roving-focus keyboard model. */
export function BayGrid(props: IBayGridProps): React.ReactElement {
  const styles = useStyles();
  const stateStyles = useStateStyles();
  const colStyles = useColumnStyles();
  const planRef = React.useRef<HTMLDivElement>(null);
  const planWidth: number = useWidth(planRef);
  const regular: boolean = props.density === 'regular';
  const refs = React.useRef<{ [bayId: string]: HTMLButtonElement | undefined }>({});
  const interactive: boolean = !!props.onSelect;
  const firstId: string | undefined = props.zones[0]?.tiles[0]?.bay.id;
  const [activeId, setActiveId] = React.useState<string | undefined>(props.selectedBayId ?? firstId);
  const known: boolean = props.zones.some((row: IZoneRow) => row.tiles.some((tile: IBayTile) => tile.bay.id === activeId));
  const tabStop: string | undefined = known ? activeId : firstId;

  const move = (zoneIndex: number, tileIndex: number, key: string): void => {
    let z: number = zoneIndex;
    let t: number = tileIndex;
    const rows: IZoneRow[] = props.zones;
    if (key === 'ArrowRight') {
      t = Math.min(rows[z].tiles.length - 1, t + 1);
    } else if (key === 'ArrowLeft') {
      t = Math.max(0, t - 1);
    } else if (key === 'ArrowDown' && z < rows.length - 1) {
      z += 1;
      t = Math.min(t, rows[z].tiles.length - 1);
    } else if (key === 'ArrowUp' && z > 0) {
      z -= 1;
      t = Math.min(t, rows[z].tiles.length - 1);
    } else if (key === 'Home') {
      t = 0;
    } else if (key === 'End') {
      t = rows[z].tiles.length - 1;
    }
    const target: string = rows[z].tiles[t].bay.id;
    setActiveId(target);
    refs.current[target]?.focus();
  };

  return (
    <div className={styles.plan} role="group" aria-label="Car park plan" ref={planRef}>
      {props.zones.map((row: IZoneRow, zoneIndex: number) => {
        // When every bay in a zone is covered the heading says so once instead of repeating a roof on each tile.
        const zoneCovered: boolean = row.tiles.every((tile: IBayTile) => tile.bay.covered);
        return (
        <div key={row.zone} className={styles.zone} role="group" aria-label={`Zone ${row.zone}`}>
          <div className={styles.zoneHeading}>
            <span className={styles.zoneName}>Zone {row.zone}</span>
            <span>{zoneSummary(row)}</span>
            {zoneCovered && (
              <span className={styles.zoneCovered}>
                <CoveredIcon />
                Covered
              </span>
            )}
          </div>
          <div className={mergeClasses(styles.tiles, colStyles[`cols${balancedColumns(row.tiles.length, planWidth, regular ? MIN_TILE.regular : MIN_TILE.compact)}`])}>
            {row.tiles.map((tile: IBayTile, tileIndex: number) => {
              const delays: string[] = [styles.delay0, styles.delay1, styles.delay2, styles.delay3, styles.delay4, styles.delay5, styles.delay6, styles.delay7];
              const delay: string = delays[Math.min(7, zoneIndex * 2 + (tileIndex % 2))];
              const className: string = mergeClasses(
                styles.tile,
                regular ? styles.tileRegular : styles.tileCompact,
                stateStyles[tile.state],
                delay,
                interactive && styles.interactive,
                props.selectedBayId === tile.bay.id && styles.selected
              );
              const content: React.ReactNode = (
                <>
                  <span className={styles.glyphRow}>
                    <TypeIcon bay={tile.bay} hideCovered={zoneCovered} />
                  </span>
                  <span className={styles.code}>{tile.bay.bayCode.slice(2)}</span>
                  {regular && tile.bay.chargerKw ? <span className={styles.kw}>{tile.bay.chargerKw} kW</span> : null}
                  <span className={styles.glyphRow}>
                    <StateIcon state={tile.state} />
                    {regular && <span className={styles.stateWord}>{STATE_SHORT[tile.state]}</span>}
                  </span>
                </>
              );
              return interactive ? (
                <button
                  key={tile.bay.id}
                  type="button"
                  className={className}
                  data-bay-id={tile.bay.id}
                  aria-label={bayAriaLabel(tile)}
                  aria-pressed={props.selectedBayId === tile.bay.id}
                  tabIndex={tabStop === tile.bay.id ? 0 : -1}
                  ref={(element: HTMLButtonElement | null) => {
                    refs.current[tile.bay.id] = element ?? undefined;
                  }}
                  onFocus={() => setActiveId(tile.bay.id)}
                  onClick={() => props.onSelect?.(tile.bay.id)}
                  onKeyDown={(event: React.KeyboardEvent<HTMLButtonElement>) => {
                    if (['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'].indexOf(event.key) >= 0) {
                      event.preventDefault();
                      move(zoneIndex, tileIndex, event.key);
                    }
                  }}
                >
                  {content}
                </button>
              ) : (
                <div key={tile.bay.id} className={className} role="img" aria-label={bayAriaLabel(tile)}>
                  {content}
                </div>
              );
            })}
          </div>
        </div>
        );
      })}
    </div>
  );
}

export interface IBayTableProps {
  zones: IZoneRow[];
  locationTitle: string;
  onSelect?: (bayId: string) => void;
  selectedBayId?: string;
}

/** Equivalent list view of the plan; the toggle changes how the same records are presented. */
export function BayTable(props: IBayTableProps): React.ReactElement {
  const styles = useStyles();
  const stateStyles = useStateStyles();
  return (
    <table className={styles.table}>
      <caption className={styles.caption}>Bays at {props.locationTitle}</caption>
      <thead>
        <tr>
          <th scope="col" className={styles.th}>Bay</th>
          <th scope="col" className={styles.th}>Type</th>
          <th scope="col" className={styles.th}>Status</th>
          <th scope="col" className={styles.th}>Free times</th>
        </tr>
      </thead>
      <tbody>
        {props.zones.reduce((all: IBayTile[], row: IZoneRow) => all.concat(row.tiles), []).map((tile: IBayTile) => (
          <tr key={tile.bay.id} aria-selected={props.selectedBayId === tile.bay.id}>
            <td className={styles.td}>
              <button type="button" className={styles.rowButton} data-bay-id={tile.bay.id} onClick={() => props.onSelect?.(tile.bay.id)} aria-label={bayAriaLabel(tile)}>
                {tile.bay.bayCode}
              </button>
            </td>
            <td className={styles.td}>
              {TYPE_LABEL[tile.bay.bayType]}
              {tile.bay.chargerKw ? ` ${tile.bay.chargerKw} kW` : ''}
              {tile.bay.covered ? ', covered' : ''}
            </td>
            <td className={styles.td}>
              <span className={mergeClasses(styles.statePill, stateStyles[tile.state])}>
                <StateIcon state={tile.state} />
                {STATE_LABEL[tile.state]}
              </span>
            </td>
            <td className={styles.td}>{freeText(tile) || '\u2013'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
