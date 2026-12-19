import type { IAvailabilitySnapshot, IBayTile, IBookingTicket, ITimeWindow } from '../models/parkingModels';
import type { IInsights } from '../rules/insights';
import { formatLongDate } from '../utils/format';

const DEMO_LABEL: string = 'Demo data.';
/** The host allows about 10 KB of text context; stay far below it. */
export const MAX_CONTEXT_BYTES: number = 4096;

export type IAvailabilityModelSnapshot = {
  summary: string;
  location: string;
  date: string;
  window: string;
  free: number;
  partly: number;
  total: number;
  evFree: number;
  evTotal: number;
  accessibleFree: number;
  accessibleTotal: number;
  filters: string[];
  selectedBay?: string;
  ownBay?: string;
  /** Capped list of free bay codes. */
  freeBays: string[];
}

export type IBookingModelSnapshot = {
  summary: string;
  stage: 'select' | 'review' | 'conflict' | 'receipt' | 'cancelled';
  location: string;
  date: string;
  window: string;
  bay?: string;
  bayType?: string;
  /** Booking reference, only once confirmed. */
  reference?: string;
}

export type IBookingsModelSnapshot = {
  summary: string;
  upcoming: number;
  history: number;
  noShows: number;
  next?: { bay: string; date: string; window: string; location: string; reference: string };
}

export type IInsightsModelSnapshot = {
  summary: string;
  location: string;
}

export type IModelContextSnapshot = IAvailabilityModelSnapshot | IBookingModelSnapshot | IBookingsModelSnapshot | IInsightsModelSnapshot;

export interface IOwnBayContext {
  bayCode: string;
  startTime: string;
  endTime: string;
}

