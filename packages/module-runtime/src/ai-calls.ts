import { widgetRun } from "@mosaic/core";
import type { ModuleCtx } from "@mosaic/sdk";
import type { z } from "zod";
import { AiImageOutcomeSchema, AiTextOutcomeSchema } from "./ai-wire.ts";
import { PermissionDenied } from "./permission-denied.ts";

type Method = "ai.complete" | "ai.transcribe" | "ai.describeImage" | "ai.generateImage";

const base64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString("base64");

const wireImage = (image: { mime: string; data: Uint8Array }) => ({
  mime: image.mime,
  data: base64(image.data),
});

type Refusal = Extract<z.output<typeof AiTextOutcomeSchema>, { ok: false }>;

/** The same refusal in both kinds of module: it crosses a host's socket with its code */
const refusal = ({ code, message, params }: Refusal): PermissionDenied =>
  new PermissionDenied(`${code}: ${message}`, { code, params });

/** The model calls of `ctx.ai`: each one goes to the core, which is told the automation it was made in */
export function createModuleAiCalls(
  call: (method: Method, params: unknown) => Promise<unknown>,
  runningAutomation: () => string | undefined,
): Omit<ModuleCtx["ai"], "providers"> {
  const send = (method: Method, params: object): Promise<unknown> => {
    // a widget redraws by itself, so a model asked here would be paid for again and again
    if (widgetRun()) {
      return Promise.reject(
        new PermissionDenied("A widget of the main screen may not ask a model", {
          code: "AI_REFUSED_IN_WIDGET",
          params: {},
        }),
      );
    }
    const automation = runningAutomation();
    return call(method, { ...params, ...(automation !== undefined && { automation }) });
  };
  const text = async (method: Method, params: object) => {
    const outcome = AiTextOutcomeSchema.parse(await send(method, params));
    if (!outcome.ok) throw refusal(outcome);
    return { text: outcome.text, model: outcome.model };
  };
  return {
    complete: (request) =>
      text("ai.complete", { ...request, images: request.images?.map(wireImage) }),
    transcribe: (request) => text("ai.transcribe", { ...request, audio: base64(request.audio) }),
    describeImage: (request) =>
      text("ai.describeImage", { ...request, image: wireImage(request.image) }),
    async generateImage(request) {
      const outcome = AiImageOutcomeSchema.parse(await send("ai.generateImage", request));
      if (!outcome.ok) throw refusal(outcome);
      const { mime, data } = outcome.image;
      return {
        image: { mime, data: new Uint8Array(Buffer.from(data, "base64")) },
        model: outcome.model,
      };
    },
  };
}
