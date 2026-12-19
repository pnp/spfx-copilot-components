import { isPeopleNetworkCardEvent } from "../logic/cardPlacement";
import { easeCubicInOut } from "d3-ease";
import {
  geoCircle,
  geoDistance,
  geoGraticule10,
  geoInterpolate,
  geoNaturalEarth1,
  geoOrthographic,
  geoPath,
  type GeoProjection
} from "d3-geo";
import { drag } from "d3-drag";
import { pointer, select, type BaseType, type Selection } from "d3-selection";
import { zoom, zoomIdentity, zoomTransform, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import countries110Json from "../geo/countries-110m.json";
import countries50Json from "../geo/countries-50m.json";
import land110Json from "../geo/land-110m.json";
import { buildClusters, clusterLevel, spreadSamePlace, type ICluster } from "../logic/clustering";
import { pointerIsOverCard, type IMapAnchor, type IMapFrame } from "../logic/pinnedCard";
import { type ThemeName } from "../model";

type WorldTopology = Topology<{ countries?: GeometryCollection; land?: GeometryCollection }>;

export interface IMapPerson {
  id: string;
  name: string;
  avatarUrl: string;
  initials: string;
  lon: number;
  lat: number;
  city: string;
  region: string;
  clusterKey: string;
  closeness: number;
  self: boolean;
}

export interface IMapFocus {
  lon: number;
  lat: number;
  zoom: number;
}

export interface IMapDrawState {
  theme: ThemeName;
  people: IMapPerson[];
  you?: IMapPerson;
  arcs: boolean;
  terminator: boolean;
  when: Date;
  focus?: IMapFocus;
}

export interface IMapController {
  update(state: IMapDrawState): void;
  flyTo(lon: number, lat: number, zoom: number): void;
  reset(): void;
  zoomBy(factor: number): void;
  destroy(): void;
  getZoom(): number;
}

interface IMapHooks {
  reducedMotion: boolean;
  onCity: (city: string) => void;
  onPerson: (id: string, point: { x: number; y: number }) => void;
  onHover: (id: string | undefined, point?: { x: number; y: number }) => void;
  onZoom: (zoomLevel: number) => void;
  onTransform?: (frame: IMapFrame) => void;
}

function asTopology(value: unknown): WorldTopology {
  return value as WorldTopology;
}

const countries50 = feature(asTopology(countries50Json), asTopology(countries50Json).objects.countries as GeometryCollection);
const borders110 = mesh(asTopology(countries110Json), asTopology(countries110Json).objects.countries as GeometryCollection, (a, b) => a !== b);
const borders50 = mesh(asTopology(countries50Json), asTopology(countries50Json).objects.countries as GeometryCollection, (a, b) => a !== b);
const land110 = feature(asTopology(land110Json), asTopology(land110Json).objects.land as GeometryCollection);

function solarCenter(date: Date): [number, number] {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const day = (date.getTime() - start) / 86400000;
  const decl = -23.44 * Math.cos((360 / 365) * (day + 10) * Math.PI / 180);
  const utcH = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const lon = ((180 - utcH * 15 + 540) % 360) - 180;
  return [lon, decl];
}

export function createMap(svgNode: SVGSVGElement, hooks: IMapHooks): IMapController {
  const svg = select(svgNode);
  let state: IMapDrawState = {
    theme: "midnight",
    people: [],
    arcs: false,
    terminator: true,
    when: new Date()
  };
  let globe = { rotate: [-18, -32, 0] as [number, number, number], scaleMul: 1 };
  let behavior: ZoomBehavior<SVGSVGElement, unknown> | undefined;
  let frame = 0;
  let idle = 0;
  let built = false;
  const reduced = hooks.reducedMotion || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);

  function isGlobe(): boolean {
    return state.theme === "globe";
  }

  function size(): { w: number; h: number } {
    const rect = svgNode.getBoundingClientRect();
    const w = svgNode.clientWidth || rect.width || 640;
    const h = svgNode.clientHeight || rect.height || 420;
    return { w: Math.max(320, w), h: Math.max(220, h) };
  }

  function currentK(): number {
    if (isGlobe()) {
      return globe.scaleMul;
    }
    return zoomTransform(svgNode).k || 1;
  }

  function projection(w: number, h: number): GeoProjection {
    if (isGlobe()) {
      const base = Math.min(w, h) * 0.42;
      return geoOrthographic()
        .translate([w / 2, h / 2])
        .scale(base * globe.scaleMul)
        .rotate(globe.rotate)
        .clipAngle(90)
        .precision(0.4);
    }
    const proj = geoNaturalEarth1().precision(0.3);
    proj.fitExtent([[24, 16], [w - 24, h - 20]], { type: "Sphere" });
    return proj;
  }

  function visible(proj: GeoProjection, lon: number, lat: number): boolean {
    if (!isGlobe()) {
      return true;
    }
    const rotation = proj.rotate();
    return geoDistance([-rotation[0], -rotation[1]], [lon, lat]) < Math.PI / 2 - 0.04;
  }

  function stopIdle(): void {
    if (idle) {
      window.clearInterval(idle);
      idle = 0;
    }
  }

  function scheduleIdle(): void {
    stopIdle();
    if (!isGlobe() || reduced) {
      return;
    }
    idle = window.setInterval(() => {
      if (globe.scaleMul > 1.4) {
        return;
      }
      globe.rotate[0] -= 0.12;
      draw();
    }, 40);
  }

  function ensureScene(): void {
    if (built && !svg.select("g.root").empty()) {
      return;
    }
    svg.selectAll("*").remove();
    const defs = svg.append("defs");
    const grad = defs.append("radialGradient").attr("id", "pn-ocean-glow");
    grad.append("stop").attr("offset", "0%").attr("stop-color", "rgba(80,140,180,0.18)");
    grad.append("stop").attr("offset", "70%").attr("stop-color", "rgba(10,20,30,0)");
    const glow = defs.append("filter").attr("id", "pn-arc-blur");
    glow.append("feGaussianBlur").attr("stdDeviation", 2.2);
    const root = svg.append("g").attr("class", "root");
    root.append("g").attr("class", "world");
    root.append("g").attr("class", "arcs");
    root.append("g").attr("class", "markers");
    built = true;
  }

  function bindFlat(w: number, h: number): void {
    behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 22])
      .extent([[0, 0], [w, h]])
      .translateExtent([[-w * 0.35, -h * 0.35], [w * 1.35, h * 1.35]])
      .filter((event: Event) => {
        if (isPeopleNetworkCardEvent(event)) {
          return false;
        }
        const target = event.target as Element | null;
        if (target && target.closest && target.closest(".cluster, .you")) {
          return event.type !== "mousedown" && event.type !== "touchstart";
        }
        return true;
      })
      .on("zoom", () => {
        draw();
        hooks.onZoom(currentK());
      });
    svg.call(behavior);
    svg.on("dblclick.zoom", null);
    svg.on("dblclick.pn", (event: MouseEvent) => {
      event.preventDefault();
      const at = pointer(event, svgNode);
      zoomByAt(1.8, at);
    });
  }

  function bindGlobe(): void {
    const dragBehavior = drag<SVGSVGElement, unknown>()
      .on("start", () => stopIdle())
      .on("drag", (event: { dx: number; dy: number }) => {
        const k = globe.scaleMul;
        globe.rotate[0] += event.dx / (4 * k);
        globe.rotate[1] -= event.dy / (4 * k);
        globe.rotate[1] = Math.max(-78, Math.min(78, globe.rotate[1]));
        draw();
      })
      .on("end", () => scheduleIdle());
    svg.call(dragBehavior);
    svg.on("wheel.globe", (event: WheelEvent) => {
      if (isPeopleNetworkCardEvent(event)) {
        return;
      }
      event.preventDefault();
      stopIdle();
      const factor = event.deltaY < 0 ? 1.08 : 0.92;
      globe.scaleMul = Math.max(1, Math.min(8.5, globe.scaleMul * factor));
      draw();
      hooks.onZoom(globe.scaleMul);
      window.clearTimeout(frame);
      frame = window.setTimeout(() => scheduleIdle(), 240);
    });
    svg.on("dblclick.pn", (event: MouseEvent) => {
      event.preventDefault();
      globe.scaleMul = Math.min(8.5, globe.scaleMul * 1.6);
      draw();
    });
  }

  function clearInput(): void {
    svg.on(".zoom", null);
    svg.on("wheel.globe", null);
    svg.on("dblclick.pn", null);
    svg.on(".drag", null);
    behavior = undefined;
  }

  function applyFlatFocus(focus: IMapFocus | undefined): void {
    if (!behavior) {
      return;
    }
    const { w, h } = size();
    if (!focus) {
      svg.call(behavior.transform, zoomIdentity);
      return;
    }
    const proj = geoNaturalEarth1().precision(0.3);
    proj.fitExtent([[24, 16], [w - 24, h - 20]], { type: "Sphere" });
    const pt = proj([focus.lon, focus.lat]);
    if (!pt) {
      svg.call(behavior.transform, zoomIdentity);
      return;
    }
    const next = zoomIdentity.translate(w / 2, h / 2).scale(focus.zoom).translate(-pt[0], -pt[1]);
    svg.call(behavior.transform, next);
  }

  function markerLabel(cluster: ICluster, person?: IMapPerson): string {
    if (cluster.level === "person" && person) {
      return `${person.name}, ${person.city}. Activate to open the colleague card.`;
    }
    if (cluster.level === "city") {
      return `${cluster.name}, ${cluster.people.length} colleagues. Activate to open the city.`;
    }
    return `${cluster.name}, ${cluster.people.length} colleagues. Activate to zoom in.`;
  }

  function activate(cluster: ICluster, person: IMapPerson | undefined, point: { x: number; y: number }): void {
    if (cluster.level === "region") {
      flyTo(cluster.lon, cluster.lat, isGlobe() ? 2.4 : 3.4);
      return;
    }
    if (cluster.level === "city") {
      hooks.onCity(cluster.name);
      flyTo(cluster.lon, cluster.lat, isGlobe() ? 6.2 : 14);
      return;
    }
    if (person) {
      hooks.onCity(person.city);
      hooks.onPerson(person.id, point);
    }
  }

  function markerScreenPoint(pt: [number, number], offsetX: number, offsetY: number, transform: ZoomTransform): { x: number; y: number } {
    const inv = isGlobe() ? 1 : 1 / transform.k;
    const x = pt[0] + offsetX * inv;
    const y = pt[1] + offsetY * inv;
    if (isGlobe()) {
      return { x, y };
    }
    return { x: transform.applyX(x), y: transform.applyY(y) };
  }

  function reportTransform(width: number, height: number, anchors: IMapAnchor[]): void {
    if (hooks.onTransform) {
      hooks.onTransform({ width, height, anchors });
    }
  }

  function draw(): void {
    const { w, h } = size();
    if (w < 40 || h < 40) {
      return;
    }
    svg.attr("viewBox", `0 0 ${w} ${h}`).attr("width", w).attr("height", h);
    ensureScene();
    const proj = projection(w, h);
    const path = geoPath(proj);
    const outline = (object: unknown): string => path(object as never) || "";
    const k = currentK();
    const use50 = !isGlobe() && k >= 3.2;
    const t = isGlobe() ? zoomIdentity : zoomTransform(svgNode);
    const root = svg.select("g.root");
    if (!isGlobe()) {
      root.attr("transform", t.toString());
    } else {
      root.attr("transform", null);
    }
    const world = root.select("g.world");
    world.selectAll("*").remove();
    if (isGlobe()) {
      const stars = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39];
      stars.forEach((index) => {
        world.append("circle")
          .attr("class", "star")
          .attr("cx", (index * 97) % w)
          .attr("cy", (index * 53) % h)
          .attr("r", index % 5 === 0 ? 1.2 : 0.6)
          .attr("fill", "#cfe6ff")
          .attr("opacity", 0.35);
      });
      const radius = proj.scale();
      world.append("circle").attr("class", "globe-atmosphere").attr("cx", w / 2).attr("cy", h / 2).attr("r", radius + 10);
      world.append("circle").attr("class", "sphere").attr("cx", w / 2).attr("cy", h / 2).attr("r", radius);
    } else {
      world.append("path").datum({ type: "Sphere" }).attr("class", "sphere").attr("d", () => outline({ type: "Sphere" }));
    }
    const strokeScale = isGlobe() ? k : t.k;
    world.append("path").attr("class", "graticule").attr("d", outline(geoGraticule10()))
      .attr("stroke-width", (isGlobe() ? 0.4 : 0.6) / strokeScale);
    world.append("path").attr("class", "land").attr("d", outline(use50 ? countries50 : land110));
    world.append("path").attr("class", "borders").attr("d", outline(use50 ? borders50 : borders110))
      .attr("stroke-width", (isGlobe() ? 0.45 : 0.7) / strokeScale);

    const level = clusterLevel(k);
    if (level !== "region") {
      const seen: { [city: string]: boolean } = {};
      state.people.forEach((person) => {
        if (seen[person.clusterKey]) {
          return;
        }
        seen[person.clusterKey] = true;
        const disc = geoCircle().center([person.lon, person.lat]).radius(level === "person" ? 0.55 : 0.85)();
        world.append("path").attr("class", "metro").attr("d", outline(disc));
      });
    }
    if (state.terminator) {
      const center = solarCenter(state.when);
      const antiLon = center[0] > 0 ? center[0] - 180 : center[0] + 180;
      const twilight = geoCircle().radius(96).center([antiLon, -center[1]])();
      const night = geoCircle().radius(90).center([antiLon, -center[1]])();
      world.append("path").attr("class", "night").attr("d", outline(twilight)).attr("opacity", 0.35);
      world.append("path").attr("class", "night").attr("d", outline(night));
    }

    const placed = state.people.filter((person) => !person.self);
    const clusters = buildClusters(placed.map((person) => ({
      id: person.id,
      lon: person.lon,
      lat: person.lat,
      clusterKey: person.clusterKey,
      region: person.region
    })), k).filter((cluster) => visible(proj, cluster.lon, cluster.lat));

    const arcs = root.select("g.arcs");
    arcs.selectAll("*").remove();
    const you = state.you;
    if (state.arcs && you) {
      const destinations = level === "person"
        ? uniqueCities(placed)
        : clusters.map((cluster) => ({
          lon: cluster.lon,
          lat: cluster.lat,
          closeness: topCloseness(cluster, placed)
        }));
      destinations.forEach((dest) => {
        if (isGlobe() && (!visible(proj, you.lon, you.lat) || !visible(proj, dest.lon, dest.lat))) {
          return;
        }
        const interp = geoInterpolate([you.lon, you.lat], [dest.lon, dest.lat]);
        const line = { type: "LineString", coordinates: range(65).map((index) => interp(index / 64)) };
        const width = 1.4 + dest.closeness * 1.6;
        const sw = isGlobe() ? 1 : t.k;
        arcs.append("path").attr("class", "arc-glow").attr("d", outline(line)).attr("stroke-width", (width * 3) / sw).attr("filter", "url(#pn-arc-blur)");
        arcs.append("path").attr("class", "arc").attr("d", outline(line))
          .attr("stroke-width", width / sw)
          .attr("stroke-dasharray", `${18 / sw} ${10 / sw}`);
      });
    }

    const markers = root.select("g.markers");
    markers.selectAll("*").remove();
    const byId: { [id: string]: IMapPerson } = {};
    placed.forEach((person) => { byId[person.id] = person; });
    const anchors: IMapAnchor[] = [];
    const inv = isGlobe() ? 1 : 1 / t.k;
    const localFromScreen = (screen: { x: number; y: number }): { x: number; y: number } => {
      if (isGlobe()) {
        return screen;
      }
      return { x: t.invertX(screen.x), y: t.invertY(screen.y) };
    };
    const pointFor = (event: MouseEvent): { x: number; y: number } => {
      const host = svgNode.getBoundingClientRect();
      return { x: event.clientX - host.left, y: event.clientY - host.top };
    };

    // Every drawn marker, with its unshifted screen position and the place it belongs to.
    // Markers of one place (a city) that would overlap are spread apart in screen pixels.
    interface IMarkerEntry {
      cluster?: ICluster;
      person?: IMapPerson;
      you: boolean;
      place: string;
      region: string;
      screen: { x: number; y: number };
      offset: { x: number; y: number };
      group: number;
    }
    const entries: IMarkerEntry[] = [];
    clusters.forEach((cluster) => {
      const pt = proj([cluster.lon, cluster.lat]);
      if (!pt) {
        return;
      }
      const person = cluster.level === "person" && cluster.personId ? byId[cluster.personId] : undefined;
      const place = cluster.level === "region"
        ? `region:${cluster.name}`
        : `city:${cluster.clusterKey || cluster.name}`;
      entries.push({
        cluster,
        person,
        you: false,
        place,
        region: cluster.region || cluster.name,
        screen: markerScreenPoint(pt, 0, 0, t),
        offset: { x: 0, y: 0 },
        group: -1
      });
    });
    const youMarker = state.you;
    if (youMarker && visible(proj, youMarker.lon, youMarker.lat)) {
      const youPt = proj([youMarker.lon, youMarker.lat]);
      if (youPt) {
        entries.push({
          you: true,
          place: `city:${youMarker.clusterKey || youMarker.city}`,
          region: youMarker.region,
          screen: markerScreenPoint(youPt, 0, 0, t),
          offset: { x: 0, y: 0 },
          group: -1
        });
      }
    }

    // Union markers that share a place, or the You marker with a region cluster that holds its region.
    const parent = entries.map((_entry, index) => index);
    const find = (index: number): number => {
      let root = index;
      while (parent[root] !== root) {
        root = parent[root];
      }
      return root;
    };
    const join = (a: number, b: number): void => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) {
        parent[rb] = ra;
      }
    };
    const distance = (a: IMarkerEntry, b: IMarkerEntry): number =>
      Math.hypot(a.screen.x - b.screen.x, a.screen.y - b.screen.y);
    for (let i = 0; i < entries.length; i += 1) {
      for (let j = i + 1; j < entries.length; j += 1) {
        const a = entries[i];
        const b = entries[j];
        if (a.place === b.place) {
          join(i, j);
          continue;
        }
        if ((a.you || b.you) && distance(a, b) < 40) {
          const youEntry = a.you ? a : b;
          const other = a.you ? b : a;
          if (other.cluster && other.cluster.level === "region" && other.region === youEntry.region) {
            join(i, j);
          }
        }
      }
    }
    const groups: { [root: string]: number[] } = {};
    entries.forEach((_entry, index) => {
      const root = String(find(index));
      if (!groups[root]) {
        groups[root] = [];
      }
      groups[root].push(index);
    });
    Object.keys(groups).forEach((root) => {
      const members = groups[root];
      const offsets = spreadSamePlace(members.map((index) => {
        const entry = entries[index];
        return {
          x: entry.screen.x,
          y: entry.screen.y,
          count: entry.cluster ? entry.cluster.people.length : 1,
          you: entry.you
        };
      }));
      members.forEach((index, position) => {
        entries[index].offset = offsets[position];
        entries[index].group = Number(root);
      });
    });

    // Screen-space boxes of markers and labels already drawn, so labels can avoid each other and the markers.
    interface IBox { left: number; right: number; top: number; bottom: number }
    const taken: IBox[] = [];
    const overlaps = (box: IBox): boolean => taken.filter((other) =>
      box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top
    ).length > 0;
    const textWidth = (text: string, fontSize: number): number => text.length * fontSize * 0.58 + 6;
    entries.forEach((entry) => {
      const radius = entry.you ? 20 : 22;
      const cx = entry.screen.x + entry.offset.x;
      const cy = entry.screen.y + entry.offset.y;
      taken.push({ left: cx - radius, right: cx + radius, top: cy - radius, bottom: cy + radius });
    });
    /** Adds a label above or below a marker, choosing the side that hits nothing already drawn. Returns its y offset. */
    const addLabel = (
      g: Selection<SVGGElement, unknown, BaseType, unknown>,
      text: string,
      className: string,
      fontSize: number,
      preferAbove: boolean,
      markerRadius: number,
      center: { x: number; y: number }
    ): number => {
      const width = textWidth(text, fontSize);
      const gap = markerRadius + 14;
      const candidates = preferAbove ? [-gap, gap, -gap - 16, gap + 16] : [gap, -gap, gap + 16, -gap - 16];
      let chosen = candidates[0];
      let chosenBox: IBox | undefined;
      for (let index = 0; index < candidates.length; index += 1) {
        const y = candidates[index];
        const baseline = center.y + y;
        const box = { left: center.x - width / 2, right: center.x + width / 2, top: baseline - fontSize, bottom: baseline + 4 };
        if (!overlaps(box)) {
          chosen = y;
          chosenBox = box;
          break;
        }
      }
      if (!chosenBox) {
        const baseline = center.y + chosen;
        chosenBox = { left: center.x - width / 2, right: center.x + width / 2, top: baseline - fontSize, bottom: baseline + 4 };
      }
      taken.push(chosenBox);
      g.append("text").attr("class", className).attr("y", chosen).attr("text-anchor", "middle").text(text);
      return chosen;
    };

    entries.forEach((entry) => {
      const screen = { x: entry.screen.x + entry.offset.x, y: entry.screen.y + entry.offset.y };
      const local = localFromScreen(screen);
      if (entry.you && youMarker) {
        anchors.push({ id: youMarker.id, x: screen.x, y: screen.y, kind: "person", radius: 21 });
        const y = markers.append("g").attr("class", "you")
          .attr("transform", `translate(${local.x},${local.y}) scale(${inv})`)
          .attr("tabindex", 0)
          .attr("role", "button")
          .attr("focusable", "true")
          .attr("aria-label", `You, ${youMarker.city || "your location"}. Activate to open your card.`)
          .attr("data-pn-pin", youMarker.id);
        y.append("circle").attr("class", "you-ring").attr("r", 20).attr("stroke-width", 2);
        drawAvatar(y, youMarker, 14, 16);
        if (k >= 2) {
          addLabel(y, `You, ${youMarker.city}`, "city-label", 11, true, 20, screen);
        }
        y.on("mouseenter", (event: MouseEvent) => hooks.onHover(youMarker.id, pointFor(event)));
        y.on("mouseleave", (event: MouseEvent) => {
          if (!pointerIsOverCard(event)) {
            hooks.onHover(undefined);
          }
        });
        y.on("click", (event: MouseEvent) => {
          event.stopPropagation();
          event.preventDefault();
          hooks.onPerson(youMarker.id, pointFor(event));
        });
        y.on("keydown", (event: KeyboardEvent) => {
          if (event.key !== "Enter" && event.key !== " ") {
            return;
          }
          event.preventDefault();
          const host = svgNode.getBoundingClientRect();
          hooks.onPerson(youMarker.id, { x: host.width * 0.45, y: host.height * 0.35 });
        });
        return;
      }
      const cluster = entry.cluster;
      if (!cluster) {
        return;
      }
      const kind = cluster.level === "person" ? "person" : "cluster";
      const memberIds = cluster.level === "person" && cluster.personId
        ? [cluster.personId]
        : cluster.people.map((item) => item.id);
      memberIds.forEach((id) => {
        anchors.push({ id, x: screen.x, y: screen.y, kind, radius: kind === "person" ? 19 : (cluster.level === "region" ? 25 : 23) });
      });
      const g = markers.append("g").attr("class", "cluster")
        .attr("transform", `translate(${local.x},${local.y}) scale(${inv})`)
        .attr("tabindex", 0)
        .attr("role", "button")
        .attr("focusable", "true");
      if (cluster.level === "person" && cluster.personId) {
        g.attr("data-pn-pin", cluster.personId);
      } else if (memberIds.length) {
        g.attr("data-pn-pins", memberIds.join(" "));
      }
      const person = entry.person;
      g.attr("aria-label", markerLabel(cluster, person));
      if (cluster.level === "person" && person) {
        drawAvatar(g, person, 16, 18);
      } else {
        drawStack(g, cluster, placed);
      }
      if (cluster.level === "city") {
        addLabel(g, cluster.name, "city-label", 11, false, 22, screen);
      }
      g.on("mouseenter", (event: MouseEvent) => {
        if (person) {
          hooks.onHover(person.id, pointFor(event));
        }
      });
      g.on("mouseleave", (event: MouseEvent) => {
        if (!pointerIsOverCard(event)) {
          hooks.onHover(undefined);
        }
      });
      g.on("click", (event: MouseEvent) => {
        event.stopPropagation();
        event.preventDefault();
        activate(cluster, person, pointFor(event));
      });
      g.on("keydown", (event: KeyboardEvent) => {
        if (event.key !== "Enter" && event.key !== " ") {
          return;
        }
        event.preventDefault();
        const host = svgNode.getBoundingClientRect();
        activate(cluster, person, { x: host.width * 0.45, y: host.height * 0.35 });
      });
    });

    if (level === "person") {
      const labeled: { [city: string]: boolean } = {};
      placed.forEach((person) => {
        if (labeled[person.clusterKey] || !visible(proj, person.lon, person.lat)) {
          return;
        }
        labeled[person.clusterKey] = true;
        const pt = proj([person.lon, person.lat]);
        if (!pt) {
          return;
        }
        // Sit the city name under the lowest marker of that place, so it clears spread markers.
        const base = markerScreenPoint(pt, 0, 0, t);
        let lowest = 0;
        entries.forEach((entry) => {
          if (entry.place === `city:${person.clusterKey}`) {
            lowest = Math.max(lowest, entry.offset.y);
          }
        });
        const label = markers.append("text").attr("class", "city-label metro-name")
          .attr("text-anchor", "middle")
          .text(person.city);
        const width = textWidth(person.city, 13);
        let y = lowest + 48;
        for (let tries = 0; tries < 4; tries += 1) {
          const box = {
            left: base.x - width / 2,
            right: base.x + width / 2,
            top: base.y + y - 13,
            bottom: base.y + y + 4
          };
          if (!overlaps(box)) {
            break;
          }
          y += 16;
        }
        taken.push({ left: base.x - width / 2, right: base.x + width / 2, top: base.y + y - 13, bottom: base.y + y + 4 });
        const local = localFromScreen({ x: base.x, y: base.y + y });
        label.attr("transform", `translate(${local.x},${local.y}) scale(${inv})`);
      });
    }
    reportTransform(w, h, anchors);
  }

  function zoomByAt(factor: number, center?: [number, number]): void {
    if (isGlobe()) {
      globe.scaleMul = Math.max(1, Math.min(8.5, globe.scaleMul * factor));
      draw();
      hooks.onZoom(globe.scaleMul);
      return;
    }
    if (!behavior) {
      return;
    }
    svg.call(behavior.scaleBy, factor, center);
  }

  function flyTo(lon: number, lat: number, targetK: number): void {
    stopIdle();
    if (isGlobe()) {
      const fromR = globe.rotate.slice() as [number, number, number];
      const toR: [number, number, number] = [-lon, -lat, 0];
      const fromS = globe.scaleMul;
      animate(reduced ? 0 : 900, (t) => {
        globe.rotate = [
          fromR[0] + (toR[0] - fromR[0]) * t,
          fromR[1] + (toR[1] - fromR[1]) * t,
          0
        ];
        globe.scaleMul = fromS + (targetK - fromS) * t;
        draw();
      }, () => {
        hooks.onZoom(globe.scaleMul);
        scheduleIdle();
      });
      return;
    }
    if (!behavior) {
      return;
    }
    const { w, h } = size();
    const proj = geoNaturalEarth1().precision(0.3);
    proj.fitExtent([[24, 16], [w - 24, h - 20]], { type: "Sphere" });
    const pt = proj([lon, lat]);
    if (!pt) {
      return;
    }
    const next = zoomIdentity.translate(w / 2, h / 2).scale(targetK).translate(-pt[0], -pt[1]);
    const from = zoomTransform(svgNode);
    const duration = reduced ? 0 : 900;
    animate(duration, (t) => {
      const mixed = zoomIdentity
        .translate(from.x + (next.x - from.x) * t, from.y + (next.y - from.y) * t)
        .scale(from.k <= 0 ? next.k : from.k * Math.pow(next.k / from.k, t));
      if (behavior) {
        svg.call(behavior.transform, mixed);
      }
    }, () => undefined);
  }

  function reset(): void {
    if (isGlobe()) {
      flyTo(18, 32, 1);
      return;
    }
    if (!behavior) {
      return;
    }
    const from = zoomTransform(svgNode);
    const duration = reduced ? 0 : 700;
    animate(duration, (t) => {
      const mixed = zoomIdentity
        .translate(from.x * (1 - t), from.y * (1 - t))
        .scale(from.k <= 0 ? 1 : from.k * Math.pow(1 / from.k, t));
      if (behavior) {
        svg.call(behavior.transform, mixed);
      }
    }, () => undefined);
  }

  function mount(focus: IMapFocus | undefined): void {
    clearInput();
    built = false;
    const { w, h } = size();
    if (isGlobe()) {
      if (focus) {
        globe = { rotate: [-focus.lon, -focus.lat, 0], scaleMul: Math.max(1, Math.min(8.5, focus.zoom)) };
      } else {
        globe = { rotate: [-18, -32, 0], scaleMul: 1 };
      }
      bindGlobe();
      draw();
      scheduleIdle();
      hooks.onZoom(globe.scaleMul);
      return;
    }
    stopIdle();
    bindFlat(w, h);
    applyFlatFocus(focus);
    if (!focus) {
      draw();
    }
    hooks.onZoom(currentK());
  }

  return {
    update(next: IMapDrawState): void {
      const first = !built;
      const themeChanged = next.theme !== state.theme;
      state = next;
      if (first || themeChanged) {
        mount(first ? next.focus : undefined);
        return;
      }
      draw();
    },
    flyTo,
    reset,
    zoomBy(factor: number): void {
      zoomByAt(factor);
    },
    destroy(): void {
      stopIdle();
      window.clearTimeout(frame);
      clearInput();
      svg.selectAll("*").remove();
      built = false;
    },
    getZoom: currentK
  };
}

