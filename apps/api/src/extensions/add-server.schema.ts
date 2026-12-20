import { ServerSourceSchema } from "@mosaic/extensions";
import { z } from "zod";

export const AddServerSchema = z
  .object({
    source: ServerSourceSchema,
    /** what the owner filled into the form, by the names of the fields */
    values: z.record(z.string().max(100), z.string().max(4000)).optional(),
  })
  .meta({ id: "AddMcpServerRequest" });
