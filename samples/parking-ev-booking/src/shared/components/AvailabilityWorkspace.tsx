import * as React from 'react';
import { Select, Tab, TabList, ToggleButton, makeStyles, mergeClasses, shorthands, tokens } from '@fluentui/react-components';
import {
  Accessibility16Regular,
  Beaker16Regular,
  Flash16Regular,
  Grid20Regular,
  TextBulletListLtr20Regular
} from '@fluentui/react-icons';

import type { IAvailabilitySnapshot, IBayTile, IDayOverview, IParkingLocation } from '../models/parkingModels';
import { fadeIn, REDUCED_MOTION } from '../utils/motion';
import { AvailabilityHero, type IHeroTicket } from './AvailabilityHero';
import { BayDetailPanel } from './BayDetailPanel';
import { BayGrid, BayTable } from './BayGrid';
import { BayLegend, CoveredIcon } from './bayVisuals';
import { EmptyState } from './AvailabilityStates';
import { DateStrip } from './DateStrip';
import { ResetDemoControl } from './ResetDemoControl';
import { PARKWISE_LOGO_DATA_URI } from './parkwiseLogo';

const useStyles = makeStyles({
  root: {
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: '1280px',
    marginLeft: 'auto',
    marginRight: 'auto',
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalL,
    padding: tokens.spacingHorizontalL,
    '@media (min-width: 1728px)': { maxWidth: '1440px' },
    '@media (min-width: 2160px)': { maxWidth: '1680px' },
    '@media (max-width: 599px)': { padding: tokens.spacingHorizontalM }
  },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalS },
  brand: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS },
  mark: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '36px',
    height: '36px',
    borderRadius: tokens.borderRadiusLarge,
    overflow: 'hidden',
    boxShadow: tokens.shadow4
  },
  markImage: { display: 'block', width: '100%', height: '100%' },
  title: { margin: 0, fontSize: tokens.fontSizeBase500, lineHeight: tokens.lineHeightBase500, fontWeight: tokens.fontWeightSemibold, letterSpacing: '-0.01em' },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalXS,
    paddingTop: '2px',
    paddingBottom: '2px',
    paddingLeft: tokens.spacingHorizontalS,
    paddingRight: tokens.spacingHorizontalS,
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground2,
    fontSize: tokens.fontSizeBase200
  },
  controls: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalS },
  spacer: { flex: '1 1 auto' },
  layout: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', columnGap: tokens.spacingHorizontalL, alignItems: 'start' },
  layoutWide: { gridTemplateColumns: 'minmax(0, 1fr) 340px' },
  plan: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalM,
    padding: tokens.spacingHorizontalL,
    borderRadius: tokens.borderRadiusXLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke2),
    boxShadow: tokens.shadow4,
    animationName: fadeIn,
    animationDuration: tokens.durationSlow,
    animationFillMode: 'both',
    [REDUCED_MOTION]: { animationName: 'none' }
  },
  planHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: tokens.spacingVerticalS, columnGap: tokens.spacingHorizontalM },
  notice: { margin: 0, fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 },
  footer: { display: 'flex', justifyContent: 'flex-end', paddingTop: tokens.spacingVerticalS },
  // Cross-fade between tabs; fill-mode backwards leaves no residual stacking context behind the fixed drawers.
  pane: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalL,
    animationName: fadeIn,
    animationDuration: tokens.durationNormal,
    animationFillMode: 'backwards',
    [REDUCED_MOTION]: { animationName: 'none' }
  }
});

export type WorkspaceTab = 'availability' | 'bookings' | 'insights';

export interface IFilterState {
  evOnly: boolean;
  accessibleOnly: boolean;
  coveredOnly: boolean;
}

export interface IAvailabilityWorkspaceProps {
  snapshot: IAvailabilitySnapshot;
  locations: IParkingLocation[];
  week: IDayOverview[];
  weekStart: string;
  canPrevWeek: boolean;
  canNextWeek: boolean;
  ticket?: IHeroTicket;
  filters: IFilterState;
  view: 'grid' | 'list';
  selectedBayId?: string;
  wide: boolean;
  targetDocument?: Document;
  /** Compact viewports render the detail panel as a bottom sheet. */
  narrow: boolean;
  emphasis?: 'ev' | 'accessible';
  onLocation: (locationId: string) => void;
  onDate: (date: string) => void;
  onWeek: (delta: number) => void;
  onFilters: (next: IFilterState) => void;
  onView: (view: 'grid' | 'list') => void;
  onSelectBay: (bayId: string | undefined) => void;
  tab: WorkspaceTab;
  onTab: (tab: WorkspaceTab) => void;
  /** Content of the My bookings tab. */
  bookingsView: React.ReactNode;
  /** Content of the Insights tab. */
  insightsView: React.ReactNode;
  /** Clears demo bookings and releases; omitted when the service cannot reset. */
  onResetDemo?: () => void;
  /** Replaces the hero when the prompt asked to compare offices. */
  compare?: React.ReactNode;
  /** The booking panel; when set it replaces the detail panel (side column when wide, a card above the plan otherwise). */
  bookingPanel?: React.ReactNode;
  /** Status feedback shown under the tabs, for example after a cancelled booking. */
  notice?: React.ReactNode;
  onBook?: (bayId: string) => void;
}

function findTile(snapshot: IAvailabilitySnapshot, bayId?: string): IBayTile | undefined {
  return snapshot.zones.reduce((all: IBayTile[], row) => all.concat(row.tiles), []).find((tile: IBayTile) => tile.bay.id === bayId);
}

