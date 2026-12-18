import * as React from 'react';
import { FluentProvider, IdPrefixProvider, makeStyles, tokens, webDarkTheme, webLightTheme } from '@fluentui/react-components';
import { RendererProvider, createDOMRenderer } from '@griffel/react';

const useStyles = makeStyles({
  provider: {
    width: '100%',
    boxSizing: 'border-box',
    minWidth: 0,
    // The host paints its own surface; a themed root keeps dark mode from bleeding white.
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground1
  }
});

export interface IParkWiseThemeProviderProps {
  children?: React.ReactNode;
  theme?: string;
  /** Document that owns the component host element (the Copilot iframe document). */
  targetDocument?: Document;
}

/** One stable-key provider and one renderer per document; the theme switches without remounting. */
export default function ParkWiseThemeProvider(props: IParkWiseThemeProviderProps): React.ReactElement {
  const styles = useStyles();
  const renderer = React.useMemo(() => createDOMRenderer(props.targetDocument), [props.targetDocument]);
  return (
    <RendererProvider renderer={renderer} targetDocument={props.targetDocument}>
      <IdPrefixProvider value="parkwise-">
        <FluentProvider
          theme={props.theme === 'dark' ? webDarkTheme : webLightTheme}
          targetDocument={props.targetDocument}
          className={styles.provider}
        >
          {props.children}
        </FluentProvider>
      </IdPrefixProvider>
    </RendererProvider>
  );
}
