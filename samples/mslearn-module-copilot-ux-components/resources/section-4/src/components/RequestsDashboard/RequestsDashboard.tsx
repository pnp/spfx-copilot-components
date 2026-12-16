import * as React from 'react';
import { Button, Caption1, Field, MessageBar, MessageBarBody, Select, Spinner, Switch, Text } from '@fluentui/react-components';
import { FullScreenMaximizeRegular } from '@fluentui/react-icons';

import type { IItRequest } from '../../models/IItRequest';
import styles from '../shared/styles.module.scss';
import ThemedCard from '../shared/ThemedCard';
import BarChart from './BarChart';
import { GROUP_BYS, PERIOD_DAYS, PERIODS, groupRequests, periodStart, type GroupBy, type Period, type StatusFilter } from './dashboardData';
import dashStyles from './RequestsDashboard.module.scss';
import RequestsTable from './RequestsTable';

export interface IRequestsDashboardProps {
  theme?: string;
  // True when the host shows the component full screen.
  fullscreen: boolean;
  // Starting filters, from the tool arguments.
  initialGroupBy: GroupBy;
  initialPeriod: Period;
  initialStatus: StatusFilter;
  // Loads the requests created on or after a date, newest first.
  loadRequests: (since: Date) => Promise<IItRequest[]>;
  onRequestFullscreen: () => void;
}

// A React dashboard built from Fluent UI controls: KPI tiles plus a
// stacked bar chart, and a table in full screen. All the counting happens
// here, in the component.
export default function RequestsDashboard(props: IRequestsDashboardProps): React.ReactElement {
  const [groupBy, setGroupBy] = React.useState<GroupBy>(props.initialGroupBy);
  const [period, setPeriod] = React.useState<Period>(props.initialPeriod);
  const [openOnly, setOpenOnly] = React.useState(props.initialStatus === 'open');
  const [requests, setRequests] = React.useState<IItRequest[]>();
  const [loadError, setLoadError] = React.useState(false);

  // Reload whenever the period changes. Group by and Open only just
  // regroup the rows we already have.
  React.useEffect(() => {
    setRequests(undefined);
    setLoadError(false);
    props.loadRequests(periodStart(period)).then(setRequests, () => setLoadError(true));
  }, [period]);

  const all = requests ?? [];
  const shown = openOnly ? all.filter(r => r.status === 'Pending') : all;
  const count = (status: string): number => all.filter(r => r.status === status).length;
  const kpis = [['Requests', all.length], ['Open', count('Pending')], ['Approved', count('Approved')], ['Declined', count('Declined')]];

  const expandButton = props.fullscreen ? undefined : (
    <Button appearance="subtle" icon={<FullScreenMaximizeRegular />} onClick={props.onRequestFullscreen}>
      Full screen
    </Button>
  );

  return (
    <ThemedCard title="IT requests dashboard" theme={props.theme} headerAction={expandButton}>
      <div className={dashStyles.controls}>
        <Field label="Group by">
          <Select value={groupBy} onChange={(_, data) => setGroupBy(data.value as GroupBy)}>
            {GROUP_BYS.map(g => <option key={g} value={g}>{g[0].toUpperCase() + g.slice(1)}</option>)}
          </Select>
        </Field>
        <Field label="Period">
          <Select value={period} onChange={(_, data) => setPeriod(data.value as Period)}>
            {PERIODS.map(p => <option key={p} value={p}>Last {PERIOD_DAYS[p]} days</option>)}
          </Select>
        </Field>
        <Switch label="Open only" checked={openOnly} onChange={(_, data) => setOpenOnly(data.checked)} />
      </div>

      {loadError ? (
        <MessageBar intent="error">
          <MessageBarBody>Could not load requests. Change the period to try again.</MessageBarBody>
        </MessageBar>
      ) : !requests ? <Spinner size="small" label="Loading requests…" /> : (
        <>
          <div className={dashStyles.kpis}>
            {kpis.map(([label, value]) => (
              <div key={label} className={dashStyles.kpi}>
                <Caption1 className={styles.muted}>{label}</Caption1>
                <Text size={600} weight="semibold">{value}</Text>
              </div>
            ))}
          </div>

          <BarChart rows={groupRequests(shown, groupBy)} openOnly={openOnly} large={props.fullscreen} />

          <Caption1 className={styles.muted}>
            {openOnly ? 'Open requests' : 'Requests'} in the last {PERIOD_DAYS[period]} days, by {groupBy}.
            Counted in the component from the IT Requests list.
          </Caption1>

          {props.fullscreen && <RequestsTable requests={shown} />}
        </>
      )}
    </ThemedCard>
  );
}
