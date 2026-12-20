import { createHmac } from "node:crypto";
import type { TelegramMode } from "@mosaic/instance";

export interface TelegramOptions {
  /** the token and the mode of the environment; what the owner sets in the interface wins */
  token: string | undefined;
  mode: TelegramMode;
  publicUrl: string;
  /** derives the webhook secret and opens the sealed token */
  secret: string;
  apiRoot: string | undefined;
  /** how often messages with buttons that wait to be sent are looked for */
  sweepMs: number;
  /** how often a reply that is being written is edited; the pace of Telegram without it */
  editIntervalMs: number | undefined;
  /** outgoing checks of an address the owner typed are SSRF-guarded like AI endpoints */
  guard: { allowPrivate: boolean; allowHttp: boolean };
}

export const TELEGRAM_OPTIONS = Symbol("TELEGRAM_OPTIONS");

export const webhookSecret = (secret: string): string =>
  createHmac("sha256", secret).update("telegram-webhook").digest("base64url");

export const webhookUrl = (publicUrl: string): string =>
  `${new URL(publicUrl).origin}/api/telegram/webhook`;
