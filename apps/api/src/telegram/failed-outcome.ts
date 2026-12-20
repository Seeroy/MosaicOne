import { type AppError, ModuleProblem } from "@mosaic/core";
import type { ModuleErrorWords } from "@mosaic/telegram";

/** what the bot says of a refusal: a catalog code, or a module's code with the words it declared */
export function failedOutcome(error: AppError | ModuleProblem): {
  outcome: "failed";
  code: string;
  words?: ModuleErrorWords;
} {
  if (!(error instanceof ModuleProblem)) return { outcome: "failed", code: error.code };
  return {
    outcome: "failed",
    code: error.code,
    words: { params: error.params, texts: error.texts },
  };
}