export function AvailabilityWorkspace(props: IAvailabilityWorkspaceProps): React.ReactElement {
  const styles = useStyles();
  const tab: WorkspaceTab = props.tab;
  const rootRef = React.useRef<HTMLDivElement>(null);
  const lastBay = React.useRef<string | undefined>(undefined);
  const tile: IBayTile | undefined = findTile(props.snapshot, props.selectedBayId);
  const hasTiles: boolean = props.snapshot.zones.length > 0;

  if (props.selectedBayId) {
    lastBay.current = props.selectedBayId;
  }

  const close = React.useCallback((): void => {
    const id: string | undefined = lastBay.current;
    props.onSelectBay(undefined);
    if (id) {
      window.setTimeout(() => {
        rootRef.current?.querySelector<HTMLElement>(`[data-bay-id="${id}"]`)?.focus();
      }, 0);
    }
  }, [props.onSelectBay]);

  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (event.key === 'Escape' && props.selectedBayId) {
      event.stopPropagation();
      close();
    }
  };

  const toggle = (key: keyof IFilterState): void => props.onFilters({ ...props.filters, [key]: !props.filters[key] });
  const variant: 'persistent' | 'drawer' | 'sheet' = props.wide ? 'persistent' : props.narrow ? 'sheet' : 'drawer';
  const showPanel: boolean = !props.bookingPanel && (props.wide || !!tile);

  return (
    <div className={styles.root} ref={rootRef} onKeyDown={onKeyDown}>
      <header className={styles.header}>
        <span className={styles.brand}>
          <span className={styles.mark}>
            <img className={styles.markImage} src={PARKWISE_LOGO_DATA_URI} alt="" aria-hidden />
          </span>
          <h2 className={styles.title}>ParkWise</h2>
          <span className={styles.badge}>
            <Beaker16Regular aria-hidden />
            Demo mode
          </span>
        </span>
        <Select
          aria-label="Office"
          value={props.snapshot.location.id}
          onChange={(_event, data) => props.onLocation(data.value)}
        >
          {props.locations.map((location: IParkingLocation) => (
            <option key={location.id} value={location.id}>
              {location.title}
            </option>
          ))}
        </Select>
      </header>

      <TabList selectedValue={tab} onTabSelect={(_event, data) => props.onTab(data.value as WorkspaceTab)}>
        <Tab value="availability">Availability</Tab>
        <Tab value="bookings">My bookings</Tab>
        <Tab value="insights">Insights</Tab>
      </TabList>

      {props.notice}

      {tab === 'availability' ? (
        <div key="availability" className={styles.pane}>
          <AvailabilityHero snapshot={props.snapshot} ticket={props.ticket} emphasis={props.emphasis} onViewTicket={props.onSelectBay} />
          {props.compare}
          <DateStrip
            days={props.week}
            selectedDate={props.snapshot.date}
            canPrev={props.canPrevWeek}
            canNext={props.canNextWeek}
            onSelect={props.onDate}
            onPrev={() => props.onWeek(-7)}
            onNext={() => props.onWeek(7)}
          />
          <div className={styles.controls} role="group" aria-label="Filters">
            <ToggleButton size="small" shape="circular" icon={<Flash16Regular />} checked={props.filters.evOnly} onClick={() => toggle('evOnly')}>
              EV
            </ToggleButton>
            <ToggleButton size="small" shape="circular" icon={<Accessibility16Regular />} checked={props.filters.accessibleOnly} onClick={() => toggle('accessibleOnly')}>
              Accessible
            </ToggleButton>
            <ToggleButton size="small" shape="circular" icon={<CoveredIcon />} checked={props.filters.coveredOnly} onClick={() => toggle('coveredOnly')}>
              Covered
            </ToggleButton>
            <span className={styles.spacer} />
            <ToggleButton size="small" icon={<Grid20Regular />} checked={props.view === 'grid'} onClick={() => props.onView('grid')}>
              Plan
            </ToggleButton>
            <ToggleButton size="small" icon={<TextBulletListLtr20Regular />} checked={props.view === 'list'} onClick={() => props.onView('list')}>
              List
            </ToggleButton>
          </div>
          <div className={mergeClasses(styles.layout, props.wide && styles.layoutWide)}>
            {!props.wide && props.bookingPanel}
            <section className={styles.plan} aria-label="Bays" key={`${props.snapshot.location.id}|${props.snapshot.date}|${props.filters.evOnly}|${props.filters.accessibleOnly}|${props.filters.coveredOnly}|${props.view}`}>
              <div className={styles.planHeader}>
                <BayLegend />
              </div>
              {props.snapshot.notices.map((text: string) => (
                <p key={text} className={styles.notice} role="status">
                  {text}
                </p>
              ))}
              {!hasTiles ? (
                <EmptyState title="No bays match these filters" text="Clear a filter to see the full plan." />
              ) : props.view === 'grid' ? (
                <BayGrid zones={props.snapshot.zones} density="regular" onSelect={props.onSelectBay} selectedBayId={props.selectedBayId} />
              ) : (
                <BayTable zones={props.snapshot.zones} locationTitle={props.snapshot.location.title} onSelect={props.onSelectBay} selectedBayId={props.selectedBayId} />
              )}
            </section>
            {showPanel && <BayDetailPanel tile={tile} snapshot={props.snapshot} variant={variant} onClose={close} onPick={props.onSelectBay} onBook={props.onBook} />}
            {props.wide && props.bookingPanel}
          </div>
        </div>
      ) : tab === 'bookings' ? (
        <div key="bookings" className={styles.pane}>
          {props.bookingsView}
        </div>
      ) : (
        <div key="insights" className={styles.pane}>
          {props.insightsView}
        </div>
      )}
      {props.onResetDemo && (
        <footer className={styles.footer}>
          <ResetDemoControl onReset={props.onResetDemo} />
        </footer>
      )}
    </div>
  );
}
