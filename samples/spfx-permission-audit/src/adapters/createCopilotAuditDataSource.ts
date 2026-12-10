import type { CopilotComponentContext } from "@microsoft/sp-copilot-component";
import {
  SPHttpClient,
  type SPHttpClientResponse,
} from "@microsoft/sp-http";
import type { IAuditDataSource } from "./../lib/audit-core";
import { parseDefaultScopes } from "./../lib/audit-core";
import {
  AuditRequestError,
  createAuditDataSource,
  type IHttpRequester,
} from "./../lib/audit-services";
import type { IGraphError } from "../models/AuditAdapterModels";

function graphError(error: unknown): AuditRequestError {
  const failure = (error ?? {}) as IGraphError;
  let message = failure.message;
  if (!message && typeof failure.body === "string") {
    try {
      message = (JSON.parse(failure.body) as { error?: { message?: string } })
        .error?.message;
    } catch {
      message = failure.body;
    }
  }
  return new AuditRequestError(
    message || failure.code || "Microsoft Graph request failed.",
    failure.statusCode,
  );
}

async function createGraphRequester(
  context: CopilotComponentContext,
): Promise<IHttpRequester> {
  const client = await context.msGraphClientFactory.getClient("3");
  return {
    async get<T>(url: string, signal?: AbortSignal): Promise<T> {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      try {
        return (await client.api(url).version("v1.0").get()) as T;
      } catch (error) {
        throw graphError(error);
      }
    },
  };
}

function createSharePointRequester(
  context: CopilotComponentContext,
): IHttpRequester {
  return {
    async get<T>(url: string, signal?: AbortSignal): Promise<T> {
      const response: SPHttpClientResponse = await context.spHttpClient.get(
        url,
        SPHttpClient.configurations.v1,
        {
          headers: { Accept: "application/json;odata=nometadata" },
          signal,
        },
      );
      if (!response.ok) {
        let message = `${response.status} ${response.statusText}`;
        try {
          const body = (await response.json()) as {
            "odata.error"?: { message?: { value?: string } };
          };
          message = body["odata.error"]?.message?.value ?? message;
        } catch {
          // Preserve the HTTP status when the response body is unreadable.
        }
        throw new AuditRequestError(message, response.status);
      }
      return (await response.json()) as T;
    },
  };
}

export async function createCopilotAuditDataSource(
  context: CopilotComponentContext,
  includeSiteCatalogs: boolean = false,
): Promise<IAuditDataSource> {
  const graph = await createGraphRequester(context);
  return createAuditDataSource({
    graph,
    sharePoint: createSharePointRequester(context),
    // ARM scanning is intentionally not wired up in the Copilot component:
    // the production Microsoft 365 Copilot host renders the component in a
    // web view that blocks the interactive MSAL popup the Azure token
    // acquisition needs (popup_window_error). Only the SharePoint web part,
    // which runs in a real browser, scans Azure Function Apps.
    arm: undefined,
    webAbsoluteUrl: context.pageContext.web.absoluteUrl,
    tenantId: context.pageContext.aadInfo.tenantId.toString(),
    accountName: context.pageContext.user.loginName,
    settings: {
      // Site collection App Catalogs are opt-in; the tenant App Catalog is
      // always scanned regardless of this setting.
      includeSiteCatalogs,
      additionalDefaultScopes: parseDefaultScopes(undefined),
    },
  });
}
