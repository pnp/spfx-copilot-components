/** Zoom thresholds match the approved prototype. */

export const REGION_ZOOM = 2.05;
export const CITY_ZOOM = 5.2;
export const PERSON_SPREAD = 26;

export type ClusterLevel = "region" | "city" | "person";

export interface IClusterInput {
  id: string;
  lon: number;
  lat: number;
  clusterKey: string;
  region: string;
}

export interface ICluster {
  id: string;
  level: ClusterLevel;
  name: string;
  lon: number;
  lat: number;
  people: IClusterInput[];
  clusterKey: string;
  region: string;
  personId?: string;
  offsetX: number;
  offsetY: number;
}

export function clusterLevel(zoom: number): ClusterLevel {
  if (zoom < REGION_ZOOM) {
    return "region";
  }
  if (zoom < CITY_ZOOM) {
    return "city";
  }
  return "person";
}

export function flowerOffset(index: number, count: number, spread: number = PERSON_SPREAD): { x: number; y: number } {
  if (count <= 1) {
    return { x: 0, y: 0 };
  }
  const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
  return { x: Math.cos(angle) * spread, y: Math.sin(angle) * spread };
}

function mean(people: IClusterInput[]): { lon: number; lat: number } {
  let lon = 0;
  let lat = 0;
  people.forEach((person) => {
    lon += person.lon;
    lat += person.lat;
  });
  const count = people.length || 1;
  return { lon: lon / count, lat: lat / count };
}

function groupBy(people: IClusterInput[], key: (person: IClusterInput) => string): Array<{ key: string; people: IClusterInput[] }> {
  const order: string[] = [];
  const buckets: { [name: string]: IClusterInput[] } = {};
  people.forEach((person) => {
    const name = key(person);
    if (!buckets[name]) {
      buckets[name] = [];
      order.push(name);
    }
    buckets[name].push(person);
  });
  return order.map((name) => ({ key: name, people: buckets[name] }));
}

export function buildClusters(people: IClusterInput[], zoom: number): ICluster[] {
  const level = clusterLevel(zoom);
  if (level === "region") {
    return groupBy(people, (person) => person.region || "Other").map((group) => {
      const center = mean(group.people);
      return {
        id: `region:${group.key}`,
        level,
        name: group.key,
        lon: center.lon,
        lat: center.lat,
        people: group.people,
        clusterKey: "",
        region: group.key,
        offsetX: 0,
        offsetY: 0
      };
    });
  }
  if (level === "city") {
    return groupBy(people, (person) => person.clusterKey || person.region || "Other").map((group) => {
      const center = mean(group.people);
      const first = group.people[0];
      return {
        id: `city:${group.key}`,
        level,
        name: group.key,
        lon: center.lon,
        lat: center.lat,
        people: group.people,
        clusterKey: group.key,
        region: first.region,
        offsetX: 0,
        offsetY: 0
      };
    });
  }
  const byCity: { [key: string]: IClusterInput[] } = {};
  people.forEach((person) => {
    const key = person.clusterKey || person.id;
    if (!byCity[key]) {
      byCity[key] = [];
    }
    byCity[key].push(person);
  });
  return people.map((person) => {
    const siblings = byCity[person.clusterKey || person.id];
    const index = siblings.findIndex((item) => item.id === person.id);
    const offset = flowerOffset(index, siblings.length);
    return {
      id: `person:${person.id}`,
      level: "person" as ClusterLevel,
      name: person.clusterKey,
      lon: person.lon,
      lat: person.lat,
      people: [person],
      clusterKey: person.clusterKey,
      region: person.region,
      personId: person.id,
      offsetX: offset.x,
      offsetY: offset.y
    };
  });
}

/**
 * Minimum distance, in screen pixels, between the centers of two drawn markers
 * that belong to the same place. A person avatar is 18 px in radius and the You
 * ring is 20 px, so 46 px leaves a small gap between them.
 */
export const SAME_PLACE_GAP = 46;

export interface IMarkerSpot {
  x: number;
  y: number;
  /** People this marker stands for. */
  count: number;
  /** True for the signed-in user's marker. It is placed first (on the left). */
  you?: boolean;
}

export interface ISpotOffset {
  x: number;
  y: number;
}

/**
 * Screen offsets for markers drawn at the same place (the user and colleagues in
 * one city, or several colleagues). One marker stays on the city point. Two
 * markers sit side by side. Three or more go on a ring around the city point,
 * sized so neighbors are SAME_PLACE_GAP apart. The You marker comes first.
 * Offsets are in screen pixels, so they hold at every zoom in both themes.
 */
export function spreadSamePlace(spots: IMarkerSpot[]): ISpotOffset[] {
  const order = spots
    .map((spot, index) => ({ spot, index }))
    .sort((a, b) => {
      const youA = a.spot.you ? 0 : 1;
      const youB = b.spot.you ? 0 : 1;
      return youA - youB || a.index - b.index;
    });
  const offsets: ISpotOffset[] = spots.map(() => ({ x: 0, y: 0 }));
  const n = order.length;
  if (n <= 1) {
    return offsets;
  }
  if (n === 2) {
    offsets[order[0].index] = { x: -SAME_PLACE_GAP / 2, y: 0 };
    offsets[order[1].index] = { x: SAME_PLACE_GAP / 2, y: 0 };
    return offsets;
  }
  const radius = Math.max(30, SAME_PLACE_GAP / (2 * Math.sin(Math.PI / n)));
  order.forEach((item, position) => {
    const angle = (position / n) * Math.PI * 2 - Math.PI / 2;
    offsets[item.index] = { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  });
  return offsets;
}