function drawAvatar<PElement extends BaseType, PDatum>(
  g: Selection<SVGGElement, unknown, PElement, PDatum>,
  person: IMapPerson,
  inner: number,
  ring: number
): void {
  const clipId = `pn-clip-${person.id.replace(/[^a-z0-9_-]/gi, "")}`;
  g.append("clipPath").attr("id", clipId).append("circle").attr("r", inner);
  g.append("circle").attr("r", ring).attr("fill", "var(--bg)").attr("stroke", "var(--stroke-2)").attr("stroke-width", 2);
  if (person.avatarUrl) {
    g.append("image")
      .attr("href", person.avatarUrl)
      .attr("x", -inner).attr("y", -inner)
      .attr("width", inner * 2).attr("height", inner * 2)
      .attr("clip-path", `url(#${clipId})`);
    return;
  }
  g.append("circle").attr("r", inner).attr("fill", "#2a3a48");
  g.append("text").attr("class", "initials").attr("text-anchor", "middle").attr("dy", "0.35em").text(person.initials);
}

function drawStack<PElement extends BaseType, PDatum>(
  g: Selection<SVGGElement, unknown, PElement, PDatum>,
  cluster: ICluster,
  people: IMapPerson[]
): void {
  const members = cluster.people.map((item) => people.filter((person) => person.id === item.id)[0]).filter((person) => !!person).slice(0, 3);
  const count = cluster.people.length;
  const radius = cluster.level === "region" ? 22 : 20;
  g.append("circle").attr("r", radius + 8).attr("class", "city-halo");
  g.append("circle").attr("r", radius + 2).attr("fill", "var(--panel-solid)").attr("stroke", "var(--accent)").attr("stroke-width", 2).attr("opacity", 0.95);
  members.forEach((person, index) => {
    const angle = (index / Math.max(members.length, 1)) * Math.PI * 2 - Math.PI / 2;
    const rad = members.length === 1 ? 0 : 9;
    const x = Math.cos(angle) * rad;
    const y = Math.sin(angle) * rad;
    const clipId = `pn-stack-${cluster.id.replace(/[^a-z0-9_-]/gi, "")}-${index}`;
    g.append("clipPath").attr("id", clipId).append("circle").attr("cx", x).attr("cy", y).attr("r", 11);
    if (person.avatarUrl) {
      g.append("image").attr("href", person.avatarUrl)
        .attr("x", x - 11).attr("y", y - 11).attr("width", 22).attr("height", 22)
        .attr("clip-path", `url(#${clipId})`);
    } else {
      g.append("circle").attr("cx", x).attr("cy", y).attr("r", 11).attr("fill", "#2a3a48");
      g.append("text").attr("class", "initials").attr("x", x).attr("y", y).attr("text-anchor", "middle").attr("dy", "0.35em").text(person.initials);
    }
  });
  g.append("circle").attr("cx", radius - 2).attr("cy", -radius + 4).attr("r", 10)
    .attr("fill", "var(--accent)").attr("stroke", "var(--bg)").attr("stroke-width", 2);
  g.append("text").attr("x", radius - 2).attr("y", -radius + 4).attr("dy", "0.35em")
    .attr("text-anchor", "middle").attr("fill", "#06221c")
    .attr("font-size", 10).attr("font-weight", 700)
    .text(String(count));
}

