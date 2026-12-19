import * as React from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { loadNetwork, loadPhotoBlobs } from "../logic/loadNetwork";
import { type IGraphReader } from "../model";
import { PeopleNetwork } from "./PeopleNetwork";

const ME = "11111111-1111-1111-1111-111111111111";
const CHANG = "22222222-2222-2222-2222-222222222222";
const GRACE = "33333333-3333-3333-3333-333333333333";

function liveReader(placed: boolean): IGraphReader {
  return {
    getJson: async (path: string) => {
      if (path.indexOf("/me/people") === 0) {
        return {
          value: [
            { id: CHANG, displayName: "Chang", jobTitle: "", userPrincipalName: "chang@example.com", scoredEmailAddresses: [{ address: "chang@example.com", relevanceScore: 10 }] },
            { id: GRACE, displayName: "Grace", jobTitle: "", userPrincipalName: "grace@example.com", scoredEmailAddresses: [{ address: "grace@example.com", relevanceScore: 9 }] }
          ]
        };
      }
      return { id: ME, displayName: "Anand", mail: "anand@example.com", userPrincipalName: "anand@example.com", jobTitle: "Specialist", city: "Stockholm", country: "Sweden" };
    },
    postJson: async (_path: string, body: unknown) => {
      const requests = (body as { requests: Array<{ id: string; url: string }> }).requests;
      return {
        responses: requests.map((item) => {
          if (item.url.indexOf("/photo/") >= 0) {
            return { id: item.id, status: 404, body: { error: { code: "ImageNotFound" } } };
          }
          if (item.url.indexOf("getSchedule") >= 0) {
            return { id: item.id, status: 200, body: { value: [] } };
          }
          const isMe = item.url.indexOf(ME) >= 0;
          const name = isMe ? "Anand" : item.url.indexOf(CHANG) >= 0 ? "Chang" : "Grace";
          return {
            id: item.id,
            status: 200,
            body: isMe
              ? { id: ME, displayName: name, mail: "anand@example.com", city: "Stockholm", country: "Sweden" }
              : { id: item.id, displayName: name, mail: `${name.toLowerCase()}@example.com`, city: placed ? "London" : null, country: placed ? "United Kingdom" : null, state: null, officeLocation: null }
          };
        })
      };
    }
  };
}

async function flush(): Promise<void> {
  for (let index = 0; index < 20; index += 1) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

describe("People Network on a live-shaped tenant (2026-12-08)", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2026-12-08T04:30:00Z"), doNotFake: ["nextTick", "setImmediate"] });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([false, true])("keeps the shell on screen after the network loads (colleagues placed: %s) with a 404 photo", async (placed) => {
    const reader = liveReader(placed);
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    const errors: unknown[] = [];
    let commits = 0;
    const spy = jest.spyOn(console, "error").mockImplementation((...args: unknown[]) => { errors.push(args); });
    await act(async () => {
      root.render(
        <React.Profiler id="pn" onRender={() => { commits += 1; }}>
        <PeopleNetwork
          peopleCount={15}
          initialTheme="midnight"
          load={(count) => loadNetwork(reader, count, new Date())}
          loadPhotos={(people) => loadPhotoBlobs(reader, people)}
        />
        </React.Profiler>
      );
    });
    await flush();
    act(() => {
      jest.advanceTimersByTime(12000);
    });
    await flush();
    spy.mockRestore();
    // Regression: React threw "Maximum update depth exceeded" (minified #185) and unmounted
    // the whole root because map.update fed a new frame back into state on every render.
    // 12 simulated seconds of one-second clock ticks plus the load is a few dozen commits, not a runaway loop.
    expect(commits).toBeLessThan(60);
    expect(JSON.stringify(errors)).not.toContain("Maximum update depth");
    expect(host.querySelector("svg.pn-map")).toBeTruthy();
    expect(host.querySelector("h1")).toBeTruthy();
    expect(host.textContent).toContain("People Network");
    expect(host.textContent).toContain(placed ? "2 colleagues across 1 city" : "2 location unknown");
    act(() => {
      root.unmount();
    });
    host.remove();
  });
});
