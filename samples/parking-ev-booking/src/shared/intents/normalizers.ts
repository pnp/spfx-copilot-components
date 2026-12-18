import type { IParkingAvailabilityCopilotComponentProperties } from '../../copilotComponents/parkingAvailability/ParkingAvailabilityCopilotComponentProperties';
import type { IParkingReservationCopilotComponentProperties } from '../../copilotComponents/parkingReservation/ParkingReservationCopilotComponentProperties';
import type { IMyParkingBookingsCopilotComponentProperties } from '../../copilotComponents/myParkingBookings/MyParkingBookingsCopilotComponentProperties';
import { isValidIsoDate } from '../utils/dateUtils';

export interface INormalizationResult<T> {
  /** Only values that passed validation; invalid or unknown values are dropped. */
  properties: T;
  /** Visible, user-readable corrections. Empty when nothing was dropped. */
  notices: string[];
}

const MAX_LOCATION_LENGTH: number = 60;
const TIME_PATTERN: RegExp = /^(\d{1,2}):([0-5]\d)$/;

type RawProperties = Record<string, unknown>;

function asRecord(raw: unknown): RawProperties {
  return raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as RawProperties) : {};
}

function echo(value: unknown): string {
  const text: string = typeof value === 'string' ? value : JSON.stringify(value) ?? String(value);
  // eslint-disable-next-line no-control-regex
  const clean: string = text.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return clean.length > 30 ? `${clean.slice(0, 29)}…` : clean;
}

function present(value: unknown): boolean {
  return value !== undefined && value !== null && value !== '';
}

function normalizeDate(raw: unknown, notices: string[]): string | undefined {
  if (!present(raw)) {
    return undefined;
  }
  const value: string = typeof raw === 'string' ? raw.trim() : '';
  if (isValidIsoDate(value)) {
    return value;
  }
  notices.push(`Ignored the date "${echo(raw)}" because it is not a valid YYYY-MM-DD date.`);
  return undefined;
}

function normalizeTime(raw: unknown, label: string, notices: string[]): string | undefined {
  if (!present(raw)) {
    return undefined;
  }
  const match: RegExpExecArray | null = typeof raw === 'string' ? TIME_PATTERN.exec(raw.trim()) : null;
  if (match && Number(match[1]) <= 23) {
    return `${match[1].padStart(2, '0')}:${match[2]}`;
  }
  notices.push(`Ignored the ${label} "${echo(raw)}" because it is not a valid 24-hour HH:mm time.`);
  return undefined;
}

function normalizeLocation(raw: unknown, notices: string[]): string | undefined {
  if (!present(raw)) {
    return undefined;
  }
  if (typeof raw !== 'string') {
    notices.push(`Ignored the location "${echo(raw)}" because it is not text.`);
    return undefined;
  }
  // eslint-disable-next-line no-control-regex
  const clean: string = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) {
    return undefined;
  }
  if (clean.length > MAX_LOCATION_LENGTH) {
    notices.push(`Shortened the location to ${MAX_LOCATION_LENGTH} characters.`);
    return clean.slice(0, MAX_LOCATION_LENGTH).trim();
  }
  return clean;
}

function normalizeEnum<T extends string>(raw: unknown, allowed: readonly T[], label: string, notices: string[]): T | undefined {
  if (!present(raw)) {
    return undefined;
  }
  const value: string = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  const match: T | undefined = allowed.find((item: T) => item === value);
  if (match) {
    return match;
  }
  notices.push(`Ignored the ${label} "${echo(raw)}" because it is not one of: ${allowed.join(', ')}.`);
  return undefined;
}

function normalizeFlag(raw: unknown, label: string, notices: string[]): boolean | undefined {
  if (!present(raw)) {
    return undefined;
  }
  if (typeof raw === 'boolean') {
    return raw;
  }
  notices.push(`Ignored the ${label} filter "${echo(raw)}" because it is not true or false.`);
  return undefined;
}

function compact<T extends object>(value: T): T {
  const entries: [string, unknown][] = Object.entries(value).filter(([, item]: [string, unknown]) => item !== undefined);
  return Object.fromEntries(entries) as T;
}

export const AVAILABILITY_FOCUSES = ['summary', 'ev', 'accessible', 'compare'] as const;
export const BAY_TYPES = ['standard', 'ev', 'accessible'] as const;
export const BOOKINGS_FOCUSES = ['upcoming', 'history'] as const;

export function normalizeAvailabilityProperties(raw: unknown): INormalizationResult<IParkingAvailabilityCopilotComponentProperties> {
  const source: RawProperties = asRecord(raw);
  const notices: string[] = [];
  const properties: IParkingAvailabilityCopilotComponentProperties = compact({
    date: normalizeDate(source.date, notices),
    location: normalizeLocation(source.location, notices),
    evOnly: normalizeFlag(source.evOnly, 'EV only', notices),
    accessibleOnly: normalizeFlag(source.accessibleOnly, 'accessible only', notices),
    focus: normalizeEnum(source.focus, AVAILABILITY_FOCUSES, 'focus', notices)
  });
  return { properties, notices };
}

export function normalizeReservationProperties(raw: unknown): INormalizationResult<IParkingReservationCopilotComponentProperties> {
  const source: RawProperties = asRecord(raw);
  const notices: string[] = [];
  const startTime: string | undefined = normalizeTime(source.startTime, 'start time', notices);
  let endTime: string | undefined = normalizeTime(source.endTime, 'end time', notices);
  if (startTime && endTime && endTime <= startTime) {
    notices.push(`Ignored the end time ${endTime} because it is not after the start time ${startTime}.`);
    endTime = undefined;
  }
  const properties: IParkingReservationCopilotComponentProperties = compact({
    date: normalizeDate(source.date, notices),
    location: normalizeLocation(source.location, notices),
    bayType: normalizeEnum(source.bayType, BAY_TYPES, 'bay type', notices),
    startTime,
    endTime
  });
  return { properties, notices };
}

export function normalizeBookingsProperties(raw: unknown): INormalizationResult<IMyParkingBookingsCopilotComponentProperties> {
  const source: RawProperties = asRecord(raw);
  const notices: string[] = [];
  const properties: IMyParkingBookingsCopilotComponentProperties = compact({
    focus: normalizeEnum(source.focus, BOOKINGS_FOCUSES, 'focus', notices),
    date: normalizeDate(source.date, notices)
  });
  return { properties, notices };
}
