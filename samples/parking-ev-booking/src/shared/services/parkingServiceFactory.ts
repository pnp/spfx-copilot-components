import { DEMO_USER } from '../data/mockSeed';
import { SessionOverlayStore, getGuardedSessionStorage } from '../data/overlayStore';
import type { IDemoUser, IParkingLocation } from '../models/parkingModels';
import { MockParkingDataService } from './MockParkingDataService';

let cached: { name: string; service: MockParkingDataService } | undefined;

/** Name from the SharePoint page context when present; the stable demo persona otherwise. */
export function resolveCurrentUser(context?: { pageContext?: { user?: { displayName?: string } } }): IDemoUser {
  const name: string | undefined = context?.pageContext?.user?.displayName;
  return name && name.trim() ? { userId: DEMO_USER.userId, displayName: name.trim() } : DEMO_USER;
}

/** One mock service per user so the session overlay survives inline to fullscreen and re-renders. */
export function getParkingService(user: IDemoUser): MockParkingDataService {
  if (!cached || cached.name !== user.displayName) {
    cached = { name: user.displayName, service: new MockParkingDataService({ user, store: new SessionOverlayStore(getGuardedSessionStorage()) }) };
  }
  return cached.service;
}

/** Matches free text such as "Edinburgh" or "London HQ"; the first location is the default. */
export function resolveLocationId(locations: IParkingLocation[], text: string | undefined): string {
  const query: string = (text ?? '').trim().toLowerCase();
  const hit: IParkingLocation | undefined = query
    ? locations.find((item: IParkingLocation) => item.id === query || item.city.toLowerCase().indexOf(query) >= 0 || query.indexOf(item.city.toLowerCase()) >= 0)
    : undefined;
  return (hit ?? locations[0]).id;
}
