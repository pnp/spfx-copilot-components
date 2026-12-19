/**
 * Tool arguments for `open_request_form`.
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
  category: z.enum(['Hardware', 'Software', 'Access', 'Network', 'Other']).optional()
    .describe('Category inferred from the user\'s problem: Hardware, Software, Access, Network, or Other.'),
  summary: z.string().max(120).optional()
    .describe('A cleaned-up, one-line summary of the request, at most 120 characters.')
});

export type IRequestFormCopilotComponentProperties = z.infer<typeof propertiesSchema>;

export default z.toJSONSchema(propertiesSchema, { target: 'draft-7' });
