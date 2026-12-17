import * as React from 'react';
import { makeStyles, tokens } from '@fluentui/react-components';

const useStyles = makeStyles({
  motif: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: '46%',
    maxWidth: '520px',
    height: '100%',
    pointerEvents: 'none',
    color: tokens.colorNeutralForegroundOnBrand,
    // The texture fades out towards the text column so it only fills empty hero space.
    maskImage: 'linear-gradient(to left, black 0%, black 35%, transparent 100%)',
    // Narrow cards have no empty area, so the texture is dropped rather than running behind text.
    '@media (max-width: 479px)': { display: 'none' }
  },
  lanes: { opacity: 0.14 },
  glow: { color: tokens.colorPaletteLightTealBorderActive, opacity: 0.35 }
});

const LANES: number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

/** Abstract road-lane texture: slanted parallel lines and a dashed centre line with a soft teal glow. Deliberately contains no bay outlines or icons. Decorative only. */
export function CarParkMotif(_props: { locationId: string }): React.ReactElement {
  const styles = useStyles();
  return (
    <svg className={styles.motif} viewBox="0 0 360 160" preserveAspectRatio="xMaxYMid slice" aria-hidden focusable="false">
      <defs>
        <linearGradient id="pw-lane-glow" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.9" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className={styles.glow}>
        <path d="M120 0 H360 V160 H240 Z" fill="url(#pw-lane-glow)" />
      </g>
      <g className={styles.lanes} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
        {LANES.map((index: number) => (
          <path key={index} d={`M${index * 32 + 40} 0 L${index * 32 - 40} 160`} />
        ))}
        <path d="M0 80 H360" strokeDasharray="10 8" strokeWidth={1.5} />
      </g>
    </svg>
  );
}
