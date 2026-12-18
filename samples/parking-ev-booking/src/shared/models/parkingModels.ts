export type BayType = 'standard' | 'ev' | 'accessible' | 'motorcycle';
export type BayStatus = 'active' | 'outOfService';
export type BookingStatus = 'confirmed' | 'released' | 'cancelled' | 'noShow';
/** Display-only state; only the first four are ever stored. */
export type BookingDisplayState = 'upcoming' | 'inProgress' | 'completed' | 'released' | 'cancelled' | 'noShow';
export type BayTileState = 'free' | 'partly' | 'booked' | 'outOfService' | 'mine';

export interface ITimeWindow {
  /** HH:mm, location-local. */
  start: string;
  end: string;
}

export interface IOpeningHours {
  /** HH:mm, location-local. */
  open: string;
  close: string;
}

export interface IParkingLocation {
  id: string;
  title: string;
  city: string;
  timeZone: string;
  openingHours: IOpeningHours;
  mapLabel: string;
}

export interface IParkingBay {
  id: string;
  bayCode: string;
  locationId: string;
  zone: string;
  bayType: BayType;
  covered: boolean;
  chargerKw?: number;
  status: BayStatus;
}

export interface IParkingBooking {
  id: string;
  bayId: string;
  userId: string;
  displayName: string;
  /** YYYY-MM-DD, location-local. */
  date: string;
  startTime: string;
  endTime: string;
  vehicleReg?: string;
  status: BookingStatus;
  reference: string;
}

export interface IDemoUser {
  userId: string;
  displayName: string;
}

export interface IBayTile {
  bay: IParkingBay;
  state: BayTileState;
  /** Free ranges inside the requested window, each at least one slot long. */
  freeRanges: ITimeWindow[];
}

export interface IZoneRow {
  zone: string;
  tiles: IBayTile[];
}

export interface IAvailabilityCounts {
  /** Bays free for the whole window. */
  free: number;
  /** Bays free for part of the window. */
  partly: number;
  /** Bookable (active) bays; out-of-service bays are excluded. */
  total: number;
  outOfService: number;
  mine: number;
  /** Share of bookable bays that are booked or yours for the whole window, 0-100. */
  occupiedPercent: number;
}

export interface ITypeCounts {
  free: number;
  total: number;
}

export interface IAvailabilitySnapshot {
  location: IParkingLocation;
  requestedDate: string;
  date: string;
  /** Empty (start === end) when nothing is left to book on the date. */
  window: ITimeWindow;
  counts: IAvailabilityCounts;
  ev: ITypeCounts;
  accessible: ITypeCounts;
  zones: IZoneRow[];
  /** Visible explanations such as a date that was snapped. */
  notices: string[];
}

export interface ILocationComparison {
  location: IParkingLocation;
  date: string;
  window: ITimeWindow;
  counts: IAvailabilityCounts;
  ev: ITypeCounts;
  accessible: ITypeCounts;
  isBest: boolean;
}

export interface IDayOverview {
  date: string;
  weekday: string;
  isOpen: boolean;
  isToday: boolean;
  free: number;
  partly: number;
  total: number;
  occupiedPercent: number;
  hasMyBooking: boolean;
}

export interface IBookingDraft {
  locationId: string;
  date: string;
  bayId: string;
  startTime: string;
  endTime: string;
  vehicleReg?: string;
}

export type ValidationCode =
  | 'unknownBay'
  | 'outOfService'
  | 'invalidDate'
  | 'invalidTime'
  | 'notOnSlot'
  | 'endBeforeStart'
  | 'pastDate'
  | 'pastTime'
  | 'beyondHorizon'
  | 'closedDay'
  | 'outsideHours'
  | 'conflict'
  | 'evLong'
  | 'accessibleNote'
  | 'ownBooking';

export interface IValidationMessage {
  code: ValidationCode;
  message: string;
}

export type AlternativeKind = 'sameTypeBay' | 'shiftedTime' | 'otherLocation';

export interface IBookingAlternative {
  kind: AlternativeKind;
  label: string;
  locationId: string;
  bayId: string;
  bayCode: string;
  date: string;
  startTime: string;
  endTime: string;
}

export interface IBookingValidation {
  ok: boolean;
  errors: IValidationMessage[];
  warnings: IValidationMessage[];
  /** At most three, only filled when the draft conflicts. */
  alternatives: IBookingAlternative[];
}

export interface IBookingReceipt {
  reference: string;
  booking: IParkingBooking;
  createdAt: string;
  actor: string;
  result: 'confirmed';
  note: string;
}

export interface IReleaseReceipt {
  reference: string;
  bookingId: string;
  releasedAt: string;
  actor: string;
  result: 'released';
  note: string;
}

export interface IBookingTicket {
  bookingId: string;
  reference: string;
  bayCode: string;
  locationTitle: string;
  date: string;
  startTime: string;
  endTime: string;
  isEv: boolean;
  state: BookingDisplayState;
  canRelease: boolean;
}
