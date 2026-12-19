# People Network

## Summary

People Network places the colleagues you work with on a world map and shows each person's local time. One SharePoint Framework 1.24.1 solution ships the same view in two hosts:

- **SharePoint page web part.** Add People Network to a modern page, set how many people to show (1 to 30, default 15) and the starting look, then click Apply.
- **Microsoft 365 Copilot UX component.** The tool is `ShowPeopleNetwork`. Ask Copilot "show me my network" and the component opens on that turn. Every tool argument is optional, so Copilot does not need a clarifying question first.

The map is visual only. It writes nothing. Colleague names, skills, websites, and other profile fields stay in the component and are not sent back to the Copilot model. Website links that point at a personal OneDrive or my-site host (a host that ends with `-my.sharepoint.com`) are not listed.

![Pinned People Network card for a fictional colleague, with skills, websites, languages, projects, About me, and manager, in a short Copilot-like layout](assets/people-network-profile-overflow.png)

## Compatibility

![SPFx 1.24.1](https://img.shields.io/badge/SPFx-1.24.1-green.svg)
![Node.js v22 | v24](https://img.shields.io/badge/Node.js-v22%20%7C%20v24-green.svg)
![Compatible with SharePoint Online](https://img.shields.io/badge/SharePoint%20Online-Compatible-green.svg)
![Compatible with Microsoft Copilot](https://img.shields.io/badge/Microsoft%20Copilot-Compatible-green.svg)
![Does not work with SharePoint 2019](https://img.shields.io/badge/SharePoint%20Server%202019-Incompatible-red.svg)
![Does not work with SharePoint 2016 (Feature Pack 2)](https://img.shields.io/badge/SharePoint%20Server%202016%20(Feature%20Pack%202)-Incompatible-red.svg)

## Applies to

- [SharePoint Framework](https://learn.microsoft.com/sharepoint/dev/spfx/sharepoint-framework-overview)
- [Microsoft Copilot extensibility](https://learn.microsoft.com/microsoft-365-copilot/extensibility/)
- [Microsoft 365 tenant](https://learn.microsoft.com/sharepoint/dev/spfx/set-up-your-development-environment)

> Get your own development tenant by subscribing to the [Microsoft 365 developer program](https://aka.ms/m365/devprogram)

## Contributors

- [Anand Vijayaragavan](https://github.com/anandragav)

## Version history

| Version | Date             | Comments        |
| ------- | ---------------- | --------------- |
| 1.0.0.10 | December 18, 2026 | Keeps the card open when Show all is clicked, places the card beside its pin, ends the leader line on the pin edge, uses one card scrollbar, fixes the repeated You subtitle and the singular count, and adds light motion and uniform icons |
| 1.0.0.9 | December 8, 2026 | Spreads markers that share a place so each stays visible and clickable, and the You marker opens your own card |
| 1.0.0.8 | December 8, 2026 | Fixes the web part and Copilot component disappearing after the first load, by stopping the map from re-rendering itself in a loop |
| 1.0.0.7 | December 5, 2026 | Close button on the compact card, and the leader line stays in sync with the pin while the map moves |
| 1.0.0.6 | December 5, 2026 | Pinned card Close button, map click to close, leader line to the pin, and auto-close when the pin leaves the map or goes behind the globe |
| 1.0.0.5 | December 5, 2026 | Card wheel scroll, header layout, and Expand to full screen in Copilot |
| 1.0     | December 5, 2026 | Initial release |

The packaged solution version in `config/package-solution.json` is `1.0.0.10`.

## Prerequisites

- A SharePoint Online tenant and permission to deploy to the **tenant App Catalog**. Deploy the package with **Make this solution available to all sites in the organization**, then select **Add to Teams** (or **Sync to Teams**) so the Copilot host can find the component.
- A SharePoint administrator must approve the three delegated Microsoft Graph scopes listed under [Permissions](#permissions) on the tenant API access page.
- For the Copilot experience, a **Microsoft 365 Copilot license** for each person who uses the agent. The page web part does not need that license.
- **Microsoft 365 People Skills.** This sample reads Microsoft 365 People Skills from the beta profile endpoint. People Skills must be set up in the tenant for the skill chips, **Show all**, and **Filter by skill** to show skills. Without it, the map, colleague pins, and local times still work, and the skills row stays hidden.

### Enabling Microsoft 365 People Skills

An AI administrator or Knowledge administrator can set up People Skills for the organization:

1. Sign in to the Microsoft 365 admin center.
2. From the left navigation, select **Show all**, and then select **Copilot** to expand it.
3. Under **Copilot**, select **Settings**, and then select the **View all** tab.
4. In the list of Copilot settings, select **People Skills in Microsoft Copilot**.
5. In the **People Skills in Microsoft Copilot** pane, select **Go to People Skills to set up and manage**. You can also reach it through **Show all**, then **Settings** > **Viva** > **Data Management** > **People Skills**.
6. On the **Set up People Skills for your organization** page, select **Get started**, then select **Begin Quick setup** to use the out of the box skills library, or use custom setup to import your own skills.
7. Select **Confirm** and then **Done** to finish. Initial AI inferences start showing within 48 hours and can take up to five days for all users.

See [Set up People Skills](https://learn.microsoft.com/en-us/copilot/manage/people-skills-setup) on Microsoft Learn.

## Minimal path to awesome

- Clone this repository (or [download this solution as a .ZIP file](https://pnp.github.io/download-partial/?url=https://github.com/pnp/spfx-copilot-components/tree/main/samples/people-network) then unzip it)
- From your command line, change your current directory to the directory containing this sample (`people-network`, located under `samples`)
- In the command line run:
  - `npm install`
  - `npm run build` (runs the unit tests and creates `sharepoint/solution/people-network.sppkg`)
- Upload `sharepoint/solution/people-network.sppkg` to the tenant App Catalog and deploy it. Tick **Make this solution available to all sites in the organization**. Approve only **People.Read**, **User.Read.All**, and **Calendars.ReadBasic**. Then select **Add to Teams** (or **Sync to Teams**).
- Add **People Network** to a modern page. Set how many people to show (1 to 30, default 15) and the starting look, then click Apply.
- In Microsoft 365 Copilot, ask "show me my network". The component should open on that turn.

`publisher@contoso.com` in `copilot/ai-plugin.json` is the generator contact placeholder. It is not a tenant address. Replace it before any store submission.

## Permissions

`config/package-solution.json` requests three delegated Microsoft Graph scopes:

| Scope | Why |
| --- | --- |
| People.Read | `GET /me/people`, the relevance-ranked colleague list. |
| User.Read.All | `GET /users/{id}` for city, country, state, office, job title, department, and company name; `GET /users/{id}/photo/$value`; beta People Skills and other profile collections; v1.0 `aboutMe` when needed; and `GET /users/{id}/manager?$select=displayName`. `User.ReadBasic.All` does not return city, country, or office. |
| Calendars.ReadBasic | `POST /me/calendar/getSchedule` for each colleague's working hours time zone. This scope is enough for schedule and working hours. `Calendars.Read` is not requested. |

A SharePoint administrator still has to approve these in the tenant API access page. This repository does not approve them and does not deploy the package.

## Features

- **A relevance-ranked network, not a directory.** Loads colleagues from `GET /me/people`, 15 by default and never more than 30. It is not a tenant directory.
- **Built-in map, no tile server.** Places people with a bundled city table and draws a bundled SVG map (Natural Earth world-atlas TopoJSON and d3-geo). A known city wins, then a state centroid, then a country centroid. Everyone else is listed under **Location unknown**. There are no streets, no satellite imagery, and no external map request.
- **Local time.** Reads working hours and the Windows time zone from `POST /me/calendar/getSchedule`, maps the zone to IANA, and shows local time, the part of day, the UTC offset, and a working hours badge. If the zone is missing, the clock is labeled estimated and uses the city.
- **People Skills and profile details.** Reads Microsoft 365 People Skills from the beta profile endpoint. The hover card shows job title and department, up to 3 skill chips, and a **Show all** button when there are more. Pin the card to see every skill and, when the data exists, company name, websites, languages, up to 5 project names, a short About me, and the manager's display name. Profile extras load only after the card is pinned.
- **Filter by skill.** A header search box filters the map to colleagues whose skill names contain the query, as a case-insensitive substring. The query stays in the browser and is treated as plain text. Clear restores the full network. When nobody matches, the map shows that empty state and the time strip hides the **You** label.
- **A card that stays in the map.** The hover or pinned card stays inside the map panel, flips up or shifts sideways when it would overflow, and the body scrolls with the mouse wheel under the header, which does not cover the clock. The compact card (before Show all) and the pinned card both have an X close button. Escape, the Close button, or a click on empty map closes the card (a drag or pan does not). A thin line ties the pinned card to the pin or cluster and stays in sync during zoom, pan, and globe rotation. The card stays where it was placed. It fades and closes when the pin leaves the visible map or goes behind the globe.
- **Three looks.** Midnight glass (default), Daylight, and Globe. Choose the starting look in the property pane, and switch it in the component. A compact layout is used when the host is narrow, such as the Copilot side panel.
- **Expand to full screen.** In Copilot, when the host offers full screen, a header button next to List (aria-label Expand to full screen) asks the host to open that mode. The button is hidden in full screen and on the SharePoint page web part.

This sample illustrates the following concepts:

- One React UI shared by a web part (`BaseClientSideWebPart`) and a Copilot UX component (`BaseCopilotComponent`)
- Packaging a declarative agent and an API plugin inside the `.sppkg` with `toolDiscovery: static` and the tool `ShowPeopleNetwork`
- Delegated Microsoft Graph reads with People.Read, User.Read.All, and Calendars.ReadBasic only, including Graph `$batch` and a limited beta profile read
- Keeping the Copilot model out of profile content: the component is visual only and writes nothing

## Data sources

Reads only, as the signed-in user:

- `GET /me`
- `GET /me/people?$top={n}&$filter=personType/class eq 'Person'`
- `GET /users/{id}` in Graph `$batch` calls of at most 20
- `POST /me/calendar/getSchedule` in those batches, at most 20 addresses per call
- `GET /users/{id}/photo/$value` in batches of at most 20
- `GET /beta/users/{id}/profile/skills` and `GET /beta/me/profile/skills`, one request per person, outside the `$batch`, at most 5 at a time
- On pin only, `GET /beta/users/{id}/profile/websites`, `/profile/webAccounts`, `/profile/languages`, `/profile/projects`, and `/profile/notes`, plus v1.0 `GET /users/{id}/manager?$select=displayName` and, when notes are empty, `GET /users/{id}?$select=aboutMe`. The signed-in user uses the `/me` forms

A 429 is retried in the v1.0 batches. A failed skills or pinned-profile call hides that section, logs one console warning, and does not fail the map. Nothing is written. Nothing is stored outside the browser session. Blob photo URLs are revoked on close.

## Privacy

- The component writes nothing. It does not create lists, send mail, or change profiles.
- The map is visual only. Colleague names, skills, websites, About me, and other profile fields are not sent back to the Copilot model.
- The skill filter is applied in the browser only. The query is treated as plain text, never as HTML, and is not sent to the model.
- Website links must be `https` with no credentials. Hosts that end with `-my.sharepoint.com` (personal OneDrive or my-site addresses) are dropped from the Websites section.
- Photos are kept as blob URLs in the current session and revoked when the component closes.
- The component does not read presence, mail, or other people's mailbox settings, and it does not declare `Presence.Read.All`, `People.Read.All`, `Calendars.Read`, `Mail.Read`, or `Sites.Read.All`.

## Tests

Unit tests cover location resolution and the Location unknown bucket, Windows to IANA mapping, local time, UTC offset, and working hours including US and Stockholm daylight saving edges, clustering at the region, city, and person zoom levels, the 15 default and 30 person cap, photo initials when a photo is missing, blob URL revoke, Graph `$batch` splitting, 429 retry, and partial failure with mocked responses, skill parsing and the local skill filter, profile URL sanitizing including personal-site hosts, hover card placement and max height, and wheel handling on the card.

They do not call a tenant.

## Screenshots

These screenshots use the built-in fictional sample people. They are not from a customer tenant.

The world view in the Midnight glass look, with fictional colleagues grouped by city and the city list on the right.

![World view with fictional colleagues grouped by city and the city list on the right](assets/people-network-world.png)

The compact hover card, with job title, department, three skill chips, and a **Show all** button.

![Hover card for a fictional colleague in London, showing local time, three skill chips, and a Show all button](assets/people-network-skills-hover.png)

The pinned card, placed beside its pin, with every skill and the profile details below. The card body scrolls under the header.

![Pinned card for a fictional colleague, placed beside her pin with a short leader line to the pin edge, showing all skills and the start of the profile](assets/people-network-skills-pinned.png)

The pinned card with its Close button. The leader line ends on the outer edge of the selected pin.

![Pinned fictional profile card with its Close button and the leader line ending on the outer edge of the selected pin](assets/people-network-card-close-line.png)

The skill filter, narrowed to colleagues whose skills contain "design". Matching skill chips are highlighted, and the subtitle shows the filtered colleague and city counts.

![World map filtered by the skill query design, with three matching fictional colleagues in three cities and highlighted skill chips on the hover card](assets/people-network-skills-filter.png)

A long fictional profile pinned in a short Copilot-like panel. The card stays inside the map, and the body scrolls under the header with one scrollbar.

![Pinned fictional profile card in a short Copilot-like panel, kept inside the map with one scrollbar in the card body](assets/people-network-profile-overflow.png)

The web part on a SharePoint site page, in the Midnight glass look, with the colleague pins on the world map, the signals, and the city list. Account and colleague initials are masked.

![People Network web part on a SharePoint site page, showing the world map in the Midnight glass look with colleague pins, signals, and the city list](assets/people-network-sharepoint-page.png)

The property pane on a SharePoint site page in edit mode, with People to show, Starting look, and the option to show the web part in mobile and email view.

![People Network property pane on a SharePoint site page in edit mode, with People to show, Starting look, and the mobile and email view toggle](assets/people-network-property-pane.png)

## Help

We do not support samples, but this community is always willing to help, and we want to improve these samples. We use GitHub to track issues, which makes it easy for community members to volunteer their time and help resolve issues.

You can try looking at [issues related to this sample](https://github.com/pnp/spfx-copilot-components/issues) to see if anybody else is having the same issues.

If you encounter any issues using this sample, [create a new issue](https://github.com/pnp/spfx-copilot-components/issues/new).

## Disclaimer

**THIS CODE IS PROVIDED _AS IS_ WITHOUT WARRANTY OF ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING ANY IMPLIED WARRANTIES OF FITNESS FOR A PARTICULAR PURPOSE, MERCHANTABILITY, OR NON-INFRINGEMENT.**

<img src="https://m365-visitor-stats.azurewebsites.net/spfx-copilot-components/samples/people-network" />
