import * as React from 'react';

import type { IBookingTicket, IDayOverview, ILocationComparison, IParkingLocation } from '../models/parkingModels';
import { buildInsights, type IInsights, type ILocationOverview } from '../rules/insights';
import type { IParkingDataService } from '../services/IParkingDataService';
import { addDays } from '../utils/dateUtils';
import { useServiceVersion } from './useAvailability';

export interface ILoaded<T> {
  status: 'loading' | 'ready' | 'error';
  data: T;
  reload: () => void;
}

/** The signed-in user's tickets, reloaded after every service write. */
export function useMyTickets(service: IParkingDataService, enabled: boolean): ILoaded<IBookingTicket[]> {
  const [state, setState] = React.useState<{ status: ILoaded<IBookingTicket[]>['status']; data: IBookingTicket[] }>({ status: 'loading', data: [] });
  const [attempt, setAttempt] = React.useState<number>(0);
  const version: number = useServiceVersion(service);
  React.useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    let stale: boolean = false;
    service
      .getMyTickets()
      .then((data: IBookingTicket[]) => {
        if (!stale) {
          setState({ status: 'ready', data });
        }
      })
      .catch(() => {
        if (!stale) {
          setState((previous) => ({ ...previous, status: 'error' }));
        }
      });
    return () => {
      stale = true;
    };
  }, [service, enabled, version, attempt]);
  return { ...state, reload: () => setAttempt((value: number) => value + 1) };
}

/** Occupancy across both offices for the booking horizon; loads only while the Insights tab is open. */
export function useInsights(service: IParkingDataService, enabled: boolean, locations: IParkingLocation[], today: string, focusId: string): ILoaded<IInsights | undefined> {
  const [state, setState] = React.useState<{ status: ILoaded<IInsights | undefined>['status']; data: IInsights | undefined }>({ status: 'loading', data: undefined });
  const [attempt, setAttempt] = React.useState<number>(0);
  const version: number = useServiceVersion(service);
  React.useEffect(() => {
    if (!enabled || !today || locations.length === 0) {
      return undefined;
    }
    let stale: boolean = false;
    Promise.all(
      locations.map(async (location: IParkingLocation): Promise<ILocationOverview> => {
        const first: IDayOverview[] = await service.getWeekOverview({ locationId: location.id, fromDate: today });
        const second: IDayOverview[] = await service.getWeekOverview({ locationId: location.id, fromDate: addDays(today, 7) });
        return { location, days: first.concat(second) };
      })
    )
      .then((overviews: ILocationOverview[]) => {
        if (!stale) {
          setState({ status: 'ready', data: buildInsights(overviews, focusId) });
        }
      })
      .catch(() => {
        if (!stale) {
          setState((previous) => ({ ...previous, status: 'error' }));
        }
      });
    return () => {
      stale = true;
    };
  }, [service, enabled, locations, today, focusId, version, attempt]);
  return { ...state, reload: () => setAttempt((value: number) => value + 1) };
}

/** Office comparison for one date; stays idle unless the prompt asked to compare. */
export function useComparison(service: IParkingDataService, enabled: boolean, date: string): ILoaded<ILocationComparison[]> {
  const [state, setState] = React.useState<{ status: ILoaded<ILocationComparison[]>['status']; data: ILocationComparison[] }>({ status: 'loading', data: [] });
  const [attempt, setAttempt] = React.useState<number>(0);
  const version: number = useServiceVersion(service);
  React.useEffect(() => {
    if (!enabled || !date) {
      return undefined;
    }
    let stale: boolean = false;
    service
      .compareLocations({ date })
      .then((data: ILocationComparison[]) => {
        if (!stale) {
          setState({ status: 'ready', data });
        }
      })
      .catch(() => {
        if (!stale) {
          setState((previous) => ({ ...previous, status: 'error' }));
        }
      });
    return () => {
      stale = true;
    };
  }, [service, enabled, date, version, attempt]);
  return { ...state, reload: () => setAttempt((value: number) => value + 1) };
}
