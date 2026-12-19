# Microsoft Learn module: Build Copilot UX components with the SharePoint Framework

## Summary

The Zava IT Concierge is a declarative agent for Microsoft 365 Copilot with three Copilot UX components built with the SharePoint Framework (SPFx). Employees raise IT requests in a form prefilled from Microsoft Graph, the service desk approves or declines them inline, and leaders see a chart of the numbers. All requests live in one SharePoint list, **IT Requests**.

This folder contains the completed code for the exercises in the Microsoft Learn module *Build Copilot UX components with the SharePoint Framework*. The root of this folder is the completed solution at the end of the last exercise. The `checkpoints` folder has the code at the end of each earlier exercise:

- [Create your first Copilot UX component](checkpoints/3-exercise-create-project/README.md)
- [Build the IT request form](checkpoints/5-exercise-build-request-form/README.md)
- [Build the approval queue](checkpoints/7-exercise-build-approval-queue/README.md)

The [`resources`](resources/README.md) folder has the presentational React components that the exercises copy into the project.

![The IT requests dashboard in Microsoft 365 Copilot](assets/preview.png)

| Tool | Component | What the user gets |
| --- | --- | --- |
| `open_request_form` | RequestForm | A request form prefilled from Microsoft Graph that saves to the list |
| `show_request_queue` | ApprovalQueue | Pending, Approved, and Declined tabs, with Approve and Decline for approvers |
| `show_requests_dashboard` | RequestsDashboard | KPI tiles and a stacked bar chart, plus a table in full screen |

## Compatibility

