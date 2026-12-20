import { z } from "zod";

export const SecurityStatusSchema = z
  .object({
    totpEnabled: z.boolean(),
    recoveryCodesLeft: z.number().int(),
    /** until when dangerous actions are open in this session; null when closed */
    stepUpUntil: z.date().nullable(),
  })
  .meta({ id: "SecurityStatus" });
