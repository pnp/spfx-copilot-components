import * as React from 'react';
import { makeStyles, tokens } from '@fluentui/react-components';

const useStyles = makeStyles({
  motif: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: '78%',
    maxWidth: '640px',
    height: '100%',
    pointerEvents: 'none',
    color: tokens.colorNeutralForegroundOnBrand,
    // On narrow cards the ghost plan fades out towards the text instead of running behind it.
    '@media (max-width: 479px)': { width: '100%', maxWidth: 'none', maskImage: 'linear-gradient(to left, black 0%, black 25%, transparent 65%)' }
  },
  lines: { opacity: 0.2 },
  accent: { color: tokens.colorPaletteLightTealBorderActive }
});

const BAYS: number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Ghost bay plan authored for this sample: two rows of painted bays either side of a dashed lane, with one teal charging bay. Decorative only. */
export function CarParkMotif(props: { locationId: string }): React.ReactElement {
  const styles = useStyles();
  const chargeBay: number = props.locationId === 'edinburgh' ? 7 : 8;
  const x: number = chargeBay * 36 + 18;
  return (
    <svg className={styles.motif} viewBox="0 0 360 160" preserveAspectRatio="xMaxYMid slice" aria-hidden focusable="false">
      <g className={styles.lines} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        {BAYS.map((index: number) => (
          <React.Fragment key={index}>
            <path d={`M${index * 36 + 2} 6 V54 H${index * 36 + 34} V6`} />
            <path d={`M${index * 36 + 2} 154 V106 H${index * 36 + 34} V154`} />
          </React.Fragment>
        ))}
        <path d="M0 80 H360" strokeDasharray="10 8" strokeWidth={1.5} />
        <path d="M40 74 L52 80 L40 86 M64 74 L76 80 L64 86" strokeWidth={1.5} />
      </g>
      <g className={styles.accent} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
        <path d={`M${chargeBay * 36 + 2} 6 V54 H${chargeBay * 36 + 34} V6`} />
        <path d={`M${x + 3} 18 L${x - 6} 33 H${x + 2} L${x - 3} 45 L${x + 7} 29 H${x} Z`} fill="currentColor" strokeWidth={1} />
      </g>
    </svg>
  );
}
