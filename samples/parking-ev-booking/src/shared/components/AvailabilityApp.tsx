import * as React from 'react';

import {
  buildAvailabilityModelSnapshot,
  buildBookingModelSnapshot,
  buildBookingsModelSnapshot,
  buildInsightsModelSnapshot,
  type IBookingModelSnapshot,
  type IModelContextSnapshot,
  type IOwnBayContext
} from '../bridge/modelSnapshot';
import { ModelContextPublisher } from '../bridge/ModelContextPublisher';
import type { IMyParkingBookingsCopilotComponentProperties } from '../../copilotComponents/myParkingBookings/MyParkingBookingsCopilotComponentProperties';
import type { IParkingAvailabilityCopilotComponentProperties } from '../../copilotComponents/parkingAvailability/ParkingAvailabilityCopilotComponentProperties';
import type { IParkingReservationCopilotComponentProperties } from '../../copilotComponents/parkingReservation/ParkingReservationCopilotComponentProperties';
import { clearBookingSession, loadBookingSession, saveBookingSession, type IBookingSession, type WorkspaceTabId } from '../data/bookingSession';
import { getGuardedSessionStorage } from '../data/overlayStore';
import { useAvailability, useMediaQuery } from '../hooks/useAvailability';
import { useComparison, useInsights, useMyTickets } from '../hooks/useParkingData';
import type {
  IBayTile,
  IBookingAlternative,
  IBookingDraft,
  IBookingValidation,
  IDemoUser,
  ILocationComparison,
  IParkingLocation,
  ITimeWindow
} from '../models/parkingModels';
import { INITIAL_FLOW, bookingFlowReducer, shiftWindow, type IBookingFlowState } from '../rules/bookingFlow';
import { getLocalToday, isOpenDay } from '../rules/parkingRules';
import { ParkingServiceError, type IParkingDataService } from '../services/IParkingDataService';
import { getParkingService, resolveLocationId } from '../services/parkingServiceFactory';
import { addDays } from '../utils/dateUtils';
import { AvailabilityInline } from './AvailabilityInline';
import { AvailabilitySkeleton, LoadError } from './AvailabilityStates';
import { AvailabilityWorkspace, type IFilterState } from './AvailabilityWorkspace';
import { BookingPanel } from './BookingPanel';
import { ErrorBoundary } from './ErrorBoundary';
import { InsightsView } from './InsightsView';
import { LocationComparison } from './LocationComparison';
import { MyBookingsView, type BookingsFocus, type IReleaseState } from './MyBookingsView';
import ParkWiseThemeProvider from './ParkWiseThemeProvider';
import { BookingsInline, ReservationInline } from './ReservationInline';
import { CancelledNotice } from './CancelledNotice';
import { STATE_LABEL } from './bayVisuals';

export type ParkWiseIntent = 'availability' | 'reserve' | 'bookings';

export interface IAvailabilityAppProps {
  /** Which tool call opened the view; availability when omitted. */
  intent?: ParkWiseIntent;
  properties: IParkingAvailabilityCopilotComponentProperties;
  reservation?: IParkingReservationCopilotComponentProperties;
  bookings?: IMyParkingBookingsCopilotComponentProperties;
  /** Identifies the tool call so a session survives an inline to fullscreen switch. */
  signature?: string;
  user: IDemoUser;
  theme?: string;
  targetDocument?: Document;
  displayMode?: string;
  onRequestFullscreen?: () => void;
  onUpdateModelContext?: (snapshot: IModelContextSnapshot) => Promise<void>;
  /** Only called when the user clicks Suggest a reminder. */
  onSendFollowUp?: (text: string) => Promise<void>;
  /** Tests and the review harness inject a service. */
  service?: IParkingDataService;
}

const BOOKING_HORIZON: number = 14;

function weekStartFor(today: string, date: string): string {
  let start: string = today;
  while (addDays(start, 7) <= date) {
    start = addDays(start, 7);
  }
  return start;
}

