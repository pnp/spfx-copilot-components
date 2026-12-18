import { type IBetaGraphReader } from "../model";

/** Chips shown on a hover card that is not pinned. */
export const COMPACT_SKILL_COUNT = 3;

/** Parallel skills reads. Each person is one beta request. */
const SKILL_READ_CONCURRENCY = 5;

export interface ISkillPerson {
  id: string;
  self: boolean;
}

export interface ISkillChips {
  shown: string[];
  /** Skills left out of the compact view. Zero when everything is shown. */
  more: number;
}

/**
 * Reads skill names from a beta People Skills list response:
 * { value: [{ displayName: "..." }, ...] }. Anything else gives an empty list.
 * Names are trimmed and de-duplicated without regard to case. Nothing is invented.
 */
export function parseSkillsResponse(body: unknown): string[] {
  if (!body || typeof body !== "object") {
    return [];
  }
  const value = (body as { value?: unknown }).value;
  if (!Array.isArray(value)) {
    return [];
  }
  const seen: { [key: string]: boolean } = {};
  const names: string[] = [];
  value.forEach((item: unknown) => {
    if (!item || typeof item !== "object") {
      return;
    }
    const raw = (item as { displayName?: unknown }).displayName;
    if (typeof raw !== "string") {
      return;
    }
    const name = raw.trim();
    const key = name.toLowerCase();
    if (!name || seen[key]) {
      return;
    }
    seen[key] = true;
    names.push(name);
  });
  return names;
}

export function skillsPath(person: ISkillPerson): string {
  return person.self
    ? "/me/profile/skills"
    : `/users/${encodeURIComponent(person.id)}/profile/skills`;
}

/**
 * Compact view for hover: a few chips and a leftover count for the Show all button.
 * The pinned view shows the full set.
 */
export function skillChips(skills: string[] | undefined, pinned: boolean): ISkillChips {
  const list = skills || [];
  if (pinned || list.length <= COMPACT_SKILL_COUNT) {
    return { shown: list.slice(), more: 0 };
  }
  return { shown: list.slice(0, COMPACT_SKILL_COUNT), more: list.length - COMPACT_SKILL_COUNT };
}

/** Longest skill filter the input will keep. Extra characters are dropped. */
export const MAX_SKILL_FILTER_LENGTH = 80;

/**
 * Turns a typed skill filter into plain text: trim, drop control characters,
 * cap the length. The result is never treated as HTML or as a regular expression.
 */
export function normalizeSkillQuery(raw: string | undefined): string {
  if (!raw) {
    return "";
  }
  let text = "";
  for (let index = 0; index < raw.length; index += 1) {
    const code = raw.charCodeAt(index);
    if (code < 32 || code === 127) {
      continue;
    }
    text += raw.charAt(index);
  }
  text = text.trim();
  if (text.length > MAX_SKILL_FILTER_LENGTH) {
    text = text.slice(0, MAX_SKILL_FILTER_LENGTH);
  }
  return text;
}

/** Case-insensitive substring match on a skill display name. Query is plain text. */
export function skillMatchesQuery(skill: string, query: string): boolean {
  const needle = normalizeSkillQuery(query).toLowerCase();
  if (!needle) {
    return false;
  }
  return skill.toLowerCase().indexOf(needle) >= 0;
}

/**
 * Empty or missing query shows everyone. A person with no known skills
 * (missing, empty, or a failed fetch) does not match a typed query.
 */
export function personMatchesSkillFilter(skills: string[] | undefined, query: string): boolean {
  if (!normalizeSkillQuery(query)) {
    return true;
  }
  const list = skills || [];
  for (let index = 0; index < list.length; index += 1) {
    if (skillMatchesQuery(list[index], query)) {
      return true;
    }
  }
  return false;
}

export function filterColleaguesBySkill<T extends { id: string }>(
  people: T[],
  skillsById: { [id: string]: string[] },
  query: string
): T[] {
  return people.filter((person) => personMatchesSkillFilter(skillsById[person.id], query));
}

/**
 * Reads skills for each person with one beta call per person.
 * A 403, 404, throttle, or empty answer leaves that person out of the result.
 * It never throws, and it never touches the person list.
 */
export async function loadSkills(
  reader: IBetaGraphReader,
  people: ISkillPerson[],
  onPerson?: (id: string, skills: string[]) => void
): Promise<{ [id: string]: string[] }> {
  const result: { [id: string]: string[] } = {};
  let next = 0;
  let failed = false;
  const worker = async (): Promise<void> => {
    while (next < people.length) {
      const person = people[next];
      next += 1;
      try {
        const skills = parseSkillsResponse(await reader.getJson(skillsPath(person)));
        if (skills.length > 0) {
          result[person.id] = skills;
          if (onPerson) {
            onPerson(person.id, skills);
          }
        }
      } catch {
        // Missing skills are not an error. The person stays on the map with no known skills.
        failed = true;
      }
    }
  };
  const workers: Array<Promise<void>> = [];
  const count = Math.min(SKILL_READ_CONCURRENCY, people.length);
  for (let index = 0; index < count; index += 1) {
    workers.push(worker());
  }
  await Promise.all(workers);
  if (failed) {
    console.warn("People Network could not read some People Skills. Those people have no known skills for the filter.");
  }
  return result;
}
