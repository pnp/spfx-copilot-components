import {
  closestPointOnCard,
  findAnchorForPerson,
  focusPersonAnchor,
  isMapBackgroundRelease,
  isMapBackgroundTarget,
  layoutPinnedCard,
  placeLeaderLine,
  sameLeaderLine,
  sameMapFrame,
  shouldClosePinnedCard,
  type IMapAnchor
} from "./pinnedCard";

const card = { left: 40, top: 40, width: 316, height: 280 };

describe("pinned card leader line", () => {
  it("runs from the nearest card edge or corner to the pin, and follows a later transform", () => {
    const first = placeLeaderLine(card, { x: 400, y: 120 });
    expect(first.x1).toBe(356);
    expect(first.y1).toBe(120);
    expect(first.x2).toBe(400);
    expect(first.y2).toBe(120);

    const corner = placeLeaderLine(card, { x: 10, y: 10 });
    expect(corner.x1).toBe(40);
    expect(corner.y1).toBe(40);
    expect(corner.x2).toBe(10);
    expect(corner.y2).toBe(10);

    const moved = placeLeaderLine(card, { x: 500, y: 200 });
    expect(moved.x2).toBe(500);
    expect(moved.y2).toBe(200);
    expect(moved.x1).toBe(356);
  });

  it("keeps line endpoints matched to the same card rect and pin after a transform", () => {
    const viewport = { width: 800, height: 480 };
    const pin: IMapAnchor = { id: "chang", x: 400, y: 120, kind: "person" };
    const first = layoutPinnedCard(card, pin, viewport);
    expect(first.close).toBe(false);
    expect(first.leader).toEqual(placeLeaderLine(card, pin));
    const start = closestPointOnCard(card, pin);
    expect(first.leader && first.leader.x1).toBe(start.x);
    expect(first.leader && first.leader.y1).toBe(start.y);
    expect(first.leader && first.leader.x2).toBe(pin.x);
    expect(first.leader && first.leader.y2).toBe(pin.y);

    const moved: IMapAnchor = { id: "chang", x: 520, y: 260, kind: "person" };
    const second = layoutPinnedCard(card, moved, viewport);
    expect(second.close).toBe(false);
    const expected = placeLeaderLine(card, moved);
    expect(second.leader).toEqual(expected);
    const nextStart = closestPointOnCard(card, moved);
    expect(second.leader && second.leader.x1).toBe(nextStart.x);
    expect(second.leader && second.leader.y1).toBe(nextStart.y);
    expect(second.leader && second.leader.x2).toBe(520);
    expect(second.leader && second.leader.y2).toBe(260);
    expect(card.left).toBe(40);
    expect(card.top).toBe(40);
  });

  it("closes instead of drawing a line when the pin leaves the viewport", () => {
    const viewport = { width: 800, height: 480 };
    const gone: IMapAnchor = { id: "chang", x: 1200, y: 120, kind: "person" };
    expect(layoutPinnedCard(card, gone, viewport)).toEqual({ close: true });
    expect(layoutPinnedCard(card, undefined, viewport)).toEqual({ close: true });
  });
});

describe("pinned card auto-close and cluster anchoring", () => {
  const viewport = { width: 750, height: 420 };
  const person: IMapAnchor = { id: "maya-ellison", x: 200, y: 180, kind: "person" };
  const cluster: IMapAnchor = { id: "maya-ellison", x: 210, y: 190, kind: "cluster" };

  it("anchors the line to a cluster when the person is grouped after a zoom out", () => {
    expect(findAnchorForPerson([cluster], "maya-ellison")).toEqual(cluster);
    expect(shouldClosePinnedCard(cluster, viewport)).toBe(false);
  });

  it("prefers the person pin when both a pin and a cluster exist", () => {
    expect(findAnchorForPerson([cluster, person], "maya-ellison")).toEqual(person);
  });

  it("closes when the pin is outside the map viewport", () => {
    expect(shouldClosePinnedCard({ ...person, x: 200, y: 180 }, viewport)).toBe(false);
    expect(shouldClosePinnedCard({ ...person, x: 900, y: 180 }, viewport)).toBe(true);
    expect(shouldClosePinnedCard({ ...person, x: 200, y: -40 }, viewport)).toBe(true);
  });

  it("closes when the pin has gone behind the globe or is not drawn", () => {
    expect(shouldClosePinnedCard(undefined, viewport)).toBe(true);
    expect(findAnchorForPerson([{ id: "owen-blake", x: 10, y: 10, kind: "person" }], "maya-ellison")).toBeUndefined();
  });
});

describe("map background click versus drag", () => {
  it("treats a still pointer as a click and a moved pointer as a drag", () => {
    expect(isMapBackgroundRelease({ x: 100, y: 100 }, { x: 101, y: 102 })).toBe(true);
    expect(isMapBackgroundRelease({ x: 100, y: 100 }, { x: 108, y: 100 })).toBe(false);
  });
});

describe("map background target", () => {
  it("ignores pins, clusters, and the card, and accepts empty map surface", () => {
    const wrap = document.createElement("div");
    wrap.innerHTML = '<svg><g class="cluster" data-pn-pin="maya-ellison"></g><rect class="land"></rect></svg><div data-pn-card="true"></div>';
    const pin = wrap.querySelector(".cluster") as Element;
    const land = wrap.querySelector(".land") as Element;
    const card = wrap.querySelector("[data-pn-card]") as Element;
    expect(isMapBackgroundTarget(pin)).toBe(false);
    expect(isMapBackgroundTarget(card)).toBe(false);
    expect(isMapBackgroundTarget(land)).toBe(true);
    expect(isMapBackgroundTarget(undefined)).toBe(false);
  });
});

describe("focus return", () => {
  it("focuses the pin or list item for the person", () => {
    const wrap = document.createElement("div");
    const pin = document.createElement("button");
    pin.setAttribute("data-pn-pin", "maya-ellison");
    wrap.appendChild(pin);
    document.body.appendChild(wrap);
    try {
      expect(focusPersonAnchor(wrap, "maya-ellison")).toBe(true);
      expect(document.activeElement).toBe(pin);
    } finally {
      wrap.remove();
    }
  });
});

describe("frame and leader equality (stops map.update from re-rendering forever)", () => {
  const frame = { width: 800, height: 480, anchors: [{ id: "a", x: 10, y: 20, kind: "person" as const }] };

  it("treats a frame with the same pins as unchanged and a moved pin as changed", () => {
    expect(sameMapFrame(frame, { width: 800, height: 480, anchors: [{ id: "a", x: 10, y: 20, kind: "person" }] })).toBe(true);
    expect(sameMapFrame(frame, { width: 800, height: 480, anchors: [{ id: "a", x: 11, y: 20, kind: "person" }] })).toBe(false);
    expect(sameMapFrame(frame, { width: 801, height: 480, anchors: frame.anchors })).toBe(false);
    expect(sameMapFrame(frame, { width: 800, height: 480, anchors: [] })).toBe(false);
  });

  it("compares leader lines, including none", () => {
    const line = { x1: 1, y1: 2, x2: 3, y2: 4 };
    expect(sameLeaderLine(undefined, undefined)).toBe(true);
    expect(sameLeaderLine(line, undefined)).toBe(false);
    expect(sameLeaderLine(line, { ...line })).toBe(true);
    expect(sameLeaderLine(line, { ...line, y2: 5 })).toBe(false);
  });
});
