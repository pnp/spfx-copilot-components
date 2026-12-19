import * as React from "react";
import { formatClock, localTime } from "../logic/time";
import { type IColleague } from "../model";

export interface ITimeStripProps {
  you?: IColleague;
  people: IColleague[];
  when: Date;
  offsetHours: number;
  onOffsetHours: (hours: number) => void;
}

export function TimeStrip(props: ITimeStripProps): React.ReactElement {
  const host = React.useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = React.useState(800);
  React.useEffect(() => {
    const node = host.current;
    if (!node) {
      return undefined;
    }
    const measure = (): void => setWidth(Math.max(280, node.clientWidth));
    measure();
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const xFor = (hourDec: number): number => (hourDec / 24) * (width - 24) + 12;
  const zone = props.you && (props.you.iana || props.you.location.guessedZone);
  const yours = zone ? localTime(props.when, zone) : undefined;
  const play = yours ? xFor(yours.hourDecimal) : width / 2;
  const drag = React.useRef<{ x: number; offset: number } | undefined>(undefined);

  const onPointerDown = (event: React.PointerEvent<SVGSVGElement>): void => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, offset: props.offsetHours };
  };
  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>): void => {
    if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) {
      return;
    }
    const hours = ((event.clientX - drag.current.x) / Math.max(width, 1)) * 24;
    props.onOffsetHours(drag.current.offset + hours);
  };
  const onPointerUp = (event: React.PointerEvent<SVGSVGElement>): void => {
    drag.current = undefined;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };
  const onKey = (event: React.KeyboardEvent<SVGSVGElement>): void => {
    if (event.key === "ArrowRight") {
      props.onOffsetHours(props.offsetHours + 0.5);
    } else if (event.key === "ArrowLeft") {
      props.onOffsetHours(props.offsetHours - 0.5);
    } else if (event.key === "Home") {
      props.onOffsetHours(0);
    }
  };

  const marks: React.ReactElement[] = [];
  for (let hour = 0; hour <= 24; hour += 3) {
    marks.push(
      <text key={hour} x={xFor(hour)} y={12} textAnchor="middle" fill="currentColor" opacity={0.5} fontSize={10}>
        {hour < 10 ? `0${hour}` : String(hour)}
      </text>
    );
  }
  const faces: React.ReactElement[] = [];
  const used: { [key: string]: number } = {};
  props.people.forEach((person) => {
    const personZone = person.iana || person.location.guessedZone;
    if (!personZone) {
      return;
    }
    const local = localTime(props.when, personZone);
    const key = String(Math.round(local.hourDecimal * 4));
    const bump = used[key] || 0;
    used[key] = bump + 1;
    const cx = xFor(local.hourDecimal);
    const cy = 29 + (bump % 2 === 0 ? 0 : 6);
    if (person.avatarUrl) {
      faces.push(
        <image key={person.id} href={person.avatarUrl} x={cx - 8} y={cy - 8} width={16} height={16} clipPath="circle(8px at 8px 8px)">
          <title>{`${person.name} ${formatClock(local.hour, local.minute)}`}</title>
        </image>
      );
    } else {
      faces.push(<circle key={person.id} cx={cx} cy={cy} r={7} fill="#2a3a48" />);
    }
  });

  return (
    <footer className="pn-strip" ref={host}>
      <div className="strip-head">
        <h2>Local time across the day</h2>
        <span>Drag to preview another hour. Clocks and day and night follow.</span>
      </div>
      <svg
        className="tz-svg"
        viewBox={`0 0 ${width} 68`}
        role="slider"
        aria-label="Preview hour"
        aria-valuemin={0}
        aria-valuemax={24}
        aria-valuenow={Math.round((((yours ? yours.hourDecimal : 12) % 24) + 24) % 24)}
        aria-valuetext={yours ? `You ${formatClock(yours.hour, yours.minute)}` : "Preview hour"}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onKeyDown={onKey}
      >
        <defs>
          <linearGradient id="pn-daygrad" x1="0" x2="1">
            <stop offset="0" stopColor="#1a2740" />
            <stop offset="0.18" stopColor="#3a4a72" />
            <stop offset="0.3" stopColor="#f0c27a" />
            <stop offset="0.5" stopColor="#9ad0ff" />
            <stop offset="0.7" stopColor="#f0c27a" />
            <stop offset="0.82" stopColor="#3a4a72" />
            <stop offset="1" stopColor="#1a2740" />
          </linearGradient>
        </defs>
        <rect x={0} y={18} width={width} height={22} rx={11} fill="url(#pn-daygrad)" opacity={0.85} />
        {marks}
        <line x1={play} x2={play} y1={16} y2={42} stroke="var(--you)" strokeWidth={2} />
        {yours ? (
          <>
            <rect x={play - 34} y={44} width={68} height={14} rx={7} fill="var(--panel-solid)" stroke="var(--you)" strokeWidth={1} />
            <text x={play} y={54} textAnchor="middle" fill="var(--you)" fontSize={9} fontWeight={700}>
              {`You ${formatClock(yours.hour, yours.minute)}`}
            </text>
          </>
        ) : null}
        {faces}
      </svg>
    </footer>
  );
}
