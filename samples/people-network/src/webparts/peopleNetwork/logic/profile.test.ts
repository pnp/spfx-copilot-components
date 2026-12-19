import {
  ABOUT_ME_MAX_CHARS,
  aboutMePath,
  graphUserKey,
  loadProfileExtras,
  managerPath,
  mergeProfileLinks,
  parseAboutMe,
  parseLanguages,
  parseManagerName,
  parseNotes,
  parseProjectNames,
  parseWebAccounts,
  parseWebsites,
  profileCollectionPath,
  projectChips,
  PROJECT_PREVIEW_COUNT,
  isPersonalSharePointHost,
  safeHttpsUrl,
  stripHtmlToPlainText,
  truncateAboutMe
} from "./profile";
import { type IBetaGraphReader, type IGraphReader } from "../model";

describe("https URL sanitizer", () => {
  it("accepts a plain https URL", () => {
    expect(safeHttpsUrl("https://contoso.example/work")).toBe("https://contoso.example/work");
    expect(safeHttpsUrl("  HTTPS://Contoso.example/work  ")).toBe("https://contoso.example/work");
  });

  it("rejects http, javascript, data, protocol-relative, credentialed, and personal SharePoint URLs", () => {
    expect(safeHttpsUrl("http://contoso.example")).toBeUndefined();
    expect(safeHttpsUrl(["javascript", "alert(1)"].join(":"))).toBeUndefined();
    expect(safeHttpsUrl("data:text/html;base64,AAAA")).toBeUndefined();
    expect(safeHttpsUrl("//contoso.example")).toBeUndefined();
    expect(safeHttpsUrl("https://user:pass@contoso.example/path")).toBeUndefined();
    expect(safeHttpsUrl("https://user@contoso.example")).toBeUndefined();
    expect(safeHttpsUrl("ftp://contoso.example")).toBeUndefined();
    expect(safeHttpsUrl("https://contoso-my.sharepoint.com/personal/alex")).toBeUndefined();
    expect(safeHttpsUrl("https://CONTOSO-MY.SHAREPOINT.COM/personal/x")).toBeUndefined();
    expect(safeHttpsUrl("/relative")).toBeUndefined();
    expect(safeHttpsUrl("")).toBeUndefined();
    expect(safeHttpsUrl(undefined)).toBeUndefined();
    expect(safeHttpsUrl(42)).toBeUndefined();
  });

  it("drops personal OneDrive hosts from the websites list and keeps ordinary https sites", () => {
    expect(isPersonalSharePointHost("contoso-my.sharepoint.com")).toBe(true);
    expect(isPersonalSharePointHost("contoso.sharepoint.com")).toBe(false);
    const links = parseWebsites({
      value: [
        { displayName: "Portfolio", webUrl: "https://maya.example/work" },
        { displayName: "OneDrive", webUrl: "https://contoso-my.sharepoint.com/personal/maya" },
        { displayName: "Team site", webUrl: "https://contoso.sharepoint.com/sites/design" }
      ]
    });
    expect(links.map((link) => link.label)).toEqual(["Portfolio", "Team site"]);
  });
});

