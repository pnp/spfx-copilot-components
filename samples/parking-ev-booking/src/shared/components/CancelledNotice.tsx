import * as React from 'react';
import { Button, MessageBar, MessageBarActions, MessageBarBody, MessageBarTitle, makeStyles, tokens } from '@fluentui/react-components';
import { Dismiss16Regular } from '@fluentui/react-icons';

import { fadeIn, REDUCED_MOTION } from '../utils/motion';

const useStyles = makeStyles({
  notice: {
    animationName: fadeIn,
    animationDuration: tokens.durationNormal,
    animationFillMode: 'backwards',
    [REDUCED_MOTION]: { animationName: 'none' }
  }
});

export interface ICancelledNoticeProps {
  /** Dismisses the notice; omit when the notice is the whole view. */
  onDismiss?: () => void;
}

/** Visible feedback after Cancel: the draft is gone and nothing was booked. */
export function CancelledNotice(props: ICancelledNoticeProps): React.ReactElement {
  const styles = useStyles();
  return (
    <MessageBar className={styles.notice} intent="info" role="status" aria-label="Booking cancelled">
      <MessageBarBody>
        <MessageBarTitle>Booking cancelled.</MessageBarTitle>
        Nothing was booked.
      </MessageBarBody>
      {props.onDismiss && (
        <MessageBarActions containerAction={<Button appearance="transparent" size="small" icon={<Dismiss16Regular />} aria-label="Dismiss" onClick={props.onDismiss} />} />
      )}
    </MessageBar>
  );
}
