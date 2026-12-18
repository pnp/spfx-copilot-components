import { z } from 'zod';
import zodToJsonSchema from 'zod-to-json-schema';

const propertiesSchema = z.object({
  date: z.string().optional()
    .describe('The day to book in YYYY-MM-DD format. Resolve words such as today, tomorrow or Friday to a calendar date. Omit to start from today.'),
  location: z.string().optional()
    .describe('The office name or city, for example London or Edinburgh. Omit to use the user\'s home office.'),
  bayType: z.enum(['standard', 'ev', 'accessible']).optional()
    .describe('The kind of bay the user wants: standard, ev for an EV charging bay, or accessible. Omit when the user did not say.'),
  startTime: z.string().optional()
    .describe('Start time in 24-hour HH:mm format. Morning means 08:00 and afternoon means 12:00 when no exact time is given.'),
  endTime: z.string().optional()
    .describe('End time in 24-hour HH:mm format. Morning ends at 12:00 and afternoon ends at 17:00 when no exact time is given.')
});

export type IParkingReservationCopilotComponentProperties = z.infer<typeof propertiesSchema>;

export default zodToJsonSchema(propertiesSchema);
