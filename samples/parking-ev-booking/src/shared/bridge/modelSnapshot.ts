import type { IAvailabilitySnapshot, IBayTile, IBookingTicket, ITimeWindow } from '../models/parkingModels';

export type IAvailabilityModelSnapshot = {
  summary: string;
  location: string;
  date: string;
  window: string;
  free: number;
  partly: number;
  total: number;
  evFree: number;
  accessibleFree: number;
  filters: string[];
  selectedBay?: string;
  /** Capped list of free bay codes. */
  freeBays: string[];
}

export type IBookingModelSnapshot = {
  summary: string;
  stage: 'select' | 'review' | 'conflict' | 'receipt';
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
  next?: { bay: string; date: string; window: string; location: string };
}

export type IModelContextSnapshot = IAvailabilityModelSnapshot | IBookingModelSnapshot | IBookingsModelSnapshot;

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
  const window: string = `${input.window.start}-${input.window.end}`;
  const bay: string = input.bayCode ? `bay ${input.bayCode}` : 'no bay chosen yet';
  const verb: string =
    input.stage === 'receipt' ? `Booked ${bay}${input.reference ? `, reference ${input.reference}` : ''}` : input.stage === 'conflict' ? `Conflict on ${bay}` : input.stage === 'review' ? `Reviewing ${bay}` : `Choosing a bay, ${bay}`;
  return {
    summary: `${verb} at ${input.location} on ${input.date}, ${window}.`,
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
  return {
    summary: `${upcoming.length} upcoming parking ${upcoming.length === 1 ? 'booking' : 'bookings'}${next ? `, next is bay ${next.bayCode} at ${next.locationTitle} on ${next.date}` : ''}.`,
    upcoming: upcoming.length,
    history: tickets.length - upcoming.length,
    noShows,
    next: next ? { bay: next.bayCode, date: next.date, window: `${next.startTime}-${next.endTime}`, location: next.locationTitle } : undefined
  };
}

const MAX_BAYS: number = 12;

/** Bounded, non-personal context for the model: counts and bay codes only. */
export function buildAvailabilityModelSnapshot(snapshot: IAvailabilitySnapshot, filters: string[], selectedBay?: string): IAvailabilityModelSnapshot {
  const freeBays: string[] = [];
  snapshot.zones.forEach((row) => {
    row.tiles.forEach((tile: IBayTile) => {
      if (tile.state === 'free' && freeBays.length < MAX_BAYS) {
        freeBays.push(tile.bay.bayCode);
      }
    });
  });
  const { counts } = snapshot;
  const window: string = `${snapshot.window.start}-${snapshot.window.end}`;
  return {
    summary: `${snapshot.location.title} on ${snapshot.date}, ${window}: ${counts.free} of ${counts.total} bays free, ${snapshot.ev.free} EV and ${snapshot.accessible.free} accessible free.${selectedBay ? ` Bay ${selectedBay} selected.` : ''}`,
    location: snapshot.location.title,
    date: snapshot.date,
    window,
    free: counts.free,
    partly: counts.partly,
    total: counts.total,
    evFree: snapshot.ev.free,
    accessibleFree: snapshot.accessible.free,
    filters,
    selectedBay,
    freeBays
  };
}