export interface IAvailabilityContextOptions {
  filters?: string[];
  selectedBay?: string;
  /** The user's own confirmed booking on the shown date. */
  own?: IOwnBayContext;
  /** The user cancelled a booking draft before returning here. */
  cancelled?: boolean;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function windowText(window: ITimeWindow): string {
  return `${window.start}-${window.end}`;
}

/** Approximate UTF-8 size, used to keep each update well inside the host limit. */
export function contextBytes(snapshot: IModelContextSnapshot): number {
  const json: string = JSON.stringify(snapshot);
  let bytes: number = 0;
  for (let index: number = 0; index < json.length; index++) {
    const code: number = json.charCodeAt(index);
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : 3;
  }
  return bytes;
}

export interface IBookingContextInput {
  stage: IBookingModelSnapshot['stage'];
  location: string;
  date: string;
  window: ITimeWindow;
  bayCode?: string;
  bayType?: string;
  reference?: string;
}

/** Bounded context for the booking flow: place, time, bay code and reference only. Never the plate, the user's name or other people's bookings. */
export function buildBookingModelSnapshot(input: IBookingContextInput): IBookingModelSnapshot {
  const window: string = windowText(input.window);
  const kind: string = input.bayType === 'ev' ? ' (EV)' : input.bayType === 'accessible' ? ' (accessible)' : '';
  const bay: string = input.bayCode ? `bay ${input.bayCode}${kind}` : '';
  const where: string = `${input.location} for ${formatLongDate(input.date)}, ${window}`;
  let text: string;
  switch (input.stage) {
    case 'receipt':
      text = `Booking confirmed: ${bay || 'a bay'} at ${where}${input.reference ? `, reference ${input.reference}` : ''}. The user has the receipt.`;
      break;
    case 'cancelled':
      text = `The user cancelled the parking booking for ${where}. Nothing was booked.`;
      break;
    case 'conflict':
      text = `ParkWise Reserve a bay at ${where}: ${bay || 'the chosen bay'} clashes with an existing booking. Nothing is booked; alternatives are shown.`;
      break;
    case 'review':
      text = `ParkWise Reserve a bay at ${where}: the user is reviewing ${bay || 'a bay'}. This is a draft and nothing is booked until the user confirms.`;
      break;
    default:
      text = `ParkWise Reserve a bay at ${where}: ${bay ? `the user selected ${bay} and has not reviewed it yet` : 'the user is choosing a bay, none selected yet'}. This is a draft and nothing is booked.`;
  }
  return {
    summary: `${text} ${DEMO_LABEL}`,
    stage: input.stage,
    location: input.location,
    date: input.date,
    window,
    bay: input.bayCode,
    bayType: input.bayType,
    reference: input.reference
  };
}

/** Counts and the next booking only; history is summarised, not listed. */
export function buildBookingsModelSnapshot(tickets: IBookingTicket[]): IBookingsModelSnapshot {
  const upcoming: IBookingTicket[] = tickets.filter((item: IBookingTicket) => item.state === 'upcoming' || item.state === 'inProgress');
  const noShows: number = tickets.filter((item: IBookingTicket) => item.state === 'noShow').length;
  const next: IBookingTicket | undefined = upcoming[0];
  const history: number = tickets.length - upcoming.length;
  const counts: string = `${plural(upcoming.length, 'upcoming booking', 'upcoming bookings')} and ${plural(history, 'past booking', 'past bookings')}${noShows ? ` (${plural(noShows, 'no-show', 'no-shows')})` : ''}`;
  const nextText: string = next
    ? ` The next is bay ${next.bayCode} at ${next.locationTitle} on ${formatLongDate(next.date)}, ${next.startTime}-${next.endTime}, reference ${next.reference}.`
    : ' There is nothing upcoming.';
  return {
    summary: `ParkWise shows the user's own parking bookings: ${counts}.${nextText} Releasing a booking needs the user's confirmation. ${DEMO_LABEL}`,
    upcoming: upcoming.length,
    history,
    noShows,
    next: next ? { bay: next.bayCode, date: next.date, window: `${next.startTime}-${next.endTime}`, location: next.locationTitle, reference: next.reference } : undefined
  };
}

/** The Insights tab: its own one-sentence finding, nothing per person. */
export function buildInsightsModelSnapshot(insights: IInsights): IInsightsModelSnapshot {
  const focus: string = insights.series.find((item) => item.locationId === insights.focusId)?.title ?? insights.series[0].title;
  return { summary: `ParkWise shows the Insights tab for ${focus}. ${insights.sentence} ${DEMO_LABEL}`, location: focus };
}

const MAX_BAYS: number = 12;

/** Bounded, non-personal context for the model: counts and bay codes only. */
export function buildAvailabilityModelSnapshot(
  snapshot: IAvailabilitySnapshot,
  filters: string[] = [],
  selectedBay?: string,
  options: Pick<IAvailabilityContextOptions, 'own' | 'cancelled'> = {}
): IAvailabilityModelSnapshot {
  const freeBays: string[] = [];
  snapshot.zones.forEach((row) => {
    row.tiles.forEach((tile: IBayTile) => {
      if (tile.state === 'free' && freeBays.length < MAX_BAYS) {
        freeBays.push(tile.bay.bayCode);
      }
    });
  });
  const { counts } = snapshot;
  const window: string = windowText(snapshot.window);
  const place: string = `${snapshot.location.city} parking for ${formatLongDate(snapshot.date)}`;
  const parts: string[] = [];
  if (snapshot.window.start === snapshot.window.end) {
    parts.push(`ParkWise shows ${place}. Nothing is left to book on this date.`);
  } else {
    parts.push(
      `ParkWise shows ${place}, ${window}. ${plural(counts.free, 'bay is', 'bays are')} free for the whole window and ${counts.partly} ${counts.partly === 1 ? 'is' : 'are'} partly free. ` +
        `${snapshot.ev.free} of ${snapshot.ev.total} EV bays are free; ${snapshot.accessible.free} of ${snapshot.accessible.total} accessible bays are free.`
    );
  }
  if (filters.length) {
    parts.push(`Filters applied: ${filters.join(', ')}.`);
  }
  if (selectedBay) {
    parts.push(`The user selected bay ${selectedBay}.`);
  }
  if (options.own) {
    parts.push(`The user already has bay ${options.own.bayCode} booked ${options.own.startTime}-${options.own.endTime}.`);
  }
  if (options.cancelled) {
    parts.push('The user cancelled a booking draft; nothing was booked.');
  }
  parts.push(DEMO_LABEL);
  return {
    summary: parts.join(' '),
    location: snapshot.location.city,
    date: snapshot.date,
    window,
    free: counts.free,
    partly: counts.partly,
    total: counts.total,
    evFree: snapshot.ev.free,
    evTotal: snapshot.ev.total,
    accessibleFree: snapshot.accessible.free,
    accessibleTotal: snapshot.accessible.total,
    filters,
    selectedBay,
    ownBay: options.own?.bayCode,
    freeBays
  };
}
