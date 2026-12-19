import { z } from 'zod';

const propertiesSchema = z.object({
  date: z.string().optional().describe('Optional date to check in ISO format (yyyy-mm-dd).'),
  holidayName: z.string().optional().describe('Optional holiday name to look up.'),
  year: z.number().int().min(1000).max(9999).optional().describe('Optional four-digit year for a named holiday, for example 2027 in "When is Diwali in 2027?". Without it, the next upcoming occurrence is used.'),
  country: z.string().optional().describe('Optional country for the lookup.'),
  region: z.string().optional().describe('Optional state, province, or region.')
});

export type IHolidayDetailsProperties = z.infer<typeof propertiesSchema>;
export default z.toJSONSchema(propertiesSchema, { target: 'draft-7' });