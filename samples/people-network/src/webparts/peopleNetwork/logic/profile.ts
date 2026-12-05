import { type IBetaGraphReader, type IGraphReader } from "../model";

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Project names shown on the pinned card before a leftover count. */
export const PROJECT_PREVIEW_COUNT = 5;

/** About me is also clamped to two lines in CSS. This cap keeps the stored text short. */
export const ABOUT_ME_MAX_CHARS = 220;

export interface IProfilePerson {
  id: string;
  self: boolean;
  email?: string;
}

export interface ISafeLink {
  label: string;
  href: string;
}

export interface IProjectChips {
  shown: string[];
  more: number;
}

export interface IProfileExtras {
  websites: ISafeLink[];
  languages: string[];
  projects: IProjectChips;
  aboutMe: string;
  managerName: string;
}

export function emptyProfileExtras(): IProfileExtras {
  return {
    websites: [],
    languages: [],
    projects: { shown: [], more: 0 },
    aboutMe: "",
    managerName: ""
  };
}

/**
 * Same key rule as the directory read: a GUID id is used as-is,
 * otherwise the email or the original id (often a UPN) is used.
 */
export function graphUserKey(person: IProfilePerson): string {
  if (GUID.test(person.id)) {
    return person.id;
  }
  return person.email || person.id;
}

export function profileCollectionPath(person: IProfilePerson, collection: string): string {
  return person.self
    ? `/me/profile/${collection}`
    : `/users/${encodeURIComponent(graphUserKey(person))}/profile/${collection}`;
}

export function managerPath(person: IProfilePerson): string {
  const select = encodeURIComponent("displayName");
  return person.self
    ? `/me/manager?$select=${select}`
    : `/users/${encodeURIComponent(graphUserKey(person))}/manager?$select=${select}`;
}

export function aboutMePath(person: IProfilePerson): string {
  const select = encodeURIComponent("aboutMe");
  return person.self
    ? `/me?$select=${select}`
    : `/users/${encodeURIComponent(graphUserKey(person))}?$select=${select}`;
}


/** Personal OneDrive / my-site hosts, not a user-entered website. */
export function isPersonalSharePointHost(hostname: string): boolean {
  return hostname.toLowerCase().endsWith("-my.sharepoint.com");
}

/**
 * Accepts only https URLs with no credentials. Rejects javascript, data, http,
 * protocol-relative URLs, and anything the URL parser will not read.
 */
export function safeHttpsUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") {
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return undefined;
  }
  if (trimmed.indexOf("https://") !== 0 && trimmed.indexOf("HTTPS://") !== 0) {
    return undefined;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") {
      return undefined;
    }
    if (url.username || url.password) {
      return undefined;
    }
    if (!url.hostname) {
      return undefined;
    }
    if (isPersonalSharePointHost(url.hostname)) {
      return undefined;
    }
    return url.href;
  } catch {
    return undefined;
  }
}

