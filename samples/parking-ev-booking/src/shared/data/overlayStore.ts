import type { IBookingReceipt, IParkingBooking, IReleaseReceipt } from '../models/parkingModels';

export const OVERLAY_STORAGE_KEY: string = 'parkwise.demo.overlay.v1';
/** Demo references start here so they never collide with seeded ones. */
export const OVERLAY_REFERENCE_BASE: number = 9001;

export interface IStorageLike {
  getItem(key: string): string | undefined;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface IOverlayState {
  created: IParkingBooking[];
  released: string[];
  /** Append-only. */
  receipts: Array<IBookingReceipt | IReleaseReceipt>;
  version: number;
}

const EMPTY: IOverlayState = { created: [], released: [], receipts: [], version: 0 };

function isOverlayState(value: unknown): value is IOverlayState {
  const state: Partial<IOverlayState> | undefined = value as Partial<IOverlayState> | undefined;
  return (
    !!state && Array.isArray(state.created) && Array.isArray(state.released) && Array.isArray(state.receipts) && typeof state.version === 'number'
  );
}

/** Session-local overlay on the immutable seed. In memory is authoritative; storage is best effort. */
export class SessionOverlayStore {
  private _state: IOverlayState = EMPTY;
  private _listeners: Array<() => void> = [];
  private _storage: IStorageLike | undefined;

  public constructor(storage?: IStorageLike) {
    this._storage = storage;
    this._hydrate();
  }

  /** Arrow properties keep these usable directly with useSyncExternalStore. */
  public getSnapshot = (): IOverlayState => this._state;

  public subscribe = (listener: () => void): (() => void) => {
    this._listeners.push(listener);
    return (): void => {
      this._listeners = this._listeners.filter((item: () => void) => item !== listener);
    };
  };

  /** The next deterministic demo reference counter value. */
  public nextReferenceNumber(): number {
    return OVERLAY_REFERENCE_BASE + this._state.created.length;
  }

  public recordCreated(receipt: IBookingReceipt): void {
    this._commit({
      created: [...this._state.created, receipt.booking],
      released: this._state.released,
      receipts: [...this._state.receipts, receipt],
      version: this._state.version + 1
    });
  }

  public recordReleased(receipt: IReleaseReceipt): void {
    this._commit({
      created: this._state.created,
      released: this._state.released.indexOf(receipt.bookingId) < 0 ? [...this._state.released, receipt.bookingId] : this._state.released,
      receipts: [...this._state.receipts, receipt],
      version: this._state.version + 1
    });
  }

  public reset(): void {
    this._state = { ...EMPTY, version: this._state.version + 1 };
    this._write(undefined);
    this._notify();
  }

  private _commit(next: IOverlayState): void {
    this._state = next;
    this._write(next);
    this._notify();
  }

  private _notify(): void {
    for (const listener of this._listeners) {
      listener();
    }
  }

  private _hydrate(): void {
    try {
      const raw: string | undefined = this._storage?.getItem(OVERLAY_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isOverlayState(parsed)) {
          this._state = parsed;
        }
      }
    } catch {
      // Unreadable storage means a fresh in-memory overlay.
    }
  }

  private _write(state: IOverlayState | undefined): void {
    try {
      if (state) {
        this._storage?.setItem(OVERLAY_STORAGE_KEY, JSON.stringify(state));
      } else {
        this._storage?.removeItem(OVERLAY_STORAGE_KEY);
      }
    } catch {
      // Storage may be blocked in an embedded host; in-memory state continues.
    }
  }
}

/** sessionStorage when the host allows it, otherwise undefined. */
export function getGuardedSessionStorage(): IStorageLike | undefined {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return undefined;
    }
    const storage: Storage = window.sessionStorage;
    return {
      getItem: (key: string): string | undefined => storage.getItem(key) ?? undefined,
      setItem: (key: string, value: string): void => storage.setItem(key, value),
      removeItem: (key: string): void => storage.removeItem(key)
    };
  } catch {
    return undefined;
  }
}
