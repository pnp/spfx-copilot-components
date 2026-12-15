import * as React from 'react';
import { makeStyles, mergeClasses, shorthands, tokens } from '@fluentui/react-components';

import type { IBayTile, IZoneRow } from '../models/parkingModels';
import { fadeInUp, REDUCED_MOTION } from '../utils/motion';
import { STATE_LABEL, StateIcon, TypeIcon, TYPE_LABEL, bayAriaLabel, freeText, useStateStyles } from './bayVisuals';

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
  tiles: { display: 'grid', gap: tokens.spacingHorizontalXS },
  compact: { gridTemplateColumns: 'repeat(auto-fill, minmax(38px, 1fr))' },
  regular: { gridTemplateColumns: 'repeat(auto-fill, minmax(56px, 1fr))' },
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
    boxShadow: tokens.shadow2,
    fontFamily: tokens.fontFamilyBase,
    animationName: fadeInUp,
    animationDuration: tokens.durationNormal,
    animationTimingFunction: tokens.curveDecelerateMid,
    animationFillMode: 'both',
    [REDUCED_MOTION]: { animationName: 'none' }
  },
  tileCompact: { height: '50px' },
  tileRegular: { height: '66px' },
  interactive: {
    cursor: 'pointer',
    ':hover': { boxShadow: tokens.shadow8 },
    ':active': { boxShadow: tokens.shadow4 },
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: tokens.strokeWidthThick, outlineColor: tokens.colorStrokeFocus2, outlineOffset: '1px' }
  },
  selected: {
    outlineStyle: 'solid',
    outlineWidth: tokens.strokeWidthThick,
    outlineColor: tokens.colorBrandStroke1,
    boxShadow: tokens.shadow8
  },
  code: { fontFamily: tokens.fontFamilyMonospace, fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, lineHeight: tokens.lineHeightBase200 },
  kw: { fontSize: tokens.fontSizeBase100, lineHeight: tokens.lineHeightBase100 },
  glyphRow: { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '16px' },
  delay0: { animationDelay: '0ms' },
  delay1: { animationDelay: '60ms' },
  delay2: { animationDelay: '120ms' },
  delay3: { animationDelay: '180ms' },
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
    <div className={styles.plan} role="group" aria-label="Car park plan">
      {props.zones.map((row: IZoneRow, zoneIndex: number) => (
        <div key={row.zone} className={styles.zone} role="group" aria-label={`Zone ${row.zone}`}>
          <div className={styles.zoneHeading}>
            <span className={styles.zoneName}>Zone {row.zone}</span>
            <span>{zoneSummary(row)}</span>
          </div>
          <div className={mergeClasses(styles.tiles, props.density === 'compact' ? styles.compact : styles.regular)}>
            {row.tiles.map((tile: IBayTile, tileIndex: number) => {
              const delay: string = [styles.delay0, styles.delay1, styles.delay2, styles.delay3][(zoneIndex + tileIndex) % 4];
              const className: string = mergeClasses(
                styles.tile,
                props.density === 'compact' ? styles.tileCompact : styles.tileRegular,
                stateStyles[tile.state],
                delay,
                interactive && styles.interactive,
                props.selectedBayId === tile.bay.id && styles.selected
              );
              const content: React.ReactNode = (
                <>
                  <span className={styles.glyphRow}>
                    <TypeIcon bay={tile.bay} />
                  </span>
                  <span className={styles.code}>{tile.bay.bayCode.slice(2)}</span>
                  {props.density === 'regular' && tile.bay.chargerKw ? <span className={styles.kw}>{tile.bay.chargerKw} kW</span> : null}
                  <span className={styles.glyphRow}>
                    <StateIcon state={tile.state} />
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
      ))}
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
