import * as React from 'react';

import { Clock } from '../domain/clock';
import { DateOnly, localDateOf } from '../domain/dates';
import { IGiveTimeService, ServiceResult } from '../domain/IGiveTimeService';

export type StatusTone = 'info' | 'success' | 'error';

export interface StatusMessage {
  id: number;
  tone: StatusTone;
  text: string;
}

export interface Runtime {
  service: IGiveTimeService;
  clock: Clock;
  today: DateOnly;
  displayMode: 'inline' | 'fullscreen';
  /** Present only when the host advertised fullscreen and the surface is not already fullscreen. */
  requestFullscreen?: () => void;
  /** Bumped after every successful write, so every mounted view reloads. */
  version: number;
  bump: () => void;
  announce: (text: string, tone?: StatusTone) => void;
  publish: (text: string) => void;
  newKey: (kind: string, id: string) => string;
}

export const RuntimeContext = React.createContext<Runtime | undefined>(undefined);

export const useRuntime = (): Runtime => {
  const runtime = React.useContext(RuntimeContext);
  if (!runtime) throw new Error('GiveTime runtime is missing.');
  return runtime;
};

export const todayOf = (clock: Clock): DateOnly => localDateOf(clock.now());

export interface AsyncState<T> {
  status: 'loading' | 'ready' | 'error';
  data?: T;
  message?: string;
  retryable?: boolean;
  /** True while a reload runs and older data is still shown. */
  refreshing: boolean;
}

export interface AsyncHandle<T> extends AsyncState<T> {
  reload: () => void;
}

const UNEXPECTED = 'The demo service failed unexpectedly. Try again.';

/**
 * Loads from the service. Reloads when `deps` or the runtime data version change; a response from an older
 * request is ignored. Failures and thrown errors become visible error state, never a blank card.
 */
export function useServiceData<T>(load: () => Promise<ServiceResult<T>>, deps: ReadonlyArray<unknown>): AsyncHandle<T> {
  const runtime = useRuntime();
  const [state, setState] = React.useState<AsyncState<T>>({ status: 'loading', refreshing: false });
  const [tick, setTick] = React.useState(0);
  const seq = React.useRef(0);
  const loadRef = React.useRef(load);
  loadRef.current = load;

  React.useEffect(() => {
    const mine = ++seq.current;
    setState((s) => ({ ...s, refreshing: true }));
    let settled = false;
    const finish = (next: AsyncState<T>): void => {
      if (settled || mine !== seq.current) return;
      settled = true;
      setState(next);
    };
    Promise.resolve()
      .then(() => loadRef.current())
      .then(
        (result) => {
          if (result.ok) finish({ status: 'ready', data: result.data, refreshing: false });
          else finish({ status: 'error', message: result.message, retryable: result.retryable, refreshing: false });
        },
        () => finish({ status: 'error', message: UNEXPECTED, retryable: true, refreshing: false })
      );
    return () => {
      settled = true;
    };
  }, [...deps, runtime.version, tick]);

  const reload = React.useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

/** Publishes bounded model context for the active surface when the text changes. */
export const usePublish = (text: string | undefined, active: boolean = true): void => {
  const { publish } = useRuntime();
  React.useEffect(() => {
    if (active && text !== undefined) publish(text);
  }, [text, active, publish]);
};
