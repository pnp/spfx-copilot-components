import type { IBookingReceipt, IBookingValidation, ITimeWindow, IParkingLocation } from '../models/parkingModels';
import { SLOT_MINUTES, toMinutes, toTime } from './parkingRules';

export type BookingStage = 'select' | 'review' | 'receipt';

/** Everything the booking panel needs besides the draft's date, window and location (those live with the availability query). */
export interface IBookingFlowState {
  stage: BookingStage;
  bayId?: string;
  vehicleReg: string;
  validation?: IBookingValidation;
  receipt?: IBookingReceipt;
  busy: boolean;
  error?: string;
}

export const INITIAL_FLOW: IBookingFlowState = { stage: 'select', vehicleReg: '', busy: false };

export type BookingFlowAction =
  | { type: 'pickBay'; bayId: string }
  | { type: 'setReg'; value: string }
  | { type: 'draftChanged' }
  | { type: 'validated'; validation: IBookingValidation }
  | { type: 'reviewing' }
  | { type: 'reviewed'; validation: IBookingValidation }
  | { type: 'edit' }
  | { type: 'confirming' }
  | { type: 'confirmed'; receipt: IBookingReceipt }
  | { type: 'failed'; error: string; validation?: IBookingValidation }
  | { type: 'applyAlternative'; bayId: string }
  | { type: 'restart' }
  | { type: 'restore'; state: IBookingFlowState };

/** Pure transitions so every lifecycle step is unit-testable without a DOM. */
export function bookingFlowReducer(state: IBookingFlowState, action: BookingFlowAction): IBookingFlowState {
  switch (action.type) {
    case 'pickBay':
      return { ...state, stage: 'select', bayId: action.bayId, validation: undefined, error: undefined, busy: false };
    case 'setReg':
      return { ...state, vehicleReg: cleanVehicleReg(action.value) };
    case 'draftChanged':
      // A changed date, window or office invalidates the last check but keeps the chosen bay and any typed registration.
      return { ...state, stage: state.stage === 'receipt' ? state.stage : 'select', validation: undefined, error: undefined };
    case 'validated':
      return state.stage === 'select' ? { ...state, validation: action.validation } : state;
    case 'reviewing':
      return { ...state, busy: true, error: undefined };
    case 'reviewed':
      return { ...state, stage: 'review', validation: action.validation, busy: false, error: undefined };
    case 'edit':
      return { ...state, stage: 'select', validation: undefined, error: undefined, busy: false };
    case 'confirming':
      return { ...state, busy: true, error: undefined };
    case 'confirmed':
      return { ...state, stage: 'receipt', receipt: action.receipt, validation: undefined, busy: false, error: undefined };
    case 'failed':
      // A rejected confirm returns to review with the fresh validation so conflicts can offer alternatives.
      return { ...state, stage: 'review', busy: false, error: action.error, validation: action.validation ?? state.validation };
    case 'applyAlternative':
      return { ...state, stage: 'select', bayId: action.bayId, validation: undefined, error: undefined, busy: false };
    case 'restart':
      return { ...INITIAL_FLOW };
    case 'restore':
      return { ...action.state, busy: false };
    default:
      return state;
  }
}

/** Uppercases and strips anything that is not part of a plate; never trusts pasted text. */
export function cleanVehicleReg(raw: string): string {
  return raw
    .replace(/[^A-Za-z0-9 -]/g, '')
    .toUpperCase()
    .slice(0, 10);
}

export function vehicleRegError(value: string): string | undefined {
  const text: string = value.trim();
  return text && !/^[A-Z0-9][A-Z0-9 -]{1,9}$/.test(text) ? 'Use 2 to 10 letters, numbers, spaces or hyphens.' : undefined;
}

/** Half-hour slots between opening and closing. */
export function slotTimes(location: Pick<IParkingLocation, 'openingHours'>): string[] {
  const times: string[] = [];
  for (let minutes: number = toMinutes(location.openingHours.open); minutes <= toMinutes(location.openingHours.close); minutes += SLOT_MINUTES) {
    times.push(toTime(minutes));
  }
  return times;
}

/** Changing the start keeps the length when it still fits, otherwise the end moves to the closing time. */
export function shiftWindow(location: Pick<IParkingLocation, 'openingHours'>, current: ITimeWindow, nextStart: string): ITimeWindow {
  const length: number = Math.max(SLOT_MINUTES, toMinutes(current.end) - toMinutes(current.start));
  const close: number = toMinutes(location.openingHours.close);
  const end: number = Math.min(close, toMinutes(nextStart) + length);
  return { start: nextStart, end: toTime(Math.max(end, toMinutes(nextStart) + SLOT_MINUTES)) };
}

export function windowHours(window: ITimeWindow): string {
  const minutes: number = toMinutes(window.end) - toMinutes(window.start);
  const hours: number = minutes / 60;
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} h`;
}
