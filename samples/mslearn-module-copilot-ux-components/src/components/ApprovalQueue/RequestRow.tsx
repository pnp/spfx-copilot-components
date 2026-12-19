import * as React from 'react';
import { AccordionHeader, AccordionItem, AccordionPanel, Button, Caption1, Field, Input, Text } from '@fluentui/react-components';

import type { IItRequest, Status } from '../../models/IItRequest';
import RequestBadge from '../shared/RequestBadge';
import styles from '../shared/styles.module.scss';
import queueStyles from './ApprovalQueue.module.scss';

export interface IRequestRowProps {
  request: IItRequest;
  canApprove: boolean;
  // True while a decision is saving.
  busy: boolean;
  onDecide: (status: Status, comment: string) => void;
}

// "today", "1d ago", "12d ago"
function age(created: string): string {
  const days = Math.floor((Date.now() - new Date(created).getTime()) / 86400000);
  return days < 1 ? 'today' : `${days}d ago`;
}

// One request in the queue: a Fluent accordion item. The panel shows the
// details, plus Approve and Decline for approvers while it's pending.
export default function RequestRow(props: IRequestRowProps): React.ReactElement {
  const { request } = props;
  const [comment, setComment] = React.useState('');

  return (
    <AccordionItem value={request.id}>
      <AccordionHeader>
        <div className={queueStyles.header}>
          <div className={queueStyles.summary}>
            <Text weight="semibold">#{request.id} {request.title}</Text>
            <Caption1 className={styles.muted}>
              {[request.requesterName, request.department, request.category, age(request.created)].filter(Boolean).join(' · ')}
            </Caption1>
          </div>
          <RequestBadge value={request.priority} />
          {request.status !== 'Pending' && <RequestBadge value={request.status} />}
        </div>
      </AccordionHeader>

      <AccordionPanel className={styles.stack}>
        <Text>{request.description || 'No details provided.'}</Text>
        {request.deviceOrApp && <Text><span className={styles.muted}>Device or app:</span> {request.deviceOrApp}</Text>}

        {request.status !== 'Pending' && (
          <Text italic>
            {request.status} by {request.decidedBy}{request.approverComment && `: ${request.approverComment}`}
          </Text>
        )}

        {request.status === 'Pending' && props.canApprove && (
          <>
            <Field label="Comment" hint="Optional">
              <Input value={comment} onChange={(_, data) => setComment(data.value)} />
            </Field>
            <div className={styles.actions}>
              <Button disabled={props.busy} onClick={() => props.onDecide('Declined', comment)}>Decline</Button>
              <Button appearance="primary" disabled={props.busy} onClick={() => props.onDecide('Approved', comment)}>
                Approve
              </Button>
            </div>
          </>
        )}
      </AccordionPanel>
    </AccordionItem>
  );
}
