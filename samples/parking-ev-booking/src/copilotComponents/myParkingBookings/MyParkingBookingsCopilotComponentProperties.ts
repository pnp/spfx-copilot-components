import { z } from 'zod';
import zodToJsonSchema from 'zod-to-json-schema';

const propertiesSchema = z.object({
  focus: z.enum(['upcoming', 'history']).optional()
    .describe('Which of the user\'s own bookings to emphasise: upcoming for current and future bookings, or history for past bookings. Omit for upcoming.'),
  date: z.string().optional()
    .describe('A day in YYYY-MM-DD format whose booking should be highlighted, for example when the user says "my bay on Friday". Resolve relative words to a calendar date. Never releases anything by itself.')
});

export type IMyParkingBookingsCopilotComponentProperties = z.infer<typeof propertiesSchema>;

export default zodToJsonSchema(propertiesSchema);
