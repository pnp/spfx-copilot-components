---
applyTo: "src/copilotComponents/cafeteria/**"
description: Design-system rules for every UI file in the cafeteria Copilot component.
---

# Cafeteria UI rules

Apply these whenever you create or edit a file in `src/copilotComponents/cafeteria/`. Full spec: [docs/design/README.md](../../docs/design/README.md).

## Styling

- Style with `makeStyles` from `@fluentui/react-components`. Use `shorthands` for padding, margin, border, borderRadius, gap and overflow (the repo pattern).
- Colours, gradients, radii, shadows and fonts come from `ccVars` in `theme/tokens.ts` (CSS custom properties set by `CafeteriaSurface`) or from Fluent `tokens`. **No hex, rgb or named colours in component files.**
- Display font (`ccVars.fontDisplay`) is only for headlines, big numbers and walk-time figures. Body text uses `tokens.fontFamilyBase`. Times and prices use `ccVars.fontMono` with `fontVariantNumeric: 'tabular-nums'`.
- Radii: component root `ccVars.radiusXl` (20px), rows and sections `ccVars.radiusL` (14px), photos in rows 12px, pills `tokens.borderRadiusCircular`.
- Layout responds to the **component's own width**, not the window: use the `useSizeClass(ref)` hook (`narrow` < 420px, `medium` 420–639px, `wide` 640–899px, `xwide` ≥ 900px).

## Structure

- One component per file, `PascalCase.tsx`, named export, props interface `I<Name>Props` above it.
- Shared building blocks go in `components/ui/`. Views go in `components/views/<ViewName>View.tsx`.
- Reuse before you add: `FoodThumb` becomes `FoodImage`; `Badges` keep their logic and get the new look; `EmptyState`, `Skeletons`, `PreviewBanner`, `ErrorBoundary` stay.
- Views read data through `useApp().service` and the hooks in `hooks/`. No fetches inside leaf components.

## Behaviour

- Clickable things are `<button>` (or Fluent `Button`), never a `div` with `onClick`.
- Every colour-coded state also has text: the veg mark has `aria-label`, status lines have words, sold-out says "Sold out".
- Animations: only the live dot pulse and 150 ms hover lift. Wrap both in `@media (prefers-reduced-motion: no-preference)`.
- Inline mode: keep `useInlineContentSize` working; never set a fixed height inline.
- Fullscreen: use `useFullscreenHeight`; panes scroll independently.

## Don't

- Don't show rating, cuisines, seats or description on cafeteria rows (they live on the details view only).
- Don't add a cart, checkout or ordering UI.
- Don't use `react-icons` packs other than `fa6`.
- Don't say "saved" in UI or agent text before the save call succeeds.
