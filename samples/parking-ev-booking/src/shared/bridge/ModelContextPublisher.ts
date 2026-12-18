import type { IModelContextSnapshot } from './modelSnapshot';

export type ContextSender = (snapshot: IModelContextSnapshot) => Promise<void>;

/**
 * Publishes model context one call at a time. While a call is in flight only the newest
 * snapshot is kept, so an older view can never overwrite a newer one. A failed call is
 * reported and forgotten, so the next change (or the same state again) retries.
 */
export class ModelContextPublisher {
  private _inFlight: boolean = false;
  private _pending: IModelContextSnapshot | undefined;
  private _lastKey: string | undefined;
  private _disposed: boolean = false;
  /** Set when the last bridge call failed; cleared by the next success. Never shown as success. */
  public lastError: unknown;

  public constructor(
    private readonly _send: ContextSender,
    private readonly _onError?: (error: unknown) => void
  ) {}

  public publish(snapshot: IModelContextSnapshot): void {
    if (this._disposed) {
      return;
    }
    const key: string = JSON.stringify(snapshot);
    if (key === this._lastKey) {
      return;
    }
    this._lastKey = key;
    if (this._inFlight) {
      this._pending = snapshot;
      return;
    }
    this._run(snapshot);
  }

  /** Stops pending work; an in-flight call can still settle but nothing further is sent. */
  public dispose(): void {
    this._disposed = true;
    this._pending = undefined;
  }

  private _run(snapshot: IModelContextSnapshot): void {
    this._inFlight = true;
    let call: Promise<void>;
    try {
      call = Promise.resolve(this._send(snapshot));
    } catch (error) {
      call = Promise.reject(error);
    }
    call
      .then(() => {
        this.lastError = undefined;
      })
      .catch((error: unknown) => {
        this.lastError = error;
        if (this._lastKey === JSON.stringify(snapshot)) {
          this._lastKey = undefined;
        }
        if (!this._disposed && this._onError) {
          this._onError(error);
        }
      })
      .then(() => {
        this._inFlight = false;
        const next: IModelContextSnapshot | undefined = this._pending;
        this._pending = undefined;
        if (next && !this._disposed) {
          this._run(next);
        }
      })
      .catch(() => undefined);
  }
}
