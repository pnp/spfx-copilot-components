import * as React from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { buildSampleNetwork } from "../data/fixture";
import { networkCountLabel, PeopleNetwork } from "./PeopleNetwork";


const MAYA_SKILLS = ["Interaction design", "Design systems", "User research", "Prototyping", "Figma"];

async function flush(): Promise<void> {
  for (let index = 0; index < 12; index += 1) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

function pointer(target: Element, type: string): void {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 300, clientY: 300 });
  target.dispatchEvent(event);
}

describe("People Network 1.0.0.10 QA fixes", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
  });

  async function renderHoverCard(): Promise<void> {
    await act(async () => {
      root.render(
        <PeopleNetwork
          peopleCount={15}
          initialTheme="midnight"
          load={() => Promise.resolve(buildSampleNetwork())}
          loadSkills={async (people, onPerson) => {
            people.forEach((person) => {
              if (person.id === "maya-ellison") {
                onPerson(person.id, MAYA_SKILLS);
              }
            });
            return {};
          }}
          demo={{ city: "London", hoverId: "maya-ellison", hoverPinned: false, hoverX: 280, hoverY: 120 }}
        />
      );
    });
    await flush();
  }

  it("keeps the card open and expands every skill when Show all is clicked on the card", async () => {
    await renderHoverCard();
    const button = host.querySelector("button.skill-show-all") as HTMLButtonElement | null;
    expect(button).toBeTruthy();
    expect(button && button.textContent).toBe("Show all (5)");
    const card = host.querySelector("[data-pn-card]") as HTMLElement;
    expect(card.getAttribute("data-pinned")).toBe("false");

    // Full pointer sequence, as on a SharePoint page. Show all removes itself when the card pins.
    await act(async () => {
      pointer(button as HTMLButtonElement, "pointerdown");
      pointer(button as HTMLButtonElement, "mousedown");
      pointer(button as HTMLButtonElement, "pointerup");
      pointer(button as HTMLButtonElement, "mouseup");
      (button as HTMLButtonElement).click();
    });
    await flush();

    const after = host.querySelector("[data-pn-card]") as HTMLElement | null;
    expect(after).toBeTruthy();
    expect(after && after.getAttribute("data-pinned")).toBe("true");
    expect(host.querySelector("button.skill-show-all")).toBeNull();
    const chips = Array.from(host.querySelectorAll(".skills-block .skill-chip")).map((chip) => chip.textContent);
    MAYA_SKILLS.forEach((skill) => expect(chips).toContain(skill));
  });

  it("does not close a pinned card when the pointer is released over the map after a card control went away", async () => {
    await renderHoverCard();
    const button = host.querySelector("button.skill-show-all") as HTMLButtonElement;
    await act(async () => {
      button.click();
    });
    await flush();
    expect((host.querySelector("[data-pn-card]") as HTMLElement).getAttribute("data-pinned")).toBe("true");
    // Simulate the release being retargeted to empty map after the button left the DOM,
    // while the composed path still records the card.
    const svg = host.querySelector("svg.pn-map") as SVGSVGElement;
    const land = document.createElementNS("http://www.w3.org/2000/svg", "path");
    land.setAttribute("class", "land");
    svg.appendChild(land);
    const card = host.querySelector("[data-pn-card]") as HTMLElement;
    const down = new Event("pointerdown", { bubbles: true }) as PointerEvent;
    Object.defineProperty(down, "pointerId", { value: 1 });
    const up = new Event("pointerup", { bubbles: true }) as PointerEvent;
    Object.defineProperty(up, "pointerId", { value: 1 });
    Object.defineProperty(up, "composedPath", { value: () => [land, card, svg] });
    await act(async () => {
      svg.dispatchEvent(down);
      svg.dispatchEvent(up);
    });
    await flush();
    expect(host.querySelector("[data-pn-card]")).toBeTruthy();
  });

  it("uses singular words for one colleague and one city", () => {
    expect(networkCountLabel(1, 1, 0)).toBe("1 colleague across 1 city");
    expect(networkCountLabel(2, 1, 0)).toBe("2 colleagues across 1 city");
    expect(networkCountLabel(4, 4, 0)).toBe("4 colleagues across 4 cities");
    expect(networkCountLabel(3, 2, 1)).toBe("3 colleagues across 2 cities. 1 location unknown");
  });
});
