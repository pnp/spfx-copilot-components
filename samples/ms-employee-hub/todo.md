# Microsoft Employee Hub | implementation tracker

**Objective:** help an employee request time off, book a room or understand sales by describing the need in Copilot. Resolve that intent to a focused UX component, expand into the right workspace without starting over, and explicitly complete a simulated action. SharePoint, Teams and the Cowork plug-in reuse the experiences and synthetic records. The wider modernization story adds Outlook and current enterprise sources as integration goals, not implemented hosts or synchronized transactions.

**Current checkpoint: local SLT validation candidate; not cleared for a tenant rollout or live keynote.** Use the [rehearsal scripts and package links](README.md#slt-rehearsal-material). The compiled checks load actual SPFx exports using simulated callbacks; only an authorized signed-in host can establish real Copilot routing, installation, focus and discovery.

<!-- release-fingerprint -->
SPFx **1.0.0.6**, 3,220,618 bytes; SHA-256 `b383e2ad907bf68d9afebb8f4c600f73c02230c9aabdb862103717277c192c45`. 30 Copilot tools, 34 web parts, five personal Teams apps and one separate Cowork plug-in. [Package fingerprints and evidence](assets/release-evidence.json).
<!-- /release-fingerprint -->

### Contextual navigation and inline sizing - 2026-11-29

- [x] Copilot Expand keeps the task, selected record or draft under its owning workspace. The all-up header includes Home, HRWeb, TechWeb and Business; the Microsoft logo returns Home. Fixed Teams apps retain their own landing. [Expanded Business detail](review/evidence/screens/task-09-full-1280.png) · [phone layout](review/evidence/screens/task-09-full-390.png).
- [x] Separate content redraws from resize echoes; reserve the inline iframe gutter and serialize size requests. The [host contract tests](scripts/host-contract.test.cjs) cover in-flight coalescing, growth, shrink, failure and retry. The [compiled browser check](review/evidence/compiled-host.json) records scrollbar transitions in a height-limited frame.
- [x] Follow-up flicker: the previous package requested a temporary 122 px height on a cold load and echoed five widths during a single drag. The [packaged iframe regression](scripts/check-compiled.cjs) delays the task bundle and checks for no loading-height request and only the final drag width. In the studio, opening a story at 390 px no longer shifts the card sideways by a scrollbar width.
- [x] Copilot full-screen resizing: keep the scrollbar gutter through Expand, settle geometry in both modes, and ignore late sizing responses from the previous mode. The [compiled iframe probe](review/evidence/compiled-host.json) exercises expansion, 20 scrollbar transitions, a longer landing, fixed and maximum host heights, and collapse back to inline.
- [ ] Repeat scrollbar, draft, logo and focus checks in signed-in Copilot and Teams using the [pilot procedure](docs/pilot-install.md).

### Final release remediation - 2026-11-28

- [x] Moved the five [Teams personal apps and PowerShell packagers](teams/README.md) into visible, individually named folders. The solution embeds only its generated Copilot agent, not the Teams app sources or ZIPs. The five [reviewer screenshots](README.md#screenshots) are also packaged as App Catalog screenshots and compared byte-for-byte during the package audit.
- [x] Final clean build: 12 host tests and 52 domain/packaging tests; 64 real compiled exports across 130 activations, including 22 unknown references. [Browser evidence](review/evidence/visual-matrix.json): 640 renders, 30 parameterized examples, 64 zoom checks and zero initial height exceptions. [Release evidence](assets/release-evidence.json): eight package fingerprints, 80 screenshots, 30 bidirectional collision pairs and six no-call cases. [Refreshed video fallback](review/evidence/commercial-rehearsal.webm) and independent HR browser checks passed locally. The Node module-format diagnostic from the scaffold is informational; Heft's empty Jest phase is not counted as coverage.
- [x] Corrected same-instance input changes losing confirmed bookmarks/receipts. New inputs reset the private draft; new host instances and different host identities do not inherit confirmed state. See [host regressions](scripts/host-frame.test.cjs) and [compiled checks](scripts/check-compiled.cjs).
- [x] #14 publishes the selected entitlement year without balances, #21 the current public guide step, and Business the selected market/cut and aggregate units. Selecting or advancing does not send chat.
- [x] Corrected #03/#23/#27 negative ownership; packaged descriptions include bidirectional sibling boundaries. Both agents share the ordered starters and clarify/no-call rule. [Every prompt, scoped input and expected destination](Employee-Hub-Demo-Prompts.md) is available for signed-in replay.
- [x] Replaced the Toolkit plug-in project with the [flat manual Cowork setup](employee-hub-plugin/README.md) from the Zava pattern. Fixed plug-in identity, literal instructions, 12 starters and original icons; both entry points dynamically discover the Employee Hub solution. The [offline ZIP](employee-hub-plugin/employee-hub-local-review.zip) contains only the five authored files. Tenant-specific settings are applied to a separate archive, never to the checked-in source. Release checks cover both the review package and the isolated eight-artifact pilot build; neither constitutes a tenant installation.
- [x] Added the [business keynote](Employee-Hub-5-Minute-Business-Demo.md), [extended employee journey](Employee-Hub-10-Minute-Demo.md), [technical](Employee-Hub-5-Minute-Tech-Demo.md) and [designer](docs/designer-rehearsal.md) guides, local gallery metadata, generated release evidence and the [restricted-pilot acceptance/rollback procedure](docs/pilot-install.md).
- [x] **Asset rights - 2026-11-28:** the contributor confirmed rights to use and redistribute the supplied assets with this sample, including source, packages, screenshots and recordings. [Media provenance](src/shared/media/sources.json) records this confirmation. This supersedes earlier local-only media restrictions, not tenant, publisher or live-stage gates.
- [ ] **Pilot administrator / publisher:** supply the approved tenant and legal URLs and authorize installation; then build the actual configured artifacts. No target-specific distribution for a real tenant has been produced.
- [ ] **Host reviewers / SLT:** record actual model-selected tool and properties, pilot install and 12 landing/host results under Gate 5, plus the product owner's visual and timed rehearsal decisions. No authenticated pass, real transaction, deployment or publishing is claimed.

### Employee-first story revision - 2026-11-29

- [x] Reframed the README and gallery around personal time off, meeting-room booking and sales insight, with Copilot intent resolution as the primary experience.
- [x] Expanded the business keynote to five minutes with spoken narration, three employee needs, visual staging and shared-entry-point choice. Aligned the longer journey, technical setup and linked rehearsal material.
- [x] Distinguished the connected, up-to-date intranet vision across Copilot, SharePoint, Teams and Outlook from the sample's synthetic data, session-local actions and shipped host scope. No runtime, agent, media or package-version change is part of this documentation revision.

**How to track:** leave a checkbox open until its exit condition passes. Add a dated evidence entry with the reviewer, build/seed revision, command or host scenario, and a link to the result. For a blocked check, leave it open and record the reason, owner and next action. A local harness, a valid package and a signed-in host prove different things.

## Deliverables and host boundaries

| Surface | Required result | Must not happen |
|---|---|---|
| Copilot | 30 independently routable UX components: 28 business tasks, #29 read-only explorer, #30 workspace opener. 12 ordered starters, explorer last. | No web part masquerading as a Copilot component; no prompt parameter can grant access or confirm an action. |
| SharePoint page authoring | 29 focused parts (#01-29) with `SharePointWebPart` only. Page authors can set safe defaults; two instances remain independent. | No focused part is a full-page app, Teams tab or personal app. |
| Single-view workspaces | Four composed parts: **Microsoft home** (`company/home`), **HRweb** (`hr/home`), **TechWeb** (`tech/home`), **Business** (`business/home`). Each declares `SharePointWebPart`, `SharePointFullPage`, `TeamsPersonalApp`. | Only these four are SharePoint single-part app pages. Business is a separate, permission-scoped view, not a section of Home. |
| Teams | Five separately installable, personal-only apps: **Employee Hub** (all-up) and one per workspace. The all-up part paired with #30 declares `TeamsPersonalApp` only; the other four reuse the matching single-view parts. | No fifth SharePoint full-page app, `TeamsTab`, configurable channel tab, or workspace switcher in a single-view app. Installing an app grants no data access. |
| Distribution | One SPFx `.sppkg` embedding its generated Copilot agent, five Teams personal-app ZIPs, and a **separate Cowork plug-in ZIP** with its own app/agent identity and app-level MCP connector. | The embedded agent is neither a Teams workspace nor the standalone plug-in. No duplicate tool catalog or Zava tenant/app IDs. |

Final catalog audit: **30 Copilot components + 34 web-part manifests** (29 focused + four single-view + one all-up). Teams ZIPs introduce no additional SPFx components. The same seed can reproduce a fact in different hosts; a private draft, approval or session receipt does not synchronize between them.

## Full-screen UX: design the workspace, not a page of parts

**Visual reference:** [the Microsoft portals in `Q:\git\spfx-full-screen-poc`][poc], reviewed at `a26dd46`. Its three React portals were inspected at 1280 and 390 px. Use their typography, photographic crops, whitespace, section hierarchy and responsive behavior as the Microsoft design reference. Zava One Hub remains the reference for host pairing and personal-app packaging. Neither reference proves this sample runs in a tenant.

| Workspace | First impression and what the extra space does |
|---|---|
| [Microsoft home / portal][poc-home] | A magazine front page: a large editorial headline beside a tilted campaign photograph and circular portrait inset. A slim briefing strip leads into an asymmetric story spread with a quieter personal rail. On a phone, the headline and reading action come before the collage. |
| [HRweb][poc-hr] | A personal welcome: blue arched portrait, layered photo and one next-step action. Below it, learning leads; the quieter rewards and time-away sections respect privacy. Expanding a leave draft skips the hero and uses the width for the editable calendar, entitlement and eligible coverage. |
| [TechWeb][poc-tech] | A service front door: direct help action opposite a human portrait, then a service notice and active conversations beside the illustrated device. Expanding a ticket puts the draft beside the selected device and guide, not inside a larger copy of the intake card. |
| [Business SLT][slt] | An operating review, not a fourth POC portal: lead with one finding, a broad market map and aligned gap ranking. When a lead ribbon is expanded, keep the selected cohort in focus and use the extra space for channel comparison, exact counts and the evidence-backed action. |

**Implementation rule:** compose a dedicated landing and focused-detail layout for each workspace. Reuse typed state, commands, accessible controls and chart primitives; do not mount web parts inside web parts or render a list of complete Copilot cards. Inline answers one question. Expand goes straight to the same selection or draft with useful surrounding context; opening a workspace directly goes to its home. Use the same composition within each host's available width. Leave outer navigation, Close/Back and chat to their host; do not port the POC's launcher/dialog, suite-bar overrides, hardcoded sister-site links, session storage or unsupported HRweb Copilot panel.

## Gate 0 - freeze scope before generating entries

- [x] Build in this existing `ms-employee-hub` project. Preserve solution ID `b847948b-8a9b-4483-b335-a6343eeb1760` and feature ID `e9e76297-7307-45fc-b93d-5a2e3089bcba`; do not regenerate the solution.
- [x] Record the four-view/five-app host model above and the centralized, evergreen mock-data requirement. SharePoint list provisioning, production connectors, real HR/CRM/IT writes and tenant deployment are outside this build.
- [x] Exclude the POC's experimental embedded Copilot panel from this release. No SharePoint or Teams workspace opens or imitates that panel. The supported Copilot-hosted inline and full-screen experiences and the separate Cowork plug-in remain in scope.
- [x] Use the 30 names and routes in the [implementation catalog](config/hub-catalog.json), the four composed workspace aliases, the [starter order](config/conversation-starters.json) and **Employee Hub** for the uncommitted build. Mixed-host exception to G1: separately generated web parts may share React bodies, never Copilot base classes or identities.
- [x] Local build decision: independent synthetic employee, reviewer, commercial-reader and action-planner scopes. Only public projections and explicitly allowed aggregates reach the bridge. Use the supplied Microsoft campaign masters from `Q:\pics\microsoft`, the authentic Microsoft wordmark and public-domain land geometry in the local review. Record media lineage; the contributor's subsequent asset-rights confirmation is recorded above.
- [ ] **Product/brand owner:** approve the four desktop/narrow compositions and live-stage branding and publisher use. Desktop and mobile captures are ready in [screens](review/evidence/screens); local technical review is not human sign-off. The package publisher is deliberately a rehearsal placeholder.

**Exit:** product owner records the approved catalog, host matrix, data/media boundaries and any exceptions here. Unresolved identity or scope decisions stop generation, not planning.

## Gate 1 - establish the shared foundation

- [x] Baseline: generator, direct SPFx dependencies, lockfile and installed rig agreed on **1.24.2**; Node 26.13.0, React/ReactDOM 18.3.1, Heft 1.3.2 and Zod 4.6.7. `npm run build` in a disposable copy produced `ms-employee-hub.sppkg` embedding `helloworld-agent.zip`. This is placeholder evidence only.
- [x] Generated final-named entries inside the 1.24.2 scaffold; retained solution/feature IDs. Retired HelloWorld after the four-tool package proof. The final package audit checks actual embedded manifests and scripts, not just source counts.
- [x] [Capability catalog](config/hub-catalog.json), [access and operation policy](src/shared/catalog.ts), [parameter contracts](src/hosts/fields.ts) and [host matrix](scripts/host-model.mjs) drive or check the generated registrations, portable Zod schemas, starter order and explorer. Each entry has a positive example, paraphrase and nearest-negative routing case. Live language routing remains Gate 5.
- [x] Central [source-shaped mocks](src/shared/mockData) provide stable keys, injectable time and viewer formatting, period-specific records and isolated session writes. Calendar windows use the appropriate workplace, HR or reporting zone; English is the authored demo language.
- [x] Proved the future SharePoint seam with [typed office/event mappers](src/shared/mockData/workplace.ts) and [round-trip tests](tests/company.test.mjs): external key, office lookup, UTC instant, zone, publication/audience and revision. No generic export of private or transactional records. A live list reader, provisioning and upsert are separate work.
- [x] Thin SPFx adapters mount the shared Fluent/Griffel renderer in the owner document. [Host-frame tests](scripts/host-frame.test.cjs) cover independent page instances, theme/mode changes and teardown. No profile photo or authority lookup is required for first paint.

**Exit:** the first final-named Copilot and web-part entries compile/package on 1.24.2, reference one shared body and seed, and pass their catalog/host and mock-data checks. The validator rejects a wrong host, duplicate ID and broken seed reference.

## Gate 2 - prove three real operations before scaling

- [x] **Information - #09.** In the reference cut, Germany Partner **8/60**, Inbound **12/40**. Expand and Back retain the selected ribbon, market, period and denominator. Exact table and chart reconcile.
- [x] **Submit - #22.** Validation, review/edit, preserved private draft on expansion, idempotent submit and exact ticket tracking. A new session cannot resolve the receipt.
- [x] **Review - #25.** An assigned reviewer confirms an eligible colleague's request; the item leaves the queue. Denial, self-review, stale/repeated decisions and unchanged history covered.
- [x] **Workspace - #30.** Direct entry and all four fixed homes, all-up switching and denied SLT exercised locally. The #29 explorer stays read-only.
- [x] **Bridge and visual proof (local).** Mocked SDK contract for host-owned mode, intrinsic sizing, rejection/retry and ordered context/follow-up. Real Chromium for focus, dark/narrow layout, privacy and draft continuity. Only a user click can send a follow-up; a failed context publication sends none.

**Stop here for review:** show one direct-entry landing beside its reference and one matched inline/expanded task pair at desktop and phone widths. Point to the retained selection and the new evidence or next action the expansion makes room for. Reject a stretched inline card, a wall of interchangeable tiles, duplicated host chrome, or a hero that pushes the selected task out of view. Repeat this visual check as each remaining workspace lands in Gate 3. Record sign-off before scale-out; label harness evidence as local.

## Gate 3 - complete the portfolio in waves

Check a wave only after its tasks, both entry types, negative routing tests and accessible captures pass. The proof wave above owns #09, #22, #25 and #30; the five waves below cover the remaining 26 IDs exactly once.

- [x] **L - Leadership (#03, #06, #07, #08):** [market map, cited growth action, forecast bridge and bookings scorecard](src/shared/business). Separate full-quarter forecast estimates from phased bookings; recording a follow-up cannot change a historical cut.
- [x] **A - Workplace and private HR (#04, #12, #14, #15, #16, #17):** room booking and [HRweb](src/shared/hr) pay, leave, coverage and independent approval. Covered overlap, holiday, midnight and re-masking boundaries; no self-approval or pay values in chat.
- [x] **B - Employee IT (#19, #20, #21, #23, #24, #26, #27, #28):** [TechWeb](src/shared/tech) devices, service health, guides, requests, metrics and queue flows. Exact assigned-record drilldowns; a chart selection is not approval and an access request is not a grant.
- [x] **C - Communications (#01, #02, #05):** [Microsoft home](src/shared/company), published/archived news, localized event times, calendar downloads and published guidance. No private HR or restricted SLT records on the home rail.
- [x] **D - Growth and discovery (#10, #11, #13, #18, #29):** learning, benefits preparation, vesting, private HR intake and [28 read-only capability previews](src/shared/Explorer.tsx). All 12 starters are checked against the embedded agent; explorer is last.

**Exit:** all 30 tools and 34 web-part manifests match their catalog and host declarations. For every tool record a positive prompt, paraphrase, nearest negative, defaults, invalid/denied scope, consumed parameters, exact expansion route and a safe next action.

## Gate 4 - validate offline and assemble a release candidate

- [ ] **Product owner visual acceptance (reopened):** compare Microsoft home, HRweb and TechWeb with the working source portals, and Business SLT with the leadership board. Inspect first screen, lower destinations and one real expanded task per workspace. Check campaign crops, Microsoft logo, navigation, typography, keyboard, dark and phone layouts. A passing package audit cannot close this gate.

- [x] **Evergreen dates:** future office-local occurrences, event-start cutoff, recent news, completed pay/reporting periods, year and DST boundaries. A long-open reservation or leave review rechecks the live clock at confirmation and preserves the user's dates.
- [x] **Local UX/accessibility checks:** all 30 entries at 320/390/760/1280/1920 px, inline/full, light/dark; all four full-page workspaces at all five widths in both themes; 64 document-zoom and focus checks at 200%. The matrix checks horizontal overflow, decoded campaign images/wordmarks, labeled controls and unexpected unavailable states. All initial inline surfaces fit 650 px at width 760 and 800 px at width 390. Keyboard chart tables and private-form disclosure are exercised separately. This is not a WCAG certification.
- [x] **Isolation and bridge:** tested empty/denied/stale/conflict states, independent sessions, failure/retry and teardown. The allowlisted public snapshot is size-checked at 10,000 UTF-8 bytes; free text and sensitive detail never enter the follow-up. Mocked SDK behavior is not a tenant receipt.
- [x] **Production package:** `npm run review:candidate` runs the clean production build, SPFx/agent/Teams audits, browser matrix and [byte-matched candidate inventory](review/evidence/candidate.json). Checked 64 packaged identities, actual bundle paths, draft-7 schemas, dynamic discovery, v2.4 metadata limits, raw JS/package sizes, original-media hashes and absence of HelloWorld. First full candidate; no accepted prior full baseline for growth comparison.
- [x] **Local distributions:** five distinct personal-only Teams manifests with matching component IDs and root icons. [Cowork](employee-hub-plugin/README.md) has a distinct identity and two matching dynamic MCP references to this solution ID at a deliberately non-routable review origin. Its saved-source validation and local ZIP inspection are not installation or Marketplace validation.

**Exit:** record reproducible build instructions, validator output, responsive evidence and a hash inventory of the candidate packages. Local package validation is not evidence that a tenant will accept or render them.

## Gate 5 - authenticated hosts, keynote and handoff

Use the Gate 4 candidate. Installation requires separate authorization for a named test tenant, approved accounts and policies. Without it, mark the relevant rows **blocked**; do not substitute harness screenshots.

- [ ] **Copilot:** verify dynamic discovery, starter/parameter routing, inline/full-screen handshake, actual resize, redaction and one explicit continuation using a signed-in account.
- [ ] **SharePoint:** verify two separately configured focused parts on one page, all four single-part app pages, theme, mobile reflow and denied SLT access.
- [ ] **Teams:** install all five packages separately. Verify sign-in, all-up switching, each isolated landing, no channel configuration, no duplicate host chrome and no access elevation.
- [ ] **Full-screen host review:** record a pass/fail/blocked result for each of the four workspaces in Copilot full screen, its Teams personal app and its SharePoint single-part app page. Capture each landing at the actual available width. Compare all-up Teams navigation separately. In each host check an in-context detail, host-owned chrome, readable headline/action, media crop, focus and absence of clipping or accidental nested page scrolling. Record any host-imposed differences rather than simulating another host.
- [ ] **Cowork:** verify the separate plug-in is available to the assigned account and dynamically resolves #09 with the expected cut and denominator. Also check the included agent's identity; neither installation nor discovery alone proves the UX.
- [ ] **Stage rehearsal:** complete the four-minute cut twice from reset on the same recorded build/seed: ask #09, change Partner to Inbound, expand, confirm #06, then show Teams on the same *seeded fact*. Show verified SharePoint/Cowork footage without implying session writes synchronized. Check captions and venue legibility; prepare a labeled recording fallback. Also rehearse the employee and technical walkthroughs.
- [x] **Local handoff:** [README](README.md) includes prerequisites, build, offline studio, direct demo links, package boundaries, synthetic permissions, reset, host prerequisites and known limitations. Source publication and local evidence do not establish tenant installation or deployment.

| Landing | Local Chromium | Copilot full screen | Teams personal app | SharePoint single-part page |
|---|---|---|---|---|
| Microsoft home | Pass | Blocked | Blocked | Blocked |
| HRweb | Pass | Blocked | Blocked | Blocked |
| TechWeb | Pass | Blocked | Blocked | Blocked |
| Business | Pass, including denied fixture | Blocked | Blocked | Blocked |

**Owners and next evidence:** product/brand owner reviews desktop/mobile and publisher identity. Tenant administrator supplies an approved environment, accounts, catalog/policy access and explicit installation authorization. Host reviewer then checks the 12 cells above plus all-up Teams, embedded-agent routing and independent Cowork discovery. Stage producer must still run the timed venue rehearsal with signed-in hosts. The [captioned local fallback](review/evidence/commercial-rehearsal.webm) shows real sample UI, not host footage. **Local product review: go. Tenant release and live stage: no-go pending these checks.**

**Exit:** the release reviewer can reproduce the sample, distinguish tested from blocked hosts and run the keynote without changing dates or source code. Record release and stage go/no-go separately.

## Evidence and decisions

| Date | Checkpoint | Result / evidence | Remaining action |
|---|---|---|---|
| 2026-11-28 | Asset rights and source publication authorization | The contributor confirmed rights to use and redistribute the supplied assets with this sample and requested fork synchronization and upstream publication. [Media provenance](src/shared/media/sources.json) and the README record the confirmation. | Earlier local-only media/publication restrictions in the historical entries below are superseded for this sample. Publisher verification, tenant installation, authenticated-host checks and venue acceptance remain separate. |
| 2026-11-27 | Gate 0 - direction | Four workspaces, five Teams apps, separate Cowork package, centralized evergreen mock data and implementation target confirmed. | Internal identities frozen; public approval remains separate. |
| 2026-11-27 | Gate 1 - scaffold only | The original 1.24.2 HelloWorld scaffold compiled and packaged in a disposable copy. The [solution](config/package-solution.json) and [bundle registration](config/config.json) now describe its final replacements. | Superseded by full candidate evidence, not used as final proof. |
| 2026-11-27 | Gate 0 - initial build authorization | User requested all gates for review **before commit**, not deployment. The first technical candidate used original workplace illustrations. That visual direction was rejected and is superseded for local review. The experimental chat panel stays excluded. | A real publisher, public media/brand approval and tenant credentials are not assumed. |
| 2026-11-27 | Gates 1–2 - local proof | [Evergreen/round-trip tests](tests/company.test.mjs); [proof-wave browser results](review/evidence/proof.json). German Partner 8/60 to Inbound 12/40, expansion, one cited follow-up; ticket submission, independent decision and new-instance isolation. | Corrected a valid channel being rejected and crowded equipment rows; both rerendered. |
| 2026-11-27 | Gates 3–4 - first technical candidate (superseded) | That run covered 620 standard renders, all 30 parameter examples, 64 additional zoom checks and two commercial runs from reset. The first pass had 34 height exceptions; accessible disclosure and layout changes reduced this to zero. | Historical engineering baseline, not evidence of product acceptance. The linked matrix and captures below now show the redesigned candidate. |
| 2026-11-27 | Gate 4 - production bytes | [Candidate inventory](review/evidence/candidate.json) covers the SPPKG, its byte-identical loose embedded agent, five Teams ZIPs and separate Cowork ZIP. The package includes 30 actual tools and 34 web parts. | Do not upload review-placeholder packages or treat source validation as Cowork availability. |
| 2026-11-27 | Gate 5 - pre-commit handoff | Local studio, a [captioned walkthrough](review/evidence/commercial-rehearsal.webm), domain/host tests and two repeatable commercial rehearsals are available for review. | Public sign-off, real tenant/CSP/discovery/host screenshots and live venue rehearsal blocked, not passed. |
| 2026-11-27 | Visual direction reopened by product owner | The earlier technical candidate was judged far below the supplied React portals. The replacement uses the actual [campaign masters and wordmarks](src/shared/media/sources.json), including an independently sourced light-on-dark mark. Home restores the working newsroom, saved reading and events, selected office, public company brief and shares. HR and Tech restore their respective campaign and task layouts; SLT pairs a ranked geographic finding with the original commercial cut and an explicit decision. | Human visual approval is still open; do not infer parity from a screenshot or packaged bytes. |
| 2026-11-27 | Redesigned local review evidence | [Desktop landing sheet](review/evidence/workspace-contact.png), [phone landing sheet](review/evidence/workspace-phone.png), [expanded task evidence](review/evidence/screens) and [media/package inventory](review/evidence/candidate.json). Matched 1440 px and 390 px comparisons with the supplied SPA were provided in the review conversation. Campaign derivatives stay local; no remote image dependencies or fake portal screenshots. | Product owner compares working routes and expanded tasks; no commit, publication, tenant installation or venue sign-off. |
| 2026-11-27 | Final redesigned candidate - local pass | `npm run review:film` then `npm run review:candidate`: 9 host and 50 domain tests; [640 renders](review/evidence/visual-matrix.json) (600 component cases + 40 fixed landings), no failures, 30 parameterized examples, 64 zoom checks. Maximum initial inline height: 632 px at width 760; 771 px at width 390. All 14 campaign/brand derivatives matched packaged bytes; 65 images and 8 package files inventoried. SPPKG: 1,519,962 bytes, SHA-256 `122731949ddbe5a1da77015361a50f6957f5489b63a161aca49272d742b67f3d`. | Additional browser checks exercised both personal-rail destinations in all-up, their absence in fixed Company, a selectable room time retaining capacity/accessibility, and matching dated closes across 5/21 sessions. The refreshed captioned walkthrough plays locally at 1280 × 960. Visual, media, signed-in host and venue sign-offs remain open. |
| 2026-11-28 | Inline UX feedback - local review | [Try all 30 components](review/evidence/inline-gallery.html). #15 starts with submitted time off and returns a new pending row after confirmation. #17 shows requester portraits, status and dates, then updates the selected row after a confirmed manager decision. #19 uses the SPA HRweb workplace photograph with distinct [laptop](review/evidence/screens/task-19-inline-760.png) and [headset](review/evidence/screens/device-headset.png) artwork. News, room search/confirmation, learning, benefits and revealed pay have linked interaction captures in the gallery. | Product owner to review the working flows and phone crops; no commit or deployment. |
| 2026-11-28 | Current inline candidate - engineering evidence | `npm run build`, `npm run review:check`, the standalone HR browser journeys and the [candidate audit](review/evidence/candidate.json) passed. 9 host and 51 domain tests; 640 renders, 30 parameter examples, 64 zoom checks; maximum initial inline height 649 px at width 760 and 771 px at width 390. All 18 media derivatives matched the SPPKG. 78 screenshots and 8 package files inventoried; SPPKG 1,761,019 bytes, SHA-256 `5d1967618179103bf19d06a7ccc7b4eedaa6d359ee3226c3c502f20fc285a818`. | Supersedes the November 27 package for local review only. Public media/publisher clearance, signed-in hosts and venue rehearsal remain open. |
| 2026-11-28 | Identity and discovery - current local candidate | [41 icons](review/evidence/identity-sheet.png): seven distinct color/outline pairs and 34 packaged web-part picker images. Both agents contain the [12 ordered starters](config/conversation-starters.json). The solution and all seven app manifests identify Contoso as developer. [#17 detail](review/evidence/screens/leave-decision-detail.png) retains the selected portrait; [#29](review/evidence/screens/task-29-inline-760.png) shows seven copyable prompts per page; [the #30 masthead](review/evidence/screens/business-1280.png) reads Business. The [inventory](review/evidence/candidate.json) covers 8 packages, 80 images, 640 renders and zero inline height exceptions. SPPKG: 1,795,582 bytes, SHA-256 `c8219901b65f5409636e82c818e4ce24d6f208766b7028ea398784993fcf4717`. | Supersedes earlier local package hashes. Contoso is fictional sample attribution, not publisher clearance. Visual acceptance, signed-in host checks and venue rehearsal remain open. |
| 2026-11-30 | Time-off return navigation | #15 and #17 align **Back to requests** above the task content with space for the focus outline. Returning focuses the list heading and preserves the manager's search and status filter. The [manager detail capture](review/evidence/screens/leave-decision-detail.png) shows the revised layout. | Local review only; signed-in host acceptance remains open. |

## References

- [Repository agentic creation rules](../../assets/agentic-creation-rules-golden.md), pinned SHA-256 `A8A638911179F3B753599ECC64699751FF2DD637CBE18C40CA02DE3DC7B44368`. This tracker owns product scope and sequencing; the rules own engineering quality. Use the verified 1.24.2 template, not the historical RC dependency table.
- Full-screen Microsoft visual references: [POC overview][poc], [portal][poc-home], [HRweb][poc-hr], [TechWeb][poc-tech]. The [source map][source-map] links the owning layouts, styles and media provenance; [Business SLT][slt] has its own board.
- Repository references: [Zava One Hub](../zava-one-hub/README.md), [personal-app packaging](../zava-one-hub/teams/README.md), [Cowork plug-in packaging](../zava-one-hub/zava-one-hub-plugin/README.md) and [Revenue Deal Room](../zava-revenue-deal-room/) for bridge, sizing and evidence patterns.
- Local design handoff (not runtime dependencies): [creation brief and keynote][brief], [30-row catalog][catalog], [workspace design][design], [host and data contract][hosts], [employee boards][boards] and [SLT board][slt].

[brief]: file:///Q:/solution%20designs/SPA%20brainstorm/plans/microsoft-employee-hub/README.md
[catalog]: file:///Q:/solution%20designs/SPA%20brainstorm/plans/microsoft-employee-hub/component-catalog.md
[design]: file:///Q:/solution%20designs/SPA%20brainstorm/plans/microsoft-employee-hub/workspace-design.md
[hosts]: file:///Q:/solution%20designs/SPA%20brainstorm/plans/microsoft-employee-hub/host-and-data.md
[boards]: file:///Q:/solution%20designs/SPA%20brainstorm/plans/microsoft-employee-hub/experience-boards.html
[slt]: file:///Q:/solution%20designs/SPA%20brainstorm/plans/microsoft-employee-hub/leadership-board.html
[poc]: file:///Q:/git/spfx-full-screen-poc/README.md
[poc-home]: file:///Q:/git/spfx-full-screen-poc/solution/src/experiences/demos/experiences/company/README.md
[poc-hr]: file:///Q:/git/spfx-full-screen-poc/solution/src/experiences/demos/experiences/hr-web/README.md
[poc-tech]: file:///Q:/git/spfx-full-screen-poc/solution/src/experiences/demos/experiences/tech-web/README.md
[source-map]: file:///Q:/solution%20designs/SPA%20brainstorm/plans/microsoft-employee-hub/local-references.md
