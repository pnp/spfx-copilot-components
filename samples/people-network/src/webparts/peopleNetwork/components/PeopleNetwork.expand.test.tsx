import * as React from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { EXPAND_TO_FULL_SCREEN_LABEL } from "../logic/expandToFullScreen";
import { PeopleNetwork } from "./PeopleNetwork";

function renderNetwork(props: {
  canExpandToFullScreen?: boolean;
  onExpandToFullScreen?: () => void;
}): { host: HTMLDivElement; root: Root } {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => {
    root.render(
      <PeopleNetwork
        peopleCount={15}
        initialTheme="midnight"
        load={() => new Promise(() => undefined)}
        canExpandToFullScreen={props.canExpandToFullScreen}
        onExpandToFullScreen={props.onExpandToFullScreen}
      />
    );
  });
  return { host, root };
}

describe("People Network expand control", () => {
  it("shows the button in the Copilot inline host when fullscreen is available, and click calls the request", () => {
    const onExpandToFullScreen = jest.fn();
    const { host, root } = renderNetwork({
      canExpandToFullScreen: true,
      onExpandToFullScreen
    });
    try {
      const button = host.querySelector(`button[aria-label="${EXPAND_TO_FULL_SCREEN_LABEL}"]`) as HTMLButtonElement;
      expect(button).toBeTruthy();
      const list = host.querySelector('button[aria-label="Show list"]') as HTMLButtonElement;
      expect(list).toBeTruthy();
      expect(list.nextElementSibling).toBe(button);
      act(() => {
        button.click();
      });
      expect(onExpandToFullScreen).toHaveBeenCalledTimes(1);
    } finally {
      act(() => {
        root.unmount();
      });
      host.remove();
    }
  });

  it("hides the button on the SharePoint page web part and when already in fullscreen", () => {
    const webPart = renderNetwork({});
    try {
      expect(webPart.host.querySelector(`button[aria-label="${EXPAND_TO_FULL_SCREEN_LABEL}"]`)).toBeNull();
    } finally {
      act(() => {
        webPart.root.unmount();
      });
      webPart.host.remove();
    }
    const full = renderNetwork({
      canExpandToFullScreen: false,
      onExpandToFullScreen: jest.fn()
    });
    try {
      expect(full.host.querySelector(`button[aria-label="${EXPAND_TO_FULL_SCREEN_LABEL}"]`)).toBeNull();
    } finally {
      act(() => {
        full.root.unmount();
      });
      full.host.remove();
    }
  });
});
