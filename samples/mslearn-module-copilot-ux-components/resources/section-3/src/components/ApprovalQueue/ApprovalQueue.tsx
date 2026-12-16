import * as React from 'react';
import { Accordion, MessageBar, MessageBarBody, Tab, TabList, Text } from '@fluentui/react-components';

import { STATUSES, type IItRequest, type Status } from '../../models/IItRequest';
import styles from '../shared/styles.module.scss';
import ThemedCard from '../shared/ThemedCard';
import RequestRow from './RequestRow';

export interface IApprovalQueueProps {
  theme?: string;
  // Every request to show, newest first. The host wrapper loads them.
  requests: IItRequest[];
  // The tab to open on, from the tool arguments.
  initialStatus: Status;
  // Only approvers see Approve and Decline.
  canApprove: boolean;
  // Saves the decision and returns whether chat was told.
  onDecide: (id: number, status: Status, comment: string) => Promise<boolean>;
}

// A React queue with Pending, Approved, and Declined tabs, built from
// Fluent UI controls. It knows nothing about SPFx or Copilot.
export default function ApprovalQueue(props: IApprovalQueueProps): React.ReactElement {
  const [tab, setTab] = React.useState<Status>(props.initialStatus);
  const [busy, setBusy] = React.useState(false);
  const [chatFailed, setChatFailed] = React.useState(false);
  const [saveError, setSaveError] = React.useState(false);

  // Pending shows the oldest first so nothing waits too long. The other
  // tabs keep the newest-first order the requests arrive in.
  const inTab = props.requests.filter(r => r.status === tab);
  const rows = tab === 'Pending' ? [...inTab].reverse() : inTab;

  const decide = async (id: number, status: Status, comment: string): Promise<void> => {
    setBusy(true);
    setSaveError(false);
    setChatFailed(false);
    try {
      setChatFailed(!(await props.onDecide(id, status, comment)));
    } catch {
      setSaveError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ThemedCard title="IT request queue" theme={props.theme}>
      {!props.canApprove && (
        <MessageBar intent="info">
          <MessageBarBody>View only. Only the service desk can approve or decline requests.</MessageBarBody>
        </MessageBar>
      )}

      <TabList selectedValue={tab} onTabSelect={(_, data) => setTab(data.value as Status)}>
        {STATUSES.map(status => (
          <Tab key={status} value={status}>
            {status} ({props.requests.filter(r => r.status === status).length})
          </Tab>
        ))}
      </TabList>

      {rows.length === 0 && <Text className={styles.muted}>No {tab.toLowerCase()} requests.</Text>}

      {/* Selecting a row expands its details. `key` closes any open row when the tab changes. */}
      <Accordion key={tab} collapsible>
        {rows.map(request => (
          <RequestRow
            key={request.id}
            request={request}
            canApprove={props.canApprove}
            busy={busy}
            onDecide={(status, comment) => decide(request.id, status, comment)}
          />
        ))}
      </Accordion>

      {saveError && (
        <MessageBar intent="error">
          <MessageBarBody>Could not save or refresh the request. Refresh the queue before trying again.</MessageBarBody>
        </MessageBar>
      )}
      {chatFailed && (
        <MessageBar intent="warning">
          <MessageBarBody>Saved, but Copilot wasn&apos;t notified.</MessageBarBody>
        </MessageBar>
      )}
    </ThemedCard>
  );
}
