import type {
  CopilotComponentContext,
  ICopilotComponentHostContext,
} from "@microsoft/sp-copilot-component";
import type {
  IAuditDataSource,
  IAuditQuery,
  IAuditSnapshot,
} from "./../lib/audit-core";
import type { IAuditInitialState } from "./../lib/audit-ui";

export interface IPermissionAuditCopilotComponentProperties {
  intent?: IAuditQuery["intent"];
  permission?: string;
  resource?: string;
  applicationName?: string;
  applicationId?: string;
  risk?: IAuditQuery["risk"];
  deploymentStatus?: IAuditQuery["deploymentStatus"];
  functionAppStatus?: IAuditQuery["functionAppStatus"];
  /**
   * Opt-in to scanning site collection App Catalogs. Defaults to false;
   * the tenant App Catalog is always scanned regardless of this setting.
   */
  includeSiteCatalogs?: boolean;
}

/** How a Copilot request opens the audit app and what it reports back. */
export interface IAuditPresentation {
  /** View, searches and filters the audit app opens with. */
  initialState: IAuditInitialState;
  /** Deterministic query whose result is shared with Copilot as model context. */
  query: IAuditQuery;
}

export interface IPermissionAuditProps {
  presentation: IAuditPresentation;
  dataSource?: IAuditDataSource;
  configurationError?: string;
  context: CopilotComponentContext;
  hostContext: ICopilotComponentHostContext;
  formatDate: (value: Date | string) => string;
  onRetryConfiguration: () => void;
  /** Asks the host to show the component in fullscreen. */
  onExpand: () => void;
  onSnapshotLoaded: (snapshot: IAuditSnapshot) => void;
}
