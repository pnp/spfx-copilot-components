# ParkWise - Parking & EV Charger Booking

## Summary

ParkWise is a set of three SPFx 1.24 Copilot Components that answer parking questions and guide a bay booking inside the Microsoft Copilot canvas. Each component renders as a compact inline card and expands to one shared fullscreen workspace with **Availability**, **My bookings** and **Insights** tabs.

- **ParkingAvailability** (`ShowParkingAvailability`): free bays and EV chargers for a day, a date strip with free-bay bars, a zoned bay plan with a detail panel and day timeline, and an office comparison.
- **ParkingReservation** (`ReserveParkingBay`): the prompt only prefills the draft. The user picks a bay, reviews it, confirms explicitly and receives a receipt. Conflicts offer up to three alternatives, EV sessions over four hours warn, accessible bays carry a note, and holding another bay the same day warns without blocking.
- **MyParkingBookings** (`ShowMyParkingBookings`): next booking ticket, upcoming list, history, and release with a confirmation step and receipt.
- **Insights tab**: share of bays booked per day for two offices, with quietest and busiest day and a table alternative. It has no tool; it is reached from the workspace tabs and never shows people.

All data is deterministic, date-relative mock data behind an `IParkingDataService` interface, so the sample runs without any list, permission or Graph call. A **Reset demo data** control restores the seed.

![Inline card](assets/screenshot-inline.png)
![Fullscreen Availability](assets/screenshot-fullscreen.png)
![Dark mode](assets/screenshot-dark.png)
![Booking review](assets/screenshot-booking-review.png)

## Compatibility

