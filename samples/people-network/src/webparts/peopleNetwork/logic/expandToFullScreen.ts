/** Shared label for the Copilot header control. */
export const EXPAND_TO_FULL_SCREEN_LABEL = "Expand to full screen";

export interface IDisplayModeHost {
  displayMode?: string;
  availableDisplayModes?: string[];
}

/**
 * The expand control is only for the Copilot inline host, and only when the
 * host actually offers a fullscreen mode. The SharePoint page web part never
 * passes this, and the button stays hidden in fullscreen.
 */
export function canExpandToFullScreen(host: IDisplayModeHost | undefined): boolean {
  if (!host) {
    return false;
  }
  const mode = host.displayMode ? String(host.displayMode).toLowerCase() : "";
  if (mode === "fullscreen") {
    return false;
  }
  const available = host.availableDisplayModes || [];
  return available.indexOf("fullscreen") >= 0;
}

/**
 * Asks the Copilot host to open fullscreen. A failure is logged and swallowed
 * so the expand button stays on the toolbar.
 */
export function requestExpandToFullScreen(
  request: (mode: "fullscreen") => Promise<unknown>
): Promise<void> {
  return request("fullscreen").then(
    () => undefined,
    (error: unknown) => {
      console.warn("[PeopleNetwork] Couldn't expand to full screen.", error);
    }
  );
}
