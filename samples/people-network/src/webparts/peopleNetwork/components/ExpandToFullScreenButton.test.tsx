import * as React from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { ExpandToFullScreenButton } from "./ExpandToFullScreenButton";
import { EXPAND_TO_FULL_SCREEN_LABEL } from "../logic/expandToFullScreen";

describe("expand to full screen button", () => {
  it("uses the localized label for the accessible name and tooltip", () => {
    const html = renderToStaticMarkup(
      <ExpandToFullScreenButton onClick={() => undefined} />
    );
    expect(html).toContain(`aria-label="${EXPAND_TO_FULL_SCREEN_LABEL}"`);
    expect(html).toContain(`title="${EXPAND_TO_FULL_SCREEN_LABEL}"`);
  });

  it("calls the request when clicked", () => {
    const onClick = jest.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    try {
      act(() => {
        root.render(<ExpandToFullScreenButton onClick={onClick} />);
      });
      const button = host.querySelector("button.icon-btn") as HTMLButtonElement;
      expect(button).toBeTruthy();
      expect(button.getAttribute("aria-label")).toBe(EXPAND_TO_FULL_SCREEN_LABEL);
      act(() => {
        button.click();
      });
      expect(onClick).toHaveBeenCalledTimes(1);
    } finally {
      act(() => {
        root.unmount();
      });
      host.remove();
    }
  });
});