export function linkLabel(displayName: unknown, href: string): string {
  const name = typeof displayName === "string" ? displayName.trim() : "";
  if (name) {
    return name;
  }
  try {
    return new URL(href).hostname;
  } catch {
    return href;
  }
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function uniqueNames(names: string[]): string[] {
  const seen: { [key: string]: boolean } = {};
  const result: string[] = [];
  names.forEach((name) => {
    const key = name.toLowerCase();
    if (!name || seen[key]) {
      return;
    }
    seen[key] = true;
    result.push(name);
  });
  return result;
}

function uniqueLinks(links: ISafeLink[]): ISafeLink[] {
  const seen: { [key: string]: boolean } = {};
  const result: ISafeLink[] = [];
  links.forEach((link) => {
    const key = link.href.toLowerCase();
    if (seen[key]) {
      return;
    }
    seen[key] = true;
    result.push(link);
  });
  return result;
}

function values(body: unknown): unknown[] {
  if (!body || typeof body !== "object") {
    return [];
  }
  const value = (body as { value?: unknown }).value;
  return Array.isArray(value) ? value : [];
}

function readLink(item: unknown, labelFields: string[]): ISafeLink | undefined {
  if (!item || typeof item !== "object") {
    return undefined;
  }
  const record = item as { [name: string]: unknown };
  const href = safeHttpsUrl(record.webUrl)
    || (record.service && typeof record.service === "object"
      ? safeHttpsUrl((record.service as { webUrl?: unknown }).webUrl)
      : undefined);
  if (!href) {
    return undefined;
  }
  let label = "";
  for (let index = 0; index < labelFields.length; index += 1) {
    const field = record[labelFields[index]];
    label = text(field);
    if (label) {
      break;
    }
  }
  if (!label && record.service && typeof record.service === "object") {
    label = text((record.service as { name?: unknown }).name);
  }
  return { label: linkLabel(label, href), href };
}

/** Websites from beta /profile/websites. Description is ignored and never treated as HTML. */
export function parseWebsites(body: unknown): ISafeLink[] {
  const links: ISafeLink[] = [];
  values(body).forEach((item) => {
    const link = readLink(item, ["displayName"]);
    if (link) {
      links.push(link);
    }
  });
  return uniqueLinks(links);
}

/** Web accounts from beta /profile/webAccounts. Description is ignored. */
export function parseWebAccounts(body: unknown): ISafeLink[] {
  const links: ISafeLink[] = [];
  values(body).forEach((item) => {
    const link = readLink(item, ["displayName"]);
    if (link) {
      links.push(link);
    }
  });
  return uniqueLinks(links);
}

export function mergeProfileLinks(sites: ISafeLink[], accounts: ISafeLink[]): ISafeLink[] {
  return uniqueLinks(sites.concat(accounts));
}

export function parseLanguages(body: unknown): string[] {
  const names: string[] = [];
  values(body).forEach((item) => {
    if (!item || typeof item !== "object") {
      return;
    }
    const record = item as { displayName?: unknown; tag?: unknown };
    const name = text(record.displayName) || text(record.tag);
    if (name) {
      names.push(name);
    }
  });
  return uniqueNames(names);
}

export function parseProjectNames(body: unknown): string[] {
  const names: string[] = [];
  values(body).forEach((item) => {
    if (!item || typeof item !== "object") {
      return;
    }
    const name = text((item as { displayName?: unknown }).displayName);
    if (name) {
      names.push(name);
    }
  });
  return uniqueNames(names);
}

export function projectChips(names: string[]): IProjectChips {
  if (names.length <= PROJECT_PREVIEW_COUNT) {
    return { shown: names.slice(), more: 0 };
  }
  return { shown: names.slice(0, PROJECT_PREVIEW_COUNT), more: names.length - PROJECT_PREVIEW_COUNT };
}

/**
 * Turns HTML or leftover markup into plain text. Tags are dropped, not executed,
 * and no DOM parser is used.
 */
export function stripHtmlToPlainText(raw: string): string {
  let textValue = raw.replace(/<script[\s\S]*?<\/script>/gi, " ");
  textValue = textValue.replace(/<style[\s\S]*?<\/style>/gi, " ");
  textValue = textValue.replace(/<[^>]+>/g, " ");
  textValue = textValue.replace(/&nbsp;/gi, " ");
  textValue = textValue.replace(/&amp;/gi, "&");
  textValue = textValue.replace(/&lt;/gi, "<");
  textValue = textValue.replace(/&gt;/gi, ">");
  textValue = textValue.replace(/&quot;/gi, "\"");
  textValue = textValue.replace(/&#39;/gi, "'");
  textValue = textValue.replace(/&#x27;/gi, "'");
  textValue = textValue.replace(/\s+/g, " ").trim();
  return textValue;
}

export function truncateAboutMe(raw: string): string {
  const textValue = stripHtmlToPlainText(raw);
  if (textValue.length <= ABOUT_ME_MAX_CHARS) {
    return textValue;
  }
  const slice = textValue.slice(0, ABOUT_ME_MAX_CHARS);
  const lastSpace = slice.lastIndexOf(" ");
  const trimmed = lastSpace >= 80 ? slice.slice(0, lastSpace) : slice;
  return `${trimmed.replace(/[.,;: ]+$/, "")}…`;
}

export function parseNotes(body: unknown): string {
  const parts: string[] = [];
  values(body).forEach((item) => {
    if (!item || typeof item !== "object") {
      return;
    }
    const record = item as { detail?: unknown; displayName?: unknown; content?: unknown };
    const detail = record.detail && typeof record.detail === "object"
      ? (record.detail as { content?: unknown }).content
      : undefined;
    const content = text(detail) || text(record.content) || text(record.displayName);
    if (content) {
      parts.push(content);
    }
  });
  return truncateAboutMe(parts.join(" "));
}

export function parseAboutMe(body: unknown): string {
  if (!body || typeof body !== "object") {
    return "";
  }
  return truncateAboutMe(text((body as { aboutMe?: unknown }).aboutMe));
}

export function parseManagerName(body: unknown): string {
  if (!body || typeof body !== "object") {
    return "";
  }
  return text((body as { displayName?: unknown }).displayName);
}

/**
 * Reads the extra profile fields for a pinned card. Title and department are not
 * fetched here; they come from the earlier people or user read.
 * A 403, 404, or throttle hides that section, never throws, and logs one warning.
 */
export async function loadProfileExtras(
  v1: IGraphReader | undefined,
  beta: IBetaGraphReader | undefined,
  person: IProfilePerson
): Promise<IProfileExtras> {
  const result = emptyProfileExtras();
  let failed = false;
  const read = async (reader: { getJson: (path: string) => Promise<unknown> } | undefined, path: string): Promise<unknown> => {
    if (!reader) {
      return undefined;
    }
    try {
      return await reader.getJson(path);
    } catch {
      failed = true;
      return undefined;
    }
  };

  const [websitesBody, accountsBody, languagesBody, projectsBody, notesBody, managerBody] = await Promise.all([
    read(beta, profileCollectionPath(person, "websites")),
    read(beta, profileCollectionPath(person, "webAccounts")),
    read(beta, profileCollectionPath(person, "languages")),
    read(beta, profileCollectionPath(person, "projects")),
    read(beta, profileCollectionPath(person, "notes")),
    read(v1, managerPath(person))
  ]);
  result.websites = mergeProfileLinks(parseWebsites(websitesBody), parseWebAccounts(accountsBody));
  result.languages = parseLanguages(languagesBody);
  result.projects = projectChips(parseProjectNames(projectsBody));
  result.aboutMe = parseNotes(notesBody);
  if (!result.aboutMe) {
    result.aboutMe = parseAboutMe(await read(v1, aboutMePath(person)));
  }
  result.managerName = parseManagerName(managerBody);

  if (failed) {
    console.warn("People Network could not read some profile details. Missing sections are hidden.");
  }
  return result;
}
