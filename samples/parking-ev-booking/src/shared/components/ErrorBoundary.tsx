import * as React from 'react';
import { Button, Text, makeStyles, tokens } from '@fluentui/react-components';

const useStyles = makeStyles({
  box: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    rowGap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalL,
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorStatusDangerBackground1,
    color: tokens.colorStatusDangerForeground1
  }
});

export interface IErrorViewProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorView(props: IErrorViewProps): React.ReactElement {
  const styles = useStyles();
  return (
    <div className={styles.box} role="alert">
      <Text weight="semibold">Something went wrong</Text>
      <Text>{props.message}</Text>
      {props.onRetry && <Button onClick={props.onRetry}>Retry</Button>}
    </div>
  );
}

interface IBoundaryState {
  error: Error | undefined;
  attempt: number;
}

/** Shared error boundary: a render failure shows a retry instead of a blank card. */
export class ErrorBoundary extends React.Component<{ children?: React.ReactNode }, IBoundaryState> {
  public state: IBoundaryState = { error: undefined, attempt: 0 };

  public static getDerivedStateFromError(error: Error): Partial<IBoundaryState> {
    return { error };
  }

  public render(): React.ReactNode {
    if (this.state.error) {
      return <ErrorView message={this.state.error.message} onRetry={this._retry} />;
    }
    return <React.Fragment key={this.state.attempt}>{this.props.children}</React.Fragment>;
  }

  private _retry = (): void => {
    this.setState((previous: IBoundaryState) => ({ error: undefined, attempt: previous.attempt + 1 }));
  };
}
