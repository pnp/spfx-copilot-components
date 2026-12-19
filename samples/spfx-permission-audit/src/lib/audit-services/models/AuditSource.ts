import type {
  IAuditSettings,
  IServicePrincipalInfo,
} from "../../audit-core";
import type { IArmRequester, IHttpRequester } from "./Requesters";

export interface IGraphPage<T> {
  value: T[];
  "@odata.nextLink"?: string;
}

export interface ISharePointPage<T> {
  value: T[];
  "odata.nextLink"?: string;
}

export interface IGraphServicePrincipal extends IServicePrincipalInfo {
  servicePrincipalNames?: string[];
  appOwnerOrganizationId?: string;
  oauth2PermissionScopes?: {
    value: string;
    adminConsentDisplayName?: string;
    adminConsentDescription?: string;
  }[];
}

export interface ICatalogItem {
  Id: number;
  Title?: string;
  FileLeafRef: string;
  AppVersion?: string;
  AppProductID?: string;
  IsAppPackageEnabled?: boolean;
  IsClientSideSolutionDeployed?: boolean;
  SkipFeatureDeployment?: boolean;
  WebApiPermissionScopesNote?: string;
  Modified?: string;
}

export interface IAuditDataSourceOptions {
  graph: IHttpRequester;
  sharePoint: IHttpRequester;
  arm?: IArmRequester;
  webAbsoluteUrl: string;
  tenantId: string;
  accountName: string;
  settings: IAuditSettings;
}
