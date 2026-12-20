import { z } from "zod";

export const UpdatesSchema = z
  .object({
    /** the newest version of the hub, null when it is the running one */
    hub: z.string().nullable(),
    /** installed packages with a newer version in the catalog */
    modules: z.int().nonnegative(),
  })
  .meta({ id: "AvailableUpdates" });
