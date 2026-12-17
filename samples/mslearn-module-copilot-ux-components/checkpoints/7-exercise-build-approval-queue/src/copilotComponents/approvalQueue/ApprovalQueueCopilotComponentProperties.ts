/**
 * Tool arguments for `show_request_queue`.
 *
 * Keep tool arguments tiny: a few IDs and filter values, never data.
 * Copilot passes them to the component in the URL, and long values get
 * cut off, which stops the component from loading. The component loads
 * its own data through ItRequestsService.
 *
 * The model reads each `.describe()` to decide what to pass, so make the
 * descriptions clear.
 *
 * The build loads this file on its own to produce the tool's JSON schema,
 * so it imports only `zod`: keep the allowed values inline here.
 */
import { z } from 'zod';

const propertiesSchema = z.object({
  status: z.enum(['Pending', 'Approved', 'Declined']).optional()
    .describe('The tab to open on: Pending (default), Approved, or Declined.'),
  mine: z.boolean().optional()
    .describe('True to show only requests the signed-in user raised, for example "what is the status of my request".')
});

export type IApprovalQueueCopilotComponentProperties = z.infer<typeof propertiesSchema>;

export default z.toJSONSchema(propertiesSchema, { target: 'draft-7' });
