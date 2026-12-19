import * as React from 'react';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@fluentui/react-components';

import type { IItRequest } from '../../models/IItRequest';
import RequestBadge from '../shared/RequestBadge';
import { STATUS_LABELS } from './dashboardData';

export interface IRequestsTableProps {
  // Already sorted newest first.
  requests: IItRequest[];
}

const COLUMNS = ['Id', 'Summary', 'Requester', 'Category', 'Priority', 'Status', 'Created'];

// The rows behind the chart in a Fluent UI table, shown only in full screen.
export default function RequestsTable(props: IRequestsTableProps): React.ReactElement {
  return (
    <Table size="small">
      <TableHeader>
        <TableRow>
          {COLUMNS.map(c => <TableHeaderCell key={c}>{c}</TableHeaderCell>)}
        </TableRow>
      </TableHeader>
      <TableBody>
        {props.requests.map(r => (
          <TableRow key={r.id}>
            <TableCell>#{r.id}</TableCell>
            <TableCell>{r.title}</TableCell>
            <TableCell>{r.requesterName}</TableCell>
            <TableCell>{r.category}</TableCell>
            <TableCell><RequestBadge value={r.priority} /></TableCell>
            <TableCell><RequestBadge value={r.status} label={STATUS_LABELS[r.status]} /></TableCell>
            <TableCell>{new Date(r.created).toLocaleDateString()}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
