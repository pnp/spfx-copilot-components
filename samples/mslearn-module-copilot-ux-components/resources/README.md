# Module resources

Presentational files from the [finished solution](../README.md) that learners copy into their project instead of typing them. Each file sits at the same path it has in the finished solution, under the folder for the module section that uses it. Copy the `src` folder of a section into the project root to add every file for that section.

| Section | Unit | File | What it does |
| --- | --- | --- | --- |
| 2 | Build the IT request form | `section-2/src/models/IItRequest.ts` | Request, user, and filter types plus the category, priority, and status values |
| 2 | Build the IT request form | `section-2/src/components/shared/ThemedCard.tsx` | `FluentProvider` with the host's light or dark theme, plus a Fluent card with a header. All three components use it. |
| 2 | Build the IT request form | `section-2/src/components/shared/RequestBadge.tsx` | Fluent badge colored by priority or status |
| 2 | Build the IT request form | `section-2/src/components/shared/styles.module.scss` | Shared layout that uses the Fluent theme tokens |
| 2 | Build the IT request form | `section-2/src/components/RequestForm/RequestForm.tsx` | The Fluent request form and its confirmation view |
| 3 | Build the approval queue | `section-3/src/components/ApprovalQueue/ApprovalQueue.tsx` | Fluent tabs for Pending, Approved, and Declined, with counts |
| 3 | Build the approval queue | `section-3/src/components/ApprovalQueue/RequestRow.tsx` | One Fluent accordion item with Approve and Decline |
| 3 | Build the approval queue | `section-3/src/components/ApprovalQueue/ApprovalQueue.module.scss` | Accordion header layout |
| 4 | Build the IT requests dashboard | `section-4/src/components/RequestsDashboard/RequestsDashboard.tsx` | Fluent controls, KPI tiles, chart, and the full-screen table |
| 4 | Build the IT requests dashboard | `section-4/src/components/RequestsDashboard/BarChart.tsx` | Stacked bar chart from Fluent UI charts |
| 4 | Build the IT requests dashboard | `section-4/src/components/RequestsDashboard/RequestsTable.tsx` | Fluent table of the requests behind the chart |
| 4 | Build the IT requests dashboard | `section-4/src/components/RequestsDashboard/dashboardData.ts` | Period lengths and the group-by counting |
| 4 | Build the IT requests dashboard | `section-4/src/components/RequestsDashboard/RequestsDashboard.module.scss` | Control and KPI tile styles |

Section 1 has no copy-in files. Learners create the list by hand in the lab, or run [`scripts/provision-it-requests-list.sh`](../scripts/provision-it-requests-list.sh).

> [!IMPORTANT]
> These files are copies. Change the file in `src/`, then run `./scripts/copy-resources.sh` from the root folder of the solution to refresh this folder.
