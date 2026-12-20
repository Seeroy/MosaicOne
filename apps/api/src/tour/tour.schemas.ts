import { z } from "zod";

export const TourSchema = z
  .object({
    /** ids of the steps already passed, so a closed tab resumes after them */
    seen: z.array(z.string()),
    /** walked to the end or skipped as a whole; it does not open by itself again */
    done: z.boolean(),
  })
  .meta({ id: "Tour" });
