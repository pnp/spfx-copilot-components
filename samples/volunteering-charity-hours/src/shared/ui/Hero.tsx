import * as React from 'react';
import { Button, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';

import { HERO_CHIP_SCRIM, HERO_GRADIENT_END, SURFACE_RADIUS } from '../theme';

export interface IHeroChip {
  id: string;
  icon?: React.ReactElement;
  text: string;
}

export interface IHeroFact {
  label: string;
  value: string;
}

export interface IHeroProps {
  eyebrow: string;
  title: string;
  /** Scope sentence: what the surface is showing right now. */
  subtitle: string;
  chips?: IHeroChip[];
  /** Plain label/value summary beside the title (fullscreen). Static text: never styled as a control. */
  facts?: IHeroFact[];
  factsLabel?: string;
  actions?: React.ReactNode;
  compact?: boolean;
  titleInHeader?: boolean;
  headingRef?: React.Ref<HTMLElement>;
}

const useStyles = makeStyles({
  root: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`,
    borderRadius: SURFACE_RADIUS,
    color: tokens.colorNeutralForegroundStaticInverted,
    backgroundColor: HERO_GRADIENT_END,
    backgroundImage: `linear-gradient(120deg, #203b4a 0%, #291c35 55%, #263b65 100%)`,
    boxShadow: tokens.shadow8,
    minWidth: 0,
    overflow: 'hidden',
    '@media (min-width: 760px)': { padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalXXL}` }
  },
  rootCompact: { padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`, '@media (min-width: 760px)': { padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalL}` } },
  main: { position: 'relative', display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXS, minWidth: 0, flexGrow: 1 },
  mainCompact: { gap: tokens.spacingVerticalXXS },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: tokens.spacingHorizontalS, minWidth: 0 },
  bottom: { position: 'relative', display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: tokens.spacingHorizontalL, rowGap: tokens.spacingVerticalXS, marginTop: tokens.spacingVerticalXXS },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 112px), 1fr))',
    gap: tokens.spacingHorizontalS,
    width: '100%',
    margin: 0,
    padding: 0
  },
  fact: { display: 'flex', flexDirection: 'column', minWidth: 0, padding: tokens.spacingHorizontalS, borderRadius: '12px', border: '1px solid rgba(255,255,255,.35)', backgroundColor: 'rgba(20,25,40,.35)' },
  factLabel: { fontSize: '11px', lineHeight: '16px', textTransform: 'uppercase', letterSpacing: '.04em' },
  factValue: { margin: 0, fontSize: '30px', lineHeight: '36px', fontWeight: tokens.fontWeightSemibold, fontVariantNumeric: 'tabular-nums', overflowWrap: 'normal' },
  factValueLong: { fontSize: '18px', lineHeight: '26px' },
  eyebrow: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    fontSize: '24px',
    fontWeight: tokens.fontWeightSemibold
  },
  title: {
    margin: 0,
    fontSize: '32px',
    lineHeight: '38px',
    fontWeight: tokens.fontWeightSemibold,
    overflowWrap: 'anywhere',
    outlineStyle: 'none',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: tokens.strokeWidthThick, outlineColor: tokens.colorNeutralForegroundStaticInverted, outlineOffset: '4px' }
  },
  titleCompact: { fontSize: '30px', lineHeight: '36px' },
  headerTitle: { fontSize: '24px', lineHeight: '32px' },
  subtitle: {
    margin: 0,
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    overflowWrap: 'anywhere'
  },
  subtitleCompact: { fontSize: tokens.fontSizeBase300, lineHeight: tokens.lineHeightBase300 },
  chips: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, listStyleType: 'none', margin: 0, padding: 0 },
  chipsCompact: { gap: tokens.spacingHorizontalXS },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXS,
    padding: `${tokens.spacingVerticalXXS} ${tokens.spacingHorizontalM}`,
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: HERO_CHIP_SCRIM,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralForegroundStaticInverted}`,
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightBold
  },
  chipCompact: { padding: `0 ${tokens.spacingHorizontalS}`, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
  actions: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, flexShrink: 0 }
});


const useButtonStyles = makeStyles({
  button: {
    minWidth: 0,
    paddingTop: '2px',
    paddingBottom: '2px',
    fontSize: tokens.fontSizeBase200,
    backgroundColor: tokens.colorNeutralForegroundStaticInverted,
    color: HERO_GRADIENT_END,
    fontWeight: tokens.fontWeightBold,
    borderTopColor: tokens.colorNeutralForegroundStaticInverted,
    borderRightColor: tokens.colorNeutralForegroundStaticInverted,
    borderBottomColor: tokens.colorNeutralForegroundStaticInverted,
    borderLeftColor: tokens.colorNeutralForegroundStaticInverted,
    ':hover': { backgroundColor: tokens.colorNeutralForegroundStaticInverted, color: HERO_GRADIENT_END, textDecorationLine: 'underline' },
    ':hover:active': { backgroundColor: tokens.colorNeutralForegroundStaticInverted, color: HERO_GRADIENT_END },
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: tokens.strokeWidthThick, outlineColor: tokens.colorNeutralForegroundStaticInverted, outlineOffset: '2px' }
  }
});