![SPFx 1.24.2](https://img.shields.io/badge/SPFx-1.24.2-green.svg)
![Node.js v22](https://img.shields.io/badge/Node.js-v22-green.svg)
![Compatible with SharePoint Online](https://img.shields.io/badge/SharePoint%20Online-Compatible-green.svg)
![Compatible with Microsoft Copilot](https://img.shields.io/badge/Microsoft%20Copilot-Compatible-green.svg)

> Pinned stack: SPFx 1.24.2, Heft build, React 18.3.1, Fluent UI React v9 9.74.6, Zod 3.24.1, d3-scale 4.0.3 for the Insights chart. No preview packages.

## Applies to

- [SharePoint Framework](https://learn.microsoft.com/sharepoint/dev/spfx/sharepoint-framework-overview)
- [Microsoft Copilot extensibility](https://learn.microsoft.com/microsoft-365-copilot/extensibility/)
- [Microsoft 365 tenant](https://learn.microsoft.com/sharepoint/dev/spfx/set-up-your-development-environment)

> Get your own free development tenant by subscribing to the [Microsoft 365 developer program](https://aka.ms/m365/devprogram)

## Contributors

- [Anoop Tatti](https://github.com/anoopt)

## Version history

| Version | Date              | Comments        |
| ------- | ----------------- | --------------- |
| 1.0     | December 15, 2026 | Initial release |

## Prerequisites

- A Microsoft 365 tenant with a SharePoint App Catalog (tenant or site collection) and permission to deploy apps.
- A Microsoft 365 Copilot licence for the users who will chat with the agent.
- Node.js 22 (see `engines` in `package.json`) and npm.
- Copilot Components enabled for your tenant as described in the SPFx Copilot Components documentation.

## Minimal path to awesome

1. Clone the repository and open the sample folder:

   ```console
   git clone https://github.com/pnp/spfx-copilot-components.git
   cd spfx-copilot-components/samples/parking-ev-booking
   ```

2. Install and build from source (runs tests, packaging and the package checks):

   ```console
   npm ci
   npm run build
   ```

3. Deploy `sharepoint/solution/parking-ev-booking.sppkg` to your App Catalog and trust it. The package is not committed; step 2 produces it.
4. Upload the agent package produced by the build, `teams/parkwise.zip`, as a Microsoft 365 agent through the Microsoft 365 admin centre or Teams developer portal, then enable the agent for yourself.
5. Open Copilot, choose **ParkWise** and try the starters below.

### Local review harness (no tenant)

```console
npm run capture:visual
npm run capture:flows
```

These build a tenant-free harness, drive it with Playwright at 340, 760 and 1440 px in light and dark, assert zero page errors, no horizontal overflow and no unlabelled controls, and write PNG evidence to `ux-review/evidence/`.

## Cowork and standard chat plug-in

Besides the embedded ParkWise agent, the sample includes a hand-authored plug-in package in [parkwise-plugin](parkwise-plugin/README.md) so the same three tools can be reached from Cowork and standard Copilot chat through intent detection. No SPFx or Agents Toolkit build generates that ZIP; an administrator builds it with a helper script after the `.sppkg` is deployed. See the [plug-in README](parkwise-plugin/README.md).

## Features

| Surface | What it shows | Notes |
| --- | --- | --- |
| Inline availability | Free count, free-percentage ring, EV and accessible chips, zone summaries, your bay | At 340 px the full plan expands on demand |
| Fullscreen Availability | Date strip, filters (EV, Accessible, Covered), zoned plan, bay detail with day timeline | Tiles combine colour, icon and text |
| Booking | Pick a bay, review, **Confirm booking**, receipt | Nothing is written from a prompt |
| My bookings | Next booking, upcoming, history, release | Release needs a second confirmation |
| Insights | Booked share by day and office, quietest and busiest day, chart or table | Aggregate only, no names |

### Conversation starters and routing

| # | Starter | Tool | Behaviour |
| --- | --- | --- | --- |
| 1 | Is there parking available at the office tomorrow? | `ShowParkingAvailability` | Summary for tomorrow |
| 2 | Book me an EV charging bay for tomorrow morning. | `ReserveParkingBay` | Draft prefilled (EV, 08:00-12:00); fullscreen opens at bay selection, never at review |
| 3 | Show my parking bookings. | `ShowMyParkingBookings` | Upcoming bookings |
| 4 | Which office has the most free bays on Friday? | `ShowParkingAvailability` | Compare focus for next Friday |

Each tool description states **Use when** and **Do not use when** and names its nearest sibling. For example, "Is there an EV charger free tomorrow?" routes to availability, "I need a charger this afternoon" routes to reserve, and "Release my bay on Friday" routes to my bookings. `npm run check:routing-matrix` validates the fixtures offline; real model routing is verified in a tenant.

### 60-second demo

1. Ask "Is there parking available at the office tomorrow?" and expand to fullscreen.
2. Pick a day in the date strip, select a bay and read the detail panel.
3. Ask "Book me an EV charging bay for tomorrow morning", pick a bay, review, confirm and read the receipt.
4. Open **My bookings** and release a bay with the two-step confirmation.
5. Open **Insights**, switch to Table, and use **Check** on the quietest day.
6. Choose **Reset demo data** to start again.

## Architecture

- `src/copilotComponents/*`: three entry points generated with the SharePoint Yeoman generator.
- `src/shared/rules`: pure rules (availability, conflicts, validation, insights) with Jest tests.
- `src/shared/services`: `IParkingDataService` and the deterministic `MockParkingDataService`.
- `src/shared/data`: date-relative seed, overlay store and session persistence.
- `src/shared/components`: shared workspace shell, hero, bay grid, booking panel, bookings and insights views.
- `src/shared/bridge`: bounded model-context snapshots and user-initiated follow-up messages.
- Styling uses Fluent UI v9 tokens only; `npm run check:react` rejects hard-coded colours and inline styles.

Booking confirmations and releases are held in an in-memory overlay mirrored to `sessionStorage`, so they survive inline to fullscreen without touching the seed.

## Data model and live mapping

Mock data models three SharePoint lists. A `SharePointParkingDataService` is not included; it would implement the same interface.

| Model | List and columns | Notes |
| --- | --- | --- |
| Location | `ParkingLocations`: `Title`, `City`, `TimeZone`, `OpeningHours`, `MapLabel` | Read-only for users |
| Bay | `ParkingBays`: `BayCode`, `Location` (lookup), `Zone`, `BayType`, `Covered`, `ChargerKw`, `Status` | Read-only for users |
| Booking | `ParkingBookings`: `Bay` (lookup), `Booker` (person), `BookingDate`, `StartTime`, `EndTime`, `VehicleReg`, `Status`, `Reference` | Item-level permissions: users edit only their own items |

- Read availability with PnPjs `.select(...)` queries for bays and confirmed bookings in the date range, then apply the same pure rules client-side.
- Check conflicts immediately before create (`StartTime lt end and EndTime gt start`).
- **Limitation:** SharePoint has no transactions, so two people can pass the conflict check at once. Re-query after create and roll back the newer item, or use Power Automate or a function for hard guarantees.
- User identity comes from `pageContext`; Graph is only needed for an optional profile photo.

## Limitations

- Mock data only; bookings last for the browser session and are not shared between users.
- No payments, barrier or ANPR integration, waitlists or recurring bookings.
- The theme provider is not remounted on a host theme change; to be checked in a tenant.
- Compare focus covers the two seeded offices.

## Support status

This is a community sample provided as is, with no service-level agreement. Report problems or ask questions by opening an issue in the [pnp/spfx-copilot-components](https://github.com/pnp/spfx-copilot-components/issues) repository.

## Media and data provenance

All screenshots were captured from the tenant-free review harness with a fixed clock. Names, plates and bookings are fictional. The sample ships no photographs; illustrations are code-drawn SVG.

## Disclaimer

**THIS CODE IS PROVIDED _AS IS_ WITHOUT WARRANTY OF ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING ANY IMPLIED WARRANTIES OF FITNESS FOR A PARTICULAR PURPOSE, MERCHANTABILITY, OR NON-INFRINGEMENT.**

---

> Share your solution with others through the Microsoft 365 Patterns and Practices program to get visibility and exposure. Learn more from the [Microsoft 365 & Power Platform Community](https://aka.ms/community/home).

_Part of the **Copilot UX components** sample gallery - complex UX in the Copilot canvas, powered by SPFx. See [aka.ms/spfx](https://aka.ms/spfx)._

<img src="https://m365-visitor-stats.azurewebsites.net/spfx-copilot-components/samples/parking-ev-booking" />
