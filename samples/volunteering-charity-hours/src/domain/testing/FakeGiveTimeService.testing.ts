import { Clock } from '../clock';
import { localDateOf } from '../dates';
import { IGiveTimeEngine, IGiveTimeService } from '../IGiveTimeService';
import { OverlayStore } from '../overlay';

// Test-only. Simulates other volunteers and organisers changing data, plus slow or failing responses.
// Production code must never import this module (enforced by lint and check:no-test-hooks).

type MethodName = keyof IGiveTimeService;
export type FailureMode = 'beforeApply' | 'afterApply';

export class FakeGiveTimeService implements IGiveTimeService {
  public readonly calls: string[] = [];
  private readonly engine: IGiveTimeEngine;
  private readonly store: OverlayStore;
  private readonly clock: Clock;
  private readonly failures: Partial<Record<MethodName, FailureMode>> = {};
  private readonly holds: Partial<Record<MethodName, Array<() => void>>> = {};
  private readonly held: Partial<Record<MethodName, boolean>> = {};

  public constructor(engine: IGiveTimeEngine, store: OverlayStore, clock: Clock) {
    this.engine = engine;
    this.store = store;
    this.clock = clock;
  }

  /** Other volunteers take `places` places before the next call. */
  public fillOpportunity(id: string, places: number): void {
    const today = localDateOf(this.clock.now());
    const state = this.store.read(today);
    state.external.takenDelta[id] = (state.external.takenDelta[id] || 0) + places;
    this.store.commit(state);
  }

  public organiserCancel(id: string): void {
    const today = localDateOf(this.clock.now());
    const state = this.store.read(today);
    if (state.external.organiserCancelled.indexOf(id) < 0) state.external.organiserCancelled.push(id);
    this.store.commit(state);
  }

  /** The next call to `method` rejects. `afterApply` models a timeout after the server already applied it. */
  public failNext(method: MethodName, mode: FailureMode): void {
    this.failures[method] = mode;
  }

  /** Calls to `method` wait until the returned function is called. */
  public hold(method: MethodName): () => void {
    this.held[method] = true;
    return () => {
      this.held[method] = false;
      const waiting = this.holds[method] || [];
      this.holds[method] = [];
      waiting.forEach((resume) => resume());
    };
  }

  private async invoke<R>(method: MethodName, args: unknown[]): Promise<R> {
    this.calls.push(method);
    if (this.held[method]) {
      await new Promise<void>((resolve) => {
        (this.holds[method] = this.holds[method] || []).push(resolve);
      });
    }
    const mode = this.failures[method];
    if (mode) delete this.failures[method];
    if (mode === 'beforeApply') throw new Error('Simulated network failure');
    const result = (this.engine[method] as (...a: unknown[]) => R)(...args);
    if (mode === 'afterApply') throw new Error('Simulated timeout after the change was applied');
    return result;
  }

  public getDemoStatus(): ReturnType<IGiveTimeService['getDemoStatus']> {
    return this.invoke('getDemoStatus', []);
  }
  public searchOpportunities(...args: Parameters<IGiveTimeService['searchOpportunities']>): ReturnType<IGiveTimeService['searchOpportunities']> {
    return this.invoke('searchOpportunities', args);
  }
  public getOpportunity(...args: Parameters<IGiveTimeService['getOpportunity']>): ReturnType<IGiveTimeService['getOpportunity']> {
    return this.invoke('getOpportunity', args);
  }
  public checkSignUp(...args: Parameters<IGiveTimeService['checkSignUp']>): ReturnType<IGiveTimeService['checkSignUp']> {
    return this.invoke('checkSignUp', args);
  }
  public confirmSignUp(...args: Parameters<IGiveTimeService['confirmSignUp']>): ReturnType<IGiveTimeService['confirmSignUp']> {
    return this.invoke('confirmSignUp', args);
  }
  public joinWaitlist(...args: Parameters<IGiveTimeService['joinWaitlist']>): ReturnType<IGiveTimeService['joinWaitlist']> {
    return this.invoke('joinWaitlist', args);
  }
  public leaveWaitlist(...args: Parameters<IGiveTimeService['leaveWaitlist']>): ReturnType<IGiveTimeService['leaveWaitlist']> {
    return this.invoke('leaveWaitlist', args);
  }
  public checkCancel(...args: Parameters<IGiveTimeService['checkCancel']>): ReturnType<IGiveTimeService['checkCancel']> {
    return this.invoke('checkCancel', args);
  }
  public cancelCommitment(...args: Parameters<IGiveTimeService['cancelCommitment']>): ReturnType<IGiveTimeService['cancelCommitment']> {
    return this.invoke('cancelCommitment', args);
  }
  public getMyVolunteering(...args: Parameters<IGiveTimeService['getMyVolunteering']>): ReturnType<IGiveTimeService['getMyVolunteering']> {
    return this.invoke('getMyVolunteering', args);
  }
  public validateHours(...args: Parameters<IGiveTimeService['validateHours']>): ReturnType<IGiveTimeService['validateHours']> {
    return this.invoke('validateHours', args);
  }
  public submitHours(...args: Parameters<IGiveTimeService['submitHours']>): ReturnType<IGiveTimeService['submitHours']> {
    return this.invoke('submitHours', args);
  }
  public acknowledgeNotice(...args: Parameters<IGiveTimeService['acknowledgeNotice']>): ReturnType<IGiveTimeService['acknowledgeNotice']> {
    return this.invoke('acknowledgeNotice', args);
  }
  public resetDemo(): ReturnType<IGiveTimeService['resetDemo']> {
    return this.invoke('resetDemo', []);
  }
}
