import { canExpandToFullScreen, requestExpandToFullScreen } from "./expandToFullScreen";

describe("expand to full screen", () => {
  it("shows the control when the Copilot host is inline and fullscreen is available", () => {
    expect(canExpandToFullScreen({
      displayMode: "inline",
      availableDisplayModes: ["inline", "fullscreen"]
    })).toBe(true);
  });

  it("hides the control in fullscreen and when the host has no fullscreen mode", () => {
    expect(canExpandToFullScreen({
      displayMode: "fullscreen",
      availableDisplayModes: ["inline", "fullscreen"]
    })).toBe(false);
    expect(canExpandToFullScreen({
      displayMode: "inline",
      availableDisplayModes: ["inline"]
    })).toBe(false);
    expect(canExpandToFullScreen(undefined)).toBe(false);
  });

  it("calls the host request and keeps going if the request fails", async () => {
    const request = jest.fn().mockResolvedValue(undefined);
    await requestExpandToFullScreen(request);
    expect(request).toHaveBeenCalledWith("fullscreen");

    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const failing = jest.fn().mockRejectedValue(new Error("host refused"));
    await requestExpandToFullScreen(failing);
    expect(failing).toHaveBeenCalledWith("fullscreen");
    expect(warn).toHaveBeenCalled();
    expect(String(warn.mock.calls[0][0])).toContain("Couldn't expand to full screen");
    warn.mockRestore();
  });
});
