import { type Database, readUserSetting, writeUserSetting } from "@mosaic/core";
import { z } from "zod";

/** never; only when asked in words; also for the owner's voice messages; for every answer (spec 6.8) */
export const VOICE_REPLY_MODES = ["never", "command", "voice", "always"] as const;

export const VoiceRepliesSchema = z.object({
  mode: z.enum(VOICE_REPLY_MODES),
  /** the voice name as the provider of the `tts` role knows it */
  voice: z.string().trim().min(1).max(60),
  speed: z.number().min(0.5).max(2),
});

export type VoiceReplies = z.output<typeof VoiceRepliesSchema>;

const DEFAULTS: VoiceReplies = { mode: "never", voice: "alloy", speed: 1 };

const KEY = "voice_replies";

export const readVoiceReplies = (prisma: Database, userId: string): Promise<VoiceReplies> =>
  readUserSetting(prisma, userId, KEY, VoiceRepliesSchema, DEFAULTS);

export async function writeVoiceReplies(
  prisma: Database,
  userId: string,
  settings: VoiceReplies,
): Promise<VoiceReplies> {
  await writeUserSetting(prisma, userId, KEY, settings);
  return settings;
}
