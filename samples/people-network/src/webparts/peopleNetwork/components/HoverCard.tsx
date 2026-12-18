import * as React from "react";
import { clockPhrase, formatClock, isWithinWorkingHours, localTime, partOfDay, workingHoursBadge } from "../logic/time";
import { placeLabel, type IColleague } from "../model";
import { skillChips, skillMatchesQuery } from "../logic/skills";
import { absorbMapGesture } from "../logic/cardPlacement";
import { CLOSE_LABEL } from "../logic/pinnedCard";
import { safeHttpsUrl, type IProfileExtras } from "../logic/profile";

export interface IHoverCardProps {
  person: IColleague;
  when: Date;
  photoUrl?: string;
  /** Skill names from People Skills. Empty or missing shows no skills row. */
  skills?: string[];
  /** True when the card was opened by a click. Pinned cards show every skill. */
  pinned?: boolean;
  /** Opens the pinned card, the same as clicking the person. */
  onShowAll?: () => void;
  /** Plain-text skill filter. Matching chips are highlighted. */
  skillQuery?: string;
  /** Extra profile fields, loaded only after the card is pinned. */
  profile?: IProfileExtras;
  /** Max height in pixels, from map-viewport placement. */
  maxHeight?: number;
  onClose?: () => void;
  /** Localized label for the pinned-card close button. */
  closeLabel?: string;
  /** True while the card is fading out before it closes. */
  leaving?: boolean;
}

export function HoverCard(props: IHoverCardProps): React.ReactElement {
  const person = props.person;
  const zone = person.iana || person.location.guessedZone;
  const unknown = !zone;
  const local = unknown ? undefined : localTime(props.when, zone);
  const inside = local ? isWithinWorkingHours(props.when, zone, person.hours) : false;
  const estimated = person.zoneEstimated || person.hours.estimated;
  const photo = props.photoUrl || person.avatarUrl;
  const chips = skillChips(props.skills, !!props.pinned);
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    const node = cardRef.current;
    if (!node) {
      return undefined;
    }
    const onWheel = (event: WheelEvent): void => absorbMapGesture(event);
    const onTouch = (event: TouchEvent): void => absorbMapGesture(event);
    node.addEventListener("wheel", onWheel, { passive: true });
    node.addEventListener("touchmove", onTouch, { passive: true });
    return () => {
      node.removeEventListener("wheel", onWheel);
      node.removeEventListener("touchmove", onTouch);
    };
  }, []);
  React.useEffect(() => {
    if (props.pinned && cardRef.current) {
      cardRef.current.focus({ preventScroll: true });
    }
  }, [props.pinned, person.id]);
  return (
    <div
      ref={cardRef}
      className="hover-card"
      role="dialog"
      tabIndex={0}
      aria-label={`${person.name} local time`}
      data-pn-card="true"
      data-pinned={props.pinned ? "true" : "false"}
      data-leaving={props.leaving ? "true" : "false"}
      style={props.maxHeight ? { maxHeight: props.maxHeight } : undefined}
      onKeyDown={(event) => {
        if (event.key === "Escape" && props.onClose) {
          event.preventDefault();
          event.stopPropagation();
          props.onClose();
        }
      }}
    >
      <div className="top">
        {photo
          ? <img src={photo} alt="" width={52} height={52} />
          : <span className="monogram lg" aria-hidden="true">{person.initials}</span>}
        <div className="hover-card-identity">
          <h3>{person.self ? "You" : person.name}</h3>
          {orgLines(person, !!props.pinned).map((line) =>
            <p key={line.id} className={line.className}>{line.text}</p>
          )}
          <p className="place">{placeLabel(person)}</p>
        </div>
        {props.onClose
          ? (
            <button
              type="button"
              className="hover-card-close"
              aria-label={props.closeLabel || CLOSE_LABEL}
              title={props.closeLabel || CLOSE_LABEL}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                if (props.onClose) {
                  props.onClose();
                }
              }}
            >
              <CloseGlyph />
            </button>
          )
          : null}
      </div>
      <div className="hover-card-body">
      <div className="clock-block">
        {local ? <RingClock hour={local.hour} minute={local.minute} /> : <RingClock hour={0} minute={0} />}
        <div className="digital">
          {local
            ? <div className="time">{formatClock(local.hour, local.minute)}</div>
            : <div className="time">--:--</div>}
          <div className="clock-phrase">
            {local ? clockPhrase(local) : "Time zone unknown"}
            {local && estimated ? " (estimated)" : ""}
          </div>
          <div className="clock-meta">
            {local ? <span className="chip">{local.offsetLabel}</span> : <span className="chip">No zone</span>}
            <span className={inside ? "badge" : "badge out"}>{workingHoursBadge(inside, estimated || unknown)}</span>
          </div>
        </div>
      </div>
      {chips.shown.length > 0 ? (
        <div className="skills-block" data-pinned={props.pinned ? "true" : "false"}>
          <div className="skills-label">Skills</div>
          <ul className="skills-row" aria-label={`${person.self ? "Your" : person.name} skills`}>
            {chips.shown.map((skill) => {
              const match = skillMatchesQuery(skill, props.skillQuery || "");
              return <li key={skill} className={match ? "chip skill-chip skill-match" : "chip skill-chip"} title={skill}>{skill}</li>;
            })}
            {chips.more > 0 && !props.pinned
              ? (
                <li>
                  <button
                    type="button"
                    className="chip skill-more skill-show-all"
                    aria-label={`Show all ${chips.shown.length + chips.more} skills for ${person.self ? "you" : person.name}`}
                    onPointerDown={keepInsideCard}
                    onPointerUp={keepInsideCard}
                    onMouseDown={keepInsideCard}
                    onMouseUp={keepInsideCard}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      if (props.onShowAll) {
                        props.onShowAll();
                      }
                    }}
                  >
                    {`Show all (${chips.shown.length + chips.more})`}
                  </button>
                </li>
              )
              : null}
          </ul>
        </div>
      ) : null}
      {props.pinned ? pinnedSections(person, props.profile) : null}
      </div>
    </div>
  );
}

