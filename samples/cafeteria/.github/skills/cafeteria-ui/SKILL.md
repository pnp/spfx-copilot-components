---
name: cafeteria-ui
description: Build or restyle UI in the cafeteria Copilot component to match the redesign (design tokens, gradient surface, now-serving board, cafeteria rows, dish rows, the 10 employee views). Use when asked to build, restyle, fix or review any screen or component under src/copilotComponents/cafeteria.
---

# Build cafeteria UI to the design spec

Use this workflow for any UI task in `src/copilotComponents/cafeteria/`.

## 1. Load the spec

Read, in this order, only what the task needs:

1. [Design index and build order](../../../docs/design/README.md)
2. [Principles](../../../docs/design/01-principles.md): always
3. [Tokens and theme code](../../../docs/design/02-tokens.md): for any styling
4. [Components](../../../docs/design/03-components.md): for the building block being built or used
5. [Views](../../../docs/design/04-views.md): for the screen being built
6. [Copy and accessibility](../../../docs/design/05-copy-and-accessibility.md): for any user-facing text

The visual reference is `docs/design/mockup/cafeteria-copilot-redesign-mockup.html`. Search it for the matching CSS class (for example `.crow`, `.board`, `.drow`) when you need an exact measurement.

## 2. Check what exists

- Open `components/CafeteriaApp.tsx`, `models/types.ts` and the files in `components/common/`.
- If the building block already exists, restyle or extend it. Don't make a parallel copy.
- If the task needs a component listed under **Depends on** in `03-components.md`, build that first.

## 3. Build

- Follow `.github/instructions/cafeteria-ui.instructions.md` (tokens only, `makeStyles`, buttons, loc strings).
- Put shared blocks in `components/ui/`, views in `components/views/`.
- Props must match the interfaces in `03-components.md`. If you need a prop the spec doesn't list, add it as optional and say so in your summary.
- Data that the model doesn't have yet (walk times, confirmed allergens, ratings count) comes from the service with a safe fallback. Mark gaps with `// TODO(confirm): …`.

## 4. Verify

1. `npm run build` passes with no new lint warnings.
2. Walk the checklist for the component or view in `03-components.md` / `04-views.md`.
3. Check both themes and both display modes (`npm run start`, then the Copilot debug flow).
4. Check keyboard: Tab reaches every control in visual order; focus ring visible on the gradient.

## 5. Report

Reply with: files changed, what matches the spec, anything that deviates and why, and any `TODO(confirm)` left behind.
