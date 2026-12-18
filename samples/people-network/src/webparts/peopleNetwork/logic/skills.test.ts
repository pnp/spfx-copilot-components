import { COMPACT_SKILL_COUNT, filterColleaguesBySkill, loadSkills, normalizeSkillQuery, parseSkillsResponse, personMatchesSkillFilter, skillChips, skillMatchesQuery, skillsPath } from "./skills";
import { loadNetwork } from "./loadNetwork";
import { type IBetaGraphReader, type IGraphReader } from "../model";

describe("skills response parsing", () => {
  it("reads displayName from a beta skills list", () => {
    const body = {
      "@odata.context": "https://graph.microsoft.com/beta/$metadata#users('x')/profile/skills",
      value: [
        { id: "1", displayName: "TypeScript", proficiency: "advancedProfessional", categories: ["Programming"] },
        { id: "2", displayName: "  React.js  " },
        { id: "3", displayName: "typescript" },
        { id: "4", displayName: "" },
        { id: "5" },
        { id: "6", displayName: 42 },
        null,
        "SharePoint"
      ]
    };
    expect(parseSkillsResponse(body)).toEqual(["TypeScript", "React.js"]);
  });

  it("gives an empty list for empty or odd bodies", () => {
    expect(parseSkillsResponse({ value: [] })).toEqual([]);
    expect(parseSkillsResponse({})).toEqual([]);
    expect(parseSkillsResponse(undefined)).toEqual([]);
    expect(parseSkillsResponse(null)).toEqual([]);
    expect(parseSkillsResponse("nope")).toEqual([]);
    expect(parseSkillsResponse({ value: "x" })).toEqual([]);
  });

  it("uses /me for the signed-in user and /users/{id} for everyone else", () => {
    expect(skillsPath({ id: "abc", self: true })).toBe("/me/profile/skills");
    expect(skillsPath({ id: "a b/c", self: false })).toBe("/users/a%20b%2Fc/profile/skills");
  });
});

describe("compact and pinned skill display", () => {
  const six = ["SPFx", "TypeScript", "React.js", "JavaScript", "SharePoint", "Full-Stack Development"];

  it("shows a few chips and a leftover count on hover", () => {
    const chips = skillChips(six, false);
    expect(COMPACT_SKILL_COUNT).toBeGreaterThanOrEqual(2);
    expect(COMPACT_SKILL_COUNT).toBeLessThanOrEqual(4);
    expect(chips.shown).toEqual(six.slice(0, COMPACT_SKILL_COUNT));
    expect(chips.more).toBe(six.length - COMPACT_SKILL_COUNT);
  });

  it("shows the full set when pinned", () => {
    const chips = skillChips(six, true);
    expect(chips.shown).toEqual(six);
    expect(chips.more).toBe(0);
  });

  it("shows everything with no leftover count when the list is short", () => {
    expect(skillChips(["A", "B"], false)).toEqual({ shown: ["A", "B"], more: 0 });
  });

  it("shows nothing for no skills", () => {
    expect(skillChips(undefined, false)).toEqual({ shown: [], more: 0 });
    expect(skillChips([], true)).toEqual({ shown: [], more: 0 });
  });
});

