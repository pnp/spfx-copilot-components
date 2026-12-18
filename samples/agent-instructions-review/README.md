# Agent Instructions Review

## Summary

When a maker asks Copilot to check the instructions of an agent, the answer is free text and can differ from one run to the next. Agent Instructions Review turns that request into a repeatable checklist. When a user pastes the instructions of a declarative agent or a Copilot Studio agent, the component checks them against the Microsoft Learn guidance for [writing effective instructions](https://learn.microsoft.com/microsoft-365/copilot/extensibility/declarative-agent-instructions) and renders the result as a card:

- A score and a progress bar, with the checks to fix listed first.
- One row per check, each with what was found and a link to the Learn guidance behind it.
- Counts of characters, words, headings, bullets and numbered steps.
- An editor in fullscreen, so the maker can fix the text and review it again without another round trip to Copilot.

The review runs in the browser. The component calls no API and needs no permission, so it works in any tenant as soon as it is deployed.

![Agent Instructions Review in fullscreen, showing 3 of 9 checks passing for a weak set of instructions](assets/preview.png)

## Compatibility

![SPFx 1.24.0-beta.2](https://img.shields.io/badge/SPFx-1.24.0--beta.2-green.svg)
![Node.js v22](https://img.shields.io/badge/Node.js-v22-green.svg)
![Compatible with SharePoint Online](https://img.shields.io/badge/SharePoint%20Online-Compatible-green.svg)
![Compatible with Microsoft Copilot](https://img.shields.io/badge/Microsoft%20Copilot-Compatible-green.svg)

> Built against SPFx 1.24.0-beta.2 (the Copilot Components beta) and tested in the Copilot Component Workbench of a Microsoft 365 developer tenant.

## Applies to

- [SharePoint Framework](https://learn.microsoft.com/sharepoint/dev/spfx/sharepoint-framework-overview)
- [Microsoft Copilot extensibility](https://learn.microsoft.com/microsoft-365-copilot/extensibility/)
- [Microsoft 365 tenant](https://learn.microsoft.com/sharepoint/dev/spfx/set-up-your-development-environment)

> Get your own free development tenant by subscribing to the [Microsoft 365 developer program](https://aka.ms/m365/devprogram)

## Contributors

- [Elliot Margot](https://github.com/OwnOptic)

## Version history

| Version | Date              | Comments        |
| ------- | ----------------- | --------------- |
| 1.0     | December 17, 2026 | Initial release |

## Prerequisites

None beyond a Microsoft 365 tenant where you can use the Copilot Component Workbench. The component has no `webApiPermissionRequests` and makes no network call.

## Minimal path to awesome

- Clone this repository (or [download this solution as a .ZIP file](https://pnp.github.io/download-partial/?url=https://github.com/pnp/spfx-copilot-components/tree/main/samples/agent-instructions-review) then unzip it)
- From your command line, change your current directory to the directory containing this sample (`agent-instructions-review`, located under `samples`)
- In the command line run:
  - `npm install`
  - `npm run start`
- Open the Copilot Workbench at `https://{your-tenant}.sharepoint.com/_layouts/copilotworkbench.aspx?debugManifestsFile=https%3A%2F%2Flocalhost%3A4321%2Ftemp%2Fbuild%2Fmanifests.js&debug=true&noredir=true`, select **Load debug scripts**, pick **AgentInstructionsReviewCopilotComponent**, paste some instructions into the `instructions` property and select **Fire turn**

To build the package and run the unit tests:

```bash
npm run build
```

## Features

### The checks

Each check maps to a rule in the Learn guidance, and the card links to it. The rules are deterministic, so the same text always gets the same result.

| Check | Fails or warns when | Guidance |
| ----- | ------------------- | -------- |
| Within the 8,000 character limit | Over 8,000 characters (fail), or over 90% of it (warn) | [Best practices for building declarative agents](https://learn.microsoft.com/microsoft-365/copilot/extensibility/declarative-agent-best-practices) |
| States the purpose of the agent | No purpose heading, and the opening lines don't say what the agent is for | [Instruction components](https://learn.microsoft.com/microsoft-365/copilot/extensibility/declarative-agent-instructions) |
| Uses Markdown sections | Long instructions with no headings | [Structure instructions in Markdown](https://learn.microsoft.com/microsoft-365/copilot/extensibility/declarative-agent-instructions) |
| Sets tone, length and output format | Any of the three is missing; the card names which | [Always specify tone, verbosity, and output format](https://learn.microsoft.com/microsoft-365/copilot/extensibility/declarative-agent-instructions) |
| Says what to do when it can't help | Nothing covers empty tool results or out of scope requests | [Error handling and limitations](https://learn.microsoft.com/microsoft-365/copilot/extensibility/declarative-agent-instructions) |
| Names tools and knowledge in backticks | Tools or knowledge are mentioned but none is in backticks | [Explicitly reference capabilities, knowledge, and actions](https://learn.microsoft.com/microsoft-365/copilot/extensibility/declarative-agent-instructions) |
| Says what to do, not only what to avoid | Three or more lines, and over 40% of them, start with don't, never or avoid | [Avoid ambiguous or negative instructions](https://learn.microsoft.com/microsoft-365/copilot/extensibility/instructions-api-plugins) |
| Gives examples for complex tasks | Three or more headings or numbered steps, and no example | [Provide examples](https://learn.microsoft.com/microsoft-365/copilot/extensibility/declarative-agent-instructions) |
| Keeps the instructions in the manifest | The agent is told to follow instructions stored in a document or file (fail) | [Instruction components](https://learn.microsoft.com/microsoft-365/copilot/extensibility/declarative-agent-instructions) |

The checks are heuristics over the text, not a language model, so they catch structure and phrasing, not meaning. A passing card is a good starting point; testing the agent with real prompts is still the proof.

### Inline and fullscreen

Inline, the card shows the score and the first open checks, so the answer fits in the chat. Fullscreen shows every check with its detail, the text statistics and the editor.

![The inline card in the Copilot Component Workbench](assets/inline-card.png)

After fixing the text in the editor and selecting **Review**, the card updates in place:

![The same card after editing, with all 9 checks passing](assets/review-after-edit.png)

### Where the code is

- [`core/reviewInstructions.ts`](src/copilotComponents/agentInstructionsReview/core/reviewInstructions.ts): the checks, with no dependency on SPFx or React, and unit tests beside it.
- [`components/AgentInstructionsReview.tsx`](src/copilotComponents/agentInstructionsReview/components/AgentInstructionsReview.tsx): the card, built with Fluent UI v9 and themed from the host context.
- Links open through `copilotBridge.openLinkAsync`, not `window.open`, because the component runs in a sandboxed iframe.

## Help

If you encounter any issues using this sample, [create a new issue](https://github.com/pnp/spfx-copilot-components/issues/new).

## Disclaimer

**THIS CODE IS PROVIDED _AS IS_ WITHOUT WARRANTY OF ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING ANY IMPLIED WARRANTIES OF FITNESS FOR A PARTICULAR PURPOSE, MERCHANTABILITY, OR NON-INFRINGEMENT.**

<img src="https://m365-visitor-stats.azurewebsites.net/spfx-copilot-components/samples/agent-instructions-review" />
