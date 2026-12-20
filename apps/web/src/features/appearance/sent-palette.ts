import type { schemas, ThemeTokensInput } from "@mosaic/api-client";
import type { z } from "zod";

type Read = z.output<typeof schemas.zThemeInput>["tokens"]["dark"];

/** a palette read from a file, in the shape a request takes: an absent list stays absent */
export function sentPalette({ series, ...colours }: Read): ThemeTokensInput["dark"] {
  return { ...colours, ...(series !== undefined && { series }) };
}
