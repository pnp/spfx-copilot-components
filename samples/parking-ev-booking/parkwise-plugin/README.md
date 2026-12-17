# ParkWise plug-in for Cowork and Copilot chat

This is a hand-authored Microsoft 365 app package, following the [Employee Hub plug-in](../../ms-employee-hub/employee-hub-plugin/README.md) and the [Zava One Hub plug-in](../../zava-one-hub/zava-one-hub-plugin/README.md). **No Microsoft 365 Agents Toolkit, SPFx build step or npm script generates this ZIP**: for SPFx 1.24.x the packaging of a Copilot UX component as a plug-in is manual (see Microsoft's guidance, "Manually package a Copilot UX component as a plug-in"). It is separate from the [embedded ParkWise agent](../copilot/manifest.json) that ships with the solution, and that agent is unchanged.

## What goes in the ZIP

| Root file | Purpose |
|---|---|
| [manifest.json](manifest.json) | `devPreview` app manifest: plug-in identity, icons, the app-level `agentConnectors` MCP connector `parkwise-tools`, and the reference to the included agent. |
| [declarativeAgent.json](declarativeAgent.json) | Included agent (schema v1.8) with literal instructions, the same four conversation starters as the embedded agent and a reference to the action. |
| [ai-plugin.json](ai-plugin.json) | Plug-in v2.4 action: one `RemoteMCPServer`, `run_for_functions: ["*"]` and an empty `functions` list, so tools are discovered dynamically. |
| [color.png](color.png), [outline.png](outline.png) | 192 px colour and 32 px white-on-transparent outline icons, reused from the embedded agent. |

The ZIP must contain **exactly these five files at the root**, with no folder, README, helper or other ZIP. Both the connector and the included agent discover `ShowParkingAvailability`, `ReserveParkingBay` and `ShowMyParkingBookings` from the separately deployed SPFx solution. Neither carries a static tool catalogue or code. **The `.sppkg` must be built, deployed and enabled in the tenant first; it remains the implementation.** See the [sample README](../README.md) for building it.

## Create a review ZIP

From this directory (Windows PowerShell 5.1 or PowerShell 7). The helper reads the five files, never rewrites them and deploys nothing.

```powershell
.\Package-Plugin.ps1 -Review
```

This produces [parkwise-local-review.zip](parkwise-local-review.zip). Its endpoint (`spfx-review.invalid`) and publisher URLs are deliberately non-routable, so **inspect this ZIP; do not install it.**

## Create the tenant ZIP

An administrator supplies the tenant root (`https://<prefix>.sharepoint.com`, not an `-admin` or `-my` host and not a site URL). The values below are placeholders for your own approved values, not sample defaults:

```powershell
.\Package-Plugin.ps1 -TenantUrl $tenantOrigin -WebsiteUrl $publisherWebsite `
    -PrivacyUrl $privacyPolicy -TermsOfUseUrl $termsOfUse
```

The output is `parkwise-plugin.zip` in this folder, which `.gitignore` excludes: **never commit a tenant-configured ZIP.** Both MCP URLs (connector and action) are set together inside the archive, and the source files stay as they are. The helper rejects placeholder legal URLs. `-OutputPath` selects another ZIP path. Before zipping it checks that both URLs are identical and end in `/_api/mcp/spfx?solutionId=d4311336-e899-415e-99f2-30eae2981d74`, `functions` is empty, `run_for_functions` is `["*"]`, no static tool descriptions are referenced, the agent-to-action chain resolves, and no placeholders remain.

## Upload and test

1. Confirm the ParkWise `.sppkg` is deployed to the App Catalog and its components are enabled.
2. In the Microsoft 365 admin center go to **Agents > Tools > Registry**, upload `parkwise-plugin.zip`, and scope availability to a **test user first**.
3. Accept the connector and agent, then test as that user:
   - **Included agent in Chat:** choose **ParkWise Plugin** and use each of its four starters.
   - **Cowork and standard chat with no agent selected:** ask "Is there parking available at the office tomorrow?", "Book me an EV charging bay for tomorrow morning." and "Show my parking bookings." Verify the matching component loads through intent detection, a booking only prefills (nothing is booked until review and confirm in the component), and the sample shows demo data.

Packaging does not validate any of these signed-in steps; tenant policy and host support must be verified separately.

## Host behaviour and routing

- **Cowork renders the plug-in inline only.** Fullscreen is a host display-mode difference; ParkWise does not request unadvertised modes. Standard Copilot chat shows the expand/fullscreen icon.
- **Generic prompts.** The connector and `description_for_model` (version 1.0.1 onwards) claim generic office parking questions, with or without "EV" (for example "Is there parking available at the office tomorrow?"), and ask Copilot to prefer ParkWise over profile or policy knowledge. Parking policy, permits and reception/facilities contacts are excluded and stay with Copilot work knowledge. Routing is a model decision, so phrasing can still vary; retest after each update. This prompt was confirmed to route in standard chat on a tenant.
- **Model context (version 1.0.2, instructions refined in 1.0.3, model-facing descriptions in 1.0.4, new brand icons in 1.0.5).** In standard chat the auto-detected connector and `ai-plugin.json` descriptions steer the model, not only the included agent, so version 1.0.4 puts the same rules in all of them: "the office" with no named location means London HQ (never inferred from the user's profile, e.g. Wimbledon), the opening reply is one short sentence pointing to the component with no counts and no "cannot be confirmed", and follow-ups use the published summary only. `npm run check:intents` fails if any copy drops those rules. Copilot cannot read the component DOM, so each component publishes a short text summary of what is visible (location, date, window, bay counts, your own booking that day, selected bay, booking step, tab) through `copilotBridge.updateModelContextAsync`. Per the SPFx bridge contract the host sends the latest context to the model on the user's next message, so the reply that opens the component cannot use it: the instructions tell Copilot to give a short pointer without quoting counts or claiming it cannot confirm them, then use the summary for follow-ups ("how many EV bays are free?") and not invent figures. It never contains vehicle registrations, other people's names or full records, and every update replaces the previous one.
- **Updating.** Deploy the new `.sppkg` first, then upload the rebuilt ZIP (higher `version`) in the admin center.

## Identity

- **Plug-in app ID:** `21365b05-b013-428a-9a2b-0e5752af78fc`. Keep it for updates; raise `version` in `manifest.json` for each new upload.
- It differs from the embedded agent app ID (`d41cb7d4-e4e5-4a78-954a-b9fa2e6785c7`) and from the SPFx solution ID (`d4311336-e899-415e-99f2-30eae2981d74`), which is the `solutionId` in the endpoint.
- Included agent `parkWisePluginAgent` uses action `parkWisePluginAction` with namespace `parkWisePlugin`; the embedded agent uses `parkWiseAgent`, `parkWiseAction` and its own namespace.
- When changing starters, keep them aligned with [the embedded agent](../copilot/declarativeAgent.json).
