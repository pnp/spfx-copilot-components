declare const __dirname: string;

interface IFs {
  readFileSync(filePath: string, encoding: string): string;
}

interface IPath {
  resolve(...parts: string[]): string;
  join(...parts: string[]): string;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require("fs") as IFs;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const path = require("path") as IPath;
const root = path.resolve(__dirname, "..");

function read(relativePath: string): string {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("solution contract", () => {
  it("declares only People.Read, User.Read.All, and Calendars.ReadBasic", () => {
    const solution = JSON.parse(read("config/package-solution.json")) as {
      solution: {
        version: string;
        webApiPermissionRequests: Array<{ resource: string; scope: string }>;
      };
    };
    expect(solution.solution.version).toBe("1.0.0.10");
    expect(solution.solution.webApiPermissionRequests.map((item) => item.scope)).toEqual([
      "People.Read",
      "User.Read.All",
      "Calendars.ReadBasic"
    ]);
    expect(solution.solution.webApiPermissionRequests.every((item) => item.resource === "Microsoft Graph")).toBe(true);
    const raw = read("config/package-solution.json");
    expect(raw).not.toContain("People.Read.All");
    expect(raw).not.toContain("Presence.Read");
    expect(raw).not.toContain("Mail.Read");
    expect(raw).not.toContain("MailboxSettings.Read");
    expect(raw).not.toContain("Sites.Read.All");
  });

  it("pins static tool discovery and an optional ShowPeopleNetwork tool", () => {
    const agent = JSON.parse(read("config/copilot-agent.json")) as {
      agents: Array<{ toolDiscovery?: string; components: string[] }>;
    };
    expect(agent.agents[0].toolDiscovery).toBe("static");
    expect(agent.agents[0].components).toEqual(["19212d8f-ec0f-49cd-97c4-07e2b213a912"]);
    const plugin = JSON.parse(read("copilot/ai-plugin.json")) as { schema_version: string; contact_email: string };
    expect(plugin.schema_version).toBe("v2.4");
    expect(plugin.contact_email).toBe("publisher@contoso.com");
    const declarative = JSON.parse(read("copilot/declarativeAgent.json")) as { version: string };
    expect(declarative.version).toBe("v1.8");
    const manifest = JSON.parse(read("copilot/manifest.json")) as { manifestVersion: string };
    expect(manifest.manifestVersion).toBe("1.29");
    const component = JSON.parse(read("src/copilotComponents/peopleNetwork/PeopleNetworkCopilotComponent.manifest.json")) as {
      componentType: string;
      copilotType: string;
      tools: Array<{ name: string }>;
    };
    expect(component.componentType).toBe("CopilotComponent");
    expect(component.copilotType).toBe("Ux");
    expect(component.tools[0].name).toBe("ShowPeopleNetwork");
  });

  it("does not call presence, insights, mailbox settings, or mail", () => {
    const files = [
      "src/webparts/peopleNetwork/logic/loadNetwork.ts",
      "src/webparts/peopleNetwork/services/graphClient.ts",
      "src/webparts/peopleNetwork/PeopleNetworkWebPart.ts",
      "src/copilotComponents/peopleNetwork/PeopleNetworkCopilotComponent.tsx"
    ];
    files.forEach((file) => {
      const text = read(file);
      expect(text).not.toContain("/me/insights");
      expect(text).not.toContain("mailboxSettings");
      expect(text).not.toContain("getPresencesByUserId");
      expect(text).not.toContain("People.Read.All");
      expect(text).not.toContain("Mail.Read");
    });
  });
});
