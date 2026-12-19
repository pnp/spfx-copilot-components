/**
 * Tool parameters for the Policy Conflict Board. Copilot fills these from the
 * user's request. The schema is exported as JSON Schema for the manifest.
 */
import { z } from 'zod';

export const propertiesSchema = z.object({
  severity: z.enum(['High', 'Medium', 'Low']).optional()
    .describe('Show only conflicts of this severity. Use when the user asks for high, medium, or low severity conflicts.'),
  topic: z.string().optional()
    .describe('Show only conflicts whose topic contains this text, for example "expense", "approval", or "travel".'),
  document: z.string().optional()
    .describe('Show only conflicts that involve this document, for example "Employee Handbook".'),
  siteUrl: z.string().optional()
    .describe('Absolute URL of the SharePoint site that holds the report and the actions list. Defaults to the current site.'),
  libraryPath: z.string().optional()
    .describe('Site-relative path of the library or folder that contains the "Policy Conflict Reports" folder. Defaults to "Shared Documents".'),
  reportPath: z.string().optional()
    .describe('Site-relative or server-relative path of a specific JSON report. Defaults to the newest JSON report in the Policy Conflict Reports folder.'),
  useMock: z.union([z.boolean(), z.string()]).optional()
    .describe('Pass false to read the real report from SharePoint. Defaults to true, which shows sample data.')
});

export type IPolicyConflictBoardCopilotComponentProperties = z.infer<typeof propertiesSchema>;

export default z.toJSONSchema(propertiesSchema);
