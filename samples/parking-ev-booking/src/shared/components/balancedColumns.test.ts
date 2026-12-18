import { balancedColumns } from './BayGrid';

describe('balancedColumns', () => {
  it('uses one row when everything fits', () => {
    expect(balancedColumns(14, 900, 60)).toBe(14);
  });

  it('splits a zone into even rows instead of leaving an orphan tile', () => {
    // 270px fits 6 tiles of 40px; 14 bays would wrap 6+6+2, so it becomes 5+5+4.
    expect(balancedColumns(14, 270, 40)).toBe(5);
    expect(balancedColumns(13, 270, 40)).toBe(5);
  });

  it('falls back to a single row before the width is measured', () => {
    expect(balancedColumns(12, 0, 60)).toBe(12);
  });

  it('never returns fewer than one column', () => {
    expect(balancedColumns(5, 10, 60)).toBe(1);
  });
});
