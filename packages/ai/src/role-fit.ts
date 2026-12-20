import type { ModelOption } from "./model-traits.ts";
import { AI_ROLES, type AiRole } from "./gateway.ts";

// the names of models that draw, speak or only serve other endpoints: a provider list says nothing of it
const IMAGE_MODEL_PATTERN =
  /(dall-?e|gpt-image|image-gen|imagen|flux|stable-diffusion|sdxl|midjourney|seedream|recraft|ideogram|kandinsky|yandex-?art|-image($|[-:]))/i;
const SPEECH_MODEL_PATTERN = /((^|[-_/])tts($|[-_:])|text-to-speech|speechkit|kokoro|orpheus)/i;
const SERVICE_MODEL_PATTERN =
  /(embed|moderation|rerank|whisper|transcribe|speech-to-text|realtime)/i;

type Fitted = Pick<ModelOption, "id" | "vision" | "audio" | "stt" | "tools" | "speaks">;

const talks = ({ id, stt, speaks }: Fitted): boolean =>
  !stt &&
  !speaks &&
  ![SERVICE_MODEL_PATTERN, SPEECH_MODEL_PATTERN, IMAGE_MODEL_PATTERN].some((pattern) =>
    pattern.test(id),
  );

const FITS = {
  chat: talks,
  fast: talks,
  // the question to the search is answered by an agent that reads through tools
  search: (model) => talks(model) && model.tools !== false,
  vision: (model) => talks(model) && model.vision,
  voice: (model) => model.stt || model.audio,
  image: ({ id }) => IMAGE_MODEL_PATTERN.test(id),
  tts: ({ id, speaks }) => speaks === true || SPEECH_MODEL_PATTERN.test(id),
} satisfies Record<AiRole, (model: Fitted) => boolean>;

/** The roles a model looks made for. A hint for the order of a picker: any model can still be given any role */
export const rolesFitting = (model: Fitted): AiRole[] =>
  AI_ROLES.filter((role) => FITS[role](model));
