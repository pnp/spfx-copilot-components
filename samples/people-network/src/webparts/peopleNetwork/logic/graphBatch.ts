/** Microsoft Graph JSON batch. At most 20 requests per call. */

export const BATCH_LIMIT = 20;

export interface IBatchRequest {
  id: string;
  method: "GET" | "POST";
  url: string;
  body?: unknown;
  headers?: { [name: string]: string };
}

export interface IBatchItemResult {
  id: string;
  status: number;
  body: unknown;
  headers: { [name: string]: string };
  ok: boolean;
}

export interface IBatchOptions {
  maxAttempts?: number;
  sleep?: (ms: number) => Promise<void>;
}

interface IBatchTransport {
  (body: { requests: IBatchRequest[] }): Promise<unknown>;
}

function headerMap(value: unknown): { [name: string]: string } {
  const headers: { [name: string]: string } = {};
  if (!value || typeof value !== "object") {
    return headers;
  }
  Object.keys(value as { [name: string]: unknown }).forEach((key) => {
    const raw = (value as { [name: string]: unknown })[key];
    if (typeof raw === "string" || typeof raw === "number") {
      headers[key.toLowerCase()] = String(raw);
    }
  });
  return headers;
}

function readItems(payload: unknown): IBatchItemResult[] {
  if (!payload || typeof payload !== "object" || !("responses" in payload)) {
    return [];
  }
  const responses = (payload as { responses?: unknown }).responses;
  if (!Array.isArray(responses)) {
    return [];
  }
  const items: IBatchItemResult[] = [];
  responses.forEach((entry) => {
    if (!entry || typeof entry !== "object") {
      return;
    }
    const record = entry as { id?: unknown; status?: unknown; body?: unknown; headers?: unknown };
    const id = typeof record.id === "string" ? record.id : "";
    const status = typeof record.status === "number" ? record.status : 0;
    if (!id) {
      return;
    }
    items.push({
      id,
      status,
      body: record.body,
      headers: headerMap(record.headers),
      ok: status >= 200 && status < 300
    });
  });
  return items;
}

function failed(id: string, status: number): IBatchItemResult {
  return { id, status, body: undefined, headers: {}, ok: false };
}

function retryAfterMs(item: IBatchItemResult | undefined, attempt: number): number {
  const raw = item && item.headers["retry-after"];
  const seconds = raw ? Number(raw) : Number.NaN;
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 10000);
  }
  return Math.min(400 * Math.pow(2, attempt), 8000);
}

function shouldRetry(status: number): boolean {
  return status === 429 || status === 503;
}

/**
 * Runs requests in chunks of 20. A 429 or 503 on one item is retried.
 * Other failures stay as that item's status and do not fail the rest.
 */
export async function executeGraphBatch(
  postBatch: IBatchTransport,
  requests: IBatchRequest[],
  options?: IBatchOptions
): Promise<IBatchItemResult[]> {
  const maxAttempts = options && options.maxAttempts ? options.maxAttempts : 4;
  const sleep = options && options.sleep ? options.sleep : async (ms: number): Promise<void> => {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, ms);
    });
  };
  const results = new Map<string, IBatchItemResult>();

  for (let start = 0; start < requests.length; start += BATCH_LIMIT) {
    let pending = requests.slice(start, start + BATCH_LIMIT);
    let attempt = 0;
    while (pending.length > 0 && attempt < maxAttempts) {
      let payload: unknown;
      try {
        payload = await postBatch({ requests: pending });
      } catch {
        attempt += 1;
        if (attempt >= maxAttempts) {
          pending.forEach((request) => results.set(request.id, failed(request.id, 0)));
          pending = [];
        } else {
          await sleep(retryAfterMs(undefined, attempt));
        }
        continue;
      }
      const byId = new Map<string, IBatchItemResult>();
      readItems(payload).forEach((item) => byId.set(item.id, item));
      const again: IBatchRequest[] = [];
      let delay = 0;
      pending.forEach((request) => {
        const item = byId.get(request.id);
        if (!item) {
          results.set(request.id, failed(request.id, 0));
          return;
        }
        if (shouldRetry(item.status) && attempt < maxAttempts - 1) {
          again.push(request);
          delay = Math.max(delay, retryAfterMs(item, attempt));
          return;
        }
        results.set(request.id, item);
      });
      pending = again;
      attempt += 1;
      if (pending.length > 0) {
        await sleep(delay || retryAfterMs(undefined, attempt));
      }
    }
  }

  return requests.map((request) => results.get(request.id) || failed(request.id, 0));
}