function findTile(zones: { tiles: IBayTile[] }[], bayId?: string): IBayTile | undefined {
  return zones.reduce((all: IBayTile[], row) => all.concat(row.tiles), []).find((tile: IBayTile) => tile.bay.id === bayId);
}

function openDays(today: string): string[] {
  const days: string[] = [];
  for (let offset: number = 0; offset <= BOOKING_HORIZON; offset++) {
    const day: string = addDays(today, offset);
    if (isOpenDay(day)) {
      days.push(day);
    }
  }
  return days;
}

interface ISeed {
  date?: string;
  location?: string;
  window?: ITimeWindow;
  bayType?: string;
  evOnly: boolean;
  accessibleOnly: boolean;
  compare: boolean;
  focus: BookingsFocus;
  highlightDate?: string;
}

function seedFor(props: IAvailabilityAppProps): ISeed {
  const intent: ParkWiseIntent = props.intent ?? 'availability';
  if (intent === 'reserve') {
    const item: IParkingReservationCopilotComponentProperties = props.reservation ?? {};
    return {
      date: item.date,
      location: item.location,
      window: item.startTime && item.endTime ? { start: item.startTime, end: item.endTime } : undefined,
      bayType: item.bayType,
      evOnly: item.bayType === 'ev',
      accessibleOnly: item.bayType === 'accessible',
      compare: false,
      focus: 'upcoming'
    };
  }
  if (intent === 'bookings') {
    return { evOnly: false, accessibleOnly: false, compare: false, focus: props.bookings?.focus === 'history' ? 'history' : 'upcoming', highlightDate: props.bookings?.date };
  }
  const item: IParkingAvailabilityCopilotComponentProperties = props.properties;
  return {
    date: item.date,
    location: item.location,
    evOnly: !!item.evOnly || item.focus === 'ev',
    accessibleOnly: !!item.accessibleOnly || item.focus === 'accessible',
    compare: item.focus === 'compare',
    focus: 'upcoming'
  };
}

