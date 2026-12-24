/**
 * Tool arguments for FindVolunteeringOpportunities.
 *
 * Every argument is optional and only pre-selects a filter. The exported JSON
 * schema deliberately carries no bound keywords; limits are stated in the
 * descriptions and enforced at runtime with a visible notice.
 */
import { z } from 'zod';

export const propertiesSchema = z.object({
  cause: z
    .enum(['environment', 'food', 'mentoring', 'animals', 'community', 'health', 'education'])
    .optional()
    .describe(
      'Optional cause to pre-select on the card. One of environment, food, mentoring, animals, community, health, education. Do not list causes or opportunities in text; the card shows them.'
    ),
  locationLabel: z
    .string()
    .optional()
    .describe(
      'Optional place the user typed in this request, up to 60 characters, such as a demo area name like Northbank. Omit for "near me" or "near the office"; never take it from the user\'s profile, office, home, Wimbledon or London.'
    ),
  dateFrom: z
    .string()
    .optional()
    .describe(
      'Optional start date as YYYY-MM-DD, today or later. Resolve relative dates such as "next month" before passing.'
    ),
  dateTo: z
    .string()
    .optional()
    .describe('Optional end date as YYYY-MM-DD, on or after dateFrom and no more than 180 days from today.'),
  virtualOnly: z
    .boolean()
    .optional()
    .describe('Set true only if the user asked for virtual or remote volunteering.'),
  teamFriendly: z
    .boolean()
    .optional()
    .describe('Set true only if the user asked for something a team or group can do together.'),
  focus: z
    .enum(['recommended', 'weekend', 'team', 'urgentNeed', 'waitlistOpen'])
    .optional()
    .describe('Optional quick filter: recommended, weekend, team, urgentNeed or waitlistOpen.')
});

export type IVolunteeringOpportunitiesCopilotComponentProperties = z.infer<typeof propertiesSchema>;

export default z.toJSONSchema(propertiesSchema, { target: 'draft-7' });