describe("profile field parsers", () => {
  it("reads website links by display name or hostname and ignores unsafe URLs", () => {
    const links = parseWebsites({
      value: [
        { displayName: "Portfolio", webUrl: "https://maya.example", description: "<b>nope</b>" },
        { webUrl: "https://notes.example/blog" },
        { displayName: "Bad", webUrl: ["javascript", "alert(1)"].join(":") },
        { displayName: "Http", webUrl: "http://insecure.example" },
        { displayName: "Creds", webUrl: "https://user:pass@evil.example" },
        null
      ]
    });
    expect(links).toEqual([
      { label: "Portfolio", href: "https://maya.example/" },
      { label: "notes.example", href: "https://notes.example/blog" }
    ]);
    expect(JSON.stringify(links)).not.toContain("<b>");
  });

  it("reads web accounts from webUrl or the service URL", () => {
    const links = parseWebAccounts({
      value: [
        { service: { name: "GitHub", webUrl: "https://github.com/maya" }, description: "<i>x</i>" },
        { displayName: "LinkedIn", webUrl: "https://www.linkedin.com/in/maya" }
      ]
    });
    expect(links[0]).toEqual({ label: "GitHub", href: "https://github.com/maya" });
    expect(links[1].label).toBe("LinkedIn");
    expect(mergeProfileLinks(links, links)).toHaveLength(2);
  });

  it("reads language and project names, and caps projects at 5 with a leftover count", () => {
    expect(parseLanguages({ value: [{ displayName: "English" }, { tag: "sv" }, { displayName: "English" }] })).toEqual(["English", "sv"]);
    const names = parseProjectNames({
      value: [
        { displayName: "One" }, { displayName: "Two" }, { displayName: "Three" },
        { displayName: "Four" }, { displayName: "Five" }, { displayName: "Six" }, { displayName: "Seven" }
      ]
    });
    expect(PROJECT_PREVIEW_COUNT).toBe(5);
    expect(projectChips(names)).toEqual({ shown: ["One", "Two", "Three", "Four", "Five"], more: 2 });
    expect(projectChips(["Only"])).toEqual({ shown: ["Only"], more: 0 });
  });

  it("strips about-me HTML to plain text and truncates it", () => {
    expect(stripHtmlToPlainText("<p>Hello <b>Maya</b> &amp; team</p>")).toBe("Hello Maya & team");
    expect(stripHtmlToPlainText("<script>alert(1)</script>Safe")).toBe("Safe");
    const long = `About me starts here. ${"word ".repeat(80)}the end.`;
    const trimmed = truncateAboutMe(`<p>${long}</p>`);
    expect(trimmed.length).toBeLessThanOrEqual(ABOUT_ME_MAX_CHARS + 1);
    expect(trimmed.endsWith("…")).toBe(true);
    expect(trimmed).not.toContain("<p>");
    expect(parseNotes({ value: [{ detail: { content: "<i>A designer in London.</i>" } }] })).toBe("A designer in London.");
    expect(parseAboutMe({ aboutMe: "<div>Works on design systems.</div>" })).toBe("Works on design systems.");
  });

  it("reads a manager display name only", () => {
    expect(parseManagerName({ displayName: "Elena Ruiz", id: "abc", jobTitle: "ignored" })).toBe("Elena Ruiz");
    expect(parseManagerName({})).toBe("");
    expect(parseManagerName(undefined)).toBe("");
  });

  it("uses /me for the signed-in user and a GUID or email fallback otherwise", () => {
    expect(graphUserKey({ id: "11111111-1111-1111-1111-111111111111", self: false })).toBe("11111111-1111-1111-1111-111111111111");
    expect(graphUserKey({ id: "not-a-guid", self: false, email: "maya@example.com" })).toBe("maya@example.com");
    expect(profileCollectionPath({ id: "x", self: true }, "websites")).toBe("/me/profile/websites");
    expect(managerPath({ id: "x y", self: false })).toBe("/users/x%20y/manager?$select=displayName");
    expect(aboutMePath({ id: "abc", self: true })).toBe("/me?$select=aboutMe");
  });
});

describe("profile extras load", () => {
  it("collects each section and hides empty or failed ones without throwing", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const beta: IBetaGraphReader = {
      getJson: async (path) => {
        if (path.indexOf("websites") >= 0) {
          return { value: [{ displayName: "Site", webUrl: "https://maya.example" }] };
        }
        if (path.indexOf("webAccounts") >= 0) {
          throw new Error("403 Forbidden");
        }
        if (path.indexOf("languages") >= 0) {
          return { value: [{ displayName: "English" }] };
        }
        if (path.indexOf("projects") >= 0) {
          return { value: [] };
        }
        if (path.indexOf("notes") >= 0) {
          throw new Error("404 Not Found");
        }
        throw new Error("unexpected " + path);
      }
    };
    const v1: IGraphReader = {
      getJson: async (path) => {
        if (path.indexOf("aboutMe") >= 0) {
          return { aboutMe: "<p>Builds design systems in London.</p>" };
        }
        if (path.indexOf("manager") >= 0) {
          throw new Error("404 Not Found");
        }
        return {};
      },
      postJson: async () => ({})
    };
    const extras = await loadProfileExtras(v1, beta, { id: "maya", self: false });
    expect(extras.websites).toEqual([{ label: "Site", href: "https://maya.example/" }]);
    expect(extras.languages).toEqual(["English"]);
    expect(extras.projects).toEqual({ shown: [], more: 0 });
    expect(extras.aboutMe).toBe("Builds design systems in London.");
    expect(extras.managerName).toBe("");
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("does not call aboutMe when notes already provided the text", async () => {
    const paths: string[] = [];
    const beta: IBetaGraphReader = {
      getJson: async (path) => {
        paths.push(path);
        if (path.indexOf("notes") >= 0) {
          return { value: [{ detail: { content: "From notes." } }] };
        }
        return { value: [] };
      }
    };
    const v1: IGraphReader = {
      getJson: async (path) => {
        paths.push(path);
        return { aboutMe: "Should not be used" };
      },
      postJson: async () => ({})
    };
    const extras = await loadProfileExtras(v1, beta, { id: "maya", self: true });
    expect(extras.aboutMe).toBe("From notes.");
    expect(paths.some((path) => path.indexOf("aboutMe") >= 0)).toBe(false);
    expect(paths.some((path) => path.indexOf("/me/manager") === 0)).toBe(true);
  });
});
