import * as React from "react";
import { flushSync } from "react-dom";
import { buildSampleNetwork } from "../data/fixture";
import { buildClusters } from "../logic/clustering";
import { formatClock, localTime } from "../logic/time";
import { NetworkAccessError } from "../logic/loadNetwork";
import { createPhotoUrlCache } from "../logic/photos";
import {
  locationUnknown,
  placeLabel,
  type IColleague,
  type INetwork,
  type ThemeName
} from "../model";
import { emptyProfileExtras, type IProfileExtras } from "../logic/profile";
import { isPeopleNetworkCardEvent, placeCardClearOfPin, placeHoverCard } from "../logic/cardPlacement";
import {
  CARD_FADE_MS,
  CLOSE_LABEL,
  findAnchorForPerson,
  focusPersonAnchor,
  eventTouchesCardOrPin,
  isMapBackgroundRelease,
  isMapBackgroundTarget,
  layoutPinnedCard,
  sameLeaderLine,
  sameMapFrame,
  shouldClosePinnedCard,
  type ICardRect,
  type ILeaderLine,
  type IMapFrame
} from "../logic/pinnedCard";
import { filterColleaguesBySkill, normalizeSkillQuery, personMatchesSkillFilter } from "../logic/skills";
import { ExpandToFullScreenButton } from "./ExpandToFullScreenButton";
import { HoverCard } from "./HoverCard";
import { createMap, type IMapController, type IMapFocus, type IMapPerson } from "./mapDraw";
import styles from "./peopleNetwork.module.scss";
import { SkillFilter } from "./SkillFilter";
import { TimeStrip } from "./TimeStrip";

/** Grace period, in ms, for the pointer to cross from a pin to its hover card. */
export const HOVER_CLOSE_DELAY_MS = 320;

export interface IDemoView {
  theme?: ThemeName;
  region?: string;
  city?: string;
  hoverId?: string;
  /** Preview only. False shows the hover (not pinned) card. Defaults to pinned. */
  hoverPinned?: boolean;
  /** Preview only. Starts the skill filter with this plain-text query. */
  skillFilter?: string;
  /** Preview only. Anchor the hover card in map-wrap coordinates. */
  hoverX?: number;
  hoverY?: number;
  arcs?: boolean;
  terminator?: boolean;
}

export interface IPeopleNetworkProps {
  peopleCount: number;
  initialTheme: ThemeName;
  load: (count: number) => Promise<INetwork>;
  loadPhotos?: (people: Array<{ id: string }>) => Promise<{ [id: string]: Blob }>;
  /** Reads People Skills from the beta endpoint. Optional, and a failure never affects the map. */
  loadSkills?: (
    people: Array<{ id: string; self: boolean }>,
    onPerson: (id: string, skills: string[]) => void
  ) => Promise<unknown>;
  /** Reads extra profile fields when a card is pinned. Optional. */
  loadProfile?: (person: { id: string; self: boolean; email?: string }) => Promise<IProfileExtras>;
  demo?: IDemoView;
  /**
   * Copilot inline host only. When true, the header shows Expand to full screen
   * next to List. The SharePoint page web part does not pass this.
   */
  canExpandToFullScreen?: boolean;
  onExpandToFullScreen?: () => void | Promise<void>;
  expandToFullScreenLabel?: string;
}

interface IHoverState {
  id: string;
  x: number;
  y: number;
  pinned: boolean;
}

const THEMES: Array<{ id: ThemeName; label: string }> = [
  { id: "midnight", label: "Midnight glass" },
  { id: "daylight", label: "Daylight" },
  { id: "globe", label: "Globe" }
];

