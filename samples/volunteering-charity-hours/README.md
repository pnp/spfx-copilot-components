# GiveTime — Volunteering & Charity Hours

## Summary

**GiveTime** is an SPFx 1.24.2 **Copilot component** sample for Microsoft 365 Copilot. Three tools open interactive cards in the Copilot canvas so an employee can find volunteering, manage their own sign-ups and log charity hours:

| Tool | What it opens |
|---|---|
| `FindVolunteeringOpportunities` | Volunteering discovery with capacity bars, filters, and complete sign-up and waitlist flows |
| `ShowMyVolunteering` | My volunteering and Hours & impact: confirmed sign-ups, waitlist positions, verified and pending hours, volunteering allowance, and organiser changes |
| `LogVolunteeringHours` | A charity-hours log with validation, review, an explicit Confirm and a pending-verification receipt |

Every task is complete **inline**; fullscreen is a richer workspace, not the only place actions work. Tool arguments only **filter or prefill**. Every sign-up, waitlist join or leave, cancellation, organiser-change acknowledgement and hours submission shows a visible review, needs an explicit confirmation and ends with a receipt.

The fullscreen workspace has Discover, My volunteering, Hours & impact and Log hours tabs. **Reset demo** is at the bottom of the component.

> **All opportunities, charities, places, people and hours are fictional demo data.** Changes are kept in the browser session only and are never written to your organisation. The sample is not a volunteering-policy, payroll-giving, donation or leave-approval tool.

![Inline discovery in the Copilot canvas](./assets/screenshot-inline-discovery.png)

![Fullscreen Discover](./assets/screenshot-fullscreen-discover.png)

![Sign-up review](./assets/screenshot-signup-review.png)

![Inline impact summary](./assets/screenshot-inline-impact.png)

![Hours and impact workspace](./assets/screenshot-hours-impact.png)

![Log hours review](./assets/screenshot-log-review.png)

![Fullscreen Discover in dark mode](./assets/screenshot-dark-discover.png)

## Compatibility

