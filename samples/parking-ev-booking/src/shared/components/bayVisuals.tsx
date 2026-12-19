import * as React from 'react';
import { makeStyles, mergeClasses, shorthands, tokens } from '@fluentui/react-components';
import {
  Accessibility16Regular,
  CheckmarkCircle16Filled,
  Clock16Regular,
  Flash16Regular,
  Umbrella20Regular,
  LockClosed16Regular,
  VehicleCar16Regular,
  VehicleMotorcycle16Regular,
  Warning16Filled
} from '@fluentui/react-icons';

import type { BayTileState, IBayTile, IParkingBay } from '../models/parkingModels';
import { formatRange } from '../utils/format';

export const STATE_LABEL: { [state in BayTileState]: string } = {
  free: 'Free',
  partly: 'Partly free',
  booked: 'Booked',
  mine: 'Yours',
  outOfService: 'Out of service'
};

export const STATE_ORDER: BayTileState[] = ['free', 'partly', 'booked', 'mine', 'outOfService'];

export const TYPE_LABEL: { [type in IParkingBay['bayType']]: string } = {
  standard: 'Standard',
  ev: 'EV charging',
  accessible: 'Accessible',
  motorcycle: 'Motorcycle'
};

/** Softens a status surface toward the card surface so both themes read as a light tint, not a saturated block. */
const tint = (surface: string, amount: number = 14): string => `color-mix(in srgb, ${surface} ${amount}%, ${tokens.colorNeutralBackground1})`;
/** Muted painted-line colour so side lines mark status without shouting. */
const line = (border: string): string => `color-mix(in srgb, ${border} 55%, ${tokens.colorNeutralBackground1})`;

/** Each state pairs a quiet surface with a coloured icon (--pw-accent) and a text label, never colour alone. Text stays neutral for contrast. */
export const useStateStyles = makeStyles({
  free: {
    backgroundColor: tint(tokens.colorStatusSuccessBackground1, 18),
    ...shorthands.borderColor(line(tokens.colorStatusSuccessBorder1)),
    color: tokens.colorNeutralForeground1,
    '--pw-accent': tokens.colorStatusSuccessForeground1
  },
  partly: {
    backgroundColor: tokens.colorNeutralBackground1,
    ...shorthands.borderColor(line(tokens.colorStatusWarningBorder1)),
    color: tokens.colorNeutralForeground1,
    '--pw-accent': tokens.colorStatusWarningForeground1
  },
  booked: {
    backgroundColor: tokens.colorNeutralBackground1Hover,
    ...shorthands.borderColor(tokens.colorNeutralStroke2),
    color: tokens.colorNeutralForeground3,
    '--pw-accent': tokens.colorNeutralForeground3
  },
  mine: {
    backgroundColor: tokens.colorBrandBackground2,
    ...shorthands.borderColor(tokens.colorBrandStroke1),
    color: tokens.colorNeutralForeground1,
    '--pw-accent': tokens.colorBrandForeground1
  },
  outOfService: {
    backgroundColor: tint(tokens.colorStatusDangerBackground1),
    ...shorthands.borderColor(line(tokens.colorStatusDangerBorder1)),
    color: tokens.colorNeutralForeground1,
    '--pw-accent': tokens.colorStatusDangerForeground1
  }
});

const useGlyphStyles = makeStyles({
  glyph: { display: 'inline-flex', fontSize: '16px' },
  accent: { display: 'inline-flex', color: 'var(--pw-accent)' }
});

export const STATE_SHORT: { [state in BayTileState]: string } = {
  free: 'Free',
  partly: 'Partly',
  booked: 'Booked',
  mine: 'Yours',
  outOfService: 'Closed'
};


/** Roof glyph for covered bays; the Fluent set has no 16px umbrella, so the 20px one is sized down. */
export function CoveredIcon(): React.ReactElement {
  const styles = useGlyphStyles();
  return (
    <span className={styles.glyph}>
      <Umbrella20Regular aria-hidden />
    </span>
  );
}

export function StateIcon(props: { state: BayTileState }): React.ReactElement {
  const styles = useGlyphStyles();
  let icon: React.ReactElement;
  switch (props.state) {
    case 'free':
      icon = <CheckmarkCircle16Filled aria-hidden />;
      break;
    case 'partly':
      icon = <Clock16Regular aria-hidden />;
      break;
    case 'booked':
      icon = <LockClosed16Regular aria-hidden />;
      break;
    case 'mine':
      icon = <VehicleCar16Regular aria-hidden />;
      break;
    default:
      icon = <Warning16Filled aria-hidden />;
  }
  return <span className={styles.accent}>{icon}</span>;
}

export function TypeIcon(props: { bay: IParkingBay; hideCovered?: boolean }): React.ReactElement {
  switch (props.bay.bayType) {
    case 'ev':
      return <Flash16Regular aria-hidden />;
    case 'accessible':
      return <Accessibility16Regular aria-hidden />;
    case 'motorcycle':
      return <VehicleMotorcycle16Regular aria-hidden />;
    default:
      return props.bay.covered && !props.hideCovered ? <CoveredIcon /> : <></>;
  }
}

export function freeText(tile: IBayTile): string {
  return tile.freeRanges.map((range) => formatRange(range.start, range.end)).join(', ');
}

/** "Bay L-B07, EV charging 22 kW, covered, free 09:00-12:00" */
export function bayAriaLabel(tile: IBayTile): string {
  const { bay } = tile;
  const parts: string[] = [`Bay ${bay.bayCode}`, bay.chargerKw ? `${TYPE_LABEL[bay.bayType]} ${bay.chargerKw} kW` : TYPE_LABEL[bay.bayType]];
  if (bay.covered) {
    parts.push('covered');
  }
  const free: string = freeText(tile);
  parts.push(tile.state === 'free' || tile.state === 'partly' ? `${STATE_LABEL[tile.state].toLowerCase()}${free ? ` ${free}` : ''}` : STATE_LABEL[tile.state].toLowerCase());
  return parts.join(', ');
}

const useLegendStyles = makeStyles({
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: tokens.spacingHorizontalM,
    rowGap: tokens.spacingVerticalXS,
    margin: 0,
    padding: 0,
    listStyleType: 'none',
    fontSize: tokens.fontSizeBase300,
    color: tokens.colorNeutralForeground1
  },
  item: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS },
  swatch: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '24px',
    height: '24px',
    borderRadius: tokens.borderRadiusSmall,
    ...shorthands.borderWidth(tokens.strokeWidthThin),
    ...shorthands.borderStyle('solid')
  }
});

export function BayLegend(): React.ReactElement {
  const styles = useLegendStyles();
  const stateStyles = useStateStyles();
  return (
    <ul className={styles.legend} aria-label="Bay states">
      {STATE_ORDER.map((state: BayTileState) => (
        <li key={state} className={styles.item}>
          <span className={mergeClasses(styles.swatch, stateStyles[state])}>
            <StateIcon state={state} />
          </span>
          {STATE_LABEL[state]}
        </li>
      ))}
      <li className={styles.item}>
        <span className={styles.swatch}>
          <CoveredIcon />
        </span>
        Covered
      </li>
    </ul>
  );
}