export function PeopleNetwork(props: IPeopleNetworkProps): React.ReactElement {
  const demo = props.demo;
  const [theme, setTheme] = React.useState<ThemeName>(demo && demo.theme ? demo.theme : props.initialTheme);
  const [arcs, setArcs] = React.useState(!!(demo && demo.arcs));
  const [terminator, setTerminator] = React.useState(demo && demo.terminator !== undefined ? demo.terminator : true);
  const [localTimeOn, setLocalTimeOn] = React.useState(true);
  const [offsetHours, setOffsetHours] = React.useState(0);
  const [now, setNow] = React.useState(() => Date.now());
  const [network, setNetwork] = React.useState<INetwork | undefined>(undefined);
  const [error, setError] = React.useState("");
  const [photos, setPhotos] = React.useState<{ [id: string]: string }>({});
  const [skills, setSkills] = React.useState<{ [id: string]: string[] }>({});
  const [skillsReady, setSkillsReady] = React.useState(false);
  const [profiles, setProfiles] = React.useState<{ [id: string]: IProfileExtras }>({});
  const [selectedCity, setSelectedCity] = React.useState(demo && demo.city ? demo.city : "");
  const [focusedRegion, setFocusedRegion] = React.useState(demo && demo.region ? demo.region : "");
  const [hover, setHover] = React.useState<IHoverState | undefined>(undefined);
  const [skillQuery, setSkillQuery] = React.useState(demo && demo.skillFilter ? demo.skillFilter : "");
  const [zoomLevel, setZoomLevel] = React.useState(1);
  const [view, setView] = React.useState<"map" | "list">("map");
  const [compact, setCompact] = React.useState(false);
  const [usingSample, setUsingSample] = React.useState(false);
  const [ready, setReady] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const wrapRef = React.useRef<HTMLDivElement | null>(null);
  const svgRef = React.useRef<SVGSVGElement | null>(null);
  const [mapViewport, setMapViewport] = React.useState({ width: 800, height: 480 });
  const mapRef = React.useRef<IMapController | undefined>(undefined);
  const cacheRef = React.useRef(createPhotoUrlCache(
    (blob) => URL.createObjectURL(blob),
    (url) => URL.revokeObjectURL(url)
  ));
  const loadRef = React.useRef(props.load);
  loadRef.current = props.load;
  const photosRef = React.useRef(props.loadPhotos);
  photosRef.current = props.loadPhotos;
  const skillsRef = React.useRef(props.loadSkills);
  skillsRef.current = props.loadSkills;
  const profileRef = React.useRef(props.loadProfile);
  profileRef.current = props.loadProfile;
  const profilePendingRef = React.useRef<{ [id: string]: Promise<IProfileExtras> }>({});
  const [mapFrame, setMapFrame] = React.useState<IMapFrame | undefined>(undefined);
  const [leaving, setLeaving] = React.useState(false);
  const [leader, setLeader] = React.useState<ILeaderLine | undefined>(undefined);
  const hoverRef = React.useRef(hover);
  hoverRef.current = hover;
  const leavingRef = React.useRef(leaving);
  leavingRef.current = leaving;
  const pendingFocusId = React.useRef<string | undefined>(undefined);
  const fadeTimer = React.useRef<ReturnType<typeof window.setTimeout> | undefined>(undefined);
  const cardSlotRef = React.useRef<HTMLDivElement | null>(null);
  const cardRectRef = React.useRef<ICardRect | undefined>(undefined);
  const leaderRef = React.useRef<ILeaderLine | undefined>(undefined);
  const mapFrameRef = React.useRef<IMapFrame | undefined>(undefined);
  // True while React itself is calling map.update from an effect. A synchronous
  // flush is only for d3 gestures (drag, zoom, idle spin), never from inside React's commit.
  const insideReactRef = React.useRef(false);
  const applyLeader = (next: ILeaderLine | undefined): void => {
    if (sameLeaderLine(leaderRef.current, next)) {
      return;
    }
    leaderRef.current = next;
    setLeader(next);
  };
  const setFrameIfChanged = (frame: IMapFrame): void => {
    mapFrameRef.current = frame;
    setMapFrame((current) => current && sameMapFrame(current, frame) ? current : frame);
  };
  const onTransformRef = React.useRef<(frame: IMapFrame) => void>(() => undefined);
  // Pin position and radius captured when a card opens, so the card stays put while the map moves.
  const hoverCloseTimer = React.useRef<ReturnType<typeof window.setTimeout> | undefined>(undefined);
  const cancelHoverClose = (): void => {
    if (hoverCloseTimer.current !== undefined) {
      window.clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = undefined;
    }
  };
  // The card sits beside its pin with a gap, so the pointer crosses empty map on the way
  // to the card. Give it a moment to arrive before a hover card closes.
  const scheduleHoverClose = (): void => {
    cancelHoverClose();
    hoverCloseTimer.current = window.setTimeout(() => {
      hoverCloseTimer.current = undefined;
      setHover((current) => current && current.pinned ? current : undefined);
    }, HOVER_CLOSE_DELAY_MS);
  };
  const [cardPin, setCardPin] = React.useState<{ id: string; x: number; y: number; radius?: number } | undefined>(undefined);

  const closeCard = React.useCallback((opts?: { fade?: boolean }) => {
    const current = hoverRef.current;
    if (!current) {
      return;
    }
    const finish = (): void => {
      fadeTimer.current = undefined;
      pendingFocusId.current = current.id;
      setLeaving(false);
      setHover(undefined);
      leaderRef.current = undefined;
      setLeader(undefined);
    };
    const reduceMotion = typeof window !== "undefined"
      && typeof window.matchMedia === "function"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (opts && opts.fade && !reduceMotion) {
      if (leavingRef.current) {
        return;
      }
      setLeaving(true);
      fadeTimer.current = window.setTimeout(finish, CARD_FADE_MS);
      return;
    }
    if (fadeTimer.current !== undefined) {
      window.clearTimeout(fadeTimer.current);
      fadeTimer.current = undefined;
    }
    finish();
  }, []);

  const syncPinnedCardToFrame = (frame: IMapFrame): void => {
    const current = hoverRef.current;
    if (!current || !current.pinned || leavingRef.current) {
      setFrameIfChanged(frame);
      if (!current || !current.pinned) {
        applyLeader(undefined);
        cardRectRef.current = undefined;
      }
      return;
    }
    const laidOut = layoutPinnedCard(
      cardRectRef.current,
      findAnchorForPerson(frame.anchors, current.id),
      frame
    );
    setFrameIfChanged(frame);
    if (laidOut.close) {
      closeCard({ fade: true });
      return;
    }
    applyLeader(laidOut.leader);
  };
  onTransformRef.current = (frame: IMapFrame): void => {
    if (insideReactRef.current) {
      // map.update was called from a React effect. flushSync is not allowed here
      // and, together with a new frame object on every update, it re-rendered
      // forever until React threw "Maximum update depth exceeded".
      syncPinnedCardToFrame(frame);
      return;
    }
    // d3 has already moved the pins in this frame. Flush the card line now
    // so it is not painted one React commit later from a stale card rect.
    flushSync(() => {
      syncPinnedCardToFrame(frame);
    });
  };

  React.useEffect(() => {
    return () => {
      if (fadeTimer.current !== undefined) {
        window.clearTimeout(fadeTimer.current);
      }
    };
  }, []);

  React.useEffect(() => {
    if (!demo) {
      setTheme(props.initialTheme);
    }
  }, [props.initialTheme, demo]);

  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  React.useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const measure = (): void => setCompact(node.clientWidth > 0 && node.clientWidth < 820);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    let gone = false;
    setError("");
    setReady(false);
    setNetwork(undefined);
    setSkills({});
    setSkillsReady(false);
    setProfiles({});
    profilePendingRef.current = {};
    const run = usingSample
      ? Promise.resolve(buildSampleNetwork())
      : loadRef.current(props.peopleCount);
    run.then((loaded) => {
      if (gone) {
        return;
      }
      setNetwork(loaded);
      const skillLoader = skillsRef.current;
      if (skillLoader && !usingSample) {
        const skillPeople: Array<{ id: string; self: boolean }> = [];
        loaded.colleagues.forEach((person) => skillPeople.push({ id: person.id, self: person.self }));
        if (loaded.you) {
          skillPeople.push({ id: loaded.you.id, self: true });
        }
        skillLoader(skillPeople, (id, names) => {
          if (!gone) {
            setSkills((current) => ({ ...current, [id]: names }));
          }
        }).then(() => {
          if (!gone) {
            setSkillsReady(true);
          }
        }).catch(() => {
          if (!gone) {
            setSkillsReady(true);
          }
        });
      } else if (!gone) {
        setSkillsReady(true);
      }
      const loader = photosRef.current;
      if (!loader || usingSample) {
        return;
      }
      const ids: Array<{ id: string }> = [];
      loaded.colleagues.forEach((person) => ids.push({ id: person.id }));
      if (loaded.you) {
        ids.push({ id: loaded.you.id });
      }
      loader(ids).then((blobs) => {
        if (gone) {
          return;
        }
        const urls: { [id: string]: string } = {};
        Object.keys(blobs).forEach((id) => {
          urls[id] = cacheRef.current.add(blobs[id]);
        });
        setPhotos(urls);
      }).catch(() => undefined);
    }).catch((reason: unknown) => {
      if (gone) {
        return;
      }
      if (reason instanceof NetworkAccessError || reason instanceof Error) {
        setError("Microsoft Graph did not return your network. A SharePoint administrator has to approve People.Read, User.Read.All, and Calendars.ReadBasic for this app.");
      }
    });
    return () => {
      gone = true;
      cacheRef.current.dispose();
      setPhotos({});
    };
  }, [props.peopleCount, usingSample]);

  const when = React.useMemo(() => new Date(now + offsetHours * 3600000), [now, offsetHours]);
  const colleaguesAll = network ? network.colleagues : [];
  const appliedQuery = skillsReady ? skillQuery : "";
  const filterActive = normalizeSkillQuery(appliedQuery).length > 0;
  const colleagues = React.useMemo(
    () => filterColleaguesBySkill(colleaguesAll, skills, appliedQuery),
    [colleaguesAll, skills, appliedQuery]
  );
  const placed = React.useMemo(
    () => colleagues.filter((person) => person.location.status === "placed"),
    [colleagues]
  );
  const unknown = locationUnknown(colleagues);
  const youCandidate = network && network.you && network.you.location.status === "placed" ? network.you : undefined;
  const you = youCandidate && personMatchesSkillFilter(skills[youCandidate.id], appliedQuery) ? youCandidate : undefined;

  // These must be stable between renders. A new array or Date every render re-runs the
  // map effect, and every map.update reports a frame back into React state.
  const drawPeople = React.useMemo(() => placed.map((person) => toMarker(person, photos)), [placed, photos]);
  const drawYou = React.useMemo(() => you ? toMarker(you, photos) : undefined, [you, photos]);
  const focus = React.useMemo(() => demoFocus(network, demo, theme), [network, demo, theme]);

  React.useEffect(() => {
    const node = svgRef.current;
    if (!node || !network || view !== "map") {
      return undefined;
    }
    const map = createMap(node, {
      reducedMotion: false,
      onCity: (city) => {
        setSelectedCity(city);
        const person = colleagues.filter((item) => item.location.clusterKey === city || item.location.city === city)[0];
        if (person) {
          setFocusedRegion(person.location.region);
        }
      },
      onPerson: (id, point) => setHover({ id, x: point.x, y: point.y, pinned: true }),
      onHover: (id, point) => {
        if (!id || !point) {
          const current = hoverRef.current;
          if (!current || current.pinned) {
            return;
          }
          scheduleHoverClose();
          return;
        }
        cancelHoverClose();
        // A redraw recreates the pin under a resting pointer and fires mouseenter again.
        // That must not turn a pinned card for the same person back into a hover card.
        setHover((current) => current && current.pinned && current.id === id
          ? current
          : { id, x: point.x, y: point.y, pinned: false });
      },
      onZoom: (level) => setZoomLevel(level),
      onTransform: (frame) => onTransformRef.current(frame)
    });
    mapRef.current = map;
    insideReactRef.current = true;
    try {
      map.update({
        theme,
        people: drawPeople,
        you: drawYou,
        arcs,
        terminator,
        when,
        focus
      });
    } finally {
      insideReactRef.current = false;
    }
    setReady(true);
    return () => {
      map.destroy();
      mapRef.current = undefined;
    };
  }, [network, view]);

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !network || view !== "map") {
      return;
    }
    insideReactRef.current = true;
    try {
      map.update({
        theme,
        people: drawPeople,
        you: drawYou,
        arcs,
        terminator,
        when,
        focus
      });
    } finally {
      insideReactRef.current = false;
    }
  }, [theme, drawPeople, drawYou, arcs, terminator, when, focus, network, view]);

  React.useEffect(() => {
    if (!demo || !demo.hoverId || !network) {
      return;
    }
    setHover({
      id: demo.hoverId,
      x: demo.hoverX === undefined ? 280 : demo.hoverX,
      y: demo.hoverY === undefined ? 120 : demo.hoverY,
      pinned: demo.hoverPinned !== false
    });
  }, [demo, network]);

  React.useEffect(() => {
    const node = wrapRef.current;
    if (!node) {
      return undefined;
    }
    const measure = (): void => {
      setMapViewport({
        width: Math.max(0, node.clientWidth),
        height: Math.max(0, node.clientHeight)
      });
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [view, ready]);

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        closeCard();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeCard]);

  React.useEffect(() => {
    if (hover) {
      return;
    }
    const id = pendingFocusId.current;
    if (!id) {
      return;
    }
    pendingFocusId.current = undefined;
    focusPersonAnchor(rootRef.current || wrapRef.current || undefined, id);
  }, [hover]);

  React.useEffect(() => {
    setLeaving(false);
    if (fadeTimer.current !== undefined) {
      window.clearTimeout(fadeTimer.current);
      fadeTimer.current = undefined;
    }
  }, [hover && hover.id]);

  React.useEffect(() => {
    if (!hover || !hover.pinned || leaving) {
      return;
    }
    if (!mapFrame) {
      return;
    }
    const anchor = findAnchorForPerson(mapFrame.anchors, hover.id);
    if (shouldClosePinnedCard(anchor, mapFrame)) {
      closeCard({ fade: true });
    }
  }, [hover, mapFrame, leaving, closeCard]);

  React.useEffect(() => {
    const node = svgRef.current;
    if (!node || view !== "map") {
      return undefined;
    }
    let press: { x: number; y: number; id: number } | undefined;
    const onDown = (event: PointerEvent): void => {
      if (isPeopleNetworkCardEvent(event) || eventTouchesCardOrPin(event)) {
        return;
      }
      if (!isMapBackgroundTarget(event.target || undefined)) {
        return;
      }
      press = { x: event.clientX, y: event.clientY, id: event.pointerId };
    };
    const onUp = (event: PointerEvent): void => {
      if (!press || event.pointerId !== press.id) {
        return;
      }
      const start = press;
      press = undefined;
      if (eventTouchesCardOrPin(event) || !isMapBackgroundTarget(event.target || undefined)) {
        return;
      }
      if (!isMapBackgroundRelease(start, { x: event.clientX, y: event.clientY })) {
        return;
      }
      const current = hoverRef.current;
      if (current && current.pinned) {
        closeCard();
      }
    };
    const onCancel = (event: PointerEvent): void => {
      if (press && event.pointerId === press.id) {
        press = undefined;
      }
    };
    node.addEventListener("pointerdown", onDown);
    node.addEventListener("pointerup", onUp);
    node.addEventListener("pointercancel", onCancel);
    return () => {
      node.removeEventListener("pointerdown", onDown);
      node.removeEventListener("pointerup", onUp);
      node.removeEventListener("pointercancel", onCancel);
    };
  }, [view, ready, closeCard]);

  React.useEffect(() => {
    if (!hover) {
      return;
    }
    const person = findPerson(network, hover.id);
    if (!person || !personMatchesSkillFilter(skills[person.id], appliedQuery)) {
      if (!filterActive || skillsReady) {
        setHover(undefined);
      }
    }
  }, [hover, network, skills, appliedQuery, filterActive, skillsReady]);

  React.useEffect(() => {
    if (!hover || !hover.pinned) {
      return;
    }
    const person = findPerson(network, hover.id);
    const loader = profileRef.current;
    if (!person || !loader || profiles[person.id]) {
      return;
    }
    const pending = profilePendingRef.current;
    if (!pending[person.id]) {
      pending[person.id] = loader({ id: person.id, self: person.self, email: person.email }).catch(() => emptyProfileExtras());
    }
    let gone = false;
    pending[person.id].then((extras) => {
      if (!gone) {
        setProfiles((current) => current[person.id] ? current : { ...current, [person.id]: extras });
      }
    }).catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [hover, network, profiles]);

  // Prefer the pin's own position, captured when the card opened, so the card sits beside the pin.
  const placementPin = hover && cardPin && cardPin.id === hover.id ? cardPin : undefined;
  const cardPlacement = placementPin
    ? placeCardClearOfPin({ x: placementPin.x, y: placementPin.y }, mapViewport, placementPin.radius)
    : placeHoverCard(
      { x: hover ? hover.x : 24, y: hover ? hover.y : 24 },
      mapViewport
    );

  React.useLayoutEffect(() => {
    if (!hover) {
      if (cardPin) {
        setCardPin(undefined);
      }
      return;
    }
    if (cardPin && cardPin.id === hover.id) {
      return;
    }
    const frame = mapFrameRef.current;
    const anchor = frame ? findAnchorForPerson(frame.anchors, hover.id) : undefined;
    if (anchor) {
      setCardPin({ id: hover.id, x: anchor.x, y: anchor.y, radius: anchor.radius });
    }
  }, [hover, mapFrame, cardPin]);

  React.useLayoutEffect(() => {
    if (!hover || !hover.pinned) {
      cardRectRef.current = undefined;
      applyLeader(undefined);
      return;
    }
    const slot = cardSlotRef.current;
    const card = slot ? slot.querySelector("[data-pn-card]") as HTMLElement | null : null;
    if (!slot || !card) {
      return;
    }
    const rect: ICardRect = {
      left: slot.offsetLeft,
      top: slot.offsetTop,
      width: slot.offsetWidth,
      height: card.offsetHeight
    };
    cardRectRef.current = rect;
    if (!mapFrame || leaving) {
      return;
    }
    const laidOut = layoutPinnedCard(rect, findAnchorForPerson(mapFrame.anchors, hover.id), mapFrame);
    if (laidOut.close) {
      applyLeader(undefined);
      return;
    }
    applyLeader(laidOut.leader);
  }, [hover, mapFrame, leaving, mapViewport, profiles]);

  const cityNames: string[] = [];
  placed.forEach((person) => {
    if (cityNames.indexOf(person.location.clusterKey) < 0) {
      cityNames.push(person.location.clusterKey);
    }
  });
  const activeCity = selectedCity && cityNames.indexOf(selectedCity) >= 0 ? selectedCity : "";
  const subtitle = network
    ? networkCountLabel(placed.length, cityNames.length, unknown.length)
    : "Loading your network";

  const hovered = hover ? findPerson(network, hover.id) : undefined;
  const regionName = activeCity
    ? regionOf(colleagues, activeCity)
    : focusedRegion;
  const filterEmpty = !!(network && filterActive && colleagues.length === 0 && !you);

  return (
    <div
      ref={rootRef}
      className={`pn ${styles.anchor}`}
      data-theme={theme}
      data-compact={compact ? "true" : "false"}
      data-ready={ready ? "true" : "false"}
      data-skills-ready={skillsReady ? "true" : "false"}
      data-profile-ready={!hover || !hover.pinned || !profileRef.current || !!profiles[hover.id] ? "true" : "false"}
      data-shot-applied={ready ? "true" : "false"}
      data-view={view}
    >
      <header className="pn-header">
        <div className="brand">
          <div className="logo" aria-hidden="true">
            <BrandMark />
          </div>
          <div>
            <h1 className="brand-title">People Network</h1>
            <p className="brand-sub">{subtitle}</p>
          </div>
        </div>
        <SkillFilter value={skillQuery} onChange={setSkillQuery} />
        <div className="themes" role="tablist" aria-label="Map look">
          {THEMES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={theme === item.id}
              aria-pressed={theme === item.id}
              onClick={() => setTheme(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="zoom-btns">
          <button type="button" className="icon-btn" aria-label="Zoom in" onClick={() => mapRef.current && mapRef.current.zoomBy(1.4)}>
            <ZoomGlyph kind="in" />
          </button>
          <button type="button" className="icon-btn" aria-label="Zoom out" onClick={() => mapRef.current && mapRef.current.zoomBy(1 / 1.4)}>
            <ZoomGlyph kind="out" />
          </button>
          <button type="button" className="icon-btn" aria-label="Reset view" onClick={() => { setSelectedCity(""); setFocusedRegion(""); setHover(undefined); if (mapRef.current) { mapRef.current.reset(); } }}>
            <HomeGlyph />
          </button>
          <button type="button" className="icon-btn text-btn" aria-pressed={view === "list"} aria-label={view === "list" ? "Show map" : "Show list"} onClick={() => setView(view === "list" ? "map" : "list")}>
            {view === "list" ? "Map" : "List"}
          </button>
          {props.canExpandToFullScreen && props.onExpandToFullScreen
            ? (
              <ExpandToFullScreenButton
                label={props.expandToFullScreenLabel}
                onClick={props.onExpandToFullScreen}
              />
            )
            : null}
        </div>
      </header>
      <div className="pn-main">
        <div className="pn-map-wrap" ref={wrapRef}>
          {view === "map" && !error && (
            <>
              <svg ref={svgRef} className="pn-map" role="img" aria-label="World map of colleagues. Markers are buttons." />
              {hover && hover.pinned && leader
                ? (
                  <svg
                    className="pn-leader"
                    data-leader="true"
                    data-leaving={leaving ? "true" : "false"}
                    aria-hidden="true"
                    viewBox={`0 0 ${mapViewport.width || 1} ${mapViewport.height || 1}`}
                    preserveAspectRatio="none"
                  >
                    <line x1={leader.x1} y1={leader.y1} x2={leader.x2} y2={leader.y2} />
                    <circle cx={leader.x2} cy={leader.y2} r="3" />
                  </svg>
                )
                : null}
              <nav className="crumb" aria-label="Map location">
                <button type="button" onClick={() => { setSelectedCity(""); setFocusedRegion(""); if (mapRef.current) { mapRef.current.reset(); } }}>World</button>
                {zoomLevel >= 2.05 && regionName ? <span> / </span> : null}
                {zoomLevel >= 2.05 && regionName
                  ? <button type="button" onClick={() => zoomRegion(regionName, colleagues, theme, mapRef.current, setSelectedCity, setFocusedRegion)}>{regionName}</button>
                  : null}
                {activeCity ? <span> / </span> : null}
                {activeCity ? <strong>{activeCity}</strong> : null}
                {!activeCity && zoomLevel < 2.05 ? <span> / <strong>Regions</strong></span> : null}
              </nav>
              <div className="map-hint">Scroll or pinch to zoom. Drag to pan. Double-click a cluster to open it.</div>
              {filterEmpty ? <p className="status-note skill-filter-empty" role="status">No colleagues with that skill</p> : null}
              {hovered ? (
                <div
                  ref={cardSlotRef}
                  className="pn-card-slot"
                  style={{ left: cardPlacement.left, top: cardPlacement.top, width: cardPlacement.width }}
                  onMouseEnter={() => cancelHoverClose()}
                  onMouseLeave={(event) => {
                    const current = hoverRef.current;
                    if (!current || current.pinned) {
                      return;
                    }
                    const next = event.relatedTarget;
                    if (next instanceof Element && next.closest(".cluster, .you")) {
                      // Back onto a pin: that pin's own hover decides what the card shows.
                      return;
                    }
                    scheduleHoverClose();
                  }}
                >
                  <HoverCard
                    person={hovered}
                    when={when}
                    photoUrl={photos[hovered.id]}
                    skills={skills[hovered.id]}
                    pinned={!!(hover && hover.pinned)}
                    skillQuery={appliedQuery}
                    profile={hover && hover.pinned ? profiles[hovered.id] : undefined}
                    maxHeight={cardPlacement.maxHeight}
                    closeLabel={CLOSE_LABEL}
                    leaving={leaving}
                    onShowAll={() => setHover((current) => current ? { ...current, pinned: true } : current)}
                    onClose={() => closeCard()}
                  />
                </div>
              ) : null}
            </>
          )}
          {view === "list" && network
            ? (filterEmpty
              ? <p className="status-note skill-filter-empty" role="status">No colleagues with that skill</p>
              : <ListFallback people={colleagues} unknown={unknown} when={when} showTime={localTimeOn} photos={photos} />)
            : null}
          {!network && !error ? <p className="status-note" style={{ padding: 20 }}>Loading your network.</p> : null}
          {error ? (
            <div style={{ padding: 20 }}>
              <p className="status-note">{error}</p>
              <button type="button" className="sample-btn" onClick={() => setUsingSample(true)}>Show sample network</button>
            </div>
          ) : null}
        </div>
        <aside className="pn-rail">
          <section>
            <h2>Signals</h2>
            <div className="toggles">
              <Toggle label="Local time" pressed={localTimeOn} onClick={() => setLocalTimeOn(!localTimeOn)} />
              <Toggle label="Arcs to collaborators" pressed={arcs} onClick={() => setArcs(!arcs)} />
              <Toggle label="Day and night" pressed={terminator} onClick={() => setTerminator(!terminator)} />
            </div>
          </section>
          <section>
            <h2>{activeCity || "Your network"}</h2>
            {activeCity ? (
              <button type="button" className="back-row" onClick={() => setSelectedCity("")}>All cities</button>
            ) : null}
            {filterEmpty ? <p className="status-note skill-filter-empty" role="status">No colleagues with that skill</p> : null}
            <div className="people-list">
              {activeCity
                ? colleagues.filter((person) => person.location.city === activeCity || person.location.clusterKey === activeCity).map((person) => (
                  <PersonButton key={person.id} person={person} when={when} showTime={localTimeOn} photoUrl={photos[person.id]} active={hover && hover.id === person.id} wrap={wrapRef.current || undefined} onHover={(point) => setHover({ id: person.id, x: point.x, y: point.y, pinned: false })} onOpen={(point) => setHover({ id: person.id, x: point.x, y: point.y, pinned: true })} />
                ))
                : cityNames.map((city) => {
                  const group = placed.filter((person) => person.location.clusterKey === city);
                  const first = group[0];
                  return (
                    <button
                      key={city}
                      type="button"
                      className="city-row"
                      onClick={() => {
                        setSelectedCity(city);
                        setFocusedRegion(first.location.region);
                        const target = theme === "globe" ? 6.2 : 14;
                        if (mapRef.current) {
                          mapRef.current.flyTo(first.location.lon, first.location.lat, target);
                        }
                      }}
                    >
                      <span className="avatar-stack">{group.slice(0, 3).map((person) => face(person, photos[person.id]))}</span>
                      <span className="row-copy">
                        <strong>{city}</strong>
                        <small>{`${group.length} ${group.length === 1 ? "colleague" : "colleagues"} · ${first.location.country}`}</small>
                      </span>
                      <span className="row-time">{localTimeOn ? clockText(first, when) : ""}</span>
                    </button>
                  );
                })}
            </div>
            {unknown.length > 0 ? (
              <div className="unknown-block">
                <h2>Location unknown</h2>
                <div className="people-list">
                  {unknown.map((person) => (
                    <PersonButton key={person.id} person={person} when={when} showTime={localTimeOn} photoUrl={photos[person.id]} active={hover && hover.id === person.id} wrap={wrapRef.current || undefined} onHover={(point) => setHover({ id: person.id, x: point.x, y: point.y, pinned: false })} onOpen={(point) => setHover({ id: person.id, x: point.x, y: point.y, pinned: true })} />
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        </aside>
      </div>
      {localTimeOn ? (
        <TimeStrip you={filterActive ? you : (network && network.you)} people={placed} when={when} offsetHours={offsetHours} onOffsetHours={setOffsetHours} />
      ) : (
        <footer className="pn-strip">
          <div className="strip-head">
            <h2>Local time across the day</h2>
            <span>Turn on Local time to preview the day.</span>
          </div>
        </footer>
      )}
    </div>
  );
}

function Toggle(props: { label: string; pressed: boolean; onClick: () => void }): React.ReactElement {
  return (
    <div className="toggle">
      <span>{props.label}</span>
      <button type="button" className="switch" aria-pressed={props.pressed} aria-label={props.label} onClick={props.onClick} />
    </div>
  );
}

function PersonButton(props: {
  person: IColleague;
  when: Date;
  showTime: boolean;
  photoUrl?: string;
  active?: boolean;
  wrap?: HTMLElement;
  onHover: (point: { x: number; y: number }) => void;
  onOpen: (point: { x: number; y: number }) => void;
}): React.ReactElement {
  return (
    <button
      type="button"
      className="person-row"
      data-pn-pin={props.person.id}
      aria-current={props.active ? "true" : undefined}
      onClick={(event) => props.onOpen(wrapPoint(event, props.wrap))}
      onMouseEnter={(event) => props.onHover(wrapPoint(event, props.wrap))}
      onFocus={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        props.onHover(wrapPoint({ clientX: box.left + 24, clientY: box.top + 12 }, props.wrap));
      }}
    >
      {face(props.person, props.photoUrl)}
      <span className="row-copy">
        <strong>{props.person.self ? "You" : props.person.name}</strong>
        <small>{props.person.location.status === "unknown" ? props.person.title : `${props.person.title}`}</small>
      </span>
      <span className="row-time">{props.showTime ? clockText(props.person, props.when) : ""}</span>
    </button>
  );
}

function ListFallback(props: {
  people: IColleague[];
  unknown: IColleague[];
  when: Date;
  showTime: boolean;
  photos: { [id: string]: string };
}): React.ReactElement {
  return (
    <div className="list-fallback">
      <h2>Colleague list</h2>
      <ul className="people-list">
        {props.people.filter((person) => person.location.status === "placed").map((person) => (
          <li key={person.id}>
            <span className="row-copy">
              <strong>{person.name}</strong>
              <small>{`${placeLabel(person)}${props.showTime ? `, ${clockText(person, props.when)}` : ""}`}</small>
            </span>
          </li>
        ))}
      </ul>
      {props.unknown.length > 0 ? (
        <>
          <h2>Location unknown</h2>
          <ul className="people-list">
            {props.unknown.map((person) => (
              <li key={person.id}><strong>{person.name}</strong> <small>{person.title}</small></li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

function face(person: IColleague, photoUrl?: string): React.ReactElement {
  const url = photoUrl || person.avatarUrl;
  if (url) {
    return <img src={url} alt="" />;
  }
  return <span className="monogram" aria-hidden="true">{person.initials}</span>;
}

function clockText(person: IColleague, when: Date): string {
  const zone = person.iana || person.location.guessedZone;
  if (!zone) {
    return "";
  }
  const local = localTime(when, zone);
  return formatClock(local.hour, local.minute);
}

function findPerson(network: INetwork | undefined, id: string): IColleague | undefined {
  if (!network) {
    return undefined;
  }
  if (network.you && network.you.id === id) {
    return network.you;
  }
  return network.colleagues.filter((person) => person.id === id)[0];
}

function regionOf(people: IColleague[], city: string): string {
  const person = people.filter((item) => item.location.city === city || item.location.clusterKey === city)[0];
  return person ? person.location.region : "";
}

function toMarker(person: IColleague, photos: { [id: string]: string }): IMapPerson {
  return {
    id: person.id,
    name: person.name,
    avatarUrl: photos[person.id] || person.avatarUrl,
    initials: person.initials,
    lon: person.location.lon,
    lat: person.location.lat,
    city: person.location.city || person.location.clusterKey,
    region: person.location.region,
    clusterKey: person.location.clusterKey,
    closeness: person.closeness,
    self: person.self
  };
}

function demoFocus(network: INetwork | undefined, demo: IDemoView | undefined, theme: ThemeName): IMapFocus | undefined {
  if (!network || !demo) {
    return undefined;
  }
  const people = network.colleagues.filter((person) => person.location.status === "placed");
  if (demo.city) {
    const person = people.filter((item) => item.location.city === demo.city || item.location.clusterKey === demo.city)[0];
    if (person) {
      return { lon: person.location.lon, lat: person.location.lat, zoom: theme === "globe" ? 6.2 : 14 };
    }
  }
  if (demo.region) {
    const group = people.filter((item) => item.location.region === demo.region);
    if (group.length > 0) {
      const clusters = buildClusters(group.map((item) => ({
        id: item.id,
        lon: item.location.lon,
        lat: item.location.lat,
        clusterKey: item.location.clusterKey,
        region: item.location.region
      })), 1);
      const cluster = clusters[0];
      if (cluster) {
        return { lon: cluster.lon, lat: cluster.lat, zoom: theme === "globe" ? 2.4 : 3.4 };
      }
    }
  }
  return undefined;
}

function zoomRegion(
  region: string,
  people: IColleague[],
  theme: ThemeName,
  map: IMapController | undefined,
  setCity: (city: string) => void,
  setRegion: (region: string) => void
): void {
  setCity("");
  setRegion(region);
  const group = people.filter((person) => person.location.region === region && person.location.status === "placed");
  if (!map || group.length === 0) {
    return;
  }
  let lon = 0;
  let lat = 0;
  group.forEach((person) => {
    lon += person.location.lon;
    lat += person.location.lat;
  });
  map.flyTo(lon / group.length, lat / group.length, theme === "globe" ? 2.4 : 3.4);
}

function wrapPoint(event: { clientX: number; clientY: number }, wrap?: HTMLElement): { x: number; y: number } {
  if (!wrap) {
    return { x: event.clientX, y: event.clientY };
  }
  const box = wrap.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

/** Header count with correct singular and plural: "1 colleague across 1 city". */
export function networkCountLabel(colleagues: number, cities: number, unknown: number): string {
  const people = `${colleagues} ${colleagues === 1 ? "colleague" : "colleagues"}`;
  const places = `${cities} ${cities === 1 ? "city" : "cities"}`;
  return `${people} across ${places}${unknown ? `. ${unknown} location unknown` : ""}`;
}

function BrandMark(): React.ReactElement {
  return (
    <svg className="logo-mark" viewBox="0 0 24 24" focusable="false">
      <g fill="none" stroke="var(--accent)" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="8.15" />
        <ellipse cx="12" cy="12" rx="3.35" ry="8.15" />
        <path d="M4.1 12h15.8M6.15 8.15h11.7M6.15 15.85h11.7" />
      </g>
      <path
        d="M7.15 8.2L17.35 10.55L11.2 17.75Z"
        fill="none"
        stroke="var(--accent-2)"
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.9"
      />
      <circle cx="7.15" cy="8.2" r="1.55" fill="var(--accent)" />
      <circle cx="17.35" cy="10.55" r="1.55" fill="var(--accent-2)" />
      <circle cx="11.2" cy="17.75" r="1.55" fill="var(--you)" />
    </svg>
  );
}

function ZoomGlyph(props: { kind: "in" | "out" }): React.ReactElement {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" focusable="false" aria-hidden="true">
      <path d="M3.25 8h9.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {props.kind === "in"
        ? <path d="M8 3.25v9.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        : null}
    </svg>
  );
}

function HomeGlyph(): React.ReactElement {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" focusable="false" aria-hidden="true">
      <path
        d="M2.75 7.25L8 2.75l5.25 4.5V13a.75.75 0 0 1-.75.75H9.25v-3.25H6.75V13.75H3.5A.75.75 0 0 1 2.75 13V7.25z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
