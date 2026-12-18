import * as React from 'react';
import { Button, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { HeartRegular } from '@fluentui/react-icons';

import { HERO_CHIP_SCRIM, HERO_GRADIENT_END, HERO_GRADIENT_START } from '../theme';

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
  headingRef?: React.Ref<HTMLElement>;
}

const useStyles = makeStyles({
  root: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    padding: `${tokens.spacingVerticalL} ${tokens.spacingHorizontalL}`,
    borderRadius: tokens.borderRadiusXLarge,
    color: tokens.colorNeutralForegroundStaticInverted,
    backgroundColor: HERO_GRADIENT_END,
    backgroundImage: `linear-gradient(135deg, ${HERO_GRADIENT_START} 0%, ${HERO_GRADIENT_END} 100%)`,
    minWidth: 0,
    overflow: 'hidden',
    '@media (min-width: 760px)': { padding: `${tokens.spacingVerticalXL} ${tokens.spacingHorizontalXXL}`, flexDirection: 'row', alignItems: 'center' }
  },
  rootCompact: { padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalM}`, '@media (min-width: 760px)': { padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`, flexDirection: 'column', alignItems: 'stretch' } },
  main: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, minWidth: 0, flexGrow: 1 },
  mainCompact: { gap: tokens.spacingVerticalXS },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    columnGap: tokens.spacingHorizontalL,
    rowGap: tokens.spacingVerticalS,
    margin: 0,
    paddingTop: tokens.spacingVerticalM,
    borderTopWidth: tokens.strokeWidthThin,
    borderTopStyle: 'solid',
    borderTopColor: tokens.colorNeutralForegroundStaticInverted,
    '@media (min-width: 760px)': {
      flexShrink: 0,
      width: '340px',
      paddingTop: 0,
      paddingLeft: tokens.spacingHorizontalXL,
      borderTopStyle: 'none',
      borderLeftWidth: tokens.strokeWidthThin,
      borderLeftStyle: 'solid',
      borderLeftColor: tokens.colorNeutralForegroundStaticInverted
    }
  },
  fact: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  factLabel: { fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
  factValue: { margin: 0, fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400, fontWeight: tokens.fontWeightBold, overflowWrap: 'anywhere' },
  eyebrow: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightBold,
    letterSpacing: '0.04em',
    textTransform: 'uppercase'
  },
  glyph: { fontSize: tokens.fontSizeBase500 },
  title: {
    margin: 0,
    fontSize: tokens.fontSizeHero700,
    lineHeight: tokens.lineHeightHero700,
    fontWeight: tokens.fontWeightBold,
    overflowWrap: 'anywhere',
    outlineStyle: 'none',
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: tokens.strokeWidthThick, outlineColor: tokens.colorNeutralForegroundStaticInverted, outlineOffset: '4px' }
  },
  titleCompact: { fontSize: tokens.fontSizeBase500, lineHeight: tokens.lineHeightBase500 },
  subtitle: {
    margin: 0,
    fontSize: tokens.fontSizeBase500,
    lineHeight: tokens.lineHeightBase500,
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
  actions: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, marginTop: tokens.spacingVerticalXS }
});


const useButtonStyles = makeStyles({
  button: {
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
        <div className={s.eyebrow}>
          <HeartRegular className={s.glyph} aria-hidden="true" />
          <span>{props.eyebrow}</span>
        </div>
        <h2
          className={mergeClasses(s.title, c && s.titleCompact)}
          tabIndex={-1}
          ref={props.headingRef as React.Ref<HTMLHeadingElement>}
          data-testid="surface-heading"
        >
          {props.title}
        </h2>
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
        {props.actions ? <div className={s.actions}>{props.actions}</div> : undefined}
      </div>
      {props.facts && props.facts.length > 0 ? (
        <dl className={s.facts} aria-label={props.factsLabel || 'At a glance'} data-testid="hero-facts">
          {props.facts.map((f) => (
            <div key={f.label} className={s.fact}>
              <dt className={s.factLabel}>{f.label}</dt>
              <dd className={s.factValue}>{f.value}</dd>
            </div>
          ))}
        </dl>
      ) : undefined}
    </div>
  );
}
