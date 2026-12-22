import * as React from 'react';
import { Button, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import {
  CheckmarkCircleRegular,
  DismissRegular,
  ErrorCircleRegular,
  InfoRegular,
  WarningRegular
} from '@fluentui/react-icons';
import { displayText } from '../format';

export type NoticeTone = 'info' | 'success' | 'warning' | 'error';

export interface INoticeProps {
  tone: NoticeTone;
  title?: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  /** Use `alert` only for a blocking error. Everything else is announced through the shell status region. */
  role?: 'alert';
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
  testId?: string;
}

const sideColors = (color: string): Record<string, string> => ({
  borderTopColor: color,
  borderRightColor: color,
  borderBottomColor: color,
  borderLeftColor: color
});

const useStyles = makeStyles({
  root: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: tokens.spacingHorizontalS,
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    borderRadius: tokens.borderRadiusMedium,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    color: tokens.colorNeutralForeground1,
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    overflowWrap: 'anywhere',
    minWidth: 0
  },
  info: { backgroundColor: tokens.colorNeutralBackground3, ...sideColors(tokens.colorNeutralStroke1) },
  success: { backgroundColor: tokens.colorStatusSuccessBackground1, ...sideColors(tokens.colorStatusSuccessBorder1) },
  warning: { backgroundColor: tokens.colorStatusWarningBackground1, ...sideColors(tokens.colorStatusWarningBorder1) },
  error: { backgroundColor: tokens.colorStatusDangerBackground1, ...sideColors(tokens.colorStatusDangerBorder1) },
  icon: { flexShrink: 0, fontSize: tokens.fontSizeBase500, marginTop: '1px' },
  iconInfo: { color: tokens.colorBrandForeground1 },
  iconSuccess: { color: tokens.colorStatusSuccessForeground1 },
  iconWarning: { color: tokens.colorStatusWarningForeground1 },
  iconError: { color: tokens.colorStatusDangerForeground1 },
  body: { flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXXS },
  title: { fontWeight: tokens.fontWeightSemibold },
  actions: { flexShrink: 0, display: 'flex', gap: tokens.spacingHorizontalXS, alignItems: 'center', flexWrap: 'wrap' }
});

/** Icon + text notice. The tone never carries meaning alone. */
export default function Notice(props: INoticeProps): React.ReactElement {
  const s = useStyles();
  const Icon = props.tone === 'success' ? CheckmarkCircleRegular : props.tone === 'warning' ? WarningRegular : props.tone === 'error' ? ErrorCircleRegular : InfoRegular;
  const iconTone = props.tone === 'success' ? s.iconSuccess : props.tone === 'warning' ? s.iconWarning : props.tone === 'error' ? s.iconError : s.iconInfo;
  return (
    <div className={mergeClasses(s.root, s[props.tone], props.className)} role={props.role} data-testid={props.testId} data-tone={props.tone}>
      <Icon className={mergeClasses(s.icon, iconTone)} aria-hidden="true" />
      <div className={s.body}>
        {props.title ? <span className={s.title}>{displayText(props.title)}</span> : undefined}
        <span>{React.Children.map(props.children, (child) => typeof child === 'string' ? displayText(child) : child)}</span>
      </div>
      {props.action || props.onDismiss ? (
        <div className={s.actions}>
          {props.action}
          {props.onDismiss ? (
            <Button appearance="subtle" size="small" icon={<DismissRegular />} aria-label={props.dismissLabel || 'Dismiss message'} onClick={props.onDismiss} />
          ) : undefined}
        </div>
      ) : undefined}
    </div>
  );
}
