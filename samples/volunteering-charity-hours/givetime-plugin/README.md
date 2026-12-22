# GiveTime Plugin — manual plug-in package

This folder holds the manually packaged **GiveTime Plugin** Microsoft 365 app. It adds an included agent, **GiveTime Plugin**, that routes to the same three SPFx Copilot Components as the baseline **GiveTime** agent. SPFx 1.24.2 does not generate this ZIP.

All data is fictional demo data. Nothing here is real.

| Item | Value |
| --- | --- |
| Plug-in app ID | `3820745e-3b09-4ae7-b69b-c0651da98c84` |
| Baseline app ID (do not reuse) | `d087d765-f2a0-439c-a287-60b6ff73a13b` |
| Solution ID | `1a293406-b315-417c-a1f4-5a97f4b8582d` |
| Connector ID | `givetime-tools` |
| Namespace | `giveTimePlugin` |

## Files

The ZIP contains exactly five root files: `manifest.json`, `declarativeAgent.json`, `ai-plugin.json`, `color.png` (192×192) and `outline.png` (32×32, white on transparent).

## Prerequisites

1. Build and package the solution from the sample root, then upload `sharepoint/solution/givetime-volunteering-charity-hours.sppkg` to the tenant App Catalog and approve it.
2. Copilot licences for the test users, and the SharePoint Copilot component host enabled in the tenant.
3. PowerShell 5.1 or later.

## Generate a package

From this folder:

```powershell
# Non-routable review package (https://spfx-review.invalid). For inspection only.
./Package-Plugin.ps1 -Review

# Tenant package. Use the root site host, not -admin or -my.
./Package-Plugin.ps1 -TenantUrl https://<tenant>.sharepoint.com
```

The script validates identities, file references, endpoint URLs (both are substituted together and must match) and legal URLs, then writes a ZIP with the five root files. It refuses to overwrite a tracked file. The output is git-ignored: `givetime-plugin-review.zip` and `givetime-plugin.zip`. Never commit a tenant ZIP or a tenant URL.

## Upload and roll out

1. Microsoft 365 admin centre → **Settings** → **Integrated apps** → **Upload custom apps** → choose `givetime-plugin.zip`.
2. Assign it to a **scoped test group** first, not everyone.
3. Wait for propagation, then start a new Copilot chat.
4. Remove the app from the group when testing ends.

## Acceptance prompts

Run each in the **GiveTime Plugin** included agent, in standard **Chat**, and in **Cowork**. Each should open a GiveTime component with a one-sentence reply that makes no claims about counts, places or hours.

| Prompt | Expected |
| --- | --- |
| Find volunteering opportunities | Discovery card |
| Show team volunteering options | Discovery filtered to team-friendly |
| Show my volunteering | My volunteering summary |
| Show my volunteering impact this year | Impact summary |
| Log 3 hours of volunteering | Draft with hours prefilled, review required |
| Find volunteering near me | Discovery card with no location inferred |

Must **not** route: donations, payroll giving, volunteering-leave policy, manager approval, coordinator tasks, background-check processing, other people's volunteering, general charity advice.

Writes (sign-up, waitlist, cancellation, hours) always need review, explicit confirmation and a receipt in the component.
