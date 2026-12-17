/**
 * Zod schema, exported as JSON Schema via `zod-to-json-schema`. The manifest
 * points at the compiled `.js` default export for the Copilot host to
 * validate tool arguments against.
 */
import { z } from 'zod';
import zodToJsonSchema from 'zod-to-json-schema';

const propertiesSchema = z.object({
  instructions: z
    .string()
    .describe(
      'The full instructions of the agent to review, exactly as the user pasted them, ' +
        'including Markdown headings, bullets, line breaks and backticks. Never summarise, ' +
        'shorten, translate or fix them: the review counts characters and reads the structure.'
    ),
  agentName: z
    .string()
    .optional()
    .describe('The name of the agent, if the user gave one. Leave it out otherwise.')
});

export type IAgentInstructionsReviewCopilotComponentProperties = z.infer<typeof propertiesSchema>;

export default zodToJsonSchema(propertiesSchema);
