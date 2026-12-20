import type { AiRole } from "@mosaic/api-client";

export const AI_ROLE_KEYS: ReadonlyArray<AiRole["role"]> = [
  "chat",
  "fast",
  "search",
  "vision",
  "voice",
  "image",
  "tts",
];
