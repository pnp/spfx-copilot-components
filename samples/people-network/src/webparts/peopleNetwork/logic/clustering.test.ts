import { buildClusters, clusterLevel, flowerOffset } from "./clustering";
import { type IClusterInput } from "./clustering";

const PEOPLE: IClusterInput[] = [
  { id: "maya", lon: -0.1276, lat: 51.5072, clusterKey: "London", region: "Europe" },
  { id: "owen", lon: -0.1276, lat: 51.5072, clusterKey: "London", region: "Europe" },
  { id: "lena", lon: 13.405, lat: 52.52, clusterKey: "Berlin", region: "Europe" },
  { id: "elena", lon: -74.006, lat: 40.7128, clusterKey: "New York", region: "North America" }
];

describe("clustering", () => {
  it("splits region, city, and person levels at the prototype zoom thresholds", () => {
    expect(clusterLevel(1)).toBe("region");
    expect(clusterLevel(2.04)).toBe("region");
    expect(clusterLevel(2.05)).toBe("city");
    expect(clusterLevel(5.19)).toBe("city");
    expect(clusterLevel(5.2)).toBe("person");
    expect(clusterLevel(14)).toBe("person");
  });

  it("groups a quiet world view by region", () => {
    const clusters = buildClusters(PEOPLE, 1);
    expect(clusters.map((cluster) => cluster.level)).toEqual(["region", "region"]);
    const europe = clusters.find((cluster) => cluster.name === "Europe");
    const america = clusters.find((cluster) => cluster.name === "North America");
    expect(europe && europe.people).toHaveLength(3);
    expect(america && america.people).toHaveLength(1);
  });

  it("splits a region into city clusters", () => {
    const clusters = buildClusters(PEOPLE, 3.4);
    expect(clusters).toHaveLength(3);
    const london = clusters.find((cluster) => cluster.name === "London");
    expect(london && london.level).toBe("city");
    expect(london && london.people).toHaveLength(2);
    expect(clusters.find((cluster) => cluster.name === "Berlin")).toBeDefined();
  });

  it("opens a city into one marker per person with a flower offset", () => {
    const clusters = buildClusters(PEOPLE, 14);
    expect(clusters).toHaveLength(4);
    const london = clusters.filter((cluster) => cluster.clusterKey === "London");
    expect(london).toHaveLength(2);
    expect(london[0].offsetX === london[1].offsetX && london[0].offsetY === london[1].offsetY).toBe(false);
    const alone = flowerOffset(0, 1);
    expect(alone).toEqual({ x: 0, y: 0 });
    const pair = flowerOffset(0, 2);
    expect(Math.abs(pair.y)).toBeGreaterThan(0);
  });
});
