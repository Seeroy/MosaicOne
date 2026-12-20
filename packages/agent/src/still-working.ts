import { z } from "zod";
import { BACKGROUND_STATUS } from "./loop/params.ts";

const OutputSchema = z.object({ status: z.literal(BACKGROUND_STATUS) });

/** Whether a stored call is confirmed or started and its work has not ended */
export function stillWorking(status: string, output: unknown): boolean {
  if (status !== "ok" || typeof output !== "string") return false;
  try {
    return OutputSchema.safeParse(JSON.parse(output)).success;
  } catch {
    return false;
  }
}
