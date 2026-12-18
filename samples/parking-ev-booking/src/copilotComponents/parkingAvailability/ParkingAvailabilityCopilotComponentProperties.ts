import { z } from 'zod';
import zodToJsonSchema from 'zod-to-json-schema';

const propertiesSchema = z.object({
  date: z.string().optional()
    .describe('The day to check in YYYY-MM-DD format. Resolve words such as today, tomorrow or Friday to a calendar date. Omit to use today.'),
  location: z.string().optional()
    .describe('The office name or city to check, for example London or Edinburgh. Omit to use the user\'s home office.'),
  evOnly: z.boolean().optional()
    .describe('Set true only when the user asks about EV charging bays specifically.'),
  accessibleOnly: z.boolean().optional()
    .describe('Set true only when the user asks about accessible bays specifically.'),
  focus: z.enum(['summary', 'ev', 'accessible', 'compare']).optional()
    .describe('The visible emphasis within the same read-only availability view: summary for overall free bays, ev for chargers, accessible for accessible bays, or compare to rank offices by free bays. Never books anything.')
});

export type IParkingAvailabilityCopilotComponentProperties = z.infer<typeof propertiesSchema>;

export default zodToJsonSchema(propertiesSchema);
