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

/** Outer radius of a person pin, in CSS pixels, plus a little for its stroke. */
export const PIN_OUTER_RADIUS = 20;

/** Visible gap between the pin's outer edge and the nearest card edge. */
export const CARD_PIN_GAP = 14;

export interface IPinPlacement extends ICardPlacement {
  /** Where the card was put relative to the pin. */
  side: "right" | "left" | "below" | "above";
}

function clampValue(value: number, min: number, max: number): number {
  return Math.min(Math.max(min, max), Math.max(min, value));
}

/**
 * Places a card beside its pin so the card never covers the pin it belongs to.
 * Tries the right side first, then left, below, and above, and keeps the side
 * that fits inside the map viewport with a visible gap. When no side fits
 * completely (very small maps), it picks the side with the most room and keeps
 * the card inside the viewport. maxHeight is the space left for the card.
 */
export function placeCardClearOfPin(
  pin: ICardAnchor,
  viewport: ICardViewport,
  pinRadius: number = PIN_OUTER_RADIUS
): IPinPlacement {
  const margin = CARD_MARGIN;
  const viewW = Math.max(0, viewport.width);
  const viewH = Math.max(0, viewport.height);
  const width = Math.max(0, Math.min(CARD_WIDTH, viewW - margin * 2));
  const reach = Math.max(0, pinRadius) + CARD_PIN_GAP;
  const usableH = Math.max(0, viewH - margin * 2);
  // A card wants at least this much height before a side counts as a good fit.
  const wantedH = Math.min(220, usableH);

  const rightLeft = pin.x + reach;
  const leftLeft = pin.x - reach - width;
  const belowTop = pin.y + reach;
  const aboveBottom = pin.y - reach;

  const sideTop = clampValue(pin.y - 40, margin, Math.max(margin, viewH - margin - wantedH));
  const centeredLeft = clampValue(pin.x - width / 2, margin, Math.max(margin, viewW - margin - width));

  const options: Array<{ side: IPinPlacement["side"]; fits: boolean; room: number; left: number; top: number; maxHeight: number }> = [
    {
      side: "right",
      fits: rightLeft + width <= viewW - margin,
      room: viewW - margin - rightLeft,
      left: rightLeft,
      top: sideTop,
      maxHeight: Math.max(0, viewH - margin - sideTop)
    },
    {
      side: "left",
      fits: leftLeft >= margin,
      room: leftLeft + width - margin,
      left: leftLeft,
      top: sideTop,
      maxHeight: Math.max(0, viewH - margin - sideTop)
    },
    {
      side: "below",
      fits: viewH - margin - belowTop >= wantedH,
      room: viewH - margin - belowTop,
      left: centeredLeft,
      top: belowTop,
      maxHeight: Math.max(0, viewH - margin - belowTop)
    },
    {
      side: "above",
      fits: aboveBottom - margin >= wantedH,
      room: aboveBottom - margin,
      left: centeredLeft,
      top: Math.max(margin, aboveBottom - Math.max(wantedH, Math.min(usableH, 420))),
      maxHeight: Math.max(0, aboveBottom - margin)
    }
  ];

  let chosen = options.filter((option) => option.fits)[0];
  if (!chosen) {
    chosen = options.slice().sort((a, b) => b.room - a.room)[0];
  }
  const left = clampValue(chosen.left, margin, Math.max(margin, viewW - margin - width));
  let top = chosen.top;
  let maxHeight = chosen.maxHeight;
  if (chosen.side === "above") {
    // Keep the bottom edge above the pin.
    const bottom = Math.max(margin, aboveBottom);
    maxHeight = Math.max(0, bottom - margin);
    top = margin;
  } else {
    top = clampValue(top, margin, Math.max(margin, viewH - margin - 40));
    maxHeight = Math.max(0, viewH - margin - top);
    if (chosen.side === "below") {
      top = clampValue(belowTop, margin, Math.max(margin, viewH - margin - 40));
      maxHeight = Math.max(0, viewH - margin - top);
    }
  }
  // Last resort on a tiny map: if the clamped card still covers the pin, push it below or above the pin.
  const covers = pin.x + pinRadius > left && pin.x - pinRadius < left + width
    && pin.y + pinRadius > top && pin.y - pinRadius < top + Math.min(maxHeight, wantedH);
  if (covers) {
    if (viewH - margin - belowTop >= aboveBottom - margin) {
      top = clampValue(belowTop, margin, Math.max(margin, viewH - margin - 40));
      maxHeight = Math.max(0, viewH - margin - top);
      chosen = options[2];
    } else {
      top = margin;
      maxHeight = Math.max(0, aboveBottom - margin);
      chosen = options[3];
    }
  }
  return {
    left,
    top,
    width,
    maxHeight,
    flipped: chosen.side === "above",
    side: chosen.side
  };
}
