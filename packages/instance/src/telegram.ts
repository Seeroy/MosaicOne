import { type Database, readUserSetting, writeUserSetting } from "@mosaic/core";
import { z } from "zod";

const SettingsSchema = z.object({
  /** HTML widgets in Telegram are off until the user turns them on */
  widgets: z.boolean().default(false),
  /** tokens and price under the answers of the bot, off until the user turns them on */
  usage: z.boolean().default(false),
});

type TelegramSettings = z.output<typeof SettingsSchema>;

const KEY = "telegram";

export const readTelegramSettings = (prisma: Database, userId: string): Promise<TelegramSettings> =>
  readUserSetting(prisma, userId, KEY, SettingsSchema, { widgets: false, usage: false });

export async function writeTelegramSettings(
  prisma: Database,
  userId: string,
  settings: TelegramSettings,
): Promise<TelegramSettings> {
  await writeUserSetting(prisma, userId, KEY, settings);
  return settings;
}

/** The one question every sender of a widget asks first; when it is off the plain text and buttons are used */
export async function telegramWidgetsEnabled(prisma: Database, userId: string): Promise<boolean> {
  return (await readTelegramSettings(prisma, userId)).widgets;
}
