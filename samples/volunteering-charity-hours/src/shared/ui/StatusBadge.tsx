import * as React from 'react';
import { Badge, makeStyles } from '@fluentui/react-components';
import {
  CalendarClockRegular,
  CalendarCancelRegular,
  CheckmarkCircleRegular,
  ClockRegular,
  DismissCircleRegular,
  HourglassRegular,
  InfoRegular,
  LockClosedRegular,
  PeopleRegular,
  PersonAddRegular,
  PersonAlertRegular,
  ShieldErrorRegular,
  WarningRegular
} from '@fluentui/react-icons';

import { StatusKey, StatusTag, Tone, logStatusText } from '../format';
import { LogStatus } from '../../domain/types';

const ICONS: Record<StatusKey, React.ReactElement> = {
  open: <PersonAddRegular />,
  almostFull: <WarningRegular />,
  waitlistOpen: <HourglassRegular />,
  fullNoWaitlist: <DismissCircleRegular />,
  needsVolunteers: <PersonAlertRegular />,
  closed: <LockClosedRegular />,
  cancelled: <CalendarCancelRegular />,
  rescheduled: <CalendarClockRegular />,
  signedUp: <CheckmarkCircleRegular />,
  onWaitlist: <PeopleRegular />,
  notEligible: <ShieldErrorRegular />
};

const COLORS: Record<Tone, 'brand' | 'success' | 'warning' | 'danger' | 'informative' | 'subtle'> = {
  brand: 'brand',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  info: 'informative',
  neutral: 'subtle'
};

const useStyles = makeStyles({
  noWrap: { whiteSpace: 'nowrap', maxWidth: '100%' }
});

export function StatusBadge(props: { tag: StatusTag }): React.ReactElement {
  const s = useStyles();
  return (
    <Badge
      className={s.noWrap}
      size="large"
      appearance={props.tag.key === 'needsVolunteers' ? 'filled' : 'tint'}
      shape="rounded"
      color={COLORS[props.tag.tone]}
      icon={ICONS[props.tag.key]}
      data-status={props.tag.key}
    >
      {props.tag.text}
    </Badge>
  );
}

const LOG_ICONS: Record<LogStatus, React.ReactElement> = {
  verified: <CheckmarkCircleRegular />,
  pendingVerification: <ClockRegular />,
  needsInformation: <InfoRegular />,
  rejected: <DismissCircleRegular />,
  superseded: <HourglassRegular />
};

export function LogStatusBadge(props: { status: LogStatus }): React.ReactElement {
  const info = logStatusText(props.status);
  const s = useStyles();
  return (
    <Badge className={s.noWrap} size="large" appearance="tint" shape="rounded" color={COLORS[info.tone]} icon={LOG_ICONS[props.status]} data-status={props.status}>
      {info.text}
    </Badge>
  );
}