/** True when a title only repeats the "You" heading on your own card. */
function isRepeatedYou(person: IColleague, text: string | undefined): boolean {
  return !!person.self && !!text && text.trim().toLowerCase() === "you";
}

function orgLines(person: IColleague, pinned: boolean): Array<{ id: string; className: string; text: string }> {
  if (pinned) {
    const parts: string[] = [];
    if (person.title && !isRepeatedYou(person, person.title)) {
      parts.push(person.title);
    }
    if (person.department) {
      parts.push(person.department);
    }
    if (person.companyName) {
      parts.push(person.companyName);
    }
    return parts.length > 0 ? [{ id: "org", className: "role", text: parts.join(" · ") }] : [];
  }
  const lines: Array<{ id: string; className: string; text: string }> = [];
  if (person.title && !isRepeatedYou(person, person.title)) {
    lines.push({ id: "title", className: "role", text: person.title });
  }
  if (person.department) {
    lines.push({ id: "department", className: "department", text: person.department });
  }
  return lines;
}

function pinnedSections(person: IColleague, profile: IProfileExtras | undefined): React.ReactNode {
  if (!profile) {
    return null;
  }
  const links = profile.websites.filter((link) => !!safeHttpsUrl(link.href));
  const projects = profile.projects;
  const blocks: React.ReactElement[] = [];
  if (links.length > 0) {
    blocks.push(
      <div key="websites" className="profile-block">
        <div className="skills-label">Websites</div>
        <ul className="profile-links">
          {links.map((link) => {
            const href = safeHttpsUrl(link.href);
            if (!href) {
              return null;
            }
            return (
              <li key={href}>
                <a href={href} target="_blank" rel="noopener noreferrer">{link.label}</a>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }
  if (profile.languages.length > 0) {
    blocks.push(
      <div key="languages" className="profile-block">
        <div className="skills-label">Languages</div>
        <ul className="skills-row" aria-label={`${person.self ? "Your" : person.name} languages`}>
          {profile.languages.map((language) => <li key={language} className="chip skill-chip">{language}</li>)}
        </ul>
      </div>
    );
  }
  if (projects.shown.length > 0) {
    blocks.push(
      <div key="projects" className="profile-block">
        <div className="skills-label">Projects</div>
        <ul className="skills-row" aria-label={`${person.self ? "Your" : person.name} projects`}>
          {projects.shown.map((name) => <li key={name} className="chip skill-chip" title={name}>{name}</li>)}
          {projects.more > 0
            ? <li className="chip skill-more">{`+${projects.more} more`}</li>
            : null}
        </ul>
      </div>
    );
  }
  if (profile.aboutMe) {
    blocks.push(
      <div key="about" className="profile-block">
        <div className="skills-label">About me</div>
        <p className="about-me">{profile.aboutMe}</p>
      </div>
    );
  }
  if (profile.managerName) {
    blocks.push(
      <div key="manager" className="profile-block">
        <div className="skills-label">Manager</div>
        <p className="manager-name">{profile.managerName}</p>
      </div>
    );
  }
  return blocks.length > 0 ? <>{blocks}</> : null;
}

function RingClock(props: { hour: number; minute: number }): React.ReactElement {
  const cx = 36;
  const cy = 36;
  const isNight = props.hour < 5 || props.hour >= 21;
  const isEve = props.hour >= 17 && props.hour < 21;
  const ringColor = isNight ? "#7aa2ff" : isEve ? "#f0b45a" : "#5eead4";
  const minA = (props.minute / 60) * Math.PI * 2 - Math.PI / 2;
  const hourA = (((props.hour % 12) + props.minute / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  const ticks: React.ReactElement[] = [];
  for (let index = 0; index < 12; index += 1) {
    const angle = (index / 12) * Math.PI * 2 - Math.PI / 2;
    const inner = 21;
    const outer = index % 3 === 0 ? 25.5 : 24;
    ticks.push(
      <line
        key={index}
        x1={cx + Math.cos(angle) * inner}
        y1={cy + Math.sin(angle) * inner}
        x2={cx + Math.cos(angle) * outer}
        y2={cy + Math.sin(angle) * outer}
        stroke="currentColor"
        strokeWidth={index % 3 === 0 ? 2 : 1}
        opacity={0.45}
      />
    );
  }
  const label = `${partOfDay(props.hour)} clock`;
  return (
    <svg className="ring-clock" viewBox="0 0 72 72" aria-hidden="true">
      <title>{label}</title>
      <circle cx={cx} cy={cy} r={26} fill="none" stroke="currentColor" opacity={0.15} strokeWidth={5} />
      {ticks}
      <line x1={cx} y1={cy} x2={cx + Math.cos(hourA) * 13} y2={cy + Math.sin(hourA) * 13} stroke={ringColor} strokeWidth={3} strokeLinecap="round" />
      <line x1={cx} y1={cy} x2={cx + Math.cos(minA) * 18} y2={cy + Math.sin(minA) * 18} stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={2.4} fill={ringColor} />
      {isNight
        ? <path d="M46 22 a7 7 0 1 0 0 0.1 a5.5 5.5 0 1 1 0 -0.1" fill="#c9d7ff" />
        : <circle cx={48} cy={22} r={4.2} fill={isEve ? "#f0b45a" : "#f5d37a"} />}
    </svg>
  );
}

/** Keeps a click on a card control from reaching map or page listeners. */
function keepInsideCard(event: React.SyntheticEvent): void {
  event.stopPropagation();
}

function CloseGlyph(): React.ReactElement {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
