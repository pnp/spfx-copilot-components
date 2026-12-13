import { z } from "zod"
import zodToJsonSchema from "zod-to-json-schema"

const propertiesSchema = z.object({
  menuItemId: z.string().optional(),
  dishName: z.string().optional().describe("Dish name when the ID is not known"),
  stars: z.number().min(1).max(5).multipleOf(0.5).optional().describe("Stars the user stated from 1 to 5 in 0.5 increments; omit to let the component ask"),
  confirmed: z.boolean().default(false).describe("Always false; the component saves only after the user selects Save rating"),
})

export type IRateDishCopilotComponentProperties = z.infer<typeof propertiesSchema>
export default zodToJsonSchema(propertiesSchema)
