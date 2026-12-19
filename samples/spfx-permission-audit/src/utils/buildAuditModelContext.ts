import type { IAuditQueryResult } from "./../lib/audit-core";
import type { IAuditModelContextUpdate } from "../models/AuditBridgeModels";

export function buildAuditModelContext(
  result: IAuditQueryResult,
  selection?: string,
): IAuditModelContextUpdate {
  const resultCount =
    result.kind === "permissions"
      ? result.permissions.length
      : result.kind === "applications"
        ? result.applications.length
        : result.kind === "functionApps"
          ? result.functionApps.length
          : result.counts.grantedPermissions;
  return {
    text: `${result.title}: ${result.summary}${selection ? ` Current selection: ${selection}.` : ""}`,
    structuredContent: {
      product: "SPFx Permission Audit",
      scope:
        "Delegated grants of the SharePoint Online Web Client Extensibility principal and scanned App Catalog packages",
      intent: result.intent,
      resultCount,
      loadedAt: result.loadedAt,
      coverage: result.coverage,
      warnings: result.warnings.slice(0, 6),
      selection,
    },
  };
}
