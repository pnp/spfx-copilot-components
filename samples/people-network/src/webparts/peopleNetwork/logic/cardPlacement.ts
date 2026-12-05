/** Default hover-card width, matching the stylesheet. */
export const CARD_WIDTH = 316;

/** Gap between the card and the edge of the map viewport. */
export const CARD_MARGIN = 8;

export interface ICardAnchor {
  x: number;
  y: number;
}

export interface ICardViewport {
  width: number;
  height: number;
}

export interface ICardPlacement {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  /** True when the card is opened upward because there is more room above the anchor. */
  flipped: boolean;
}

/**
 * Places a hover or pinned card inside the map viewport (the map panel, not the
 * page or the time strip). If it would run off the bottom, it flips up. If it
 * would run off the right, it shifts left. maxHeight is the remaining height so
 * the card body can scroll instead of being clipped.
 */
export function placeHoverCard(anchor: ICardAnchor, viewport: ICardViewport): ICardPlacement {
  const margin = CARD_MARGIN;
  const viewW = Math.max(0, viewport.width);
  const viewH = Math.max(0, viewport.height);
  const width = Math.max(0, Math.min(CARD_WIDTH, viewW - margin * 2));
  let left = anchor.x;
  if (left + width + margin > viewW) {
    left = viewW - width - margin;
  }
  if (left < margin) {
    left = margin;
  }

  const spaceBelow = viewH - margin - anchor.y;
  const spaceAbove = Math.max(0, anchor.y - margin);
  const flipNeed = Math.max(180, viewH * 0.4);
  const flipped = spaceBelow < spaceAbove && spaceBelow < flipNeed;

  if (!flipped) {
    const top = Math.min(Math.max(anchor.y, margin), Math.max(margin, viewH - margin - 80));
    const maxHeight = Math.max(0, viewH - margin - top);
    return { left, top, width, maxHeight, flipped: false };
  }
  const maxHeight = Math.max(0, spaceAbove);
  const top = Math.max(margin, anchor.y - maxHeight);
  return { left, top, width, maxHeight: Math.max(0, anchor.y - top), flipped: true };
}

/** Selector for the hover or pinned people card. Used so map zoom can ignore card gestures. */
export const PEOPLE_NETWORK_CARD_SELECTOR = "[data-pn-card]";

/** True when a pointer or wheel event started inside the people card. */
export function isPeopleNetworkCardEvent(event: Event): boolean {
  const target = event.target as Element | undefined;
  return !!(target && typeof target.closest === "function" && target.closest(PEOPLE_NETWORK_CARD_SELECTOR));
}

/**
 * Keeps a wheel or touch gesture on the card from reaching the map, without
 * calling preventDefault, so the card body can still scroll natively.
 */
export function absorbMapGesture(event: { stopPropagation: () => void }): void {
  event.stopPropagation();
}
