import { holidayDetailsStateReducer } from './useHolidayDetailsState';
import type { IHolidayDetailsState } from './HolidayDetailsApp.types';

describe('holiday details query year', () => {
  const state: IHolidayDetailsState = {
    date: '2026-12-20',
    holidayName: 'Diwali',
    year: 2027,
    country: 'India',
    region: ''
  };

  it('clears the previous year when the next query omits it', () => {
    const next = holidayDetailsStateReducer(state, {
      type: 'propertiesChanged',
      properties: { holidayName: 'Christmas' }
    });

    expect(next.year).toBeUndefined();
    expect(next.holidayName).toBe('Christmas');
  });

  it('uses the year supplied by the next query', () => {
    const next = holidayDetailsStateReducer(state, {
      type: 'propertiesChanged',
      properties: { holidayName: 'Diwali', year: 2028 }
    });

    expect(next.year).toBe(2028);
  });
});
