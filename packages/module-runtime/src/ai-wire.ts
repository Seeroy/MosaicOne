import { AI_CALL_ROLES, AI_IMAGE_SIZES, AI_IMAGE_TYPES } from "@mosaic/sdk";
import { z } from "zod";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_AUDIO_BYTES = 20 * 1024 * 1024;

const base64Of = (bytes: number) => z.base64().max(Math.ceil(bytes / 3) * 4);
const Image = z.object({ mime: z.enum(AI_IMAGE_TYPES), data: base64Of(MAX_IMAGE_BYTES) });

/** What each method of `ctx.ai` sends to the core; bytes travel as base64 because a host speaks JSON */
export const AI_REQUEST_FIELDS = {
  complete: {
    role: z.enum(AI_CALL_ROLES),
    prompt: z.string().min(1).max(100_000),
    system: z.string().max(20_000).optional(),
    images: z.array(Image).max(4).default([]),
  },
  transcribe: { audio: base64Of(MAX_AUDIO_BYTES).min(1), mime: z.string().min(1).max(100) },
  describeImage: { image: Image },
  generateImage: {
    prompt: z.string().trim().min(1).max(4000),
    size: z.enum(AI_IMAGE_SIZES).default("1024x1024"),
  },
};

const Refusal = z.object({
  ok: z.literal(false),
  code: z.string(),
  message: z.string(),
  params: z.record(z.string(), z.string()),
});

/** A failed call is an answer, not a throw, so its catalog code survives the socket of a host */
export const AiTextOutcomeSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), text: z.string(), model: z.string() }),
  Refusal,
]);

export const AiImageOutcomeSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    image: z.object({ mime: z.enum(AI_IMAGE_TYPES), data: z.base64() }),
    model: z.string(),
  }),
  Refusal,
]);
