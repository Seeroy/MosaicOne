import { z } from "zod";

/** The roles `ctx.ai.complete` asks; each one a module uses has to be listed in `permissions.ai.roles` */
export const AI_CALL_ROLES = ["chat", "fast", "vision"] as const;
export type AiCallRole = (typeof AI_CALL_ROLES)[number];

/** Everything `permissions.ai.roles` may name: `voice` serves `transcribe`, `image` serves `generateImage` */
export const AI_PERMISSION_ROLES = [...AI_CALL_ROLES, "voice", "image"] as const;

export const AI_IMAGE_SIZES = ["1024x1024", "1536x1024", "1024x1536"] as const;
export type AiImageSize = (typeof AI_IMAGE_SIZES)[number];

export const AI_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

export interface AiCallImage {
  mime: (typeof AI_IMAGE_TYPES)[number];
  data: Uint8Array;
}

export interface AiCallRequest {
  userId: string;
  role: AiCallRole;
  /** what the model is asked, up to 100 000 characters */
  prompt: string;
  /** instructions of the module, up to 20 000 characters */
  system?: string | undefined;
  /** up to four, 4 MB each; the model of the role has to see images */
  images?: readonly AiCallImage[] | undefined;
}

export interface AiCallAnswer {
  text: string;
  /** the model that answered, which may be a spare one of the role */
  model: string;
}

export interface AiTranscribeRequest {
  userId: string;
  /** the recording, up to 20 MB; the hub keeps none of it */
  audio: Uint8Array;
  /** such as `audio/ogg` */
  mime: string;
}

export interface AiDescribeRequest {
  userId: string;
  /** up to 4 MB */
  image: AiCallImage;
}

export interface AiImageRequest {
  userId: string;
  /** what to draw, up to 4000 characters */
  prompt: string;
  /** square when not said */
  size?: AiImageSize | undefined;
}

export interface AiImageAnswer {
  /** the picture itself; `ctx.artifacts` keeps it when the module may */
  image: AiCallImage;
  model: string;
}

const Refused = z.object({
  refusal: z.object({ code: z.string().regex(/^(AI|VOICE|ATTACHMENT)_/) }),
});

/** null for any other error, a module goes on without the model */
export function aiErrorCode(error: unknown): string | null {
  const parsed = Refused.safeParse(error);
  return parsed.success ? parsed.data.refusal.code : null;
}
