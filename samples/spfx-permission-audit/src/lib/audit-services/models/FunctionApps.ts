import type { IFunctionAppConfig } from "../../audit-core";

export interface IFunctionAppResource {
  id: string;
  name: string;
  type: string;
  subscriptionId: string;
  subscription?: string;
  resourceGroup: string;
  state?: string;
  hostNames?: string[];
}

export interface IResourceGraphPage {
  data?: IFunctionAppResource[];
  $skipToken?: string;
}

export interface IAuthSettingsV2 {
  properties?: {
    platform?: { enabled?: boolean };
    globalValidation?: {
      requireAuthentication?: boolean;
      unauthenticatedClientAction?: string;
    };
    identityProviders?: {
      azureActiveDirectory?: {
        enabled?: boolean;
        registration?: { clientId?: string };
        validation?: {
          allowedAudiences?: string[];
          defaultAuthorizationPolicy?: {
            allowedApplications?: string[];
          };
        };
      };
    };
  };
}

export interface ISiteConfig {
  properties?: { cors?: { allowedOrigins?: string[] } };
}

export type AuthFields = Pick<
  IFunctionAppConfig,
  | "entraAuth"
  | "clientId"
  | "audiences"
  | "allowedApplications"
  | "allowsAnonymous"
>;