function topCloseness(cluster: ICluster, people: IMapPerson[]): number {
  let best = 0.45;
  cluster.people.forEach((item) => {
    const person = people.filter((candidate) => candidate.id === item.id)[0];
    if (person && person.closeness > best) {
      best = person.closeness;
    }
  });
  return best;
}

function uniqueCities(people: IMapPerson[]): Array<{ lon: number; lat: number; closeness: number }> {
  const seen: { [key: string]: { lon: number; lat: number; closeness: number } } = {};
  people.forEach((person) => {
    const current = seen[person.clusterKey];
    if (!current || person.closeness > current.closeness) {
      seen[person.clusterKey] = { lon: person.lon, lat: person.lat, closeness: person.closeness };
    }
  });
  return Object.keys(seen).map((key) => seen[key]);
}

function range(count: number): number[] {
  const values: number[] = [];
  for (let index = 0; index < count; index += 1) {
    values.push(index);
  }
  return values;
}

function animate(duration: number, apply: (t: number) => void, done: () => void): void {
  if (duration <= 0) {
    apply(1);
    done();
    return;
  }
  const start = performance.now();
  const step = (now: number): void => {
    const t = Math.min(1, (now - start) / duration);
    apply(easeCubicInOut(t));
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      done();
    }
  };
  requestAnimationFrame(step);
}

export function flatZoomOf(transform: ZoomTransform): number {
  return transform.k;
}
