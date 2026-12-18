import { BrandVariants, Theme, createDarkTheme, createLightTheme } from '@fluentui/react-components';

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

export const givetimeLightTheme: Theme = createLightTheme(GIVETIME_BRAND);

export const givetimeDarkTheme: Theme = {
  ...createDarkTheme(GIVETIME_BRAND),
  colorBrandForeground1: GIVETIME_BRAND[110],
  colorBrandForeground2: GIVETIME_BRAND[120]
};

export const themeFor = (theme: string | undefined): Theme => (theme === 'dark' ? givetimeDarkTheme : givetimeLightTheme);

/**
 * The hero is the only place a fixed colour is used. Every stop keeps white text at 9:1 or better, so the
 * gradient behaves like a solid scrim and is the same in light and dark. The contrast audit measures it from pixels.
 */
export const HERO_GRADIENT_START = '#5B21B6';
export const HERO_GRADIENT_END = '#2E1078';
export const HERO_CHIP_SCRIM = 'rgba(14, 4, 40, 0.55)';
