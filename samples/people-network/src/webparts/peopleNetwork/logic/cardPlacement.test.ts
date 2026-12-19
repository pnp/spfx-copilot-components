import { absorbMapGesture, CARD_MARGIN, CARD_PIN_GAP, CARD_WIDTH, isPeopleNetworkCardEvent, PIN_OUTER_RADIUS, placeCardClearOfPin, placeHoverCard } from "./cardPlacement";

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

describe("card placement clear of its pin", () => {
  const radius = 21;

  function coversPin(placement: { left: number; top: number; width: number; maxHeight: number }, pin: { x: number; y: number }, height: number): boolean {
    const bottom = placement.top + Math.min(placement.maxHeight, height);
    const overlapsX = pin.x + radius > placement.left && pin.x - radius < placement.left + placement.width;
    const overlapsY = pin.y + radius > placement.top && pin.y - radius < bottom;
    return overlapsX && overlapsY;
  }

  function gapToPin(placement: { left: number; top: number; width: number }, pin: { x: number; y: number }): number {
    const right = placement.left + placement.width;
    if (placement.left >= pin.x) {
      return placement.left - pin.x;
    }
    if (right <= pin.x) {
      return pin.x - right;
    }
    return placement.top - pin.y;
  }

  it("puts the card to the right of the pin with a visible gap at Stockholm zoom on a SharePoint page", () => {
    const viewport = { width: 1070, height: 560 };
    const pin = { x: 520, y: 260 };
    const placement = placeCardClearOfPin(pin, viewport, radius);
    expect(placement.side).toBe("right");
    expect(placement.left).toBeGreaterThanOrEqual(pin.x + radius + CARD_PIN_GAP);
    expect(coversPin(placement, pin, 420)).toBe(false);
    expect(gapToPin(placement, pin)).toBeGreaterThanOrEqual(radius + CARD_PIN_GAP);
    box(placement, viewport);
  });

  it("uses the left side when the pin is near the right edge", () => {
    const viewport = { width: 900, height: 560 };
    const pin = { x: 820, y: 240 };
    const placement = placeCardClearOfPin(pin, viewport, radius);
    expect(placement.side).toBe("left");
    expect(placement.left + placement.width).toBeLessThanOrEqual(pin.x - radius - CARD_PIN_GAP);
    expect(coversPin(placement, pin, 420)).toBe(false);
    box(placement, viewport);
  });

  it("goes below or above the pin on a narrow Copilot inline map where neither side fits", () => {
    const viewport = { width: 420, height: 620 };
    const pin = { x: 210, y: 200 };
    const placement = placeCardClearOfPin(pin, viewport, radius);
    expect(["below", "above"]).toContain(placement.side);
    expect(coversPin(placement, pin, 300)).toBe(false);
    if (placement.side === "below") {
      expect(placement.top).toBeGreaterThanOrEqual(pin.y + radius + CARD_PIN_GAP);
    } else {
      expect(placement.top + placement.maxHeight).toBeLessThanOrEqual(pin.y - radius - CARD_PIN_GAP);
    }
    box(placement, viewport);
  });

  it("keeps the default pin radius when none is given", () => {
    const placement = placeCardClearOfPin({ x: 300, y: 200 }, { width: 1000, height: 600 });
    expect(placement.left).toBe(300 + PIN_OUTER_RADIUS + CARD_PIN_GAP);
  });

  it("never covers the pin across a grid of pin positions and map sizes", () => {
    const viewports = [{ width: 1280, height: 812 }, { width: 760, height: 520 }, { width: 420, height: 380 }, { width: 330, height: 300 }];
    viewports.forEach((viewport) => {
      for (let x = 10; x < viewport.width; x += 37) {
        for (let y = 10; y < viewport.height; y += 41) {
          const placement = placeCardClearOfPin({ x, y }, viewport, radius);
          expect(coversPin(placement, { x, y }, Math.min(placement.maxHeight, 260))).toBe(false);
          expect(placement.left).toBeGreaterThanOrEqual(CARD_MARGIN);
          expect(placement.left + placement.width).toBeLessThanOrEqual(viewport.width - CARD_MARGIN + 0.01);
          expect(placement.top).toBeGreaterThanOrEqual(CARD_MARGIN);
        }
      }
    });
  });
});
