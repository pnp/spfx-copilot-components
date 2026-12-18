import * as React from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { filterColleaguesBySkill } from "../logic/skills";
import { SkillFilter } from "./SkillFilter";

const PEOPLE = [
  { id: "maya", name: "Maya Ellison" },
  { id: "marcus", name: "Marcus Chen" },
  { id: "failed", name: "Noor Hale" }
];

const SKILLS: { [id: string]: string[] } = {
  maya: ["Interaction design", "Design systems"],
  marcus: ["TypeScript", "React.js"]
};

function Harness(): React.ReactElement {
  const [query, setQuery] = React.useState("");
  const visible = filterColleaguesBySkill(PEOPLE, SKILLS, query);
  return (
    <div>
      <SkillFilter value={query} onChange={setQuery} />
      {query.trim() && visible.length === 0
        ? <p className="skill-filter-empty">No colleagues with that skill</p>
        : null}
      <ul>
        {visible.map((person) => <li key={person.id}>{person.name}</li>)}
      </ul>
    </div>
  );
}


function typeQuery(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  if (setter && setter.set) {
    setter.set.call(input, value);
  } else {
    input.value = value;
  }
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("skill filter control", () => {
  it("renders a labeled search box and no clear button when empty", () => {
    const html = renderToStaticMarkup(<SkillFilter value="" onChange={() => undefined} />);
    expect(html).toContain("Filter by skill");
    expect(html).toContain("Search skills");
    expect(html).toContain("id=\"pn-skill-filter\"");
    expect(html).not.toContain("Clear skill filter");
  });

  it("shows a clear button when a query is present", () => {
    const html = renderToStaticMarkup(<SkillFilter value="TypeScript" onChange={() => undefined} />);
    expect(html).toContain("Clear skill filter");
    expect(html).toContain("TypeScript");
  });

  it("filters people, shows the empty state, and restores everyone after clear", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    try {
      act(() => {
        root.render(<Harness />);
      });
      expect(host.textContent).toContain("Maya Ellison");
      expect(host.textContent).toContain("Marcus Chen");
      expect(host.textContent).toContain("Noor Hale");

      const input = host.querySelector("#pn-skill-filter") as HTMLInputElement;
      act(() => {
        typeQuery(input, "typescript");
      });
      expect(host.textContent).toContain("Marcus Chen");
      expect(host.textContent).not.toContain("Maya Ellison");
      expect(host.textContent).not.toContain("Noor Hale");
      expect(host.textContent).not.toContain("No colleagues with that skill");

      act(() => {
        typeQuery(input, "zzzz");
      });
      expect(host.textContent).toContain("No colleagues with that skill");
      expect(host.textContent).not.toContain("Marcus Chen");

      const clear = host.querySelector("button.skill-filter-clear") as HTMLButtonElement;
      act(() => {
        clear.click();
      });
      expect(host.textContent).toContain("Maya Ellison");
      expect(host.textContent).toContain("Marcus Chen");
      expect(host.textContent).toContain("Noor Hale");
      expect(host.textContent).not.toContain("No colleagues with that skill");
    } finally {
      act(() => {
        root.unmount();
      });
      host.remove();
    }
  });
});
