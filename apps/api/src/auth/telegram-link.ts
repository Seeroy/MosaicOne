import type { InitDataResult, SenderProfile } from "@mosaic/telegram";

export interface BotHandle {
  username: string;
  /** the bot has a main Mini App, so a `startapp` link opens it */
  mainMiniApp: boolean;
}

/** What the sign-in needs from the bot, set by the Telegram module while the bot is on */
export interface TelegramLink {
  /** null while Telegram cannot be asked who the bot is */
  identity(): Promise<BotHandle | null>;
  verifyInitData(raw: string): InitDataResult;
  /** somebody signed in with a verified name; the profile is refreshed in the background */
  noteProfile(profile: SenderProfile): void;
}

/** how old signed initData may be; a Mini App signs in once with it and keeps the cookie */
export const MINI_APP_MAX_AGE_MS = 2 * 60 * 60 * 1000;
