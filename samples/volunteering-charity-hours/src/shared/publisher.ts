export type PublishStatus = 'idle' | 'sent' | 'failed';

export interface PublishState {
  status: PublishStatus;
  message?: string;
}

/**
 * Sends bounded model-context text to the host. Identical text is sent once, only one request is in flight,
 * a newer summary supersedes an older one that has not been sent yet, and a bridge error never throws into the UI:
 * it is reported through `onState` so the surface can show a visible, non-blocking note.
 */
export class ModelContextPublisher {
  private _requested: string | undefined;
  private _pending: string | undefined;
  private _failedText: string | undefined;
  private _inFlight = false;
  private _disposed = false;

  public constructor(
    private readonly _send: (text: string) => Promise<void>,
    private readonly _onState: (state: PublishState) => void
  ) {}

  public publish(text: string): void {
    if (this._disposed || text === this._requested) return;
    this._requested = text;
    this._pending = text;
    this._drain();
  }

  /** Re-sends the last summary that failed. Does nothing when nothing failed. */
  public retry(): void {
    const failed = this._failedText;
    if (failed === undefined) return;
    this._failedText = undefined;
    this._requested = undefined;
    this.publish(failed);
  }

  public dispose(): void {
    this._disposed = true;
    this._pending = undefined;
  }

  private _drain(): void {
    if (this._inFlight || this._pending === undefined || this._disposed) return;
    const text = this._pending;
    this._pending = undefined;
    this._inFlight = true;
    Promise.resolve()
      .then(() => this._send(text))
      .then(
        () => this._settle(text, undefined),
        (error: unknown) => this._settle(text, error instanceof Error ? error.message : 'unknown error')
      );
  }

  private _settle(text: string, error: string | undefined): void {
    this._inFlight = false;
    if (this._disposed) return;
    const superseded = this._pending !== undefined;
    if (!superseded) {
      if (error === undefined) {
        this._failedText = undefined;
        this._onState({ status: 'sent' });
      } else {
        this._failedText = text;
        this._requested = undefined;
        this._onState({ status: 'failed', message: error });
      }
    }
    this._drain();
  }
}
