# SPFx Permission Audit — Copilot

## Summary

A read-only audit of the delegated API permission grants used by SharePoint Framework (SPFx) applications in your tenant, built as a Microsoft 365 Copilot UX component (SPFx 1.24 Copilot Component). Ask Copilot questions such as "Which SPFx applications use `Files.ReadWrite.All`?" or "Show me high-risk grants" and get interactive, deterministic results: risk-classified permission usage, unrequested and pending grants, per-application details, and an overall audit summary.

The component queries the SharePoint Online Web Client Extensibility service principal through Microsoft Graph, correlates the grants with SPFx packages found in the tenant App Catalog, and classifies every permission with a deterministic, explainable risk model. All audit logic is read-only and runs entirely in the user's browser session — no backend service and no elevated permissions beyond `Directory.Read.All` (admin-consented) are required.

![SPFx Permission Audit Copilot component showing audit summary tiles](assets/preview.png)
![Detailed permission results inside Microsoft 365 Copilot](assets/detailed.png)
![Expanded full-screen audit application](assets/expanded.png)

## Compatibility

![SPFx 1.24.2](https://img.shields.io/badge/SPFx-1.24.2-green.svg)
![Node.js v22](https://img.shields.io/badge/Node.js-v22-green.svg)
![Compatible with SharePoint Online](https://img.shields.io/badge/SharePoint%20Online-Compatible-green.svg)
![Compatible with Microsoft Copilot](https://img.shields.io/badge/Microsoft%20Copilot-Compatible-green.svg)

> Don't worry if you're unsure about the compatibility details above. We'll verify them when we review your pull request.

## Applies to

- [SharePoint Framework](https://learn.microsoft.com/sharepoint/dev/spfx/sharepoint-framework-overview)
- [Microsoft Copilot extensibility](https://learn.microsoft.com/microsoft-365-copilot/extensibility/)
- [Microsoft 365 tenant](https://learn.microsoft.com/sharepoint/dev/spfx/set-up-your-development-environment)

> Get your own free development tenant by subscribing to the [Microsoft 365 developer program](https://aka.ms/m365/devprogram)

## Contributors

- [João Mendes](https://github.com/joaojmendes)

## Version history

| Version | Date             | Comments        |
| ------- | ---------------- | --------------- |
| 1.0     | December 8, 2026 | Initial release |
| 1.1     | December 10, 2026 | Report incomplete scan coverage accurately; clarify limitations and support |

## Prerequisites

- A Microsoft 365 tenant with SharePoint Online and Microsoft 365 Copilot licenses for the users who run the agent.
- An administrator to grant tenant-wide admin consent for the Microsoft Graph `Directory.Read.All` permission requested by the solution package. The component itself is read-only and never requests additional scopes.
- Run the audit as a Global Administrator, SharePoint Administrator, or Global Reader with access to the App Catalogs being scanned.
- The `Microsoft 365 Copilot` agent packaging flow described below (uploading the generated agent package to the Microsoft 365 admin center).

## Minimal path to awesome

- Clone this repository (or [download this solution as a .ZIP file](https://pnp.github.io/download-partial/?url=https://github.com/pnp/spfx-copilot-components/tree/main/samples/spfx-permission-audit) then unzip it)
- From your command line, change your current directory to the directory containing this sample (`spfx-permission-audit`, located under `samples`)
- In the command line run:
  - `npm ci`
  - `npm test` to run the coverage-reporting regression tests
  - `npm run start` to trust the local development certificate and serve the component, or
  - `npm run build` to produce the SharePoint package (`sharepoint/solution/spfx-permission-audit-agent.sppkg`) and the agent package (`teams/permissionaudit-agent.zip`)
- Upload `sharepoint/solution/spfx-permission-audit-agent.sppkg` to your tenant App Catalog and approve the `Directory.Read.All` permission request.
- Upload `teams/permissionaudit-agent.zip` as a custom agent in the Microsoft 365 admin center, then add the agent to Microsoft 365 Copilot.
- Open Microsoft 365 Copilot, select the **SPFx Permissions Audit** agent, and ask your first question, for example: `Show me all permissions assigned to the SPFx client application.`

## Features

- **Deterministic audit queries** — every intent (`permissionUsage`, `permissionDetails`, `highRiskPermissions`, `unrequestedPermissions`, `pendingPermissions`, `appPermissions`, `auditSummary`) maps to a fixed query against the already-loaded, read-only snapshot. The language model never calculates or fabricates findings.
- **Inline results with full-screen expansion** — answers render as summary tiles or a details card inside the conversation and can expand into the full audit application, like a web part, with searchable Permissions and SPFx applications views.
- **Explainable risk classification** — delegated permissions are classified as high, medium, or low risk with a deterministic rule set that you can inspect in `src/lib/audit-core/classification`.
- **Site collection App Catalog opt-in** — the tenant App Catalog is always scanned. Set `includeSiteCatalogs: true` on the tool call to additionally scan accessible site collection App Catalogs; the default is `false`, and partial coverage is always reported instead of silently claiming complete results.
- **Scoped data access** — the component uses the signed-in user's Microsoft Graph token via the SPFx `AadHttpClient` only for read operations. Nothing is stored, cached server-side, or shared with third-party services.

## Additional references

- [Build agents for Microsoft 365 Copilot](https://learn.microsoft.com/microsoft-365-copilot/extensibility/)
- [SharePoint Framework documentation](https://learn.microsoft.com/sharepoint/dev/spfx/sharepoint-framework-overview)
- [Microsoft Graph permission scopes](https://learn.microsoft.com/graph/permissions-reference)
- [Source repository](https://github.com/joaojmendes/spfx-permission-audit)

## Limitations

- Azure Resource Manager (ARM) and Azure Function App scanning are intentionally disabled in this Copilot component. The Copilot host webview blocks the interactive MSAL popup needed to acquire an Azure token; Azure findings are not included.
- Results cover only the App Catalogs accessible to the signed-in user and the selected scan scope. Missing catalogs, unreadable packages, and discovery failures produce partial coverage and warnings. A grant not requested by scanned packages is not proven to be unused.
- Deployment and live Microsoft Graph behavior require verification in your own tenant.

## Help

We do not support samples, but this community is always willing to help, and we want to improve these samples. We use GitHub to track issues, which makes it easy for community members to volunteer their time and help resolve issues.

You can try looking at [issues related to this sample](https://github.com/pnp/spfx-copilot-components/issues) to see if anybody else is having the same issues.

If you encounter any issues using this sample, [create a new issue](https://github.com/pnp/spfx-copilot-components/issues/new).

## Disclaimer

**THIS CODE IS PROVIDED _AS IS_ WITHOUT WARRANTY OF ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING ANY IMPLIED WARRANTIES OF FITNESS FOR A PARTICULAR PURPOSE, MERCHANTABILITY, OR NON-INFRINGEMENT.**

<img src="https://m365-visitor-stats.azurewebsites.net/spfx-copilot-components/samples/spfx-permission-audit" />