/** A button that stays legible on the hero gradient in both themes. */
export function HeroButton(props: React.ComponentProps<typeof Button>): React.ReactElement {
  const s = useButtonStyles();
  return <Button {...props} appearance="secondary" className={mergeClasses(s.button, props.className)} />;
}

/** Static hero: nothing in it is selectable or clickable except actions passed in explicitly. */
export default function Hero(props: IHeroProps): React.ReactElement {
  const s = useStyles();
  const c = props.compact === true;
  return (
    <div className={mergeClasses(s.root, c && s.rootCompact)} data-testid="hero">
      <div className={mergeClasses(s.main, c && s.mainCompact)}>
        <div className={s.header}>
          {props.titleInHeader ? (
            <h2 className={mergeClasses(s.title, s.headerTitle)} tabIndex={-1} ref={props.headingRef as React.Ref<HTMLHeadingElement>} data-testid="surface-heading">
              {props.title}
            </h2>
          ) : <div className={s.eyebrow}><span>{props.eyebrow}</span></div>}
          {props.actions ? <div className={s.actions}>{props.actions}</div> : undefined}
        </div>
        {!props.titleInHeader ? <h2
          className={mergeClasses(s.title, c && s.titleCompact)}
          tabIndex={-1}
          ref={props.headingRef as React.Ref<HTMLHeadingElement>}
          data-testid="surface-heading"
        >
          {props.title}
        </h2> : undefined}
        <p className={mergeClasses(s.subtitle, c && s.subtitleCompact)} data-testid="hero-subtitle">
          {props.subtitle}
        </p>
        {props.chips && props.chips.length > 0 ? (
          <ul className={mergeClasses(s.chips, c && s.chipsCompact)} aria-label="Summary">
            {props.chips.map((chip) => (
              <li key={chip.id} className={mergeClasses(s.chip, c && s.chipCompact)}>
                {chip.icon ? <span aria-hidden="true">{chip.icon}</span> : undefined}
                <span>{chip.text}</span>
              </li>
            ))}
          </ul>
        ) : undefined}
        {props.facts && props.facts.length > 0 ? (
          <div className={s.bottom}>
            {props.facts && props.facts.length > 0 ? (
              <dl className={s.facts} aria-label={props.factsLabel || 'At a glance'} data-testid="hero-facts">
                {props.facts.map((f) => (
                  <div key={f.label} className={s.fact}>
                    <dt className={s.factLabel}>{f.label}</dt>
                    <dd className={mergeClasses(s.factValue, f.value.length > 5 && s.factValueLong)}>{f.value}</dd>
                  </div>
                ))}
              </dl>
            ) : undefined}
          </div>
        ) : undefined}
      </div>
    </div>
  );
}
