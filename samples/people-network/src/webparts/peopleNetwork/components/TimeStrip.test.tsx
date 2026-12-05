import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildSampleNetwork } from "../data/fixture";
import { TimeStrip } from "./TimeStrip";

describe("time strip You label", () => {
  const when = new Date("2026-12-04T10:00:00Z");
  const network = buildSampleNetwork();

  it("shows the You clock on the handle when the signed-in person is present", () => {
    const html = renderToStaticMarkup(
      <TimeStrip you={network.you} people={network.colleagues} when={when} offsetHours={0} onOffsetHours={() => undefined} />
    );
    expect(html).toContain("You ");
  });

  it("hides the You label when the skill filter matches nobody", () => {
    const html = renderToStaticMarkup(
      <TimeStrip people={[]} when={when} offsetHours={0} onOffsetHours={() => undefined} />
    );
    expect(html).not.toContain(">You ");
    expect(html).not.toContain(">You<");
    expect(html).toContain("Preview hour");
  });
});
