import * as React from 'react';
import { Button, makeStyles, shorthands, tokens } from '@fluentui/react-components';
import { ArrowMaximize20Regular, Beaker16Regular, ChevronDown16Regular, ChevronUp16Regular } from '@fluentui/react-icons';

import type { IAvailabilitySnapshot, ILocationComparison } from '../models/parkingModels';
import { fadeInUp, REDUCED_MOTION } from '../utils/motion';
import { AvailabilityHero, type IHeroTicket } from './AvailabilityHero';
import { BayGrid } from './BayGrid';
import { BayLegend } from './bayVisuals';
import { LocationComparison } from './LocationComparison';
import { ZoneSummary } from './ZoneSummary';

const useStyles = makeStyles({
  root: { boxSizing: 'border-box', width: '100%', maxWidth: '760px', display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalL, padding: tokens.spacingHorizontalM },
  expand: {
    color: tokens.colorNeutralForegroundOnBrand,
    ':hover': { color: tokens.colorNeutralForegroundOnBrand, backgroundColor: tokens.colorBrandBackgroundHover }
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalL,
    borderRadius: tokens.borderRadiusXLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke2),
    boxShadow: tokens.shadow4,
    animationName: fadeInUp,
    animationDuration: tokens.durationSlow,
    animationDelay: '120ms',
    animationFillMode: 'both',
    animationTimingFunction: tokens.curveDecelerateMid,
    [REDUCED_MOTION]: { animationName: 'none' }
  },
  notice: { margin: 0, fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 },
  planToggle: { alignSelf: 'flex-start' },
  footer: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: tokens.spacingVerticalS, columnGap: tokens.spacingHorizontalM },
  demo: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground3 }
});

export interface IAvailabilityInlineProps {
  snapshot: IAvailabilitySnapshot;
  ticket?: IHeroTicket;
  emphasis?: 'ev' | 'accessible';
  /** Narrow hosts show a zone digest first; the full plan opens on demand. */
  digestFirst?: boolean;
  /** Replaces the hero with the side-by-side office comparison. */
  comparison?: { items: ILocationComparison[]; selectedId?: string; onPick: (locationId: string) => void };
  /** Absent when the host offers no fullscreen; both actions are hidden then. */
  onRequestFullscreen?: () => void;
  /** Opens the fullscreen workspace in booking mode. */
  onBook?: () => void;
}

export function AvailabilityInline(props: IAvailabilityInlineProps): React.ReactElement {
  const styles = useStyles();
  const [showPlan, setShowPlan] = React.useState<boolean>(false);
  const digest: boolean = !!props.digestFirst && !showPlan;
  const expand: React.ReactNode = props.onRequestFullscreen ? (
    <Button className={styles.expand} appearance="subtle" icon={<ArrowMaximize20Regular />} aria-label="Open full workspace" onClick={props.onRequestFullscreen} />
  ) : undefined;
  return (
    <div className={styles.root}>
      {props.comparison ? (
        <LocationComparison variant="hero" items={props.comparison.items} selectedId={props.comparison.selectedId} onPick={props.comparison.onPick} action={expand} />
      ) : (
        <AvailabilityHero
          snapshot={props.snapshot}
          ticket={props.ticket}
          density="compact"
          action={expand}
          emphasis={props.emphasis}
          onViewTicket={props.onRequestFullscreen ? () => props.onRequestFullscreen?.() : undefined}
        />
      )}
      <div className={styles.card}>
        {props.snapshot.notices.map((text: string) => (
          <p key={text} className={styles.notice} role="status">
            {text}
          </p>
        ))}
        {digest ? <ZoneSummary zones={props.snapshot.zones} /> : <BayGrid zones={props.snapshot.zones} density="compact" />}
        {props.digestFirst && (
          <Button
            className={styles.planToggle}
            appearance="subtle"
            size="small"
            icon={showPlan ? <ChevronUp16Regular /> : <ChevronDown16Regular />}
            aria-expanded={showPlan}
            onClick={() => setShowPlan((value: boolean) => !value)}
          >
            {showPlan ? 'Hide bay plan' : 'Show bay plan'}
          </Button>
        )}
        {!digest && <BayLegend />}
        <div className={styles.footer}>
          <span className={styles.demo}>
            <Beaker16Regular aria-hidden />
            Demo mode &middot; sample data
          </span>
          {props.onRequestFullscreen && (
            <Button appearance="primary" onClick={props.onBook ?? props.onRequestFullscreen}>
              Book a bay
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
