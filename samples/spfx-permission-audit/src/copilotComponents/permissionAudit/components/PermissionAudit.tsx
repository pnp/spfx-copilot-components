import * as React from "react";
import { webDarkTheme, webLightTheme } from "@fluentui/react-components";
import { SPFxControlsProvider } from "@spteck/spfx-react-controls/spfx";
import {
  AuditApp,
  type IAppLayoutOptions,
} from "./../../../lib/audit-ui";
import type { IPermissionAuditProps } from "../../../models/PermissionAuditComponentModels";

// Inline answers show the mobile-first overview, at least 600px tall.
const INLINE_LAYOUT: IAppLayoutOptions = { height: 600, minHeight: 600 };
const FULLSCREEN_MIN_HEIGHT = 320;

export default function PermissionAudit(
  props: IPermissionAuditProps,
): React.ReactElement {
  const { hostContext } = props;
  const theme = hostContext.theme === "dark" ? webDarkTheme : webLightTheme;
  const fullscreen = hostContext.displayMode === "fullscreen";
  const hostHeight =
    hostContext.containerDimensions?.height ??
    hostContext.containerDimensions?.maxHeight;
  // Expanded, the app fills the host container and adapts to its width. The
  // host height is preferred because the frame may size itself to its content.
  const layout = React.useMemo<IAppLayoutOptions>(
    () =>
      !fullscreen
        ? INLINE_LAYOUT
        : hostHeight
          ? { height: hostHeight, minHeight: FULLSCREEN_MIN_HEIGHT }
          : { bottomGap: 0, minHeight: FULLSCREEN_MIN_HEIGHT },
    [fullscreen, hostHeight],
  );
  return (
    <SPFxControlsProvider
      context={props.context}
      theme={theme}
      applicationName={props.context.instanceId}
      applyStylesToPortals
    >
      <AuditApp
        dataSource={props.dataSource}
        configurationError={props.configurationError}
        onRetryConfiguration={props.onRetryConfiguration}
        formatDate={props.formatDate}
        initialState={props.presentation.initialState}
        layout={layout}
        variant={fullscreen ? "workspace" : "overview"}
        // The Copilot host webview blocks the MSAL popup the Azure token
        // acquisition needs, so ARM scanning is left to the web part.
        hideFunctions
        onExpand={props.onExpand}
        onSnapshotLoaded={props.onSnapshotLoaded}
      />
    </SPFxControlsProvider>
  );
}
