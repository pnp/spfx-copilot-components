import type {
  BayType,
  IAvailabilitySnapshot,
  IBookingDraft,
  IBookingReceipt,
  IBookingTicket,
  IBookingValidation,
  IDayOverview,
  ILocationComparison,
  IParkingBooking,
  IParkingLocation,
  IReleaseReceipt,
  ITimeWindow
} from '../models/parkingModels';

export interface IAvailabilityRequest {
  locationId: string;
  date: string;
  window?: ITimeWindow;
  bayType?: BayType;
  evOnly?: boolean;
  accessibleOnly?: boolean;
  coveredOnly?: boolean;
}

/** Views depend on this interface only; a SharePoint implementation can replace the mock. */
export interface IParkingDataService {
  getLocations(): Promise<IParkingLocation[]>;
  getAvailability(query: IAvailabilityRequest): Promise<IAvailabilitySnapshot>;
  compareLocations(query: { date: string; window?: ITimeWindow }): Promise<ILocationComparison[]>;
  getWeekOverview(query: { locationId: string; fromDate: string }): Promise<IDayOverview[]>;
  getMyBookings(): Promise<IParkingBooking[]>;
  /** The signed-in user's bookings as display tickets: upcoming first, then history. Never includes other people. */
  getMyTickets(): Promise<IBookingTicket[]>;
  validateBooking(draft: IBookingDraft): Promise<IBookingValidation>;
  /** Only called from the explicit Confirm action. */
  createBooking(draft: IBookingDraft): Promise<IBookingReceipt>;
  /** Only called from the explicit Confirm action. */
  releaseBooking(bookingId: string): Promise<IReleaseReceipt>;
  /** Change feed so views refresh after a write; a live service can poll or push. */
  subscribe?(listener: () => void): () => void;
  /** Mock only. */
  resetDemo?(): Promise<void>;
}

export type ParkingServiceErrorCode = 'validation' | 'notFound' | 'notOwner' | 'notReleasable';

export class ParkingServiceError extends Error {
  public readonly code: ParkingServiceErrorCode;
  public readonly validation?: IBookingValidation;

  public constructor(code: ParkingServiceErrorCode, text: string, validation?: IBookingValidation) {
    super(text);
    // Keeps instanceof working when compiled to ES5.
    Object.setPrototypeOf(this, ParkingServiceError.prototype);
    this.name = 'ParkingServiceError';
    this.code = code;
    this.validation = validation;
  }
}
