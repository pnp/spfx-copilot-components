import { OverlayStore } from './overlay';
import { systemClock } from './clock';
import { IGiveTimeService } from './IGiveTimeService';
import { MockGiveTimeEngine, MockGiveTimeService } from './MockGiveTimeService';

const sessionStorageOrUndefined = (): Storage | undefined => {
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : undefined;
  } catch {
    return undefined;
  }
};

/** The only production wiring: system clock, sessionStorage overlay (memory fallback), mock data. */
export const createGiveTimeService = (): IGiveTimeService =>
  new MockGiveTimeService(new MockGiveTimeEngine(new OverlayStore(sessionStorageOrUndefined(), systemClock), systemClock));
