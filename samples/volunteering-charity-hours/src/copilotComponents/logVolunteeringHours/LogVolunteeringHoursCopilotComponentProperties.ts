/**
 * Tool arguments for LogVolunteeringHours. All optional; they only prefill the
 * draft. Limits are stated in the descriptions and enforced at runtime with a
 * visible notice; nothing is submitted without review and confirmation.
 */
import { z } from 'zod';

export const propertiesSchema = z.object({
  opportunityId: z
    .string()
    .optional()
    .describe(
      'Optional id of the activity the hours relate to, such as OPP-03 or HIST-02, up to 20 characters, only if known from the card summary. Prefills the draft; does not submit.'
    ),
  charityId: z
    .string()
    .optional()
    .describe('Optional id of the charity, such as CH-01, up to 20 characters. Prefills the draft; does not submit.'),
  date: z
    .string()
    .optional()
    .describe(
      'Optional date volunteered as YYYY-MM-DD, not in the future and no earlier than the start of last year. Prefills only.'
    ),
  hours: z
    .number()
    .optional()
    .describe(
      'Optional hours volunteered, between 0.5 and 16 in half-hour steps. Prefills only; the user confirms in the card.'
    ),
  timeType: z
    .enum(['volunteeringLeave', 'personalTime'])
    .optional()
    .describe('Optional time type: volunteeringLeave or personalTime. Prefills only.')
});

export type ILogVolunteeringHoursCopilotComponentProperties = z.infer<typeof propertiesSchema>;

export default z.toJSONSchema(propertiesSchema, { target: 'draft-7' });
