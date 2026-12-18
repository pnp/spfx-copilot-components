import { Clock } from '../clock';
import { DateOnly, parseDateOnly, timeToMinutes } from '../dates';
import { ServiceFailure, ServiceResult } from '../IGiveTimeService';
import { MockGiveTimeEngine, MockGiveTimeService } from '../MockGiveTimeService';
import { OverlayStore } from '../overlay';
import { buildSeed } from '../seed';
import { Seed } from '../types';

// Test-only. Production code must never import this module (enforced by lint and check:no-test-hooks).

export const expectOk = <T>(result: ServiceResult<T>): T => {
  if (!result.ok) throw new Error('Expected success but got ' + result.code + ': ' + result.message);
  return result.data;
};

export const expectFail = (result: ServiceResult<unknown>): ServiceFailure => {
  if (result.ok) throw new Error('Expected a failure but the call succeeded');
  return result;
};

let keyCounter = 0;
export const nextKey = (): string => 'test-key-' + ++keyCounter;

export class MutableClock implements Clock {
  private current: Date;

  public constructor(date: DateOnly, time: string = '09:00') {
    this.current = MutableClock.at(date, time);
  }

  private static at(date: DateOnly, time: string): Date {
    const { year, month, day } = parseDateOnly(date);
    const minutes = timeToMinutes(time);
    return new Date(year, month - 1, day, Math.floor(minutes / 60), minutes % 60, 0, 0);
  }

  public now(): Date {
    return new Date(this.current.getTime());
  }

  public set(date: DateOnly, time: string = '09:00'): void {
    this.current = MutableClock.at(date, time);
  }

  public advanceMinutes(minutes: number): void {
    this.current = new Date(this.current.getTime() + minutes * 60000);
  }
}

export class MemoryStorage implements Storage {
  private data: Record<string, string> = {};

  public get length(): number {
    return Object.keys(this.data).length;
  }
  public clear(): void {
    this.data = {};
  }
  // eslint-disable-next-line @rushstack/no-new-null
  public getItem(key: string): string | null {
    return Object.prototype.hasOwnProperty.call(this.data, key) ? this.data[key] : null;
  }
  // eslint-disable-next-line @rushstack/no-new-null
  public key(index: number): string | null {
    return Object.keys(this.data)[index] || null;
  }
  public removeItem(key: string): void {
    delete this.data[key];
  }
  public setItem(key: string, value: string): void {
    this.data[key] = value;
  }
}

/** Storage that throws, like a browser with storage blocked or full. */
export class ThrowingStorage extends MemoryStorage {
  public failReads = true;
  public failWrites = true;

  // eslint-disable-next-line @rushstack/no-new-null
  public getItem(key: string): string | null {
    if (this.failReads) throw new Error('storage blocked');
    return super.getItem(key);
  }
  public setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error('quota exceeded');
    super.setItem(key, value);
  }
  public removeItem(key: string): void {
    if (this.failWrites) throw new Error('storage blocked');
    super.removeItem(key);
  }
}

export interface Harness {
  clock: MutableClock;
  storage: MemoryStorage;
  store: OverlayStore;
  engine: MockGiveTimeEngine;
  service: MockGiveTimeService;
}

/** Lets a test reshape the seed (e.g. move an activity within 48 hours); never used outside tests. */
class TweakedEngine extends MockGiveTimeEngine {
  private readonly tweak: (seed: Seed) => void;

  public constructor(store: OverlayStore, clock: Clock, tweak: (seed: Seed) => void) {
    super(store, clock);
    this.tweak = tweak;
  }

  protected seedFor(today: DateOnly): Seed {
    const seed = buildSeed(today);
    this.tweak(seed);
    return seed;
  }
}

export const makeHarness = (
  date: DateOnly,
  time: string = '09:00',
  storage: Storage | undefined = new MemoryStorage(),
  tweak?: (seed: Seed) => void
): Harness => {
  const clock = new MutableClock(date, time);
  const store = new OverlayStore(storage, clock);
  const engine = tweak ? new TweakedEngine(store, clock, tweak) : new MockGiveTimeEngine(store, clock);
  return { clock, storage: storage as MemoryStorage, store, engine, service: new MockGiveTimeService(engine) };
};
