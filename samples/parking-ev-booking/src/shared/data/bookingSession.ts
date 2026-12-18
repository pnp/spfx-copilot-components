import type { IBookingReceipt, ITimeWindow } from '../models/parkingModels';
import type { BookingStage } from '../rules/bookingFlow';
import type { IStorageLike } from './overlayStore';

export const SESSION_STORAGE_KEY: string = 'parkwise.demo.session.v1';
/** A saved session older than this is ignored so a later, unrelated tool call never inherits it. */
export const SESSION_TTL_MS: number = 30 * 60 * 1000;

export type WorkspaceTabId = 'availability' | 'bookings' | 'insights';

/** Everything needed to rebuild the booking panel after an inline <-> fullscreen switch. The vehicle registration is never stored here. */
export interface IBookingSession {
  /** Identifies the tool call (intent plus normalized values); a different prompt starts a fresh prefill. */
  signature: string;
  savedAt: number;
  locationId?: string;
  date?: string;
  window?: ITimeWindow;
  bayId?: string;
  stage: BookingStage;
  receipt?: IBookingReceipt;
  bookingActive: boolean;
  tab: WorkspaceTabId;
}

let memory: IBookingSession | undefined;

function isSession(value: unknown): value is IBookingSession {
  const item: Partial<IBookingSession> | undefined = value as Partial<IBookingSession> | undefined;
  return !!item && typeof item.signature === 'string' && typeof item.savedAt === 'number' && typeof item.stage === 'string' && typeof item.tab === 'string';
}

/** The saved session for this exact signature, or undefined when none, stale or unreadable. */
export function loadBookingSession(storage: IStorageLike | undefined, signature: string, now: number): IBookingSession | undefined {
  let found: IBookingSession | undefined = memory;
  if (!found) {
    try {
      const raw: string | undefined = storage?.getItem(SESSION_STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : undefined;
      found = isSession(parsed) ? parsed : undefined;
    } catch {
      found = undefined;
    }
  }
  return found && found.signature === signature && now - found.savedAt <= SESSION_TTL_MS ? found : undefined;
}

export function saveBookingSession(storage: IStorageLike | undefined, session: IBookingSession): void {
  memory = session;
  try {
    storage?.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage may be blocked in an embedded host; the in-memory copy still serves the same page.
  }
}

export function clearBookingSession(storage: IStorageLike | undefined): void {
  memory = undefined;
  try {
    storage?.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Nothing to clear when storage is blocked.
  }
}
