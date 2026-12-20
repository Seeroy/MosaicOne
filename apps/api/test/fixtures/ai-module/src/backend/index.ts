import {
  AI_CALL_ROLES,
  aiErrorCode,
  defineAutomation,
  defineBackend,
  defineTool,
} from "@mosaic/sdk";
import { z } from "zod";

/** A module that asks a model and says what came of it; the isolated package built from it differs in its manifest */
export default defineBackend({
  activate(ctx) {
    ctx.tools.register([
      defineTool({
        name: `${ctx.slug}.ask`,
        label: { ru: `${ctx.slug}.ask`, en: `${ctx.slug}.ask` },
        description: "Ask a model",
        kind: "read",
        input: z.object({ role: z.enum(AI_CALL_ROLES), prompt: z.string() }),
        run: async ({ input, ctx: run }) => {
          try {
            const answer = await ctx.ai.complete({ userId: run.userId, ...input });
            return { ok: true, text: answer.text, model: answer.model };
          } catch (error: unknown) {
            return { ok: false, code: aiErrorCode(error), message: String(error) };
          }
        },
      }),
      defineTool({
        name: `${ctx.slug}.media`,
        label: { ru: `${ctx.slug}.media`, en: `${ctx.slug}.media` },
        description: "Hear, look or draw",
        kind: "read",
        input: z.object({ task: z.enum(["transcribe", "describe", "draw"]), data: z.string() }),
        run: async ({ input, ctx: run }) => {
          const bytes = new Uint8Array(Buffer.from(input.data, "base64"));
          const { userId } = run;
          try {
            if (input.task === "transcribe") {
              const heard = await ctx.ai.transcribe({ userId, audio: bytes, mime: "audio/ogg" });
              return { ok: true, text: heard.text, model: heard.model };
            }
            if (input.task === "describe") {
              const seen = await ctx.ai.describeImage({
                userId,
                image: { mime: "image/png", data: bytes },
              });
              return { ok: true, text: seen.text, model: seen.model };
            }
            const drawn = await ctx.ai.generateImage({ userId, prompt: input.data });
            return {
              ok: true,
              text: Buffer.from(drawn.image.data).toString("base64"),
              model: drawn.model,
            };
          } catch (error: unknown) {
            return { ok: false, code: aiErrorCode(error), message: String(error) };
          }
        },
      }),
    ]);
    ctx.automations.register(
      defineAutomation({
        key: "think",
        title: { ru: "Подумать", en: "Think" },
        trigger: { cron: "0 9 * * *" },
        usesAi: true,
        run: async ({ ctx: run }) => {
          const answer = await ctx.ai.complete({
            userId: run.userId,
            role: "fast",
            prompt: "Plan",
          });
          await ctx.kv.set(run.userId, "thought", answer.text);
        },
      }),
    );
  },
});