describe("skills load", () => {
  it("collects skills and reports each person as it arrives", async () => {
    const seen: string[] = [];
    const paths: string[] = [];
    const reader: IBetaGraphReader = {
      getJson: async (path) => {
        paths.push(path);
        return { value: [{ displayName: path.indexOf("/me/") === 0 ? "Product Planning" : "Video Editing" }] };
      }
    };
    const result = await loadSkills(reader, [
      { id: "me-id", self: true },
      { id: "chang", self: false }
    ], (id) => seen.push(id));
    expect(result).toEqual({ "me-id": ["Product Planning"], chang: ["Video Editing"] });
    expect(seen.sort()).toEqual(["chang", "me-id"]);
    expect(paths.sort()).toEqual(["/me/profile/skills", "/users/chang/profile/skills"]);
  });

  it("omits people whose skills call fails or is empty, and never throws", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const reader: IBetaGraphReader = {
      getJson: async (path) => {
        if (path.indexOf("forbidden") >= 0) {
          throw new Error("403 Forbidden");
        }
        if (path.indexOf("missing") >= 0) {
          throw new Error("404 Not Found");
        }
        if (path.indexOf("empty") >= 0) {
          return { value: [] };
        }
        return { value: [{ displayName: "TypeScript" }] };
      }
    };
    const result = await loadSkills(reader, [
      { id: "forbidden", self: false },
      { id: "missing", self: false },
      { id: "empty", self: false },
      { id: "ok", self: false }
    ]);
    expect(result).toEqual({ ok: ["TypeScript"] });
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("keeps every person on the map when every skills call fails", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const graph: IGraphReader = {
      getJson: async (path) => {
        if (path.indexOf("/me/people") === 0) {
          return {
            value: [
              { id: "11111111-1111-1111-1111-111111111111", displayName: "Grace Hopper", jobTitle: "Engineer", userPrincipalName: "grace@example.com", scoredEmailAddresses: [{ address: "grace@example.com", relevanceScore: 0.5 }] },
              { id: "22222222-2222-2222-2222-222222222222", displayName: "Chang Li", jobTitle: "Editor", userPrincipalName: "chang@example.com", scoredEmailAddresses: [{ address: "chang@example.com", relevanceScore: 0.4 }] }
            ]
          };
        }
        return { id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", displayName: "Alex Rivera", mail: "alex@example.com", city: "Stockholm", country: "Sweden" };
      },
      postJson: async (_path, body) => {
        const requests = (body as { requests: Array<{ id: string }> }).requests;
        return { responses: requests.map((item) => ({ id: item.id, status: 200, body: { value: [] } })) };
      }
    };
    const network = await loadNetwork(graph, 15);
    const failing: IBetaGraphReader = { getJson: () => Promise.reject(new Error("403 Forbidden")) };
    const people = network.colleagues.map((person) => ({ id: person.id, self: person.self }));
    const result = await loadSkills(failing, people);
    expect(result).toEqual({});
    expect(network.colleagues).toHaveLength(2);
    expect(network.colleagues.map((person) => person.name)).toEqual(["Grace Hopper", "Chang Li"]);
    expect(network.profileFailures).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("uses a reader with no batch method, so skills never join the v1.0 batch", async () => {
    const reader: IBetaGraphReader = { getJson: async () => ({ value: [{ displayName: "SPFx" }] }) };
    expect(Object.keys(reader)).toEqual(["getJson"]);
    const result = await loadSkills(reader, [{ id: "x", self: false }]);
    expect(result).toEqual({ x: ["SPFx"] });
  });
});

describe("skill filter matching", () => {
  const people = [
    { id: "maya", name: "Maya" },
    { id: "marcus", name: "Marcus" },
    { id: "failed", name: "Noor" }
  ];
  const skills: { [id: string]: string[] } = {
    maya: ["Interaction design", "Design systems"],
    marcus: ["TypeScript", "React.js"]
  };

  it("matches a skill display name without regard to case", () => {
    expect(skillMatchesQuery("TypeScript", "typescript")).toBe(true);
    expect(skillMatchesQuery("TypeScript", "SCRIPT")).toBe(true);
    expect(skillMatchesQuery("TypeScript", "  Type  ")).toBe(true);
    expect(personMatchesSkillFilter(["React.js"], "react")).toBe(true);
  });

  it("hides people who do not have a matching skill", () => {
    const visible = filterColleaguesBySkill(people, skills, "design");
    expect(visible.map((person) => person.id)).toEqual(["maya"]);
  });

  it("treats a failed or missing skills fetch as no known skills, without throwing", () => {
    expect(personMatchesSkillFilter(undefined, "TypeScript")).toBe(false);
    expect(personMatchesSkillFilter([], "TypeScript")).toBe(false);
    expect(filterColleaguesBySkill(people, skills, "TypeScript").map((person) => person.id)).toEqual(["marcus"]);
  });

  it("restores everyone when the query is cleared or only whitespace", () => {
    expect(filterColleaguesBySkill(people, skills, "").map((person) => person.id)).toEqual(["maya", "marcus", "failed"]);
    expect(filterColleaguesBySkill(people, skills, "   ").map((person) => person.id)).toEqual(["maya", "marcus", "failed"]);
    expect(personMatchesSkillFilter(undefined, "")).toBe(true);
  });

  it("treats the query as plain text, not HTML or a regular expression", () => {
    expect(normalizeSkillQuery("  <script>alert(1)</script>  ")).toBe("<script>alert(1)</script>");
    expect(normalizeSkillQuery("foo.*bar")).toBe("foo.*bar");
    expect(skillMatchesQuery("C++", "C++")).toBe(true);
    expect(skillMatchesQuery("React.js", "React.js")).toBe(true);
    expect(skillMatchesQuery("TypeScript", "Type.*")).toBe(false);
    expect(personMatchesSkillFilter(["<b>design</b>"], "<b>design</b>")).toBe(true);
    expect(personMatchesSkillFilter(["design"], "<b>design</b>")).toBe(false);
  });
});
