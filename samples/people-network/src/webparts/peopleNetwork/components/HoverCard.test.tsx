import * as React from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { buildSampleNetwork } from "../data/fixture";
import { HoverCard } from "./HoverCard";
import { type IProfileExtras } from "../logic/profile";

const SKILLS = ["SPFx", "TypeScript", "React.js", "JavaScript", "SharePoint"];

function render(skills: string[] | undefined, pinned: boolean, skillQuery?: string): string {
  const person = buildSampleNetwork().colleagues[0];
  return renderToStaticMarkup(
    <HoverCard person={person} when={new Date("2026-12-04T10:00:00Z")} skills={skills} pinned={pinned} skillQuery={skillQuery} />
  );
}

describe("hover card skills", () => {
  it("shows a few chips and a Show all button on hover", () => {
    const html = render(SKILLS, false);
    expect(html).toContain("SPFx");
    expect(html).toContain("TypeScript");
    expect(html).toContain("React.js");
    expect(html).not.toContain("JavaScript");
    expect(html).not.toContain("+2");
    expect(html).toContain("Show all (5)");
    expect(html).toContain("type=\"button\"");
    expect(html).toContain("Show all 5 skills for Maya Ellison");
  });

  it("hides Show all when there are only a few skills", () => {
    const html = render(["SPFx", "TypeScript", "React.js"], false);
    expect(html).toContain("React.js");
    expect(html).not.toContain("Show all");
    expect(html).not.toContain("skill-show-all");
    expect(html).not.toContain("+2");
  });

  it("shows the full set and no Show all when pinned", () => {
    const html = render(SKILLS, true);
    SKILLS.forEach((skill) => expect(html).toContain(skill));
    expect(html).not.toContain("Show all");
    expect(html).not.toContain("+2");
  });

  it("adds nothing when there are no skills", () => {
    [render(undefined, false), render([], true)].forEach((html) => {
      expect(html).not.toContain("skills-block");
      expect(html).not.toContain("Skills");
      expect(html).not.toContain("No skills");
      expect(html).not.toContain("Show all");
    });
  });

  it("highlights chips that match the skill filter", () => {
    const html = render(SKILLS, true, "script");
    expect(html).toContain("skill-match");
    expect(html).toContain("TypeScript");
    expect(html).toContain("JavaScript");
  });

  it("pins the card when Show all is clicked", () => {
    const person = buildSampleNetwork().colleagues[0];
    const onShowAll = jest.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    try {
      act(() => {
        root.render(
          <HoverCard
            person={person}
            when={new Date("2026-12-04T10:00:00Z")}
            skills={SKILLS}
            pinned={false}
            onShowAll={onShowAll}
          />
        );
      });
      const button = host.querySelector("button.skill-show-all") as HTMLButtonElement;
      expect(button).toBeTruthy();
      expect(button.getAttribute("type")).toBe("button");
      expect(button.getAttribute("aria-label")).toBe("Show all 5 skills for Maya Ellison");
      act(() => {
        button.click();
      });
      expect(onShowAll).toHaveBeenCalledTimes(1);
    } finally {
      act(() => {
        root.unmount();
      });
      host.remove();
    }
  });
});

const SAMPLE_PROFILE: IProfileExtras = {
  websites: [
    { label: "Portfolio", href: "https://maya.example/work" },
    { label: "Evil", href: ["javascript", "alert(1)"].join(":") }
  ],
  languages: ["English", "Swedish"],
  projects: { shown: ["Atlas", "Beacon", "Cedar", "Drift", "Ember"], more: 2 },
  aboutMe: "Designs inclusive product systems in London.",
  managerName: "Elena Ruiz"
};

