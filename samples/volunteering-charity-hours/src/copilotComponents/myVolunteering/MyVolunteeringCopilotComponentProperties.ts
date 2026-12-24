/**
 * Tool arguments for ShowMyVolunteering. Both are optional; they only choose
 * the section that opens. Limits are stated in the descriptions and enforced
 * at runtime with a visible notice.
 */
import { z } from 'zod';

export const propertiesSchema = z.object({
  focus: z
    .enum(['upcoming', 'waitlist', 'hours', 'impact', 'pending'])
    .optional()
    .describe('Optional section to open: upcoming, waitlist, hours, impact or pending. Default upcoming.'),
  year: z
    .number()
    .optional()
    .describe(
      'Optional four-digit calendar year for hours and impact, from three years ago up to this year. Default is the current year.'
    )
});

export type IMyVolunteeringCopilotComponentProperties = z.infer<typeof propertiesSchema>;

export default z.toJSONSchema(propertiesSchema, { target: 'draft-7' });
