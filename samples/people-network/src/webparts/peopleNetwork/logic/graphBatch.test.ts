import { BATCH_LIMIT, executeGraphBatch, type IBatchRequest } from "./graphBatch";

function request(id: string): IBatchRequest {
  return { id, method: "GET", url: `/users/${id}` };
}

describe("Graph batch", () => {
  it("sends at most 20 requests per batch", async () => {
    const sizes: number[] = [];
    const requests = Array.from({ length: 21 }, (_item, index) => request(`u${index}`));
    await executeGraphBatch(async (body) => {
      sizes.push(body.requests.length);
      return {
        responses: body.requests.map((item) => ({ id: item.id, status: 200, body: { ok: true } }))
      };
    }, requests, { sleep: async () => undefined });
    expect(BATCH_LIMIT).toBe(20);
    expect(sizes).toEqual([20, 1]);
  });

  it("keeps partial failures and retries throttled items", async () => {
    const calls: string[][] = [];
    const seen = new Map<string, number>();
    const results = await executeGraphBatch(async (body) => {
      calls.push(body.requests.map((item) => item.id));
      return {
        responses: body.requests.map((item) => {
          const count = (seen.get(item.id) || 0) + 1;
          seen.set(item.id, count);
          if (item.id === "missing") {
            return { id: item.id, status: 404, body: { error: { code: "ErrorItemNotFound" } } };
          }
          if (item.id === "busy" && count === 1) {
            return { id: item.id, status: 429, headers: { "Retry-After": "0" }, body: { error: { code: "TooManyRequests" } } };
          }
          return { id: item.id, status: 200, body: { id: item.id } };
        })
      };
    }, [request("ok"), request("missing"), request("busy")], {
      sleep: async () => undefined
    });

    const byId = new Map(results.map((item) => [item.id, item]));
    expect(byId.get("ok") && byId.get("ok")!.ok).toBe(true);
    expect(byId.get("missing") && byId.get("missing")!.status).toBe(404);
    expect(byId.get("missing") && byId.get("missing")!.ok).toBe(false);
    expect(byId.get("busy") && byId.get("busy")!.ok).toBe(true);
    expect(calls[0]).toEqual(["ok", "missing", "busy"]);
    expect(calls[1]).toEqual(["busy"]);
  });

  it("records a failed item when the batch call itself keeps failing", async () => {
    let attempts = 0;
    const results = await executeGraphBatch(async () => {
      attempts += 1;
      throw new Error("network");
    }, [request("a"), request("b")], {
      maxAttempts: 2,
      sleep: async () => undefined
    });
    expect(attempts).toBe(2);
    expect(results.map((item) => item.status)).toEqual([0, 0]);
    expect(results.every((item) => item.ok === false)).toBe(true);
  });
});
