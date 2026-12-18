import * as React from 'react';

import type { IAvailabilitySnapshot, IDayOverview, IParkingBooking, IParkingLocation } from '../models/parkingModels';
import type { IAvailabilityRequest, IParkingDataService } from '../services/IParkingDataService';
import type { IHeroTicket } from '../components/AvailabilityHero';
import { TYPE_LABEL } from '../components/bayVisuals';

export type LoadStatus = 'loading' | 'ready' | 'error';

export interface IAvailabilityData {
  status: LoadStatus;
  snapshot?: IAvailabilitySnapshot;
  week: IDayOverview[];
  ticket?: IHeroTicket;
  reload: () => void;
}

/** Bumps whenever the service reports a write, so views reload without polling. */
export function useServiceVersion(service: IParkingDataService): number {
  const [version, setVersion] = React.useState<number>(0);
  React.useEffect(() => (service.subscribe ? service.subscribe(() => setVersion((value: number) => value + 1)) : undefined), [service]);
  return version;
}

/** Loads one snapshot plus the week strip; responses from superseded requests are dropped. */
export function useAvailability(service: IParkingDataService, request: IAvailabilityRequest, weekStart: string, locations: IParkingLocation[]): IAvailabilityData {
  const [state, setState] = React.useState<{ status: LoadStatus; snapshot?: IAvailabilitySnapshot; week: IDayOverview[]; ticket?: IHeroTicket }>({ status: 'loading', week: [] });
  const [attempt, setAttempt] = React.useState<number>(0);
  const version: number = useServiceVersion(service);
  const key: string = JSON.stringify([request, weekStart, attempt, version]);

  React.useEffect(() => {
    if (!request.locationId || !request.date || !weekStart) {
      return undefined;
    }
    let stale: boolean = false;
    setState((previous) => ({ ...previous, status: previous.snapshot ? previous.status : 'loading' }));
    Promise.all([service.getAvailability(request), service.getWeekOverview({ locationId: request.locationId, fromDate: weekStart }), service.getMyBookings()])
      .then(([snapshot, week, bookings]: [IAvailabilitySnapshot, IDayOverview[], IParkingBooking[]]) => {
        if (stale) {
          return;
        }
        const mine: IParkingBooking | undefined = bookings.find((item: IParkingBooking) => item.status === 'confirmed' && item.date === snapshot.date);
        const bay = mine ? snapshot.zones.reduce((all, row) => all.concat(row.tiles), [] as IAvailabilitySnapshot['zones'][number]['tiles']).find((tile) => tile.bay.id === mine.bayId) : undefined;
        const ticket: IHeroTicket | undefined =
          mine && bay
            ? {
                bayId: bay.bay.id,
                bayCode: bay.bay.bayCode,
                startTime: mine.startTime,
                endTime: mine.endTime,
                detail: [TYPE_LABEL[bay.bay.bayType], bay.bay.chargerKw ? `${bay.bay.chargerKw} kW` : '', `Zone ${bay.bay.zone}`].filter((part: string) => !!part).join(' \u00b7 '),
                ev: bay.bay.bayType === 'ev'
              }
            : undefined;
        setState({ status: 'ready', snapshot, week, ticket });
      })
      .catch(() => {
        if (!stale) {
          setState((previous) => ({ ...previous, status: 'error' }));
        }
      });
    return () => {
      stale = true;
    };
    // The serialised key captures every input.
  }, [service, key, locations.length]);

  return { ...state, reload: () => setAttempt((value: number) => value + 1) };
}

/** Subscribes to a CSS media query on the component's own document. */
export function useMediaQuery(targetDocument: Document | undefined, query: string): boolean {
  const view: Window | null | undefined = targetDocument?.defaultView;
  const [matches, setMatches] = React.useState<boolean>(() => (view?.matchMedia ? view.matchMedia(query).matches : false));
  React.useEffect(() => {
    if (!view?.matchMedia) {
      return undefined;
    }
    const list: MediaQueryList = view.matchMedia(query);
    const update = (): void => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [view, query]);
  return matches;
}
