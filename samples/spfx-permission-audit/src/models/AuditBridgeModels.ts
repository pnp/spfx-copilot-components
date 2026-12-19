import type {
  IAuditQueryResult,
  IAuditCoverage,
} from "./../lib/audit-core";

export interface IAuditModelContextUpdate {
  text: string;
  structuredContent: {
    product: "SPFx Permission Audit";
    scope: string;
    intent: IAuditQueryResult["intent"];
    resultCount: number;
    loadedAt: string;
    coverage: IAuditCoverage;
    warnings: readonly string[];
    selection?: string;
  };
}
