import {
  findAnchorForPerson,
  focusPersonAnchor,
  isMapBackgroundRelease,
  isMapBackgroundTarget,
  placeLeaderLine,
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
