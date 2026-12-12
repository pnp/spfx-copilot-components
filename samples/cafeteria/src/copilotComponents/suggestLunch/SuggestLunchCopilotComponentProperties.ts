import { z } from "zod"
import zodToJsonSchema from "zod-to-json-schema"

const propertiesSchema = z.object({
  dietaryTags: z.array(z.enum(["Vegetarian", "Vegan", "Halal", "Jain", "GlutenFree", "NutFree"]))
    .optional().describe("Dietary needs the dish must meet"),
  maxPrice: z.number().optional(),
  excludeDishIds: z.array(z.string()).optional().describe("Dish IDs already suggested in this conversation"),
})

export type ISuggestLunchCopilotComponentProperties = z.infer<typeof propertiesSchema>
export default zodToJsonSchema(propertiesSchema)
