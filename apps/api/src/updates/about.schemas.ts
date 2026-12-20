import { HubReleaseSchema } from "@mosaic/instance";
import { z } from "zod";

const ReleaseSchema = HubReleaseSchema.meta({ id: "HubRelease" });

export const AboutSchema = z
  .object({
    version: z.string(),
    repository: z.string(),
    update: z.object({
      /** off: the server forbids the check; unknown: the last check failed and no newer version is known */
      state: z.enum(["current", "available", "unknown", "off"]),
      latest: ReleaseSchema.nullable(),
      checkedAt: z.date().nullable(),
    }),
    /** newest first */
    releases: z.array(ReleaseSchema),
  })
  .meta({ id: "AboutHub" });

export type About = z.output<typeof AboutSchema>;
