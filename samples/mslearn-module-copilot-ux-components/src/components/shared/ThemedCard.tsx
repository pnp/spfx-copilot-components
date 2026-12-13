import * as React from 'react';
import { Card, CardHeader, FluentProvider, Text, webDarkTheme, webLightTheme } from '@fluentui/react-components';

import styles from './styles.module.scss';

export interface IThemedCardProps {
  title: string;
  // 'light' or 'dark', from the Copilot host.
  theme?: string;
  // Optional content on the right side of the header, like a button.
  headerAction?: React.ReactElement;
  children: React.ReactNode;
}

// The outer frame every component uses. FluentProvider applies the Fluent
// UI theme that matches the Copilot host, and every Fluent control inside
// picks it up. The Fluent Card adds the border, header, and spacing.
export default function ThemedCard(props: IThemedCardProps): React.ReactElement {
  return (
    <FluentProvider theme={props.theme === 'dark' ? webDarkTheme : webLightTheme} className={styles.root}>
      <Card>
        <CardHeader header={<Text size={400} weight="semibold">{props.title}</Text>} action={props.headerAction} />
        {props.children}
      </Card>
    </FluentProvider>
  );
}
