import * as React from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { loadNetwork, loadPhotoBlobs } from "../logic/loadNetwork";
import { spreadSamePlace } from "../logic/clustering";
import { type IGraphReader, type ThemeName } from "../model";
import { PeopleNetwork } from "./PeopleNetwork";

const ME = "11111111-1111-1111-1111-111111111111";
const CHANG = "22222222-2222-2222-2222-222222222222";
const GRACE = "33333333-3333-3333-3333-333333333333";

/** Anand is in Stockholm. colleagues lists the colleagues, each with a city (or none). */
function reader(colleagues: Array<{ id: string; name: string; city?: string }>): IGraphReader {
  return {
    getJson: async (path: string) => {
      if (path.indexOf("/me/people") === 0) {
        return {
          value: colleagues.map((person) => ({
            id: person.id,
            displayName: person.name,
            userPrincipalName: `${person.name.toLowerCase()}@example.com`,
            scoredEmailAddresses: [{ address: `${person.name.toLowerCase()}@example.com`, relevanceScore: 5 }]
          }))
        };
      }
      return { id: ME, displayName: "Anand Vijayaragavan", mail: "anand@example.com", userPrincipalName: "anand@example.com", city: "Stockholm", country: "Sweden" };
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
          const match = colleagues.filter((person) => item.url.indexOf(person.id) >= 0)[0];
          if (!match) {
            return { id: item.id, status: 200, body: { id: ME, displayName: "Anand Vijayaragavan", mail: "anand@example.com", city: "Stockholm", country: "Sweden" } };
          }
          return {
            id: item.id,
            status: 200,
            body: {
              id: match.id,
              displayName: match.name,
              mail: `${match.name.toLowerCase()}@example.com`,
              city: match.city || null,
              country: match.city ? "Sweden" : null
            }
          };
        })
      };
    }
  };
}

async function flush(): Promise<void> {
  for (let index = 0; index < 15; index += 1) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

interface IMounted {
  host: HTMLDivElement;
  root: Root;
}

async function mount(theme: ThemeName, colleagues: Array<{ id: string; name: string; city?: string }>): Promise<IMounted> {
  const graph = reader(colleagues);
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <PeopleNetwork
        peopleCount={15}
        initialTheme={theme}
        load={(count) => loadNetwork(graph, count)}
        loadPhotos={(people) => loadPhotoBlobs(graph, people)}
      />
    );
  });
  await flush();
  return { host, root };
}

function unmount(mounted: IMounted): void {
  act(() => {
    mounted.root.unmount();
  });
  mounted.host.remove();
}

function parseTranslate(value: string | undefined): { x: number; y: number; k: number } {
  const match = /translate\(([-\d.e]+),\s*([-\d.e]+)\)/.exec(value || "");
  const scale = /scale\(([-\d.e]+)\)/.exec(value || "");
  return {
    x: match ? Number(match[1]) : 0,
    y: match ? Number(match[2]) : 0,
    k: scale ? Number(scale[1]) : 1
  };
}

/** Marker center in screen pixels of the map svg (the flat map zooms its root group). */
function screenOf(node: Element): { x: number; y: number } {
  const own = parseTranslate(node.getAttribute("transform") || undefined);
  const svg = (node as SVGElement).ownerSVGElement as SVGSVGElement;
  const root = svg.querySelector("g.root");
  const outer = parseTranslate(root ? root.getAttribute("transform") || undefined : undefined);
  return { x: outer.x + own.x * outer.k, y: outer.y + own.y * outer.k };
}

function gap(a: Element, b: Element): number {
  const p = screenOf(a);
  const q = screenOf(b);
  return Math.hypot(p.x - q.x, p.y - q.y);
}

/** Clicks Zoom in until the map is at person level, where each colleague is its own marker. */
async function zoomToPeople(host: HTMLElement): Promise<void> {
  const button = host.querySelector('button[aria-label="Zoom in"]') as HTMLButtonElement;
  for (let step = 0; step < 8; step += 1) {
    if (host.querySelector("svg.pn-map g.cluster[data-pn-pin]")) {
      return;
    }
    act(() => {
      button.click();
    });
    await flush();
  }
}

function pin(host: HTMLElement, id: string): SVGGElement {
  const node = host.querySelector(`svg.pn-map g[data-pn-pin="${id}"]`) as SVGGElement | undefined;
  expect(node).toBeTruthy();
  return node as SVGGElement;
}

function click(node: Element): void {
  act(() => {
    node.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  });
}

function cardHeading(host: HTMLElement): string {
  const card = host.querySelector("[data-pn-card]");
  const heading = card ? card.querySelector("h3") : undefined;
  return heading ? heading.textContent || "" : "";
}

const THEMES: ThemeName[] = ["midnight", "globe"];

describe("markers that share a place", () => {
  it("spreads two markers side by side and three or more on a ring, with the You marker first", () => {
    const pair = spreadSamePlace([{ x: 0, y: 0, count: 1, you: true }, { x: 0, y: 0, count: 1 }]);
    expect(pair[0].x).toBeLessThan(pair[1].x);
    expect(pair[1].x - pair[0].x).toBeGreaterThanOrEqual(44);
    const three = spreadSamePlace([{ x: 0, y: 0, count: 1 }, { x: 0, y: 0, count: 1 }, { x: 0, y: 0, count: 1, you: true }]);
    for (let a = 0; a < 3; a += 1) {
      for (let b = a + 1; b < 3; b += 1) {
        expect(Math.hypot(three[a].x - three[b].x, three[a].y - three[b].y)).toBeGreaterThanOrEqual(44);
      }
    }
    expect(spreadSamePlace([{ x: 0, y: 0, count: 1 }])).toEqual([{ x: 0, y: 0 }]);
  });

  THEMES.forEach((theme) => {
    it(`${theme}: the user and a colleague in the same city are both clickable and each opens the right card`, async () => {
      const mounted = await mount(theme, [{ id: CHANG, name: "Chang", city: "Stockholm" }]);
      await zoomToPeople(mounted.host);
      try {
        const you = pin(mounted.host, ME);
        const chang = pin(mounted.host, CHANG);
        expect(gap(you, chang)).toBeGreaterThanOrEqual(44);
        // The You marker comes first in the DOM? Either way each is its own group with its own handlers.
        click(you);
        expect(cardHeading(mounted.host)).toBe("You");
        // The leader line needs a measured card rectangle, which jsdom does not lay out. Checked in the browser preview.
        click(chang);
        expect(cardHeading(mounted.host)).toBe("Chang");
      } finally {
        unmount(mounted);
      }
    });

    it(`${theme}: two colleagues in the same city are both clickable and each opens the right card`, async () => {
      const mounted = await mount(theme, [
        { id: CHANG, name: "Chang", city: "Stockholm" },
        { id: GRACE, name: "Grace", city: "Stockholm" }
      ]);
      await zoomToPeople(mounted.host);
      try {
        const nodes = [ME, CHANG, GRACE].map((id) => pin(mounted.host, id));
        for (let a = 0; a < 3; a += 1) {
          for (let b = a + 1; b < 3; b += 1) {
            expect(gap(nodes[a], nodes[b])).toBeGreaterThanOrEqual(44);
          }
        }
        click(pin(mounted.host, CHANG));
        expect(cardHeading(mounted.host)).toBe("Chang");
        click(pin(mounted.host, GRACE));
        expect(cardHeading(mounted.host)).toBe("Grace");
      } finally {
        unmount(mounted);
      }
    });
  });
});