function Content(props: IAvailabilityAppProps): React.ReactElement {
  const intent: ParkWiseIntent = props.intent ?? 'availability';
  const seed: ISeed = React.useMemo(() => seedFor(props), []);
  const signature: string = props.signature ?? `${intent}:${JSON.stringify([props.properties, props.reservation, props.bookings])}`;
  const storage = React.useMemo(() => getGuardedSessionStorage(), []);
  const session: IBookingSession | undefined = React.useMemo(() => loadBookingSession(storage, signature, Date.now()), []);
  const service: IParkingDataService = React.useMemo(() => props.service ?? getParkingService(props.user), [props.service, props.user]);

  const [locations, setLocations] = React.useState<IParkingLocation[]>([]);
  const [locationId, setLocationId] = React.useState<string>('');
  const [date, setDate] = React.useState<string>('');
  const [window, setWindow] = React.useState<ITimeWindow | undefined>(session?.window ?? seed.window);
  const [weekStart, setWeekStart] = React.useState<string>('');
  const [filters, setFilters] = React.useState<IFilterState>({ evOnly: seed.evOnly, accessibleOnly: seed.accessibleOnly, coveredOnly: false });
  const [view, setView] = React.useState<'grid' | 'list'>('grid');
  const [selectedBayId, setSelectedBayId] = React.useState<string | undefined>(undefined);
  const [loadFailed, setLoadFailed] = React.useState<boolean>(false);
  const [attempt, setAttempt] = React.useState<number>(0);
  const [tab, setTab] = React.useState<WorkspaceTabId>(session?.tab ?? (intent === 'bookings' ? 'bookings' : 'availability'));
  const [bookingActive, setBookingActive] = React.useState<boolean>(session ? session.bookingActive : intent === 'reserve');
  const [bookingsFocus, setBookingsFocus] = React.useState<BookingsFocus>(seed.focus);
  const [pickNotice, setPickNotice] = React.useState<string | undefined>(undefined);
  const [cancelNote, setCancelNote] = React.useState<boolean>(false);
  const [reminderSent, setReminderSent] = React.useState<boolean>(false);
  // The cancelled notice is transient: any move elsewhere dismisses it.
  React.useEffect(() => {
    setCancelNote(false);
  }, [tab, date, locationId, selectedBayId, filters, window?.start, window?.end]);
  const [release, setRelease] = React.useState<IReleaseState>({ busy: false });
  const [flow, dispatch] = React.useReducer(
    bookingFlowReducer,
    INITIAL_FLOW,
    (initial: IBookingFlowState): IBookingFlowState =>
      session ? { ...initial, bayId: session.bayId, stage: session.stage === 'receipt' && session.receipt ? 'receipt' : 'select', receipt: session.receipt } : initial
  );
  const sessionRef = React.useRef<IBookingSession | undefined>(undefined);
  const wide: boolean = useMediaQuery(props.targetDocument, '(min-width: 1100px)');
  const roomy: boolean = useMediaQuery(props.targetDocument, '(min-width: 600px)');
  const small: boolean = useMediaQuery(props.targetDocument, '(max-width: 479px)');
  const fullscreen: boolean = props.displayMode === 'fullscreen';

  React.useEffect(() => {
    let stale: boolean = false;
    service
      .getLocations()
      .then(async (list: IParkingLocation[]) => {
        const requested: string | undefined = session?.locationId ?? seed.location;
        let id: string = resolveLocationId(list, requested);
        const location: IParkingLocation = list.find((item: IParkingLocation) => item.id === id) ?? list[0];
        const today: string = getLocalToday(new Date(), location);
        const wanted: string | undefined = session?.date ?? seed.date;
        const start: string = wanted && wanted > today ? wanted : today;
        // With no office named, comparing opens on the office with the most free bays.
        if (seed.compare && !requested) {
          const ranked: ILocationComparison[] = await service.compareLocations({ date: start });
          const best: ILocationComparison | undefined = ranked.filter((item: ILocationComparison) => item.isBest)[0];
          id = best ? best.location.id : id;
        }
        if (stale) {
          return;
        }
        setLocations(list);
        setLocationId(id);
        setDate(start);
        setWeekStart(weekStartFor(today, start));
      })
      .catch(() => {
        if (!stale) {
          setLoadFailed(true);
        }
      });
    return () => {
      stale = true;
    };
  }, [service, attempt]);

  const request = React.useMemo(
    () => ({ locationId, date, window: bookingActive ? window : undefined, evOnly: filters.evOnly, accessibleOnly: filters.accessibleOnly, coveredOnly: filters.coveredOnly }),
    [locationId, date, filters, bookingActive, window?.start, window?.end]
  );
  const data = useAvailability(service, request, weekStart, locations);
  const needTickets: boolean = intent === 'bookings' || tab === 'bookings';
  const tickets = useMyTickets(service, needTickets);
  const comparison = useComparison(service, seed.compare, date);
  const insightsToday: string = locations.length ? getLocalToday(new Date(), locations[0]) : '';
  const insights = useInsights(service, fullscreen && tab === 'insights', locations, insightsToday, locationId);
  const location: IParkingLocation | undefined = locations.find((item: IParkingLocation) => item.id === locationId);
  const today: string = location ? getLocalToday(new Date(), location) : '';
  const snapshot = data.snapshot;
  const filterLabels: string[] = [filters.evOnly ? 'EV' : '', filters.accessibleOnly ? 'Accessible' : '', filters.coveredOnly ? 'Covered' : ''].filter((text: string) => !!text);
  const chosenTile: IBayTile | undefined = snapshot ? findTile(snapshot.zones, bookingActive ? flow.bayId : selectedBayId) : undefined;
  const conflict: boolean = !!flow.validation?.errors.some((item) => item.code === 'conflict');
  const draftFor = (bayId: string): IBookingDraft | undefined =>
    snapshot ? { locationId: snapshot.location.id, date: snapshot.date, bayId, startTime: snapshot.window.start, endTime: snapshot.window.end } : undefined;

  // The session is rebuilt every render and written on change, so an inline to fullscreen switch keeps the draft.
  sessionRef.current = { signature, savedAt: Date.now(), locationId: locationId || undefined, date: date || undefined, window, bayId: flow.bayId, stage: flow.stage, receipt: flow.receipt, bookingActive, tab };
  const persistNow = (overrides: Partial<IBookingSession>): void => {
    if (sessionRef.current) {
      saveBookingSession(storage, { ...sessionRef.current, ...overrides, savedAt: Date.now() });
    }
  };
  React.useEffect(() => {
    if (locationId && sessionRef.current) {
      saveBookingSession(storage, sessionRef.current);
    }
  }, [locationId, date, window?.start, window?.end, flow.bayId, flow.stage, flow.receipt, bookingActive, tab]);

  // Silent check while choosing, so a bay that cannot be booked explains itself before Review.
  React.useEffect(() => {
    if (!bookingActive || flow.stage !== 'select' || !flow.bayId || !snapshot) {
      return undefined;
    }
    const draft: IBookingDraft | undefined = draftFor(flow.bayId);
    if (!draft) {
      return undefined;
    }
    let stale: boolean = false;
    service
      .validateBooking(draft)
      .then((validation: IBookingValidation) => {
        if (!stale) {
          dispatch({ type: 'validated', validation });
        }
      })
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [bookingActive, flow.stage, flow.bayId, snapshot?.date, snapshot?.window.start, snapshot?.window.end, snapshot?.location.id]);

  const publisherRef = React.useRef<ModelContextPublisher | undefined>(undefined);
  const sendRef = React.useRef<typeof props.onUpdateModelContext>(props.onUpdateModelContext);
  sendRef.current = props.onUpdateModelContext;
  React.useEffect(() => {
    const publisher: ModelContextPublisher = new ModelContextPublisher((model: IModelContextSnapshot) =>
      sendRef.current ? sendRef.current(model) : Promise.resolve()
    );
    publisherRef.current = publisher;
    return () => {
      publisher.dispose();
      publisherRef.current = undefined;
    };
  }, []);

  React.useEffect(() => {
    if (!props.onUpdateModelContext || !publisherRef.current) {
      return;
    }
    const own: IOwnBayContext | undefined = data.ticket ? { bayCode: data.ticket.bayCode, startTime: data.ticket.startTime, endTime: data.ticket.endTime } : undefined;
    const bookingBase = (stage: IBookingModelSnapshot['stage']): IModelContextSnapshot | undefined =>
      snapshot
        ? buildBookingModelSnapshot({
            stage,
            location: snapshot.location.city,
            date: snapshot.date,
            window: snapshot.window,
            bayCode: stage === 'cancelled' ? undefined : chosenTile?.bay.bayCode,
            bayType: chosenTile?.bay.bayType,
            reference: flow.receipt?.reference
          })
        : undefined;
    let model: IModelContextSnapshot | undefined;
    if (intent === 'bookings' || (fullscreen && tab === 'bookings')) {
      model = tickets.status === 'ready' ? buildBookingsModelSnapshot(tickets.data) : undefined;
    } else if (fullscreen && tab === 'insights') {
      model = insights.data ? buildInsightsModelSnapshot(insights.data) : undefined;
    } else if (!bookingActive && !fullscreen && (cancelNote || intent === 'reserve')) {
      model = bookingBase('cancelled');
    } else if (snapshot && bookingActive) {
      model = bookingBase(flow.stage === 'review' && conflict ? 'conflict' : flow.stage);
    } else if (snapshot) {
      model = buildAvailabilityModelSnapshot(snapshot, filterLabels, chosenTile?.bay.bayCode, { own, cancelled: cancelNote });
    }
    if (model) {
      publisherRef.current.publish(model);
    }
  }, [snapshot, data.ticket, chosenTile?.bay.bayCode, filterLabels.join('|'), bookingActive, cancelNote, fullscreen, flow.stage, conflict, flow.receipt?.reference, tab, tickets.data, tickets.status, insights.data]);

  const changeDate = (next: string): void => {
    setDate(next);
    setSelectedBayId(undefined);
    setPickNotice(undefined);
    if (next < weekStart || next >= addDays(weekStart, 7)) {
      setWeekStart(weekStartFor(today, next));
    }
    dispatch({ type: 'draftChanged' });
  };
  const changeLocation = (id: string): void => {
    setLocationId(id);
    setSelectedBayId(undefined);
    setPickNotice(undefined);
    if (flow.stage !== 'receipt') {
      dispatch({ type: 'restart' });
    }
  };
  const pickBay = (bayId: string): void => {
    setPickNotice(undefined);
    dispatch({ type: 'pickBay', bayId });
  };
  const handleSelectBay = (bayId: string | undefined): void => {
    if (!bookingActive || !bayId) {
      setSelectedBayId(bayId);
      return;
    }
    const tile: IBayTile | undefined = snapshot ? findTile(snapshot.zones, bayId) : undefined;
    if (tile && (tile.state === 'free' || tile.state === 'partly')) {
      pickBay(bayId);
    } else if (tile) {
      setPickNotice(`Bay ${tile.bay.bayCode} is ${STATE_LABEL[tile.state].toLowerCase()}. Pick a free bay.`);
    }
  };
  const startBooking = (bayId: string): void => {
    setBookingActive(true);
    setCancelNote(false);
    setSelectedBayId(undefined);
    pickBay(bayId);
  };
  const cancelBooking = (): void => {
    setBookingActive(false);
    setCancelNote(true);
    setPickNotice(undefined);
    setReminderSent(false);
    dispatch({ type: 'restart' });
  };
  const startAgain = (): void => {
    setCancelNote(false);
    setBookingActive(true);
    dispatch({ type: 'restart' });
  };
  const changeStart = (start: string): void => {
    if (snapshot) {
      setWindow(shiftWindow(snapshot.location, snapshot.window, start));
      dispatch({ type: 'draftChanged' });
    }
  };
  const changeEnd = (end: string): void => {
    if (snapshot) {
      setWindow({ start: snapshot.window.start, end });
      dispatch({ type: 'draftChanged' });
    }
  };
  const review = (): void => {
    const draft: IBookingDraft | undefined = flow.bayId ? draftFor(flow.bayId) : undefined;
    if (!draft) {
      return;
    }
    dispatch({ type: 'reviewing' });
    service
      .validateBooking(draft)
      .then((validation: IBookingValidation) => dispatch({ type: 'reviewed', validation }))
      .catch(() => dispatch({ type: 'failed', error: 'The bay could not be checked. Try again.' }));
  };
  const confirm = (): void => {
    const base: IBookingDraft | undefined = flow.bayId ? draftFor(flow.bayId) : undefined;
    if (!base || !flow.validation?.ok) {
      return;
    }
    dispatch({ type: 'confirming' });
    service
      .createBooking({ ...base, vehicleReg: flow.vehicleReg.trim() || undefined })
      .then((receipt) => dispatch({ type: 'confirmed', receipt }))
      .catch((error: unknown) => {
        if (error instanceof ParkingServiceError && error.validation) {
          dispatch({ type: 'failed', error: error.message, validation: error.validation });
        } else {
          dispatch({ type: 'failed', error: 'The booking could not be completed. Nothing was booked.' });
        }
      });
  };
  const useAlternative = (alternative: IBookingAlternative): void => {
    if (alternative.locationId !== locationId) {
      setLocationId(alternative.locationId);
    }
    setDate(alternative.date);
    setWindow({ start: alternative.startTime, end: alternative.endTime });
    setPickNotice(undefined);
    dispatch({ type: 'applyAlternative', bayId: alternative.bayId });
  };
  const askRelease = (bookingId: string): void => {
    setBookingsFocus('upcoming');
    setRelease({ busy: false, confirmingId: bookingId });
  };
  const confirmRelease = (bookingId: string): void => {
    setRelease({ busy: true, confirmingId: bookingId });
    service
      .releaseBooking(bookingId)
      .then((receipt) => setRelease({ busy: false, receipt, receiptBookingId: bookingId }))
      .catch(() => setRelease({ busy: false, confirmingId: bookingId, error: 'The booking could not be released. It is still yours.' }));
  };
  const resetDemo = (): void => {
    service.resetDemo?.().then(() => {
      clearBookingSession(storage);
      setRelease({ busy: false });
      setSelectedBayId(undefined);
      setPickNotice(undefined);
      setReminderSent(false);
      setCancelNote(false);
      // Back to what the prompt asked for, as if the tool had just been called.
      setWindow(seed.window);
      setBookingActive(intent === 'reserve');
      setTab(intent === 'bookings' ? 'bookings' : 'availability');
      dispatch({ type: 'restart' });
    }).catch(() => undefined);
  };
  const checkDay = (targetLocation: string, targetDate: string): void => {
    if (targetLocation !== locationId) {
      changeLocation(targetLocation);
    }
    changeDate(targetDate);
    setTab('availability');
  };
  const openFullscreen = (overrides: Partial<IBookingSession>): void => {
    persistNow(overrides);
    props.onRequestFullscreen?.();
  };
  const sendReminder = (): void => {
    if (props.onSendFollowUp && chosenTile && snapshot) {
      setReminderSent(true);
      props.onSendFollowUp(`Remind me to use parking bay ${chosenTile.bay.bayCode} at ${snapshot.location.title} on ${snapshot.date}, ${snapshot.window.start} to ${snapshot.window.end}.`).catch(() => setReminderSent(false));
    }
  };

  const bookingsView = (density: 'compact' | 'regular'): React.ReactElement => (
    <MyBookingsView
      tickets={tickets.data}
      status={tickets.status}
      focus={bookingsFocus}
      highlightDate={seed.highlightDate}
      release={release}
      density={density}
      onFocus={setBookingsFocus}
      onAskRelease={askRelease}
      onKeep={() => setRelease({ busy: false })}
      onConfirmRelease={confirmRelease}
      onRetry={tickets.reload}
    />
  );

  if (intent === 'bookings' && !fullscreen) {
    return <BookingsInline view={bookingsView('compact')} onRequestFullscreen={props.onRequestFullscreen ? () => openFullscreen({ tab: 'bookings' }) : undefined} />;
  }
  if (loadFailed || data.status === 'error') {
    return <LoadError onRetry={() => (loadFailed ? (setLoadFailed(false), setAttempt((n: number) => n + 1)) : data.reload())} />;
  }
  if (!snapshot || !location) {
    return <AvailabilitySkeleton />;
  }

  const emphasis: 'ev' | 'accessible' | undefined = props.properties.focus === 'ev' ? 'ev' : props.properties.focus === 'accessible' ? 'accessible' : undefined;
  const dates: string[] = openDays(today);
  const suggestions: IBayTile[] = snapshot.zones
    .reduce((all: IBayTile[], row) => all.concat(row.tiles), [])
    .filter((tile: IBayTile) => tile.state === 'free' && (!seed.bayType || tile.bay.bayType === seed.bayType))
    .slice(0, 6);
  const panel = (variant: 'persistent' | 'inline', withSuggestions: boolean): React.ReactElement => (
    <BookingPanel
      variant={variant}
      snapshot={snapshot}
      dates={dates}
      flow={flow}
      bay={chosenTile}
      suggestions={withSuggestions ? suggestions : undefined}
      bayTypeHint={seed.bayType && seed.bayType !== 'standard' ? (seed.bayType === 'ev' ? 'EV charging bay' : 'Accessible bay') : undefined}
      pickNotice={pickNotice}
      reminderSent={reminderSent}
      onDate={changeDate}
      onStart={changeStart}
      onEnd={changeEnd}
      onPickBay={pickBay}
      onReg={(value: string) => dispatch({ type: 'setReg', value })}
      onReview={review}
      onEdit={() => dispatch({ type: 'edit' })}
      onClearBay={() => dispatch({ type: 'restore', state: { ...flow, stage: 'select', bayId: undefined, validation: undefined } })}
      onCancel={cancelBooking}
      onConfirm={confirm}
      onAlternative={useAlternative}
      onRestart={() => {
        setReminderSent(false);
        dispatch({ type: 'restart' });
      }}
      onViewBookings={() => {
        if (fullscreen) {
          setTab('bookings');
        } else {
          openFullscreen({ tab: 'bookings' });
        }
      }}
      onSuggestReminder={props.onSendFollowUp ? sendReminder : undefined}
    />
  );

  if (!fullscreen) {
    if (intent === 'reserve') {
      return <ReservationInline snapshot={snapshot} panel={panel('inline', true)} cancelled={!bookingActive} onStartAgain={startAgain} onRequestFullscreen={props.onRequestFullscreen ? () => openFullscreen({ bookingActive, tab: 'availability' }) : undefined} />;
    }
    return (
      <AvailabilityInline
        snapshot={snapshot}
        ticket={data.ticket}
        emphasis={emphasis}
        digestFirst={small}
        comparison={seed.compare && comparison.status === 'ready' ? { items: comparison.data, selectedId: locationId, onPick: changeLocation } : undefined}
        onRequestFullscreen={props.onRequestFullscreen ? () => openFullscreen({}) : undefined}
        onBook={props.onRequestFullscreen ? () => openFullscreen({ bookingActive: true, tab: 'availability' }) : undefined}
      />
    );
  }
  return (
    <AvailabilityWorkspace
      snapshot={snapshot}
      locations={locations}
      week={data.week}
      weekStart={weekStart}
      canPrevWeek={weekStart > today}
      canNextWeek={addDays(weekStart, 7) <= addDays(today, BOOKING_HORIZON)}
      ticket={data.ticket}
      filters={filters}
      view={view}
      selectedBayId={bookingActive ? flow.bayId : selectedBayId}
      wide={wide}
      narrow={!roomy}
      targetDocument={props.targetDocument}
      emphasis={emphasis}
      tab={tab}
      onTab={setTab}
      notice={cancelNote ? <CancelledNotice onDismiss={() => setCancelNote(false)} /> : undefined}
      bookingsView={bookingsView('regular')}
      insightsView={<InsightsView insights={insights.data} status={insights.status} onRetry={insights.reload} onCheckDay={checkDay} />}
      onResetDemo={service.resetDemo ? resetDemo : undefined}
      compare={seed.compare && comparison.status === 'ready' ? <LocationComparison variant="strip" items={comparison.data} selectedId={locationId} onPick={changeLocation} /> : undefined}
      bookingPanel={bookingActive ? panel(wide ? 'persistent' : 'inline', false) : undefined}
      onBook={startBooking}
      onLocation={changeLocation}
      onDate={changeDate}
      onWeek={(delta: number) => setWeekStart(addDays(weekStart, delta))}
      onFilters={setFilters}
      onView={setView}
      onSelectBay={handleSelectBay}
    />
  );
}

export default function AvailabilityApp(props: IAvailabilityAppProps): React.ReactElement {
  return (
    <ParkWiseThemeProvider theme={props.theme} targetDocument={props.targetDocument}>
      <ErrorBoundary>
        <Content {...props} />
      </ErrorBoundary>
    </ParkWiseThemeProvider>
  );
}
