import { z } from "zod"
import zodToJsonSchema from "zod-to-json-schema"

const propertiesSchema = z.object({
  date: z.string().optional().describe("ISO date; defaults to today"),
  openNow: z.boolean().optional().describe("Only include cafeterias open right now"),
})

export type IGetTodaysSpecialsCopilotComponentProperties = z.infer<typeof propertiesSchema>
export default zodToJsonSchema(propertiesSchema)
