import { DateOnly, parseDateOnly, timeToMinutes } from './dates';

/** The only place the domain reads the real time. Everything else receives a Clock. */
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = {
  now: () => new Date()
};

/** A clock frozen at a local date and time (default 09:00). Used by tests and demos. */
export const createFixedClock = (date: DateOnly, time: string = '09:00'): Clock => {
  const { year, month, day } = parseDateOnly(date);
  const minutes = timeToMinutes(time);
  const fixed = new Date(year, month - 1, day, Math.floor(minutes / 60), minutes % 60, 0, 0);
  return { now: () => new Date(fixed.getTime()) };
};
