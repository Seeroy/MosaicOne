import type { ModelOption } from "./model-traits.ts";

// Model capabilities guessed from its name; the owner can switch them by hand
const VISION_PATTERN =
  /(gpt-4o|gpt-4\.1|gpt-[5-9]|chatgpt-4o|\bo[134]\b|o[34]-|vision|[-_]vl\b|vl-|omni|claude|gemini|pixtral|llava|qwen.*vl|deepseek-v4|glm-4\.?\d*v|grok-(2-)?vision|grok-4|llama-?4|gemma-?3|mistral-(medium|small)-3)/i;
const STT_PATTERN = /(whisper|transcribe|speech-to-text|stt)/i;
const NON_CHAT_PATTERN =
  /(embedding|tts|dall-e|image-|moderation|whisper|transcribe|audio|realtime|search)/i;

const guessVision = (model: string): boolean => VISION_PATTERN.test(model);
const isSttModel = (model: string): boolean => STT_PATTERN.test(model);
export const isChatModel = (model: string): boolean => !NON_CHAT_PATTERN.test(model);

export const guessModel = (id: string): ModelOption => ({
  id,
  vision: guessVision(id),
  search: false,
  pdf: false,
  audio: false,
  stt: isSttModel(id),
  tools: null,
});
