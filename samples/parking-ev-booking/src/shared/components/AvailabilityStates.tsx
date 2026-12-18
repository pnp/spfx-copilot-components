import * as React from 'react';
import { Button, Skeleton, SkeletonItem, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowClockwise16Regular, VehicleCarParking20Regular } from '@fluentui/react-icons';

const useStyles = makeStyles({
  wrap: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM, padding: tokens.spacingHorizontalL },
  empty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    rowGap: tokens.spacingVerticalS,
    padding: tokens.spacingVerticalXXL,
    textAlign: 'center',
    color: tokens.colorNeutralForeground2,
    borderRadius: tokens.borderRadiusXLarge,
    backgroundColor: tokens.colorNeutralBackground2
  },
  icon: { color: tokens.colorBrandForeground1, display: 'inline-flex', fontSize: '32px' },
  title: { margin: 0, fontSize: tokens.fontSizeBase400, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground1 }
});

export function AvailabilitySkeleton(): React.ReactElement {
  const styles = useStyles();
  return (
    <Skeleton className={styles.wrap} aria-label="Loading availability">
      <SkeletonItem size={120} />
      <SkeletonItem size={48} />
      <SkeletonItem size={48} />
    </Skeleton>
  );
}

export function EmptyState(props: { title: string; text: string }): React.ReactElement {
  const styles = useStyles();
  return (
    <div className={styles.empty} role="status">
      <span className={styles.icon}>
        <VehicleCarParking20Regular aria-hidden />
      </span>
      <p className={styles.title}>{props.title}</p>
      <span>{props.text}</span>
    </div>
  );
}

export function LoadError(props: { onRetry: () => void }): React.ReactElement {
  const styles = useStyles();
  return (
    <div className={styles.empty} role="alert">
      <p className={styles.title}>Availability could not be loaded</p>
      <span>Nothing was changed. Try again.</span>
      <Button appearance="primary" icon={<ArrowClockwise16Regular />} onClick={props.onRetry}>
        Retry
      </Button>
    </div>
  );
}
