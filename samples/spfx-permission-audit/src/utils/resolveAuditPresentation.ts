import type { IAuditQuery } from "./../lib/audit-core";
import type { IAuditInitialState } from "./../lib/audit-ui";
import type {
  IAuditPresentation,
  IPermissionAuditCopilotComponentProperties,
} from "../models/PermissionAuditComponentModels";

const INTENTS: ReadonlySet<string> = new Set<IAuditQuery["intent"]>([
  "permissionUsage",
  "permissionDetails",
  "highRiskPermissions",
  "unrequestedPermissions",
  "pendingPermissions",
  "appPermissions",
  "functionAppAudit",
  "auditSummary",
]);

const text = (value: string | undefined): string | undefined =>
  value?.trim() || undefined;

const words = (...values: (string | undefined)[]): string | undefined =>
  values.filter(Boolean).join(" ") || undefined;

function resolveIntent(
  query: Omit<IAuditQuery, "intent">,
  intent?: string,
): IAuditQuery["intent"] {
  if (intent && INTENTS.has(intent)) return intent as IAuditQuery["intent"];
  if (query.permission || query.resource) return "permissionDetails";
  if (query.applicationName || query.applicationId) return "appPermissions";
  if (query.functionAppStatus) return "functionAppAudit";
  return "auditSummary";
}

function toInitialState(query: IAuditQuery): IAuditInitialState {
  switch (query.intent) {
    case "pendingPermissions":
    case "appPermissions": {
      const application = query.applicationName ?? query.applicationId;
      return {
        view: "applications",
        applicationSearch: application,
        focus: application ? query : undefined,
      };
    }
    case "functionAppAudit":
      return {
        view: "functions",
        functionSearch: words(query.applicationName, query.resource),
        functionStatus: query.functionAppStatus,
        focus: query.applicationName ? query : undefined,
      };
    default: {
      const risk =
        query.intent === "highRiskPermissions"
          ? (query.risk ?? "high")
          : query.risk;
      // App ID URIs aren't part of the search text; the focus query still matches them.
      const resource = query.resource?.includes("://")
        ? undefined
        : query.resource;
      return {
        view: "permissions",
        permissionSearch: words(query.permission, resource),
        permissionFilters: {
          risk: risk ? [risk] : undefined,
          classification:
            query.intent === "unrequestedPermissions"
              ? ["notDeclared"]
              : undefined,
          usage: query.deploymentStatus,
        },
        focus: query.permission ? query : undefined,
      };
    }
  }
}

/**
 * Every Copilot request opens the full audit app, preset to the view, searches
 * and filters it asks for. Unknown or incomplete values fall back to listing
 * every permission instead of failing.
 */
export function resolveAuditPresentation(
  properties: IPermissionAuditCopilotComponentProperties | undefined,
): IAuditPresentation {
  const source: IPermissionAuditCopilotComponentProperties = properties ?? {};
  const filters: Omit<IAuditQuery, "intent"> = {
    permission: text(source.permission),
    resource: text(source.resource),
    applicationName: text(source.applicationName),
    applicationId: text(source.applicationId),
    risk: source.risk || undefined,
    deploymentStatus: source.deploymentStatus || undefined,
    functionAppStatus: source.functionAppStatus || undefined,
    // The Copilot component never scans Azure; keep the shared query type's
    // ARM flag off so no code path can enable it here.
    includeFunctionApps: false,
  };
  // The Copilot Workbench form sends the first value of every field, starting
  // with permissionUsage. Usage without a permission or resource asks for
  // nothing, so the incidental values are ignored and the whole app opens.
  if (
    source.intent === "permissionUsage" &&
    !filters.permission &&
    !filters.resource
  )
    return {
      initialState: { view: "permissions" },
      query: { intent: "auditSummary", includeFunctionApps: false },
    };
  const query: IAuditQuery = {
    intent: resolveIntent(filters, source.intent),
    ...filters,
  };
  return { initialState: toInitialState(query), query };
}