![SPFx 1.24.2](https://img.shields.io/badge/SPFx-1.24.2-green.svg)
![Node.js v22](https://img.shields.io/badge/Node.js-v22%20%7C%20v24%20%7C%20v26-green.svg)
![React 18.3.1](https://img.shields.io/badge/React-18.3.1-61DAFB.svg)
![Data: fictional mock](https://img.shields.io/badge/Data-fictional%20mock-2D9CDB.svg)
![Compatible with SharePoint Online](https://img.shields.io/badge/SharePoint%20Online-Compatible-green.svg)
![Compatible with Microsoft Copilot](https://img.shields.io/badge/Microsoft%20Copilot-Compatible-green.svg)

## Applies to

- [SharePoint Framework](https://aka.ms/spfx)
- [Microsoft Copilot extensibility](https://learn.microsoft.com/microsoft-365-copilot/extensibility/)
- [Microsoft 365 tenant](https://learn.microsoft.com/sharepoint/dev/spfx/set-up-your-development-environment) with the SharePoint App Catalog

> Get your own free development tenant by subscribing to the [Microsoft 365 developer program](https://aka.ms/m365/devprogram)

## Contributors

- [Anoop Tatti](https://github.com/anoopt)

## Version history

| Version | Date              | Comments        |
| ------- | ----------------- | --------------- |
| 1.0     | December 18, 2026 | Initial release |

## Prerequisites

- Node.js 22.14+ (22.x), 24.x or 26.x
- A Microsoft 365 tenant with the SharePoint App Catalog and permission to deploy SPFx solutions
- A **Microsoft 365 Copilot licence** for every user who tests the agents (Copilot Chat, Cowork and Copilot agents need it)
- For the plug-in route: tenant admin rights to upload a custom app in the Microsoft 365 admin centre

## Build

```powershell
npm ci
npm run build          # tests, lint, production package, and the check:* scripts
```

The build writes `sharepoint/solution/givetime-volunteering-charity-hours.sppkg` and the baseline agent package `teams/givetime.zip`. Neither is committed; both are git-ignored.

Other scripts:

| Script | Purpose |
|---|---|
| `npm test` | Jest unit and UI interaction tests |
| `npm run check` | Identity, icon, schema, model-text, no-generated-files, no-test-hooks and gallery checks |
| `npm run setup:browser` | One-time Chromium install for the Playwright scripts |
| `npm run build:visual` | Builds the local visual harness |
| `npm run capture:visual` / `npm run capture:workflows` | Screenshots (seeded and click-reached) into the git-ignored `ux-review/evidence/` |
| `npm run audit:controls` | Activates every control inline and fullscreen and asserts the resulting state; includes axe, 200 % zoom and reduced-motion checks |

## Deployment

1. Run `npm run build`, then upload the `.sppkg` to the tenant or site App Catalog and approve it.
2. Choose one route:
   - **Baseline agent (Add to Teams):** upload `teams/givetime.zip` through *Teams → Apps → Manage your apps → Upload an app*, or use the admin centre. The **GiveTime** agent then appears in Copilot.
   - **Plug-in route (Chat and Cowork):** see [givetime-plugin/README.md](./givetime-plugin/README.md). It builds a five-file package whose tool endpoint points at your tenant, and adds the **GiveTime Plugin** included agent plus tools for standard Chat and Cowork.
3. Test the three tools with the starters below.

## Usage and starters

| Starter | Opens |
|---|---|
| Find volunteering opportunities near me next month. | Discovery. "Near me" does **not** infer a location from your profile; pick an area on the card |
| Show volunteering our team can do together. | Discovery filtered to team-friendly activities |
| How many charity hours have I done this year? | My volunteering, Hours & impact |
| Log 3 hours for Saturday's food bank shift. | A log draft prefilled with the hours; review it and confirm in the card |

Copilot writes one short sentence pointing at the card. After the card publishes its bounded summary, Copilot can answer follow-ups from it (for example, which activity is first) without claiming that anything was signed up, cancelled or logged.

## Demo scope

- 12 fictional opportunities across 7 fictional charities, generated relative to today's date so the demo stays useful: virtual and team-friendly options, almost-full, full with a waitlist, full with none, minimum-staffing "needs volunteers", training and age requirements, and a closed sign-up.
- Your demo account has confirmed sign-ups (including one inside the 48-hour late-cancellation window), a waitlist position, a rescheduled and an organiser-cancelled activity, verified, pending and needs-information hours, and a partly used volunteering allowance.
- Rules implemented: capacity re-checked at confirmation; duplicate sign-up prevention; in-person overlap blocked, virtual overlap warned and acknowledged; honest waitlist position; eligibility gating without collecting evidence; hours range 0.5–16, no future completed hours, duplicate and overlap detection; verified, pending and allowance totals kept separate.
- **Reset demo** restores the seed. Inline and fullscreen share the session state.

## Limitations

- Offline mock only: no SharePoint, Graph or other API call is made. Nothing is saved beyond the browser session.
- Hours stay **pending** in the demo; verification is not simulated.
- The mock does not simulate true concurrency across tabs; each tab has its own session overlay.
- No coordinator or admin experience, no donation or payroll-giving features, and no volunteering-policy or leave-approval answers.
- Routing quality in Copilot depends on the live orchestrator; verify it in your tenant with the acceptance prompts in the plug-in README.
- Fullscreen is requested only when the host advertises it.

## Support status

This is a community sample provided as is, with no support or warranty. Raise issues in the [repository](https://github.com/pnp/spfx-copilot-components/issues).

## Live SharePoint data mapping (documentation only)

The UI talks only to `IGiveTimeService` (`src/domain/IGiveTimeService.ts`). `MockGiveTimeService` is the sole implementation. To go live, implement the interface against SharePoint and swap it where the service is created in `src/shared/`; no view changes are needed. Mutating methods take an idempotency key and return a receipt or a typed failure; keep that contract.

| List | Key columns | Indexes |
|---|---|---|
| `Charities` | Title, Cause (choice), Url | Cause |
| `VolunteeringOpportunities` | Title, Charity (lookup), Cause, StartsAt, EndsAt, Area (choice), IsVirtual, TeamFriendly, Capacity, MinimumStaffing, SignUpCutoff, Requirements (multi-choice), Status (open, closed, cancelled, rescheduled), OrganiserNote | StartsAt, Status, Cause |
| `VolunteeringCommitments` | Opportunity (lookup), Volunteer (person), Status (confirmed, waitlisted, cancelled), WaitlistRank, `UniqueKey` = opportunity + user (**enforce unique**), IdempotencyKey | UniqueKey, Volunteer, Opportunity |
| `CharityHoursLog` | Volunteer, Opportunity (optional lookup), Charity, Date, Hours, TimeType, Status (pending, verified, needsInformation, rejected, superseded), CorrectionOf | Volunteer, Date, Status |
| `VolunteeringProfiles` (optional) | UserId, Goal, AllowanceHours, Over18, Training (multi-choice) | UserId |

**Permissions.** Use item-level permissions (volunteer plus coordinators) or filter by the current user so a volunteer can never read other volunteers' rows. Show only counts for other people.

**Privacy and safeguarding.** Never store background-check evidence, ID documents, health or accessibility data, safeguarding details, sign-up notes, payment or payroll data, or home addresses. A coordinator maintains the background-check result as a boolean; the card only says to contact the coordinator. Adjustments are requested privately.

**Capacity race condition.** SharePoint lists have no transactions, so two people can both pass a capacity check. Re-read capacity immediately before and after the write; if the count now exceeds capacity, set the later item to an "over capacity — coordinator review" status and tell the user. Never show a silent success. A unique key blocks duplicate sign-ups. If an organiser lowers capacity below current sign-ups, existing sign-ups stay confirmed and new ones are blocked.

**Verification workflow.** Logged hours begin as `pending`. A coordinator (outside this sample) sets `verified`, `needsInformation` or `rejected`. A corrected resubmission creates a new item with `CorrectionOf` set, and the earlier item becomes `superseded`. Impact counts verified hours only; pending hours and the reserved allowance are shown separately.

## Solution structure

```text
samples/volunteering-charity-hours/
  README.md
  todo.md                  build plan, contracts and gate record
  assets/                  sample.json and gallery screenshots
  config/                  SPFx and Copilot agent configuration
  copilot/                 baseline GiveTime agent package files
  givetime-plugin/         manual plug-in package files and Package-Plugin.ps1
  scripts/                 check, capture and control-audit scripts
  src/
    copilotComponents/     three components, schemas and manifests
    domain/                pure rules, seed, service interface and mock service
    shared/                views, workflow UI, model-context publisher
```

## References

- [Getting started with SharePoint Framework](https://learn.microsoft.com/sharepoint/dev/spfx/set-up-your-developer-tenant)
- [Heft documentation](https://heft.rushstack.io/)
- [Microsoft 365 & Power Platform Community](https://aka.ms/community/home) - Guidance, tooling, samples and open-source controls for your Copilot, Microsoft 365 & Power Platform development

---

> Notice that better pictures and documentation will increase the sample usage and the value you are providing for others. Thanks for your submissions in advance.

> Share your solution with others through the Microsoft 365 Patterns and Practices program to get visibility and exposure. Learn more from the [Microsoft 365 & Power Platform Community](https://aka.ms/community/home).

_Part of the **Copilot UX components** sample gallery - complex UX in the Copilot canvas, powered by SPFx. See [aka.ms/spfx](https://aka.ms/spfx)._

<img src="https://m365-visitor-stats.azurewebsites.net/spfx-copilot-components/samples/volunteering-charity-hours" />
