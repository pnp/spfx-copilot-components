import { z } from "zod"
import zodToJsonSchema from "zod-to-json-schema"

const propertiesSchema = z.object({
  menuItemId: z.string().optional().describe("ID of the menu item, if already known"),
  dishName: z.string().optional().describe("Dish name when the ID is not known"),
  cafeteriaId: z.string().optional().describe("Narrows a dish-name lookup to one cafeteria"),
  allergen: z.enum(["TreeNuts", "Peanuts", "Dairy", "Gluten", "Egg", "Soy", "Shellfish", "Fish", "Sesame"])
    .optional().describe("The allergen the user specifically asked about"),
})

export type IGetDishDetailsCopilotComponentProperties = z.infer<typeof propertiesSchema>
export default zodToJsonSchema(propertiesSchema)
