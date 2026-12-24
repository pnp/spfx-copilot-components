import { Clock } from './clock';
import { DateOnly } from './dates';
import { SEED_SCHEMA_VERSION } from './seed';
import { DemoNotice, DemoState } from './types';

export const OVERLAY_STORAGE_KEY = 'givetime.demo.overlay';
export const OVERLAY_TTL_MS = 8 * 60 * 60 * 1000;
export const FIRST_RECEIPT_SEQ = 1001;

export const emptyState = (seedDate: DateOnly, nowMs: number): DemoState => ({
  schemaVersion: SEED_SCHEMA_VERSION,
  seedDate,
  updatedAtMs: nowMs,
  receiptSeq: FIRST_RECEIPT_SEQ,
  commitments: {},
  addedLogs: [],
  logStatusOverrides: {},
  acknowledgedNotices: [],
  receipts: [],
  idempotency: {},
  external: { takenDelta: {}, organiserCancelled: [] }
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== undefined && value !== null && !Array.isArray(value);

const looksLikeState = (value: unknown): value is DemoState =>
  isRecord(value) &&
  typeof value.schemaVersion === 'number' &&
  typeof value.seedDate === 'string' &&
  typeof value.updatedAtMs === 'number' &&
  typeof value.receiptSeq === 'number' &&
  isRecord(value.commitments) &&
  Array.isArray(value.addedLogs) &&
  isRecord(value.logStatusOverrides) &&
  Array.isArray(value.acknowledgedNotices) &&
  Array.isArray(value.receipts) &&
  isRecord(value.idempotency) &&
  isRecord(value.external) &&
  isRecord((value.external as Record<string, unknown>).takenDelta) &&
  Array.isArray((value.external as Record<string, unknown>).organiserCancelled);

const NOTICE_TEXT = {
  memoryOnly:
    "This browser wouldn't let the demo save to session storage, so your demo changes will be lost when you reload or leave this page.",
  staleDiscarded: 'Your earlier demo session expired or belonged to a different day, so it was cleared and the demo data was reset.',
  corruptDiscarded: 'Your earlier demo session could not be read, so it was cleared and the demo data was reset.'
};

/**
 * Session overlay on top of the seed. sessionStorage is write-through with an in-memory fallback.
 * Only fictional demo state is stored: no names, no evidence, no free text beyond fictional ids.
 */
export class OverlayStore {
  private readonly storage: Storage | undefined;
  private readonly clock: Clock;
  private readonly key: string;
  private mode: 'session' | 'memory';
  private memoryJson: string | undefined;
  private notices: DemoNotice[] = [];

  public constructor(storage: Storage | undefined, clock: Clock, key: string = OVERLAY_STORAGE_KEY) {
    this.storage = storage;
    this.clock = clock;
    this.key = key;
    this.mode = storage ? 'session' : 'memory';
    if (!storage) this.addNotice('memoryOnly');
  }

  public get persistence(): 'session' | 'memory' {
    return this.mode;
  }

  public getNotices(): DemoNotice[] {
    return this.notices.map((n) => ({ ...n }));
  }

  private addNotice(code: DemoNotice['code']): void {
    if (!this.notices.some((n) => n.code === code)) this.notices.push({ code, message: NOTICE_TEXT[code] });
  }

  private clearDiscardNotices(): void {
    this.notices = this.notices.filter((n) => n.code === 'memoryOnly');
  }

  private fallbackToMemory(): void {
    this.mode = 'memory';
    this.addNotice('memoryOnly');
  }

  private readRaw(): string | undefined {
    if (this.mode === 'session' && this.storage) {
      try {
        const raw = this.storage.getItem(this.key);
        return raw ? raw : undefined;
      } catch {
        this.fallbackToMemory();
      }
    }
    return this.memoryJson;
  }

  /** A fresh deep copy of the current state. Callers may mutate it, then pass it to `commit`. */
  public read(seedDate: DateOnly): DemoState {
    const nowMs = this.clock.now().getTime();
    const raw = this.readRaw();
    if (raw === undefined) return emptyState(seedDate, nowMs);
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = undefined;
    }
    if (!looksLikeState(parsed)) {
      this.discard();
      this.addNotice('corruptDiscarded');
      return emptyState(seedDate, nowMs);
    }
    if (parsed.schemaVersion !== SEED_SCHEMA_VERSION || parsed.seedDate !== seedDate || nowMs - parsed.updatedAtMs > OVERLAY_TTL_MS || nowMs < parsed.updatedAtMs) {
      this.discard();
      this.addNotice('staleDiscarded');
      return emptyState(seedDate, nowMs);
    }
    return parsed;
  }

  /** Persists the state. A storage failure falls back to memory with a visible notice; it never throws. */
  public commit(state: DemoState): void {
    state.updatedAtMs = this.clock.now().getTime();
    const json = JSON.stringify(state);
    this.memoryJson = json;
    if (this.mode === 'session' && this.storage) {
      try {
        this.storage.setItem(this.key, json);
      } catch {
        this.fallbackToMemory();
      }
    }
    this.clearDiscardNotices();
  }

  private discard(): void {
    this.memoryJson = undefined;
    if (this.storage) {
      try {
        this.storage.removeItem(this.key);
      } catch {
        this.fallbackToMemory();
      }
    }
  }

  /** Clears every demo change. Returns how many changes (receipts) were cleared. */
  public reset(seedDate: DateOnly): number {
    const cleared = this.read(seedDate).receipts.length;
    this.discard();
    this.notices = this.notices.filter((n) => n.code === 'memoryOnly');
    return cleared;
  }
}
