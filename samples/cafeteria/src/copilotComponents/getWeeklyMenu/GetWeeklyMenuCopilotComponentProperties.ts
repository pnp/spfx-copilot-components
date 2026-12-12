import { z } from "zod"
import zodToJsonSchema from "zod-to-json-schema"

const propertiesSchema = z.object({
  cafeteriaId: z.string().describe("ID of the cafeteria, from listCafeterias"),
  weekStart: z.string().optional().describe("ISO date of the Monday that starts the week"),
  mealPeriod: z.enum(["Breakfast", "Lunch", "Snacks", "Dinner"]).optional().default("Lunch"),
})

export type IGetWeeklyMenuCopilotComponentProperties = z.infer<typeof propertiesSchema>
export default zodToJsonSchema(propertiesSchema)
