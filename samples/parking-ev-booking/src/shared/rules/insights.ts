import type { IDayOverview, IParkingLocation } from '../models/parkingModels';
import { formatShortDate } from '../utils/format';

export interface IInsightDay {
  date: string;
  weekday: string;
  occupiedPercent: number;
  free: number;
  total: number;
  isToday: boolean;
  hasMyBooking: boolean;
}

export interface IInsightSeries {
  locationId: string;
  title: string;
  days: IInsightDay[];
  averagePercent: number;
}

export interface IInsightPick {
  locationId: string;
  title: string;
  date: string;
  occupiedPercent: number;
}

export interface IInsights {
  dates: string[];
  series: IInsightSeries[];
  focusId: string;
  quietest: IInsightPick;
  busiest: IInsightPick;
  /** One plain sentence for the hero; the chart and table carry the detail. */
  sentence: string;
}

export interface ILocationOverview {
  location: IParkingLocation;
  days: IDayOverview[];
}

const MIN_GAP: number = 5;

function pick(series: IInsightSeries, choose: (a: IInsightDay, b: IInsightDay) => IInsightDay): IInsightPick {
  const day: IInsightDay = series.days.reduce(choose);
  return { locationId: series.locationId, title: series.title, date: day.date, occupiedPercent: day.occupiedPercent };
}

/** Pure: turns per-office week overviews into the numbers and the sentence the Insights tab shows. Closed and past days are dropped. */
export function buildInsights(overviews: ILocationOverview[], focusId: string): IInsights | undefined {
  const series: IInsightSeries[] = overviews
    .map((item: ILocationOverview): IInsightSeries => {
      const days: IInsightDay[] = item.days
        .filter((day: IDayOverview) => day.isOpen && day.total > 0)
        .map((day: IDayOverview) => ({
          date: day.date,
          weekday: day.weekday,
          occupiedPercent: day.occupiedPercent,
          free: day.free,
          total: day.total,
          isToday: day.isToday,
          hasMyBooking: day.hasMyBooking
        }));
      const sum: number = days.reduce((total: number, day: IInsightDay) => total + day.occupiedPercent, 0);
      return { locationId: item.location.id, title: item.location.title, days, averagePercent: days.length ? Math.round(sum / days.length) : 0 };
    })
    .filter((item: IInsightSeries) => item.days.length > 0);
  const focus: IInsightSeries | undefined = series.find((item: IInsightSeries) => item.locationId === focusId) ?? series[0];
  if (!focus) {
    return undefined;
  }
  const quietest: IInsightPick = pick(focus, (a, b) => (b.occupiedPercent < a.occupiedPercent ? b : a));
  const busiest: IInsightPick = pick(focus, (a, b) => (b.occupiedPercent > a.occupiedPercent ? b : a));
  const other: IInsightSeries | undefined = series.find((item: IInsightSeries) => item.locationId !== focus.locationId);
  const parts: string[] = [
    `${focus.title} is quietest on ${formatShortDate(quietest.date)} (${100 - quietest.occupiedPercent}% of bays free) and busiest on ${formatShortDate(busiest.date)} (${busiest.occupiedPercent}% booked).`
  ];
  if (other && Math.abs(other.averagePercent - focus.averagePercent) >= MIN_GAP) {
    parts.push(`${other.title} is ${other.averagePercent < focus.averagePercent ? 'calmer' : 'busier'} on average, ${other.averagePercent}% against ${focus.averagePercent}%.`);
  }
  const dates: string[] = Array.from(new Set(series.reduce((all: string[], item: IInsightSeries) => all.concat(item.days.map((day: IInsightDay) => day.date)), []))).sort();
  return { dates, series, focusId: focus.locationId, quietest, busiest, sentence: parts.join(' ') };
}
