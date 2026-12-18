import * as React from 'react';
import { makeStyles, tokens } from '@fluentui/react-components';
import { scaleLinear } from 'd3-scale';

import type { BayTileState, IBayTile, IZoneRow } from '../models/parkingModels';
import { STATE_LABEL, STATE_ORDER, StateIcon, TYPE_LABEL } from './bayVisuals';

const BAR_WIDTH: number = 120;

const useStyles = makeStyles({
  list: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, margin: 0, padding: 0, listStyleType: 'none' },
  row: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalXS,
    paddingBottom: tokens.spacingVerticalS,
    borderBottomWidth: tokens.strokeWidthThin,
    borderBottomStyle: 'dashed',
    borderBottomColor: tokens.colorNeutralStroke2,
    ':last-child': { borderBottomStyle: 'none', paddingBottom: 0 }
  },
  head: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', columnGap: tokens.spacingHorizontalS },
  name: { flex: '1 1 auto', minWidth: 0, fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, letterSpacing: '0.08em', textTransform: 'uppercase', color: tokens.colorNeutralForeground1 },
  kinds: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2, fontWeight: tokens.fontWeightRegular, letterSpacing: 'normal', textTransform: 'none', marginLeft: tokens.spacingHorizontalS },
  free: { flexShrink: 0, whiteSpace: 'nowrap', fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold, color: tokens.colorStatusSuccessForeground1, fontVariantNumeric: 'tabular-nums' },
  svg: { display: 'block', width: '100%', height: '8px', borderRadius: tokens.borderRadiusSmall },
  free_: { fill: tokens.colorStatusSuccessForeground1 },
  partly_: { fill: tokens.colorStatusWarningForeground1 },
  booked_: { fill: tokens.colorNeutralStroke1 },
  mine_: { fill: tokens.colorBrandForeground1 },
  outOfService_: { fill: tokens.colorStatusDangerForeground1 },
  counts: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalXXS, fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 },
  count: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXXS, fontVariantNumeric: 'tabular-nums' }
});

type SegmentClass = 'free_' | 'partly_' | 'booked_' | 'mine_' | 'outOfService_';

/** Compact per-zone digest used where the full bay plan would be too tall; state counts carry icons and words, not colour alone. */
export function ZoneSummary(props: { zones: IZoneRow[] }): React.ReactElement {
  const styles = useStyles();
  return (
    <ul className={styles.list} aria-label="Zone summary">
      {props.zones.map((row: IZoneRow) => {
        const counts: { [state in BayTileState]: number } = { free: 0, partly: 0, booked: 0, mine: 0, outOfService: 0 };
        const kinds: string[] = [];
        row.tiles.forEach((tile: IBayTile) => {
          counts[tile.state] += 1;
          const label: string = TYPE_LABEL[tile.bay.bayType];
          if (kinds.indexOf(label) < 0) {
            kinds.push(label);
          }
        });
        const x = scaleLinear().domain([0, row.tiles.length]).range([0, BAR_WIDTH]);
        let offset: number = 0;
        return (
          <li key={row.zone} className={styles.row} aria-label={`Zone ${row.zone}, ${counts.free} free of ${row.tiles.length}`}>
            <div className={styles.head}>
              <span className={styles.name}>
                {`Zone ${row.zone}`}
                <span className={styles.kinds}>{kinds.join(' / ')}</span>
              </span>
              <span className={styles.free}>{`${counts.free} free`}</span>
            </div>
            <svg className={styles.svg} viewBox={`0 0 ${BAR_WIDTH} 8`} preserveAspectRatio="none" aria-hidden focusable="false">
              {STATE_ORDER.filter((state: BayTileState) => counts[state] > 0).map((state: BayTileState) => {
                const width: number = x(counts[state]);
                const rect: React.ReactElement = <rect key={state} className={styles[`${state}_` as SegmentClass]} x={offset} y={0} width={width} height={8} />;
                offset += width;
                return rect;
              })}
            </svg>
            <div className={styles.counts}>
              {STATE_ORDER.filter((state: BayTileState) => state !== 'free' && counts[state] > 0).map((state: BayTileState) => (
                <span key={state} className={styles.count}>
                  <StateIcon state={state} />
                  {`${counts[state]} ${STATE_LABEL[state].toLowerCase()}`}
                </span>
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
