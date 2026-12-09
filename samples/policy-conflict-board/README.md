# Policy Conflict Board

## Summary

Policy Conflict Board is an SPFx 1.24 Copilot UX component for reviewing contradictions between policies, SOPs, and handbooks. Inside Copilot chat, it shows each conflict side by side, for example a Travel Policy that says expense claims are due in 15 days while the Finance SOP still says 30. Document owners record which statement is correct, and each decision becomes a fix task in a SharePoint list.

It is the interactive companion to the [Policy Conflict Finder](https://github.com/Yadui/sharepoint-skills/tree/add-policy-conflict-finder/Skills/policy-conflict-finder) SharePoint skill. The skill reads the documents and finds the conflicts, and this board is where owners resolve them.

> [!NOTE]
> The skill is under review in [pnp/sharepoint-skills#105](https://github.com/pnp/sharepoint-skills/pull/105). Until it is merged, install it from the linked branch: download the `Skills/policy-conflict-finder` folder and upload it as a skill in SharePoint. The link will move to the main repository once the pull request is merged.

### Inline

![Inline summary card with severity counts and the top unresolved conflict](assets/preview.png)

### Full screen

![Full-screen board with the conflict list, both statements side by side, and decision buttons](assets/screenshot-fullscreen.png)

## Compatibility

![SPFx 1.24.1](https://img.shields.io/badge/SPFx-1.24.1-green.svg)
![Node.js v22](https://img.shields.io/badge/Node.js-v22-green.svg)
![React 18](https://img.shields.io/badge/React-18-green.svg)
![Compatible with SharePoint Online](https://img.shields.io/badge/SharePoint%20Online-Compatible-green.svg)
![Compatible with Microsoft Copilot](https://img.shields.io/badge/Microsoft%20Copilot-Compatible-green.svg)

## Applies to

- [SharePoint Framework](https://learn.microsoft.com/sharepoint/dev/spfx/sharepoint-framework-overview)
- [Microsoft Copilot extensibility](https://learn.microsoft.com/microsoft-365-copilot/extensibility/)
- [Microsoft 365 tenant](https://learn.microsoft.com/sharepoint/dev/spfx/set-up-your-development-environment)

> Get your own free development tenant by subscribing to the [Microsoft 365 developer program](https://aka.ms/m365/devprogram)

## Contributors

- [Abhinav Yadav](https://github.com/Yadui)

## Version history

| Version | Date             | Comments        |
| ------- | ---------------- | --------------- |
| 1.0     | December 1, 2026 | Initial release |
| 1.1     | December 9, 2026 | Topic, document, and severity filters now apply together; severity is matched in any casing; reports with incomplete entries or repeated ids are handled safely |

## Prerequisites

- A Microsoft 365 tenant with a SharePoint App Catalog and a Microsoft 365 Copilot license.
- For sample data: nothing else. The board opens with five sample conflicts.
- For live data:
  - A JSON report from the Policy Conflict Finder skill, saved in a `Policy Conflict Reports` folder in a document library. By default, the board reads the newest `.json` file in `Shared Documents/Policy Conflict Reports` on the current site. The JSON format is described in [the data format section](#json-report-format).
  - Users who record decisions need permission to add items to the site. The board creates the **Policy Conflict Actions** list on the first decision if it doesn't exist. That requires permission to manage lists, so a site owner should record the first decision.

## Minimal path to awesome

- Clone this repository (or [download this solution as a .ZIP file](https://pnp.github.io/download-partial/?url=https://github.com/pnp/spfx-copilot-components/tree/main/samples/policy-conflict-board) then unzip it)
- From your command line, change your current directory to the directory containing this sample (`policy-conflict-board`, located under `samples`)
- In the command line run:
  - `npm install`
  - `npm run build`
- Upload `sharepoint/solution/policy-conflict-board.sppkg` to the tenant App Catalog, keep **Enable this app and add it to all sites** selected, and select **Enable app**.
- Select the app in the App Catalog, then select **Add to Teams** to publish the agent. Do not upload `teams/policy-conflict-board.zip` manually, because it contains a tenant URL token that SharePoint resolves during deployment.
- In Microsoft 365 Copilot, add the **Policy Conflict Board** agent and select **Review conflicts** to see the sample data.
- To use your own documents, run the Policy Conflict Finder skill on a library, then ask the agent: `Load the live policy conflict report from SharePoint (useMock=false)`.

To debug, run `npm run start` and open `https://{tenantDomain}/_layouts/15/copilotworkbench.aspx`.

## Features

Policy documents drift apart when one is updated and the others are not. The Policy Conflict Finder skill finds these contradictions and quotes both sides. Policy Conflict Board turns that report into a workflow, so each conflict gets a decision and an owner.

- **Inline card:** severity counts, how many conflicts are still undecided, and the top unresolved conflict with both quotes.
- **Full-screen board:** a conflict list you can filter by severity, search by topic, document, or quote, and narrow to undecided conflicts. The detail pane shows both statements side by side with document locations, marks the newer document and how that was decided, and states the practical effect.
- **Decisions:** **A is correct**, **B is correct**, **Needs review**, or **Intended difference**, with an optional note. When one statement is chosen, the task names the other document as the one to update. Each decision is saved as an item in the **Policy Conflict Actions** list, and the decision history is shown per conflict.
- **Copilot follow-ups:** **Draft owner update** asks Copilot to write a message to the owner of the out-of-date document, and **Summarize decisions in chat** posts a summary of all decisions.
- **Read-only on documents:** the board never changes policy documents. It only reads the report and writes to the actions list.

This sample illustrates the following concepts:

- An SPFx Copilot UX component with `inline` and `fullscreen` display modes, following the host light and dark themes
- Tool parameters defined with a Zod schema (`severity`, `topic`, `document`, `siteUrl`, `libraryPath`, `reportPath`, `useMock`) that Copilot fills from the user's request
- Reading a file and writing list items with `SPHttpClient`, including creating a list and its columns on first use
- Sending follow-up prompts to Copilot from inside the component with `copilotBridge.sendFollowUpMessageAsync`
- A mock-first data service that can be swapped for live SharePoint data at run time

### Tool parameters

| Parameter | Description |
| --------- | ----------- |
| `severity` | `High`, `Medium`, or `Low`. Shows only conflicts of that severity. |
| `topic` | Text to match in the conflict topic, such as `expense`. |
| `document` | Text to match in either document name, such as `Employee Handbook`. Combines with `topic` and `severity`; all supplied filters must match. |
| `useMock` | `false` loads the live report from SharePoint. The default is sample data. |
| `siteUrl` | The site that holds the report and the actions list. The default is the current site. |
| `libraryPath` | The site-relative library path that contains `Policy Conflict Reports`. The default is `Shared Documents`. |
| `reportPath` | A specific JSON report to load instead of the newest one. |

### JSON report format

The Policy Conflict Finder skill saves this file next to its HTML report. You can also produce it from any other process.

```json
{
  "library": "Shared Documents/Policies",
  "generated": "2026-11-30T19:49:00Z",
  "documentsRead": 4,
  "documentsSkipped": 0,
  "rulesExtracted": 33,
  "consistentTopics": 5,
  "reportUrl": "https://contoso.sharepoint.com/sites/hr/Shared%20Documents/Policy%20Conflict%20Reports/Policy-Conflict-Report-2026-11-30-1949.html",
  "conflicts": [
    {
      "id": "expense-claim-deadline",
      "topic": "Expense claim deadline",
      "severity": "High",
      "finding": "Conflict",
      "a": { "document": "Travel Policy", "url": "https://...", "location": "3.3 Expense claims", "quote": "..." },
      "b": { "document": "Finance Expense SOP", "url": "https://...", "location": "2.1 Submission", "quote": "..." },
      "newer": "A",
      "newerBasis": "Effective date (18 Nov 2026)",
      "effect": "An employee following the Finance SOP could submit claims 15 days late under the Travel Policy."
    }
  ]
}
```

### Policy Conflict Actions list

| Column | Type | Content |
| ------ | ---- | ------- |
| Title | Text | The task, for example `Update Finance Expense SOP: Domestic meal allowance` |
| ConflictId | Text | The conflict `id` from the report |
| Topic | Text | The conflict topic |
| Decision | Text | `A is correct`, `B is correct`, `Needs review`, or `Intended difference` |
| OutdatedDocument | Text | The document to update, when one statement was chosen |
| DecisionNote | Multiple lines of text | The owner's note |
| TaskStatus | Choice | `Open` or `Done`. Intended differences are saved as `Done`. |

## Help

We do not support samples, but this community is always willing to help, and we want to improve these samples. We use GitHub to track issues, which makes it easy for community members to volunteer their time and help resolve issues.

You can try looking at [issues related to this sample](https://github.com/pnp/spfx-copilot-components/issues?q=label%3A%22sample%3A%20policy-conflict-board%22) to see if anybody else is having the same issues.

If you encounter any issues using this sample, [create a new issue](https://github.com/pnp/spfx-copilot-components/issues/new).

## Disclaimer

**THIS CODE IS PROVIDED _AS IS_ WITHOUT WARRANTY OF ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING ANY IMPLIED WARRANTIES OF FITNESS FOR A PARTICULAR PURPOSE, MERCHANTABILITY, OR NON-INFRINGEMENT.**

<img src="https://m365-visitor-stats.azurewebsites.net/spfx-copilot-components/samples/policy-conflict-board" />
