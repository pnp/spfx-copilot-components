import { CATEGORIES, PRIORITIES, STATUSES, type IItRequest, type Status } from '../../models/IItRequest';

// Dashboard filter values. The tool schema uses the same arrays, so the
// model and the dropdowns always agree.
export const GROUP_BYS = ['status', 'category', 'priority'] as const;
export const PERIODS = ['last-7-days', 'last-30-days', 'last-90-days'] as const;
export const STATUS_FILTERS = ['all', 'open'] as const;

export type GroupBy = typeof GROUP_BYS[number];
export type Period = typeof PERIODS[number];
export type StatusFilter = typeof STATUS_FILTERS[number];

// "Pending" reads as "Open" on the dashboard.
export const STATUS_LABELS: Record<Status, string> = { Pending: 'Open', Approved: 'Approved', Declined: 'Declined' };

// Each period counts back from today, so it never starts empty the way
// "this month" does on the 1st.
export const PERIOD_DAYS: Record<Period, number> = {
  'last-7-days': 7,
  'last-30-days': 30,
  'last-90-days': 90
};

// One bar in the chart: a group key plus a count for each status.
export interface IChartRow {
  key: string;
  counts: Record<Status, number>;
  total: number;
}

// First date included in a period.
export function periodStart(period: Period): Date {
  return new Date(Date.now() - PERIOD_DAYS[period] * 86400000);
}

// Count requests per group key and status. Every key gets a row, even
// with zero requests, so the chart always shows the same bars in the same
// order. Priorities run Urgent to Low.
export function groupRequests(requests: IItRequest[], groupBy: GroupBy): IChartRow[] {
  const keys: readonly string[] =
    groupBy === 'status' ? STATUSES : groupBy === 'category' ? CATEGORIES : [...PRIORITIES].reverse();

  return keys.map(key => {
    const inGroup = requests.filter(r => r[groupBy] === key);
    const counts = { Pending: 0, Approved: 0, Declined: 0 };
    inGroup.forEach(r => counts[r.status]++);
    return { key, counts, total: inGroup.length };
  });
}