describe("hover card profile fields", () => {
  it("shows job title and department under the name on hover, without the company", () => {
    const html = render(undefined, false);
    expect(html).toContain("Product designer");
    expect(html).toContain("Design");
    expect(html).not.toContain("Northwind");
    expect(html).not.toContain("Websites");
    expect(html).not.toContain("About me");
    expect(html).not.toContain("Manager");
  });

  it("joins title, department, and company on the pinned card", () => {
    const html = render(undefined, true);
    expect(html).toContain("Product designer · Design · Northwind");
  });

  it("hides extra profile sections when they are empty or the card is not pinned", () => {
    const empty: IProfileExtras = {
      websites: [],
      languages: [],
      projects: { shown: [], more: 0 },
      aboutMe: "",
      managerName: ""
    };
    const person = buildSampleNetwork().colleagues[0];
    const when = new Date("2026-12-04T10:00:00Z");
    const pinnedEmpty = renderToStaticMarkup(<HoverCard person={person} when={when} pinned={true} profile={empty} />);
    expect(pinnedEmpty).not.toContain("Websites");
    expect(pinnedEmpty).not.toContain("Languages");
    expect(pinnedEmpty).not.toContain("Projects");
    expect(pinnedEmpty).not.toContain("About me");
    expect(pinnedEmpty).not.toContain("Manager");
    const hoverWithProfile = renderToStaticMarkup(<HoverCard person={person} when={when} pinned={false} profile={SAMPLE_PROFILE} />);
    expect(hoverWithProfile).not.toContain("Websites");
    expect(hoverWithProfile).not.toContain("Elena Ruiz");
  });

  it("renders https website links, project leftovers, plain about me, and the manager name when pinned", () => {
    const person = buildSampleNetwork().colleagues[0];
    const html = renderToStaticMarkup(
      <HoverCard person={person} when={new Date("2026-12-04T10:00:00Z")} pinned={true} profile={SAMPLE_PROFILE} />
    );
    expect(html).toContain("Websites");
    expect(html).toContain('href="https://maya.example/work"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("Portfolio");
    expect(html).not.toContain(["javascript", ":"].join(""));
    expect(html).not.toContain("Evil");
    expect(html).toContain("English");
    expect(html).toContain("Swedish");
    expect(html).toContain("Atlas");
    expect(html).toContain("+2 more");
    expect(html).toContain("About me");
    expect(html).toContain("Designs inclusive product systems in London.");
    expect(html).not.toContain("<p>");
    expect(html).toContain("Manager");
    expect(html).toContain("Elena Ruiz");
  });
});

describe("hover card scrolling", () => {
  it("is keyboard-focusable and keeps the header outside the scrolling body", () => {
    const person = buildSampleNetwork().colleagues[0];
    const html = renderToStaticMarkup(
      <HoverCard person={person} when={new Date("2026-12-04T10:00:00Z")} skills={SKILLS} pinned />
    );
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('data-pn-card="true"');
    expect(html).toContain("hover-card-body");
    expect(html.indexOf('class="top"')).toBeLessThan(html.indexOf("hover-card-body"));
    expect(html.indexOf("hover-card-body")).toBeLessThan(html.indexOf("clock-block"));
    expect(html.indexOf("clock-block")).toBeGreaterThan(html.indexOf("/div>", html.indexOf('class="top"')));
  });

  it("does not let the header overlap the first body row", () => {
    const person = buildSampleNetwork().colleagues[0];
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    try {
      act(() => {
        root.render(
          <HoverCard person={person} when={new Date("2026-12-04T10:00:00Z")} skills={SKILLS} pinned maxHeight={240} />
        );
      });
      const header = host.querySelector(".hover-card > .top") as HTMLElement;
      const body = host.querySelector(".hover-card-body") as HTMLElement;
      const clock = host.querySelector(".clock-block") as HTMLElement;
      expect(header).toBeTruthy();
      expect(body).toBeTruthy();
      expect(clock).toBeTruthy();
      expect(header.contains(body)).toBe(false);
      expect(body.contains(header)).toBe(false);
      expect(header.nextElementSibling).toBe(body);
      expect(body.contains(clock)).toBe(true);
      expect(body.contains(header)).toBe(false);
    } finally {
      act(() => {
        root.unmount();
      });
      host.remove();
    }
  });

  it("keeps a wheel gesture on the card body from reaching a zoom handler, without preventing default", () => {
    const person = buildSampleNetwork().colleagues[0];
    const host = document.createElement("div");
    document.body.appendChild(host);
    const zoomHandler = jest.fn();
    host.addEventListener("wheel", zoomHandler);
    const root: Root = createRoot(host);
    try {
      act(() => {
        root.render(
          <HoverCard person={person} when={new Date("2026-12-04T10:00:00Z")} skills={SKILLS} pinned maxHeight={240} />
        );
      });
      const body = host.querySelector(".hover-card-body") as HTMLElement;
      expect(body).toBeTruthy();
      const event = new WheelEvent("wheel", { bubbles: true, deltaY: 80, cancelable: true });
      body.dispatchEvent(event);
      expect(zoomHandler).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(false);
    } finally {
      act(() => {
        root.unmount();
      });
      host.remove();
    }
  });

  it("shows a Close button on the pinned card that calls onClose, and keeps Escape working", () => {
    const person = buildSampleNetwork().colleagues[0];
    const host = document.createElement("div");
    document.body.appendChild(host);
    const onClose = jest.fn();
    const root: Root = createRoot(host);
    try {
      act(() => {
        root.render(
          <HoverCard person={person} when={new Date("2026-12-04T10:00:00Z")} skills={SKILLS} pinned onClose={onClose} />
        );
      });
      const button = host.querySelector('button[aria-label="Close"]') as HTMLButtonElement;
      expect(button).toBeTruthy();
      expect(button.getAttribute("type")).toBe("button");
      expect(button.className).toContain("hover-card-close");
      button.focus();
      expect(document.activeElement).toBe(button);
      act(() => {
        button.click();
      });
      expect(onClose).toHaveBeenCalledTimes(1);
      const card = host.querySelector("[data-pn-card]") as HTMLElement;
      act(() => {
        card.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      });
      expect(onClose).toHaveBeenCalledTimes(2);
    } finally {
      act(() => {
        root.unmount();
      });
      host.remove();
    }
  });

  it("shows a Close button on a pinned compact card, before profile extras load", () => {
    const person = buildSampleNetwork().colleagues[0];
    const html = renderToStaticMarkup(
      <HoverCard person={person} when={new Date("2026-12-04T10:00:00Z")} skills={SKILLS} pinned onClose={() => undefined} />
    );
    expect(html).toContain("hover-card-close");
    expect(html).toContain("aria-label=\"Close\"");
    expect(html).not.toContain("Websites");
    expect(html).not.toContain("Languages");
    expect(html).not.toContain("Show all");
  });

  it("shows a Close button on the compact card that still has Show all", () => {
    const person = buildSampleNetwork().colleagues[0];
    const html = renderToStaticMarkup(
      <HoverCard person={person} when={new Date("2026-12-04T10:00:00Z")} skills={SKILLS} pinned={false} onClose={() => undefined} />
    );
    expect(html).toContain("hover-card-close");
    expect(html).toContain("aria-label=\"Close\"");
    expect(html).toContain("Show all (5)");
  });

  it("hides the Close button when onClose is not provided", () => {
    const html = render(SKILLS, false);
    expect(html).not.toContain("hover-card-close");
    expect(html).not.toContain("aria-label=\"Close\"");
    const pinned = render(SKILLS, true);
    expect(pinned).not.toContain("hover-card-close");
  });
});

describe("You card header", () => {
  function renderYou(title: string, pinned: boolean): string {
    const sample = buildSampleNetwork();
    const you = sample.you;
    if (!you) {
      throw new Error("sample has no You");
    }
    return renderToStaticMarkup(
      <HoverCard person={{ ...you, title }} when={new Date("2026-12-18T05:00:00Z")} pinned={pinned} onClose={() => undefined} />
    );
  }

  it("does not repeat You as a subtitle when the title is You", () => {
    const pinned = renderYou("You", true);
    const hover = renderYou("You", false);
    [pinned, hover].forEach((html) => {
      expect(html).toContain("<h3>You</h3>");
      expect(html).not.toContain('class="role"');
      expect((html.match(/>You</g) || []).length).toBe(1);
    });
  });

  it("still shows a real job title on the You card", () => {
    const html = renderYou("Specialist", true);
    expect(html).toContain("Specialist");
  });
});
