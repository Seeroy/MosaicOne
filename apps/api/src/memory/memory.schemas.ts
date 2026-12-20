import { z } from "zod";

export const MemoryChangeSchema = z
  .object({
    path: z.string(),
    /** `done` was written, `proposed` waits or was refused */
    state: z.enum(["done", "proposed"]),
    before: z.string(),
    after: z.string(),
    exists: z.boolean(),
  })
  .meta({ id: "MemoryChange" });
