import type { MSGraphClientV3 } from "@microsoft/sp-http";
import { type IBetaGraphReader, type IGraphReader } from "../model";

/**
 * Delegated Graph reads only. Paths are relative to v1.0.
 * Photos prefer the batch body. getBlob is the fallback when a batch item is not base64.
 */
export function createGraphReader(client: MSGraphClientV3): IGraphReader {
  return {
    getJson: (path: string): Promise<unknown> => client.api(path).get(),
    postJson: (path: string, body: unknown): Promise<unknown> => client.api(path).post(body),
    getBlob: async (path: string): Promise<Blob | undefined> => {
      try {
        const api = client.api(path) as { responseType?: (kind: string) => { get: () => Promise<unknown> }; get: () => Promise<unknown> };
        const result = api.responseType ? await api.responseType("blob").get() : await api.get();
        if (typeof Blob !== "undefined" && result instanceof Blob && result.size > 0) {
          return result;
        }
        return undefined;
      } catch {
        return undefined;
      }
    }
  };
}

/**
 * Delegated Graph reads against the beta endpoint. Used only for People Skills,
 * which has no v1.0 route, and for pinned-card profile collections. Each call is its own request and never joins the v1.0 $batch.
 */
export function createBetaGraphReader(client: MSGraphClientV3): IBetaGraphReader {
  return {
    getJson: (path: string): Promise<unknown> => client.api(path).version("beta").get()
  };
}
