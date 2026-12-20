import { z } from "zod";

export const CommandOutcomeShape = z.union([
  z.object({ reply: z.string().min(1).max(4000) }),
  z.object({ tool: z.string().min(1).max(80), input: z.record(z.string(), z.json()).optional() }),
]);

export const ModuleCountsShape = z.object({
  total: z.number().int().nonnegative(),
  sections: z.record(z.string(), z.number().int().positive()),
});
export type ModuleCounts = z.infer<typeof ModuleCountsShape>;
