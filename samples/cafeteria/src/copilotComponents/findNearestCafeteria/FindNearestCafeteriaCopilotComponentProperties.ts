import { z } from "zod"
import zodToJsonSchema from "zod-to-json-schema"

const propertiesSchema = z.object({
  fromBuilding: z.string().optional().describe("Starting building; ask the user when their office location is unknown"),
  openNow: z.boolean().optional().default(true),
})

export type IFindNearestCafeteriaCopilotComponentProperties = z.infer<typeof propertiesSchema>
export default zodToJsonSchema(propertiesSchema)
