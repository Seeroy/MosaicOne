import { aiErrorCode, type ModuleCtx } from "@mosaic/sdk";
import type { Item } from "./items-store.ts";

const INSTRUCTIONS =
  "Name the first small step towards the thing the owner wrote down. One short sentence in the language of the thing, nothing else.";

export type Suggestion = { step: string } | { unavailable: string };

/** the hub works without a model, so a refusal comes back as its catalog code and the rest goes on */
export function createSuggesting(ctx: Pick<ModuleCtx, "ai">) {
  return async (userId: string, item: Item): Promise<Suggestion> => {
    try {
      const { text } = await ctx.ai.complete({
        userId,
        role: "fast",
        system: INSTRUCTIONS,
        prompt: item.title,
      });
      return { step: text.trim() };
    } catch (error: unknown) {
      const code = aiErrorCode(error);
      if (code === null) throw error;
      return { unavailable: code };
    }
  };
}

export type Suggesting = ReturnType<typeof createSuggesting>;
