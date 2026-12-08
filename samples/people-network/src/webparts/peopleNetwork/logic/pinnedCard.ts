/** Movement, in CSS pixels, above which a pointer gesture is treated as a pan, not a click. */
export const MAP_CLICK_SLOP = 4;

/** Pins this far outside the map panel, in CSS pixels, count as off the viewport. */
export const VIEWPORT_MARGIN = 8;

/** Fade duration when the pin leaves the map or goes behind the globe. */
export const CARD_FADE_MS = 150;

export const CLOSE_LABEL = "Close";

export interface IMapAnchor {
  id: string;
  x: number;
  y: number;
  kind: "person" | "cluster";
}

export interface IMapFrame {
  width: number;
  height: number;
  anchors: IMapAnchor[];
}

export interface ILeaderLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** True when two frames put every pin at the same place. Used to skip no-op React state updates. */
export function sameMapFrame(a: IMapFrame, b: IMapFrame): boolean {
  if (a === b) {
    return true;
  }
  if (a.width !== b.width || a.height !== b.height || a.anchors.length !== b.anchors.length) {
    return false;
  }
  for (let index = 0; index < a.anchors.length; index += 1) {
    const left = a.anchors[index];
    const right = b.anchors[index];
    if (left.id !== right.id || left.kind !== right.kind || left.x !== right.x || left.y !== right.y) {
      return false;
    }
  }
  return true;
}

export function sameLeaderLine(a: ILeaderLine | undefined, b: ILeaderLine | undefined): boolean {
  if (!a || !b) {
    return !a && !b;
  }
  return a.x1 === b.x1 && a.y1 === b.y1 && a.x2 === b.x2 && a.y2 === b.y2;
}

export interface ICardRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The drawn pin or cluster that represents a person in the current map frame. */
export function findAnchorForPerson(anchors: IMapAnchor[], personId: string): IMapAnchor | undefined {
  let cluster: IMapAnchor | undefined;
  for (let index = 0; index < anchors.length; index += 1) {
    const anchor = anchors[index];
    if (anchor.id !== personId) {
      continue;
    }
    if (anchor.kind === "person") {
      return anchor;
    }
    if (!cluster) {
      cluster = anchor;
    }
  }
  return cluster;
}

export function isAnchorInViewport(
  anchor: { x: number; y: number },
  viewport: { width: number; height: number },
  margin: number = VIEWPORT_MARGIN
): boolean {
  return anchor.x >= -margin
    && anchor.y >= -margin
    && anchor.x <= viewport.width + margin
    && anchor.y <= viewport.height + margin;
}

/**
 * Close the pinned card when the person has no visible anchor (behind the globe
 * or not drawn) or when the pin or cluster sits outside the map panel.
 */
export function shouldClosePinnedCard(
  anchor: IMapAnchor | undefined,
  viewport: { width: number; height: number }
): boolean {
  if (!anchor) {
    return true;
  }
  return !isAnchorInViewport(anchor, viewport);
}

/** True when a pointer was released almost where it started, so this is a click, not a drag. */
export function isMapBackgroundRelease(
  start: { x: number; y: number },
  end: { x: number; y: number },
  slop: number = MAP_CLICK_SLOP
): boolean {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  return (dx * dx) + (dy * dy) <= slop * slop;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Closest point on the card rectangle to the pin, including corners and edges. */
export function closestPointOnCard(card: ICardRect, pin: { x: number; y: number }): { x: number; y: number } {
  const right = card.left + card.width;
  const bottom = card.top + card.height;
  const insideX = pin.x >= card.left && pin.x <= right;
  const insideY = pin.y >= card.top && pin.y <= bottom;
  if (insideX && insideY) {
    const toLeft = pin.x - card.left;
    const toRight = right - pin.x;
    const toTop = pin.y - card.top;
    const toBottom = bottom - pin.y;
    const nearest = Math.min(toLeft, toRight, toTop, toBottom);
    if (nearest === toLeft) {
      return { x: card.left, y: pin.y };
    }
    if (nearest === toRight) {
      return { x: right, y: pin.y };
    }
    if (nearest === toTop) {
      return { x: pin.x, y: card.top };
    }
    return { x: pin.x, y: bottom };
  }
  return {
    x: clamp(pin.x, card.left, right),
    y: clamp(pin.y, card.top, bottom)
  };
}

/**
 * A line from the nearest card edge or corner to the person's current pin
 * (or the cluster that currently holds them).
 */
export function placeLeaderLine(card: ICardRect, pin: { x: number; y: number }): ILeaderLine {
  const start = closestPointOnCard(card, pin);
  return { x1: start.x, y1: start.y, x2: pin.x, y2: pin.y };
}

export interface IPinnedCardLayout {
  close: boolean;
  leader?: ILeaderLine;
}

/**
 * Leader line for a pinned card after a map transform. Card position is the
 * already-placed rectangle (the card stays put). The pin is the current
 * person or cluster anchor. Both ends come from these same numbers.
 */
export function layoutPinnedCard(
  card: ICardRect | undefined,
  anchor: IMapAnchor | undefined,
  viewport: { width: number; height: number }
): IPinnedCardLayout {
  if (shouldClosePinnedCard(anchor, viewport)) {
    return { close: true };
  }
  if (!card || !anchor) {
    return { close: false };
  }
  return { close: false, leader: placeLeaderLine(card, { x: anchor.x, y: anchor.y }) };
}

/** True when the event target is empty map surface, not a pin, cluster, or the card. */
export function isMapBackgroundTarget(target: EventTarget | undefined): boolean {
  if (!(target instanceof Element)) {
    return false;
  }
  return !target.closest(".cluster, .you, [data-pn-card]");
}

function escapeAttributeSelector(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/** Move keyboard focus back to the person pin, cluster, or list row after the card closes. */
export function focusPersonAnchor(root: ParentNode | undefined, personId: string): boolean {
  if (!root) {
    return false;
  }
  const safe = escapeAttributeSelector(personId);
  const node = root.querySelector(`[data-pn-pin="${safe}"], [data-pn-pins~="${safe}"]`);
  const focusable = node as { focus?: () => void } | undefined;
  if (focusable && typeof focusable.focus === "function") {
    focusable.focus();
    return true;
  }
  return false;
}
