# Test the Zava IT Concierge

Test each component in the Copilot Workbench, run the demo in Microsoft 365 Copilot, and deploy the package. Complete the [setup in the README](README.md#minimal-path-to-awesome) first.

## Local regression checks

Run `npm ci` and `npm run build` with a supported Node.js version. The build runs the HTTP failure and UI error-feedback tests before creating the solution package. These tests use mocked responses and do not access a tenant.

## Test in the Copilot Workbench

1. Start the local development server.

    ```bash
    heft start --nobrowser
    ```

    The manifests are served from `https://localhost:4321` when the build finishes.

1. In a browser, open the Copilot Workbench. Replace `<tenant>` with your tenant name.

    ```text
    https://<tenant>.sharepoint.com/_layouts/15/copilotworkbench.aspx
    ```

1. On the left side, select the component to test. The Workbench builds a form from the component's Zod schema.
1. Set the tool arguments in the **Form** tab, or enter one of the JSON samples below in the **Raw** tab.
1. Select **Fire turn**.
1. The first time, SharePoint asks **Allow debug scripts?** Select **Load debug scripts**.

The component renders in the simulated chat with live data from the list in `src/config.ts`. The **Event Log** on the right shows each message between the component and the host. To test a code change, save the file, select **Clear conversation**, and select **Fire turn** again. Use the **dark theme** switch to test both themes.

### Tool arguments

Each sample is under 200 bytes. Tool arguments carry only filter values, never data.

| Component | Scenario | JSON |
| --- | --- | --- |
| RequestForm | Category and summary prefilled | `{"category":"Hardware","summary":"Laptop keeps crashing after the last update"}` |
| RequestForm | No arguments | `{}` |
| ApprovalQueue | Pending tab | `{"status":"Pending"}` |
| ApprovalQueue | Only my requests | `{"status":"Pending","mine":true}` |
| RequestsDashboard | Open requests by category, last 30 days | `{"groupBy":"category","period":"last-30-days","status":"open"}` |
| RequestsDashboard | All requests by priority, last 90 days | `{"groupBy":"priority","period":"last-90-days","status":"all"}` |

What to check:

- **RequestForm:** the **Prefilled from Microsoft Graph** block shows your name, email, department, and manager. Submit with an empty summary, and the error "Add a short summary so the service desk knows what this is about." shows and the summary field gets focus. Submit a valid request, and the form changes to "Request #`<id>` submitted".
- **ApprovalQueue:** the tabs show counts. Pending lists the oldest request first. Select a row to expand it. People listed in `APPROVERS` in `src/config.ts` see **Approve** and **Decline**. Everyone else sees the view-only message.
- **RequestsDashboard:** the KPI tiles and the chart change when you change **Group by**, **Period**, or **Open only**. **Full screen** switches to a larger chart plus a table.

> [!NOTE]
> The script creates the sample items 1 to 60 days before the day you run it. **Last 7 days** shows 4 of them, **Last 30 days** shows 11, and **Last 90 days** shows all 17. The items get older each day, so run the script again on a new list to reset them.

## Run the demo

The demo needs one account. You play the employee who raises a request and the service desk member who approves it. Your email address must be in `APPROVERS` in `src/config.ts` when you build the package.

Deploy the package first (see the next section). Then open Microsoft 365 Copilot and open the **Zava IT Concierge** agent.

| Step | Role | Prompt or action | Expected result |
| --- | --- | --- | --- |
| 1 | Employee | My laptop keeps crashing after the last update | The agent calls `open_request_form` with category **Hardware** and a one-line summary. The form shows your details from Microsoft Graph. |
| 2 | Employee | Select **Submit request** | The form shows "Request #`<id>` submitted" with badges. The agent confirms the request number in one sentence. |
| 3 | Employee | What's the status of my request? | The agent calls `show_request_queue` with `mine` set to `true`. The queue shows only your request. |
| 4 | Service desk | Show me pending IT requests | The queue opens on **Pending**. Your request is the last row, because Pending sorts oldest first. |
| 5 | Service desk | Expand your request, add a comment, select **Approve** | The request moves to the **Approved** tab and the counts update. The agent confirms "request #`<id>`" was approved. |
| 6 | Leadership | Show me open IT requests by category this month | The dashboard opens grouped by category for the last 30 days, with **Open only** on. |
| 7 | Leadership | Select **Full screen** | The dashboard fills the Copilot surface with a larger chart and the request table. |

To see the view-only queue, remove your address from `APPROVERS`, save, and select **Fire turn** again in the Copilot Workbench. You don't need to deploy again for this check.

## Deploy to Microsoft 365 Copilot

1. Build the solution.

    ```bash
    heft build --production
    ```

1. Create the package.

    ```bash
    heft package-solution --production
    ```

    The package is `sharepoint/solution/zava-it-concierge.sppkg`.

1. Open your tenant app catalog, then open the **Apps for SharePoint** library.
1. Upload `sharepoint/solution/zava-it-concierge.sppkg`.
1. In the trust dialog, keep **Enable this app and add it to all sites** selected, and select **Enable app**.
1. Select the app in the library, and select **Add to Teams**. Do this only for the first deployment.
1. Open the SharePoint admin center, go to **Advanced** > **API access**, and approve the `User.Read` and `User.Read.All` requests for Microsoft Graph.
1. Open Microsoft 365 Copilot and select **Agents** > **More agents & plugins**. Search for `Zava`, select **Zava IT Concierge**, and select **Add**. Each account adds the agent separately.
1. The first time a tool runs, Copilot asks to confirm the call. Select **Allow**.

The agent can take some time to appear in the search results. An admin can also install it for users from the Microsoft 365 admin center.

## Known limits

- Copilot UX components run in Microsoft 365 Copilot on the web and desktop. They don't run on iOS or Android, including Teams mobile.
- **Add to Teams** (the first **Sync to Teams**) is needed only for the first deployment and when the agent definition changes, for example the name, instructions, or conversation starters. Component code and tool argument changes need only a new package upload.
- Text sent to Copilot with `createCopilotTextContent` can't exceed 10 KB. The solution sends one short sentence and a small JSON object.
- `APPROVERS` controls the sample UI, not SharePoint authorization. Users with list edit permission can update items outside this component. Use a demo list; production approval workflows need server-enforced authorization.
