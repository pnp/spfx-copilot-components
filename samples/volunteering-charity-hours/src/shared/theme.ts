import { BrandVariants, Theme, createDarkTheme, createLightTheme, makeStyles, tokens } from '@fluentui/react-components';

/** Purple ramp built around the supplied icon accent #5B21B6 (step 80, the Fluent primary brand step). */
export const GIVETIME_BRAND: BrandVariants = {
  10: '#07021A',
  20: '#16073F',
  30: '#220B5E',
  40: '#2E1078',
  50: '#3A1591',
  60: '#461AA3',
  70: '#521EB0',
  80: '#5B21B6',
  90: '#6A38C2',
  100: '#8E6BDA',
  110: '#A48BE3',
  120: '#B4A0EA',
  130: '#C2B2EF',
  140: '#BCADEE',
  150: '#D0C6F4',
  160: '#E6E0FA'
};

export const givetimeLightTheme: Theme = {
  ...createLightTheme(GIVETIME_BRAND),
  colorNeutralBackground2: '#F7F4FD',
  colorNeutralBackground3: '#EFEAFA',
  colorNeutralStroke2: '#E4DDF3'
};

/** Dark mode is violet-tinted rather than neutral grey, so surfaces read as layers instead of flat mud. */
export const givetimeDarkTheme: Theme = {
  ...createDarkTheme(GIVETIME_BRAND),
  colorBrandForeground1: GIVETIME_BRAND[110],
  colorBrandForeground2: GIVETIME_BRAND[120],
  colorNeutralBackground1: '#1F1A33',
  colorNeutralBackground1Hover: '#271F40',
  colorNeutralBackground1Pressed: '#1A152B',
  colorNeutralBackground2: '#151024',
  colorNeutralBackground3: '#2A2342',
  colorNeutralBackground4: '#120E1F',
  colorNeutralBackground5: '#322A50',
  colorNeutralBackground6: '#3B3260',
  colorNeutralStroke1: '#5A4F82',
  colorNeutralStroke2: '#3A3158'
};

export const themeFor = (theme: string | undefined): Theme => (theme === 'dark' ? givetimeDarkTheme : givetimeLightTheme);

/** Shared surface radius for cards, panels and the hero. */
export const SURFACE_RADIUS = '20px';

export const GLASS_SURFACE = {
  backgroundColor: 'var(--colorNeutralBackground1)',
  '@supports (backdrop-filter: blur(1px))': {
    backgroundColor: 'color-mix(in srgb, var(--colorNeutralBackground1) 92%, transparent)',
    backdropFilter: 'blur(18px) saturate(140%)'
  }
} as const;

export const usePrimaryStyles = makeStyles({
  primary: {
    backgroundColor: '#ffffff', color: '#202138',
    borderTopColor: '#676070', borderRightColor: '#676070', borderBottomColor: '#676070', borderLeftColor: '#676070',
    ':hover': { backgroundColor: '#eeeaf5', color: '#202138' },
    ':hover:active': { backgroundColor: '#e4def0', color: '#202138' },
    ':disabled': { backgroundColor: tokens.colorNeutralBackgroundDisabled, color: tokens.colorNeutralForegroundDisabled }
  }
});

/**
 * The hero is the only place a fixed colour is used. Every stop keeps white text at 7:1 or better, so the
 * gradient behaves like a solid scrim and is the same in light and dark. The contrast audit measures it from pixels.
 */
export const HERO_GRADIENT_START = '#5B21B6';
export const HERO_GRADIENT_END = '#2E2A87';
export const HERO_CHIP_SCRIM = 'rgba(14, 4, 40, 0.55)';
