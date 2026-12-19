import { z } from "zod";
import type { IPermissionAuditCopilotComponentProperties } from "../../models/PermissionAuditComponentModels";

const propertiesSchema: z.ZodType<IPermissionAuditCopilotComponentProperties> =
  z.object({
  intent: z
    .enum([
      "permissionUsage",
      "permissionDetails",
      "highRiskPermissions",
      "unrequestedPermissions",
      "pendingPermissions",
      "appPermissions",
      "auditSummary",
    ])
    .optional()
    .describe("The deterministic audit query to execute."),
  permission: z
    .string()
    .optional()
    .describe("Permission or delegated scope name, such as User.Read."),
  resource: z
    .string()
    .optional()
    .describe("API resource display name, application ID, or App ID URI."),
  applicationName: z
    .string()
    .optional()
    .describe("SPFx application name."),
  applicationId: z
    .string()
    .optional()
    .describe("SPFx product or application identifier."),
  risk: z
    .enum(["high", "medium", "low"])
    .optional()
    .describe("Permission risk classification."),
  deploymentStatus: z
    .enum(["deployed", "notDeployed"])
    .optional()
    .describe("Filter SPFx applications by deployment state."),
  includeSiteCatalogs: z
    .boolean()
    .optional()
    .describe(
      "Whether to also scan site collection App Catalogs. Defaults to false; the tenant App Catalog is always scanned.",
    ),
  });

export default z.toJSONSchema(propertiesSchema, { target: "draft-7" });
