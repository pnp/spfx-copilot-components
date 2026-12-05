import { absorbMapGesture, CARD_MARGIN, CARD_WIDTH, isPeopleNetworkCardEvent, placeHoverCard } from "./cardPlacement";

function box(placement: { left: number; top: number; width: number; maxHeight: number }, viewport: { width: number; height: number }): void {
  expect(placement.left).toBeGreaterThanOrEqual(CARD_MARGIN);
  expect(placement.top).toBeGreaterThanOrEqual(CARD_MARGIN);
  expect(placement.left + placement.width).toBeLessThanOrEqual(viewport.width - CARD_MARGIN + 0.01);
  expect(placement.top + placement.maxHeight).toBeLessThanOrEqual(viewport.height - CARD_MARGIN + 0.01);
  expect(placement.maxHeight).toBeGreaterThan(0);
  expect(placement.width).toBeLessThanOrEqual(CARD_WIDTH);
}

describe("hover card placement", () => {
  const viewport = { width: 750, height: 420 };

  it("keeps a mid-map card below the anchor and caps height to the remaining map", () => {
    const placement = placeHoverCard({ x: 120, y: 80 }, viewport);
    expect(placement.flipped).toBe(false);
    expect(placement.top).toBe(80);
    expect(placement.maxHeight).toBe(viewport.height - CARD_MARGIN - 80);
    box(placement, viewport);
  });

  it("flips the card up when the anchor is near the bottom of a short map", () => {
    const placement = placeHoverCard({ x: 80, y: 360 }, viewport);
    expect(placement.flipped).toBe(true);
    expect(placement.top).toBe(CARD_MARGIN);
    expect(placement.maxHeight).toBe(360 - CARD_MARGIN);
    expect(placement.top + placement.maxHeight).toBeLessThanOrEqual(360);
    box(placement, viewport);
  });

  it("shifts the card left when it would overflow the right edge", () => {
    const placement = placeHoverCard({ x: 700, y: 40 }, viewport);
    expect(placement.left + placement.width).toBeLessThanOrEqual(viewport.width - CARD_MARGIN);
    expect(placement.left).toBe(viewport.width - CARD_WIDTH - CARD_MARGIN);
    box(placement, viewport);
  });

  it("fits a Copilot-sized map without exceeding the viewport", () => {
    const short = { width: 520, height: 360 };
    const bottom = placeHoverCard({ x: 40, y: 330 }, short);
    const side = placeHoverCard({ x: 500, y: 200 }, short);
    box(bottom, short);
    box(side, short);
    expect(bottom.flipped).toBe(true);
    expect(bottom.maxHeight).toBeLessThanOrEqual(short.height - CARD_MARGIN * 2);
  });
});

describe("card gesture handling", () => {
  it("stops a wheel event from reaching a map listener without preventing default", () => {
    const reachedMap = jest.fn();
    const host = document.createElement("div");
    host.addEventListener("wheel", reachedMap);
    document.body.appendChild(host);
    try {
      const card = document.createElement("div");
      card.setAttribute("data-pn-card", "true");
      card.addEventListener("wheel", (event) => absorbMapGesture(event));
      host.appendChild(card);
      const body = document.createElement("div");
      card.appendChild(body);
      const event = new WheelEvent("wheel", { bubbles: true, deltaY: 80, cancelable: true });
      body.dispatchEvent(event);
      expect(reachedMap).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(false);
      expect(isPeopleNetworkCardEvent(event)).toBe(true);
    } finally {
      host.remove();
    }
  });

  it("does not treat a map-target wheel event as a card gesture", () => {
    const event = new WheelEvent("wheel", { bubbles: true, deltaY: 80, cancelable: true });
    Object.defineProperty(event, "target", { value: document.createElement("svg") });
    expect(isPeopleNetworkCardEvent(event)).toBe(false);
  });
});
