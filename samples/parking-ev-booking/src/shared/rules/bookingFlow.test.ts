import { INITIAL_FLOW, bookingFlowReducer, cleanVehicleReg, shiftWindow, vehicleRegError, windowHours, type IBookingFlowState } from './bookingFlow';
import { makeContext, MONDAY } from '../testing/parkingTestKit';

const OK = { ok: true, errors: [], warnings: [], alternatives: [] };
const LOCATION = makeContext(MONDAY).locations[0];

describe('bookingFlowReducer', () => {
  it('walks select -> review -> receipt and only confirms from review', () => {
    let state: IBookingFlowState = bookingFlowReducer(INITIAL_FLOW, { type: 'pickBay', bayId: 'L-C03' });
    expect(state.stage).toBe('select');
    state = bookingFlowReducer(state, { type: 'reviewed', validation: OK });
    expect(state.stage).toBe('review');
    state = bookingFlowReducer(state, { type: 'confirmed', receipt: { reference: 'PW-1' } as never });
    expect(state.stage).toBe('receipt');
    expect(state.receipt?.reference).toBe('PW-1');
  });

  it('returns a rejected confirm to review with fresh validation, and keeps the bay on edit', () => {
    const review: IBookingFlowState = { ...INITIAL_FLOW, stage: 'review', bayId: 'L-C01' };
    const failed: IBookingFlowState = bookingFlowReducer(review, { type: 'failed', error: 'taken', validation: { ...OK, ok: false } });
    expect(failed).toMatchObject({ stage: 'review', error: 'taken', bayId: 'L-C01' });
    expect(bookingFlowReducer(failed, { type: 'edit' })).toMatchObject({ stage: 'select', bayId: 'L-C01' });
  });

  it('applies an alternative back at selection and ignores stale validation outside select', () => {
    const review: IBookingFlowState = { ...INITIAL_FLOW, stage: 'review', bayId: 'L-C01' };
    expect(bookingFlowReducer(review, { type: 'validated', validation: OK })).toBe(review);
    expect(bookingFlowReducer(review, { type: 'applyAlternative', bayId: 'L-C02' })).toMatchObject({ stage: 'select', bayId: 'L-C02' });
  });

  it('Cancel (restart) abandons the bay, validation and error from select and from review', () => {
    const select: IBookingFlowState = bookingFlowReducer(INITIAL_FLOW, { type: 'pickBay', bayId: 'L-C03' });
    expect(bookingFlowReducer(select, { type: 'restart' })).toEqual(INITIAL_FLOW);
    const review: IBookingFlowState = { ...INITIAL_FLOW, stage: 'review', bayId: 'L-C01', validation: OK, error: 'taken' };
    expect(bookingFlowReducer(review, { type: 'restart' })).toEqual(INITIAL_FLOW);
  });

  it('draftChanged keeps the receipt stage and the typed registration', () => {
    const receipt: IBookingFlowState = { ...INITIAL_FLOW, stage: 'receipt', vehicleReg: 'AB1' };
    expect(bookingFlowReducer(receipt, { type: 'draftChanged' }).stage).toBe('receipt');
    expect(bookingFlowReducer({ ...receipt, stage: 'review' }, { type: 'draftChanged' })).toMatchObject({ stage: 'select', vehicleReg: 'AB1' });
  });
});

describe('vehicle registration', () => {
  it('cleans pasted text and validates length', () => {
    expect(cleanVehicleReg('<b>pw12 dem</b>!!')).toBe('BPW12 DEMB');
    expect(vehicleRegError('')).toBeUndefined();
    expect(vehicleRegError('A')).toBeDefined();
    expect(vehicleRegError('PW12 DEM')).toBeUndefined();
  });
});

describe('window helpers', () => {
  it('shiftWindow keeps length and clamps to closing time', () => {
    const open: string = LOCATION.openingHours.open;
    const moved = shiftWindow(LOCATION, { start: open, end: '10:00' }, '09:00');
    expect(moved.start).toBe('09:00');
    expect(moved.end >= '09:30').toBe(true);
  });

  it('windowHours formats whole and half hours', () => {
    expect(windowHours({ start: '08:00', end: '12:00' })).toBe('4 h');
    expect(windowHours({ start: '08:00', end: '09:30' })).toBe('1.5 h');
  });
});
