/**
 * Tool arguments for `show_requests_dashboard`.
 *
 * Keep tool arguments tiny: a few IDs and filter values, never data.
 * Copilot passes them to the component in the URL, and long values get
 * cut off, which stops the component from loading. The component loads
 * and aggregates its own data through ItRequestsService.
 *
 * The model reads each `.describe()` to decide what to pass, so make the
 * descriptions clear.
 *
 * The build loads this file on its own to produce the tool's JSON schema,
 * so it imports only `zod`: keep the allowed values inline here.
 */
import { z } from 'zod';

const propertiesSchema = z.object({
  groupBy: z.enum(['status', 'category', 'priority']).default('category')
    .describe('What each bar represents: status, category, or priority. "by priority" means priority.'),
  period: z.enum(['last-7-days', 'last-30-days', 'last-90-days']).default('last-30-days')
    .describe('How far back to count, by request creation date: last-7-days, last-30-days, or last-90-days.'),
  status: z.enum(['all', 'open']).default('all')
    .describe('Use open when the user asks about open or pending requests; otherwise all.')
});

export type IRequestsDashboardCopilotComponentProperties = z.infer<typeof propertiesSchema>;

export default z.toJSONSchema(propertiesSchema, { target: 'draft-7' });
