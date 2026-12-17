# Checkpoint: Create your first Copilot UX component

This folder contains the **zava-it-concierge** project as it is at the end of the exercise **Create your first Copilot UX component** in the Microsoft Learn module *Build Copilot UX components with the SharePoint Framework*. It has the generated RequestForm demo component, the Zava IT Concierge agent definition, and `src/config.ts` with the site URL.

Use it to compare your code with the expected result, or as a starting point for the next exercise. The next exercise, **Build the IT request form**, replaces the demo UI with the IT request form, gets the user from Microsoft Graph, and saves requests to the IT Requests list.

The completed solution is in the [root folder of this sample](../../README.md). For compatibility, prerequisites, and help, see the [sample README](../../README.md).

## Minimal path to awesome

- Clone this repository, or [download this sample as a .ZIP file](https://pnp.github.io/download-partial/?url=https://github.com/pnp/spfx-copilot-components/tree/main/samples/mslearn-module-copilot-ux-components) and unzip it.
- From your command line, change to the `samples/mslearn-module-copilot-ux-components/checkpoints/3-exercise-create-project` folder.
- Ensure that you're using a supported Node.js version. If you use nvm, run `nvm use`.
- Set `SITE_URL` in `src/config.ts` to the URL of the site that has the IT Requests list.
- Set the `SPFX_SERVE_TENANT_DOMAIN` environment variable to your SharePoint Online domain, for example `contoso.sharepoint.com`.
- In the command line, run:
  - `npm install`
  - `npm run start`
- To build a deployable package, run `npm run build`. The package is saved in the `sharepoint/solution` folder.
