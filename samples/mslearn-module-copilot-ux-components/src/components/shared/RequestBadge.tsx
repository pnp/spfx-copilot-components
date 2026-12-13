import * as React from 'react';
import { Badge, type BadgeProps } from '@fluentui/react-components';

export interface IRequestBadgeProps {
  // A category, priority, or status value, for example "Urgent" or "Pending".
  value: string;
  // Optional text to show instead of the value ("Open" for "Pending").
  label?: string;
}

// Badge colors for priorities and statuses. Any other value, like a
// category, gets the neutral "informative" color.
const COLORS: Record<string, BadgeProps['color']> = {
  Urgent: 'danger',
  High: 'warning',
  Pending: 'warning',
  Approved: 'success',
  Declined: 'danger'
};

export default function RequestBadge(props: IRequestBadgeProps): React.ReactElement {
  return (
    <Badge appearance="tint" color={COLORS[props.value] ?? 'informative'}>
      {props.label ?? props.value}
    </Badge>
  );
}
