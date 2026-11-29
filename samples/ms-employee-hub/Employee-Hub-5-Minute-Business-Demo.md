# Five minutes: one employee, three needs, a connected intranet

**Audience:** senior leadership and employee-experience owners. **Story:** an employee is planning two days away, bringing a team together and preparing the next business review. Copilot is the starting point; the employee's intent brings the right experience into the conversation.

## Business demo setup

- **Modernization premise:** imagine one connected intranet whose information and services stay current because Copilot, SharePoint, Teams and Outlook use the same enterprise sources. Employees choose where to work; they do not need to learn which portal owns each task.
- **What this sample shows:** shared UX components and synthetic records in Copilot, SharePoint and Teams. Outlook is a narrated extension of the vision, not a shipped host. Confirmed requests and bookings remain session-local; do not demonstrate them as synchronized transactions.
- **Presenter preparation:** open the [studio](README.md#review-it-locally), choose the rehearsal lead with Business access, light theme and clock `2026-11-27T09:00:00Z`, then reset. Rehearse annual leave for December 3-4, 2026, checking that the two-workday range is unused. Prepare a London room search for six with step-free access and a 30-minute slot. Keep the [workspace contact sheet](review/evidence/workspace-contact.png) ready for the opening and close.
- **Visual staging:** use a 760 px inline canvas and 1280 px expanded workspace. Give the leave summary, room results and sales ribbons time to settle. Keep the studio toolbar collapsed; show the clean hierarchy, whitespace and purposeful color rather than touring settings.
- **Host choice:** in an authorized Copilot host, ask each quoted prompt and verify the named component. In the studio, select the entries manually and identify that fallback once. Never imply the studio tests natural-language routing.

## Timed keynote script

### 0:00-0:35 | Start with the employee, not the portal

**Show:** the four-workspace contact sheet briefly, then return to Copilot. Do not navigate a portal catalogue.

> "An intranet should help me get through my day, not give me another place to search. I need to plan time away, find a room for my team and understand the sales situation before our review. Imagine those services connected across Copilot, SharePoint, Teams and Outlook. I choose where to work, and the information comes from the same connected sources. Today, let's start in Copilot."

### 0:35-1:35 | Request time off with confidence

**Ask:** **"Prepare an annual leave request."** Expect only `RequestTimeOff` (#15, `leaveType=annual`).

**Show:** existing requests and available annual leave. Choose **Request new time off**, enter the rehearsed dates, inspect working days and projected balance, review, then confirm once. Leave the new pending request visible.

> "My first need is personal: two days away. Copilot brings me the time-off experience, not a link that sends me hunting through HR. The page is calm and readable: my requests, available leave and a clear next step. As I choose dates, I can see the working days and the effect on my balance. I review before submitting. Asking for help is not the same as giving permission to act."

### 1:35-2:35 | Find the right place to meet

**Ask:** **"Find a step-free room in London for six."** Expect only `BookMeetingRoom` (#04, `officeId=LON`, `capacity=6`, `accessible=true`).

**Show:** office, local date/time, duration, people and step-free access together. Search, choose an available room, review and confirm once. Pause on the receipt.

> "Next, I need somewhere our team can meet. My words carry the requirements: London, six people and step-free access. The experience starts with those needs instead of making me repeat them. I can compare the available rooms, check the local time and review the choice before confirming. This is the value of intent-led UX: a different need brings a different, purpose-built component into the same conversation."

### 2:35-4:15 | Understand the sales situation, then go deeper

**Ask:** **"Which countries are furthest below bookings plan?"** Expect only `MapSalesMarkets` (#03). Select Germany: **$3.2m booked versus $4.8m phased plan**, a **$1.6m shortfall**.

**Then ask:** **"How many partner leads in Germany became opportunities this quarter?"** Expect only `TraceLeadConversion` (#09, `marketId=DE`, `channel=partner`, `period=current-quarter`). Read **8 of 60**. Switch to Inbound: **12 of 40**, then restore Partner. Select **Qualified → Opportunity created** with the keyboard and **Expand** to `business/leads`; retain the selected ribbon and reporting cut.

> "Now I am preparing our business review. I ask where sales are behind plan, and a map makes the situation visible. Germany has booked 3.2 million against a phased plan of 4.8 million. That tells me where to look, not what to assume.
>
> My next question brings a more precise experience: how did partner leads convert? Eight of sixty became opportunities. Inbound is twelve of forty: a different population, with its own denominator. The visual invites comparison, while the exact counts keep the discussion grounded.
>
> When I need more room, I expand into Business without losing the selected channel or cut. The focused Copilot experience and the wider workspace feel like one journey. The design helps me understand the evidence before deciding what to investigate."

### 4:15-5:00 | Give the employee choice, without fragmenting the experience

**Show:** the wider Business view, then the four-workspace contact sheet. If authorized hosts are available, briefly compare the same seeded task in SharePoint or Teams; otherwise keep the contact sheet. Narrate Outlook without presenting an invented Outlook screen.

> "The portal has not disappeared; it has become part of the experience. I can start with a question in Copilot, use a richer SharePoint workspace or stay in Teams. In the modernization vision, Outlook offers the same choice from my working day. Connected business systems keep the information and services up to date rather than maintaining separate portal copies. Three everyday needs, one coherent experience: describe what I need, get the right interface and stay in control."

## Rehearsal and fallback

The five timed beats total **5:00**, including prompt latency and interaction pauses. Rehearse twice from reset; keep narration concise and do not add the investigation workflow from the [ten-minute journey](Employee-Hub-10-Minute-Demo.md). Check two working days, one pending leave request, one room receipt, unchanged booked amounts and the retained partner ribbon.

Keep the [inline gallery](review/evidence/inline-gallery.html) ready for individual views. The existing [captioned commercial drilldown](review/evidence/commercial-rehearsal.webm) covers only the sales segment, not this complete five-minute story or a signed-in host. If routing fails, record the prompt and outcome, switch to the named local component and identify the fallback.
