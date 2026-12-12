# Copilot instructions: cafeteria-copilot

## What this project is

An SPFx **SharePoint Copilot App**: one Copilot component (`CafeteriaCopilotComponent`, `copilotType: "Ux"`) rendered by a declarative agent inside Microsoft 365 Copilot. Employees use it to find cafeterias, see menus, check allergens and rate dishes. It renders in two display modes, **inline** (a card in the chat) and **fullscreen**. The platform is in preview.

## Stack (do not change versions)

- SPFx `1.24.0-beta.2` (`@microsoft/sp-copilot-component`), Heft build, Node `>=22.14.0 <23`
- React 17.0.1, TypeScript 5.3
- Fluent UI React v9 (`@fluentui/react-components`), styling with `makeStyles` + `shorthands` + `tokens` (Griffel)
- Icons: `react-icons/fa6` only
- Tool schemas: Zod + `zod-to-json-schema`

Commands: `npm run build`, `npm run start`, `npm run lint`, `npm run package`.

## Where things live

```text
src/copilotComponents/cafeteria/
  CafeteriaCopilotComponent.tsx            component entry; FluentProvider; theme detection
  CafeteriaCopilotComponent.manifest.json  tools (name, description, schema)
  CafeteriaCopilotComponentProperties.ts   Zod schemas per tool
  components/CafeteriaApp.tsx              shell; startingView(toolName) picks the view
  components/common/                       shared building blocks (Badges, FoodThumb, EmptyState …)
  components/featured/                     FeaturedCarousel, FeaturedFoodCard
  models/types.ts                          ICafeteria, IMenu, IMenuItem, ViewKey …
  services/                                ICafeteriaService, MockCafeteriaService
  utils/                                   dates, format, hours
docs/design/                               THE DESIGN SPEC — read before any UI work
```

## Golden rules for UI work

1. **The design spec is the source of truth.** Read `docs/design/README.md`, then the files it points to. Match `docs/design/mockup/cafeteria-copilot-redesign-mockup.html`.
2. **Tokens, never hex.** Use the `cc` design tokens from `theme/` (see `docs/design/02-tokens.md`) and Fluent `tokens`. No colour literals in component files.
3. **Answer first, less detail.** Every view leads with the answer to the user's question. Don't add fields the spec doesn't list.
4. **Inline is small, fullscreen is roomy.** Inline caps lists (see `04-views.md`); fullscreen uses the three-pane layout.
5. **Light and dark.** Every component must work in both themes; the theme comes from `CafeteriaCopilotComponent._isDarkTheme()`.
6. **Accessible by default.** Real `<button>`s, visible focus, text alternatives for colour and icons, `prefers-reduced-motion` respected.
7. **Strings in `loc/`.** User-facing text goes in `loc/en-us.js` + `mystrings.d.ts`.
8. **Never invent data or APIs.** Unknown host capabilities and data fields are `[confirm]` items: leave `// TODO(confirm): …` and fall back gracefully.
9. **Tool behaviour.** `rate_dish` and `manage_cafeteria_data` never write on invocation (`confirmed: false`); writes happen only on a button press in the component.
10. **Small, reviewable changes.** One component or one view per change; build after each.