![SPFx 1.24.2](https://img.shields.io/badge/SPFx-1.24.2-green.svg)
![Node.js v22 | v24 | v26](https://img.shields.io/badge/Node.js-v22%20%7C%20v24%20%7C%20v26-green.svg)
![Toolchain: Heft](https://img.shields.io/badge/Toolchain-Heft-green.svg)
![Compatible with SharePoint Online](https://img.shields.io/badge/SharePoint%20Online-Compatible-green.svg)
![Compatible with Microsoft Copilot](https://img.shields.io/badge/Microsoft%20Copilot-Compatible-green.svg)

## Applies to

- [SharePoint Framework](https://learn.microsoft.com/sharepoint/dev/spfx/sharepoint-framework-overview)
- [Microsoft Copilot extensibility](https://learn.microsoft.com/microsoft-365-copilot/extensibility/)
- [Microsoft 365 tenant](https://learn.microsoft.com/sharepoint/dev/spfx/set-up-your-development-environment)

> Get your own free development tenant by subscribing to the [Microsoft 365 developer program](https://aka.ms/m365/devprogram)

## Contributors

- [Andrew Connell](https://github.com/andrewconnell)

## Version history

| Version | Date | Comments |
| ------- | ---- | -------- |
| 1.1 | December 16, 2026 | Report failed list operations, keep actions usable after errors, and add local regression checks. |
| 1.0 | December 13, 2026 | Initial release |

## Prerequisites

- A Microsoft 365 tenant where you can create sites and lists and upload to the tenant app catalog
- A Microsoft 365 Copilot license for your account. The Copilot Workbench needs it too.
- A SharePoint admin to approve the two Microsoft Graph permission requests after you deploy
- Optional: the [CLI for Microsoft 365](https://pnp.github.io/cli-microsoft365/) and Bash (macOS, Linux, or WSL on Windows) to run the provisioning script

The package requests two delegated Microsoft Graph scopes in `config/package-solution.json`:

| Scope | Used by |
| --- | --- |
| `User.Read` | `GET /me` for the requester's name, email, department, and ID |
| `User.Read.All` | `GET /me/manager` for the manager name. Microsoft Graph lists it as the least-privileged delegated scope for that call. |

After you deploy, a SharePoint admin approves both requests on the **API access** page of the SharePoint admin center.

## Minimal path to awesome

- Clone this repository, or [download this sample as a .ZIP file](https://pnp.github.io/download-partial/?url=https://github.com/pnp/spfx-copilot-components/tree/main/samples/mslearn-module-copilot-ux-components) and unzip it.
- From your command line, change to the `samples/mslearn-module-copilot-ux-components` folder.
- Ensure that you're using a supported Node.js version. If you use nvm, run `nvm use`.
- Create the **IT Requests** list. Follow the steps in the first exercise of the module, or run the provisioning script. The script creates the list, its columns, and 17 sample requests with backdated **Created** dates, and it skips anything that already exists:

    ```bash
    m365 login
    ./scripts/provision-it-requests-list.sh https://contoso.sharepoint.com/sites/ZavaIT
    ```

- Open `src/config.ts`. Set `SITE_URL` to the URL of the site that has the list, and set `APPROVERS` to your own primary email address (the `mail` property in Microsoft Graph, not an alias). One account can play every role: keep your address in `APPROVERS` to approve requests, and remove it to see the view-only queue.
- Set the `SPFX_SERVE_TENANT_DOMAIN` environment variable to your SharePoint Online domain, for example `contoso.sharepoint.com`.
- In the command line, run:
  - `npm install`
  - `npm run start`
- The Copilot Workbench opens at `https://<tenant>.sharepoint.com/_layouts/CopilotWorkbench.aspx`. Select a component, set its tool arguments, and select **Fire turn**. [TESTING.md](TESTING.md) has the tool arguments for each component and a demo script.
- To deploy, run `npm run build`. Upload `sharepoint/solution/zava-it-concierge.sppkg` to the tenant app catalog, select **Add to Teams**, and approve the API access requests. In Microsoft 365 Copilot, select **Agents** > **More agents & plugins**, search for **Zava**, and select **Add**.

## Features

This sample illustrates the following concepts:

- Copilot UX components that render React UI in the Microsoft 365 Copilot conversation
- One declarative agent with three tools, with instructions that route prompts to each tool
- Tool arguments defined with Zod, including enums with defaults filled from the user's prompt
- Microsoft Graph and SharePoint REST calls with `MSGraphClientFactory` and `SPHttpClient`, with no token code
- Telling Copilot what the user did with `updateModelContextAsync()` and `sendFollowUpMessageAsync()`
- Inline actions that update a SharePoint list and re-render the component
- Full screen display mode with `requestDisplayModeAsync()`
- Fluent UI React v9 components and Fluent UI charts that follow the Copilot light and dark themes
- Host-agnostic React components in `src/components/`, separate from the thin Copilot wrappers in `src/copilotComponents/`

## Module file map

The module has four sections. Each section has a concept unit and an exercise unit:

1. Project setup, agent definition, Copilot Workbench, and the list (exercise unit 3).
1. RequestForm (exercise unit 5).
1. ApprovalQueue (exercise unit 7).
1. RequestsDashboard (exercise unit 9).

**Teach** files are typed line by line in a lab. **Copy-in** files are presentational resources that learners paste from the [`resources` folder](resources/README.md). Files not listed here are the generator's output, unchanged, except `.nvmrc`.

| File | Section | Kind | What it does |
| --- | --- | --- | --- |
| `config/copilot-agent.json` | 1 | Teach | Lists the three component IDs in the one agent and sets its name |
| `copilot/declarativeAgent.json` | 1 | Teach | Agent name, description, and the three conversation starters |
| `copilot/instruction.txt` | 1, 2, 3, 4 | Teach | Routing rules that pick a tool. Each section adds its tool's rules. |
| `copilot/ai-plugin.json`, `copilot/manifest.json` | 1 | Teach | Agent display names and descriptions |
| `scripts/provision-it-requests-list.sh` | 1 | Copy-in | Creates the list, the columns, and backdated sample data |
| `src/config.ts` | 1, 3 | Teach | `SITE_URL` and `LIST_TITLE`, the one place to point at your tenant. Section 3 adds `APPROVERS`. |
| `src/models/IItRequest.ts` | 2 | Copy-in | Types and the category, priority, and status values |
| `src/services/ItRequestsService.ts` | 2, 3, 4 | Teach | Every SharePoint REST and Graph call. Section 2 adds `getCurrentUser`, `getManagerName`, and `createRequest`. Section 3 adds `getRequests` and `decideRequest`. Section 4 uses `getRequests` with `createdSince`. |
| `src/copilotComponents/sendToChat.ts` | 2 | Teach | Context back to chat: `updateModelContextAsync` and `sendFollowUpMessageAsync` |
| `config/package-solution.json` | 2 | Teach | The Microsoft Graph `webApiPermissionRequests` |
| `src/components/shared/ThemedCard.tsx` | 2 | Copy-in | `FluentProvider` with the host's light or dark theme, plus a Fluent card with a header |
| `src/components/shared/RequestBadge.tsx` | 2 | Copy-in | Fluent badges for category, priority, and status |
| `src/components/shared/styles.module.scss` | 2 | Copy-in | Shared layout that uses the Fluent theme tokens |
| `src/components/RequestForm/RequestForm.tsx` | 2 | Copy-in | The form and its confirmation view |
| `src/copilotComponents/requestForm/RequestFormCopilotComponent.tsx` | 2 | Teach | Wrapper: loads Graph data, renders the form, saves, and notifies chat |
| `src/copilotComponents/requestForm/RequestFormCopilotComponentProperties.ts` | 2 | Teach | Zod schema for `category` and `summary` |
| `src/copilotComponents/requestForm/RequestFormCopilotComponent.manifest.json` | 2 | Teach | Tool name `open_request_form`, description, inline display mode |
| `src/components/ApprovalQueue/ApprovalQueue.tsx` | 3 | Copy-in | Fluent tabs with counts and the view-only message |
| `src/components/ApprovalQueue/RequestRow.tsx` | 3 | Copy-in | Fluent accordion item with Approve and Decline |
| `src/components/ApprovalQueue/ApprovalQueue.module.scss` | 3 | Copy-in | Accordion header layout |
| `src/copilotComponents/approvalQueue/ApprovalQueueCopilotComponent.tsx` | 3 | Teach | Wrapper: loads requests, checks `APPROVERS`, saves decisions, notifies chat |
| `src/copilotComponents/approvalQueue/ApprovalQueueCopilotComponentProperties.ts` | 3 | Teach | Zod schema for `status` and `mine` |
| `src/copilotComponents/approvalQueue/ApprovalQueueCopilotComponent.manifest.json` | 3 | Teach | Tool name `show_request_queue`, description, inline display mode |
| `src/components/RequestsDashboard/RequestsDashboard.tsx` | 4 | Copy-in | Controls, KPI tiles, chart, footnote, full-screen table |
| `src/components/RequestsDashboard/BarChart.tsx` | 4 | Copy-in | Stacked bar chart from Fluent UI charts |
| `src/components/RequestsDashboard/RequestsTable.tsx` | 4 | Copy-in | Fluent table of the underlying requests |
| `src/components/RequestsDashboard/dashboardData.ts` | 4 | Copy-in | Period lengths and group-by counting |
| `src/components/RequestsDashboard/RequestsDashboard.module.scss` | 4 | Copy-in | Dashboard styles |
| `src/copilotComponents/requestsDashboard/RequestsDashboardCopilotComponent.tsx` | 4 | Teach | Wrapper: passes filters and a data loader, requests full screen |
| `src/copilotComponents/requestsDashboard/RequestsDashboardCopilotComponentProperties.ts` | 4 | Teach | Zod schema for `groupBy`, `period`, and `status` |
| `src/copilotComponents/requestsDashboard/RequestsDashboardCopilotComponent.manifest.json` | 4 | Teach | Tool name `show_requests_dashboard`, inline and full-screen display modes |
| `scripts/copy-resources.sh` | — | Maintainer | Refreshes `resources/` from `src/` |
| `eslint.config.js` | — | Maintainer | Ignores `resources/` and `checkpoints/`, which aren't part of the project's TypeScript program. Learner projects don't have these folders or this change. |
| `checkpoints/` | — | Maintainer | The project at the end of exercise units 3, 5, and 7 |
| `TESTING.md` | 1–4 | — | Workbench steps, tool-argument samples, demo script, deploy steps |

The generator's demo React components and `loc/` string folders are removed from each `src/copilotComponents/*` folder, and `localizedResources` in `config/config.json` is empty.

## Design rules

- The UI uses Fluent UI React v9 (`@fluentui/react-components`), which the generator installs. `ThemedCard` wraps each component in a `FluentProvider` with `webLightTheme` or `webDarkTheme` to match the Copilot host. The bar chart uses `VerticalStackedBarChart` from `@fluentui/react-charts`, the one package the generator doesn't install. Section 4 adds it with `npm install @fluentui/react-charts`.
- React components in `src/components/` take data and callbacks as props. They import nothing from `@microsoft/sp-*`, so the same UI can run in a web part or a Teams tab.
- Each wrapper in `src/copilotComponents/` reads its tool arguments from `this.properties`, builds an `ItRequestsService` from the SPFx context, and renders one React component.
- Tool arguments hold only IDs and filter values. Copilot passes them in the URL, and a long value can stop the component from loading.
- Each `*Properties.ts` schema file imports only `zod`. The build loads it on its own to produce the tool's JSON schema, so it can't import other project files.

## Help

We do not support samples, but this community is always willing to help, and we want to improve these samples. We use GitHub to track issues, which makes it easy for community members to volunteer their time and help resolve issues.

You can try looking at [issues related to this sample](https://github.com/pnp/spfx-copilot-components/issues) to see if anybody else is having the same issues.

If you encounter any issues using this sample, [create a new issue](https://github.com/pnp/spfx-copilot-components/issues/new).

## Disclaimer

**THIS CODE IS PROVIDED _AS IS_ WITHOUT WARRANTY OF ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING ANY IMPLIED WARRANTIES OF FITNESS FOR A PARTICULAR PURPOSE, MERCHANTABILITY, OR NON-INFRINGEMENT.**

<img src="https://m365-visitor-stats.azurewebsites.net/spfx-copilot-components/samples/mslearn-module-copilot-ux-components" />
