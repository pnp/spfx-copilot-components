import { WINDOWS_TO_IANA } from "../data/windowsTimeZones";
import { type IWorkingHours } from "../model";

export interface ILocalTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: string;
  /** Minutes east of UTC. Negative values are west of UTC. */
  offsetMinutes: number;
  offsetLabel: string;
  hourDecimal: number;
}

export type PartOfDay = "morning" | "afternoon" | "evening" | "night";

const WEEKDAY_KEY: { [shortName: string]: string } = {
  Sun: "sunday",
  Mon: "monday",
  Tue: "tuesday",
  Wed: "wednesday",
  Thu: "thursday",
  Fri: "friday",
  Sat: "saturday"
};

export function isValidIana(name: string): boolean {
  if (!name) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: name }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function toIana(name: string | undefined): string | undefined {
  const trimmed = (name || "").trim();
  if (!trimmed) {
    return undefined;
  }
  if (trimmed.indexOf("/") > 0 || trimmed === "UTC") {
    return isValidIana(trimmed) ? trimmed : undefined;
  }
  const mapped = WINDOWS_TO_IANA[trimmed.toLowerCase()];
  if (!mapped) {
    return undefined;
  }
  return isValidIana(mapped) ? mapped : undefined;
}

export function zoneName(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }
  if (value && typeof value === "object" && "name" in value) {
    const name = (value as { name?: unknown }).name;
    return typeof name === "string" ? name.trim() : "";
  }
  return "";
}

export function parseClock(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }
  const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!match) {
    return undefined;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || hour > 24 || minute > 59) {
    return undefined;
  }
  return hour * 60 + minute;
}

interface ITimePart {
  type: string;
  value: string;
}

function readPart(parts: ITimePart[], type: string): string {
  const found = parts.filter((part) => part.type === type)[0];
  return found ? found.value : "";
}

export function localTime(date: Date, iana: string): ILocalTime {
  const zone = isValidIana(iana) ? iana : "UTC";
  const options = {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    timeZoneName: "shortOffset"
  };
  const fmt = new Intl.DateTimeFormat("en-US", options as Intl.DateTimeFormatOptions);
  const withParts = fmt as Intl.DateTimeFormat & { formatToParts?: (value: Date) => ITimePart[] };
  const parts = withParts.formatToParts ? withParts.formatToParts(date) : [];
  let hour = Number(readPart(parts, "hour"));
  if (hour === 24) {
    hour = 0;
  }
  const minute = Number(readPart(parts, "minute"));
  const second = Number(readPart(parts, "second"));
  const year = Number(readPart(parts, "year"));
  const month = Number(readPart(parts, "month"));
  const day = Number(readPart(parts, "day"));
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const offsetMinutes = Math.round((asUtc - date.getTime()) / 60000);
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    weekday: readPart(parts, "weekday"),
    offsetMinutes,
    offsetLabel: formatOffset(offsetMinutes),
    hourDecimal: hour + minute / 60
  };
}

export function formatOffset(offsetMinutes: number): string {
  if (!offsetMinutes) {
    return "UTC";
  }
  const sign = offsetMinutes > 0 ? "+" : "-";
  const absolute = Math.abs(offsetMinutes);
  const hours = Math.floor(absolute / 60);
  const minutes = absolute % 60;
  if (minutes === 0) {
    return `UTC${sign}${hours}`;
  }
  const minuteText = minutes < 10 ? `0${minutes}` : String(minutes);
  return `UTC${sign}${hours}:${minuteText}`;
}

export function partOfDay(hour: number): PartOfDay {
  if (hour >= 5 && hour < 12) {
    return "morning";
  }
  if (hour >= 12 && hour < 17) {
    return "afternoon";
  }
  if (hour >= 17 && hour < 21) {
    return "evening";
  }
  return "night";
}

export function formatClock(hour: number, minute: number): string {
  const h = hour < 10 ? `0${hour}` : String(hour);
  const m = minute < 10 ? `0${minute}` : String(minute);
  return `${h}:${m}`;
}

export function clockPhrase(local: ILocalTime): string {
  return `It's ${formatClock(local.hour, local.minute)}, ${partOfDay(local.hour)}`;
}

export function isWithinWorkingHours(date: Date, iana: string, hours: IWorkingHours): boolean {
  const local = localTime(date, iana);
  const day = WEEKDAY_KEY[local.weekday] || "";
  if (hours.days.map((name) => name.toLowerCase()).indexOf(day) < 0) {
    return false;
  }
  const minutes = local.hour * 60 + local.minute;
  if (hours.endMinutes === hours.startMinutes) {
    return false;
  }
  if (hours.endMinutes > hours.startMinutes) {
    return minutes >= hours.startMinutes && minutes < hours.endMinutes;
  }
  return minutes >= hours.startMinutes || minutes < hours.endMinutes;
}

export function workingHoursBadge(inside: boolean, estimated: boolean): string {
  if (estimated) {
    return inside ? "Estimated working hours" : "Estimated, outside hours";
  }
  return inside ? "Working hours" : "Outside hours";
}
