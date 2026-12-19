import * as React from 'react';
import { Button, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowResetRegular } from '@fluentui/react-icons';

const useStyles = makeStyles({
  group: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 }
});

export interface IResetDemoControlProps {
  onReset: () => void;
}

/** Discreet two-step control: demo bookings and releases live only in this browser session, so resetting is safe but still asked once. */
export function ResetDemoControl(props: IResetDemoControlProps): React.ReactElement {
  const styles = useStyles();
  const [asking, setAsking] = React.useState<boolean>(false);
  if (!asking) {
    return (
      <Button size="small" appearance="subtle" icon={<ArrowResetRegular />} onClick={() => setAsking(true)}>
        Reset demo data
      </Button>
    );
  }
  return (
    <span className={styles.group} role="group" aria-label="Confirm reset">
      Clear demo bookings?
      <Button
        size="small"
        appearance="primary"
        onClick={() => {
          setAsking(false);
          props.onReset();
        }}
      >
        Reset
      </Button>
      <Button size="small" appearance="subtle" onClick={() => setAsking(false)}>
        Keep
      </Button>
    </span>
  );
}
