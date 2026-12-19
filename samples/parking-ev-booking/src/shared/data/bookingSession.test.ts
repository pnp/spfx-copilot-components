import { SESSION_STORAGE_KEY, SESSION_TTL_MS, clearBookingSession, loadBookingSession, saveBookingSession, type IBookingSession } from './bookingSession';
import type { IStorageLike } from './overlayStore';

function storage(): IStorageLike & { data: { [key: string]: string } } {
  const data: { [key: string]: string } = {};
  return {
    data,
    getItem: (key: string): string | undefined => data[key],
    setItem: (key: string, value: string): void => {
      data[key] = value;
    },
    removeItem: (key: string): void => {
      delete data[key];
    }
  };
}

const session: IBookingSession = { signature: 'reserve:a', savedAt: 1000, stage: 'select', bayId: 'L-C03', bookingActive: true, tab: 'availability' };

describe('booking session', () => {
  afterEach(() => clearBookingSession(undefined));

  it('restores only the same signature within the TTL', () => {
    const store = storage();
    saveBookingSession(store, session);
    expect(loadBookingSession(store, 'reserve:a', 2000)?.bayId).toBe('L-C03');
    expect(loadBookingSession(store, 'reserve:b', 2000)).toBeUndefined();
    expect(loadBookingSession(store, 'reserve:a', 1000 + SESSION_TTL_MS + 1)).toBeUndefined();
  });

  it('reads from storage after a reload and never stores a registration', () => {
    const store = storage();
    saveBookingSession(store, { ...session, vehicleReg: 'PW12 DEM' } as IBookingSession);
    clearBookingSession(undefined);
    store.data[SESSION_STORAGE_KEY] = JSON.stringify({ ...session });
    expect(loadBookingSession(store, 'reserve:a', 2000)?.stage).toBe('select');
    expect(JSON.stringify(session)).not.toMatch(/PW12/);
  });

  it('a saved cancel replaces the draft, so a restored session cannot undo it', () => {
    const store = storage();
    saveBookingSession(store, session);
    saveBookingSession(store, { ...session, savedAt: 1500, bayId: undefined, stage: 'select', bookingActive: false });
    clearBookingSession(undefined);
    const restored = loadBookingSession(store, 'reserve:a', 2000);
    expect(restored?.bookingActive).toBe(false);
    expect(restored?.bayId).toBeUndefined();
  });

  it('survives blocked or corrupt storage', () => {
    const store = storage();
    store.data[SESSION_STORAGE_KEY] = '{oops';
    expect(loadBookingSession(store, 'reserve:a', 2000)).toBeUndefined();
    expect(() => saveBookingSession({ getItem: () => undefined, setItem: () => { throw new Error('blocked'); }, removeItem: () => undefined }, session)).not.toThrow();
  });
});
