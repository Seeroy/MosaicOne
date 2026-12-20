import type { Database, SecretBox } from "@mosaic/core";
import type { TelegramStranger } from "@mosaic/db";
import { z } from "zod";
import { readSetting, writeSetting } from "./settings.ts";

// The bot connection and the Mini App as the owner sets them in the interface; the environment is the fallback (ADR-0028)

export const TELEGRAM_MODES = ["webhook", "polling", "off"] as const;
export type TelegramMode = (typeof TELEGRAM_MODES)[number];

/** The shape of a token from @BotFather */
export const BOT_TOKEN_PATTERN = /^\d+:[\w-]{3,}$/;

const ConnectionSchema = z.object({
  /** sealed with the instance key; null means the token of the environment is used */
  token: z.string().nullable(),
  mode: z.enum(TELEGRAM_MODES).nullable(),
});
type Connection = z.output<typeof ConnectionSchema>;

const CONNECTION_KEY = "telegram.connection";
const NOT_SET: Connection = { token: null, mode: null };

const readConnection = (prisma: Database): Promise<Connection> =>
  readSetting(prisma, CONNECTION_KEY, ConnectionSchema, NOT_SET);

export async function writeBotToken(
  prisma: Database,
  box: SecretBox,
  token: string | null,
): Promise<void> {
  const current = await readConnection(prisma);
  await writeSetting(prisma, CONNECTION_KEY, {
    ...current,
    token: token === null ? null : box.seal(token),
  });
}

export async function writeBotMode(prisma: Database, mode: TelegramMode | null): Promise<void> {
  const current = await readConnection(prisma);
  await writeSetting(prisma, CONNECTION_KEY, { ...current, mode });
}

export interface TelegramEnvironment {
  token: string | undefined;
  mode: TelegramMode | undefined;
}

export interface BotConnection {
  token: string | undefined;
  tokenSource: "settings" | "env" | "none";
  mode: TelegramMode;
  modeSource: "settings" | "env";
  /** a token is stored but the instance key cannot open it */
  unreadable: boolean;
}

/** What the bot runs with right now: what the owner set wins, the environment fills the rest */
export async function resolveBotConnection(
  prisma: Database,
  box: SecretBox,
  env: TelegramEnvironment,
): Promise<BotConnection> {
  const stored = await readConnection(prisma);
  let own: string | undefined;
  let unreadable = false;
  if (stored.token !== null) {
    try {
      own = box.open(stored.token).plain;
    } catch {
      unreadable = true;
    }
  }
  const token = own ?? env.token;
  return {
    token,
    tokenSource: own !== undefined ? "settings" : env.token !== undefined ? "env" : "none",
    mode: stored.mode ?? env.mode ?? "webhook",
    modeSource: stored.mode === null ? "env" : "settings",
    unreadable,
  };
}

const MiniAppSchema = z.object({
  /** off: the bot offers no web_app buttons and sign-in by initData is refused */
  enabled: z.boolean(),
  /** null: PUBLIC_URL + /tma */
  url: z.string().nullable(),
  /** the button next to the message field opens the Mini App; otherwise it lists the commands */
  menuButton: z.boolean(),
  menuLabel: z.string().min(1).max(40),
});
export type MiniAppSettings = z.output<typeof MiniAppSchema>;

const MINI_APP_KEY = "telegram.mini_app";
const MINI_APP_DEFAULTS: MiniAppSettings = {
  enabled: true,
  url: null,
  menuButton: true,
  menuLabel: "MosaicOne",
};

export const readMiniAppSettings = (prisma: Database): Promise<MiniAppSettings> =>
  readSetting(prisma, MINI_APP_KEY, MiniAppSchema, MINI_APP_DEFAULTS);

export async function writeMiniAppSettings(
  prisma: Database,
  change: Partial<MiniAppSettings>,
): Promise<MiniAppSettings> {
  const next = { ...(await readMiniAppSettings(prisma)), ...change };
  await writeSetting(prisma, MINI_APP_KEY, next);
  return next;
}

export const defaultMiniAppUrl = (publicUrl: string): string =>
  `${publicUrl.replace(/\/$/, "")}/tma`;

/** A custom Mini App address in its stored form; null when Telegram or the sign-in could not use it */
export function parseMiniAppUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  // the bot appends `?next=` to it, and a name or a password in the address would travel in every button
  const clean =
    url.protocol === "https:" &&
    url.username === "" &&
    url.password === "" &&
    url.search === "" &&
    url.hash === "";
  if (!clean || url.href.length > 512) return null;
  return url.href.replace(/\/$/, "");
}

/** The address a button of the bot may open, null while the Mini App is off or the address is not https */
export function liveMiniAppUrl(settings: MiniAppSettings, publicUrl: string): string | null {
  if (!settings.enabled) return null;
  const url = settings.url ?? defaultMiniAppUrl(publicUrl);
  return url.startsWith("https://") ? url : null;
}

const LastErrorSchema = z.object({
  at: z.coerce.date(),
  /** what was being done: start, webhook, polling, update, menu, delivery */
  where: z.string(),
  /** a code of the error catalog */
  code: z.string(),
  /** the text of Telegram, with the token cut out */
  detail: z.string(),
});
export type TelegramFault = z.output<typeof LastErrorSchema>;

const ERROR_KEY = "telegram.last_error";

/** Keeps the token out of anything that is stored or shown */
export const withoutBotToken = (text: string): string =>
  text.replaceAll(/\d{5,}:[\w-]{10,}/g, "***").slice(0, 500);

export async function readTelegramFault(prisma: Database): Promise<TelegramFault | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: ERROR_KEY } });
  const parsed = LastErrorSchema.safeParse(row?.value);
  return parsed.success ? parsed.data : null;
}

export async function noteTelegramFault(
  prisma: Database,
  fault: { where: string; code: string; detail: string },
  now: Date = new Date(),
): Promise<void> {
  await writeSetting(prisma, ERROR_KEY, {
    at: now.toISOString(),
    where: fault.where,
    code: fault.code,
    detail: withoutBotToken(fault.detail),
  });
}

export async function clearTelegramFault(prisma: Database): Promise<void> {
  await prisma.appSetting.deleteMany({ where: { key: ERROR_KEY } });
}

/** More people than this would only be noise, and a flood of new accounts must not grow the table without end */
const STRANGERS_KEPT = 100;

export interface TelegramStrangerSeen {
  telegramId: bigint;
  username: string | null;
  name: string;
}

export async function noteStranger(
  prisma: Database,
  stranger: TelegramStrangerSeen,
  now: Date = new Date(),
): Promise<void> {
  const { telegramId } = stranger;
  const seen = { username: stranger.username, name: stranger.name.slice(0, 120), lastSeenAt: now };
  await prisma.telegramStranger.upsert({
    where: { telegramId },
    create: { telegramId, ...seen, firstSeenAt: now },
    update: { ...seen, attempts: { increment: 1 } },
  });
  const surplus = await prisma.telegramStranger.findMany({
    orderBy: { lastSeenAt: "desc" },
    skip: STRANGERS_KEPT,
    select: { telegramId: true },
  });
  if (surplus.length > 0)
    await prisma.telegramStranger.deleteMany({
      where: { telegramId: { in: surplus.map((row) => row.telegramId) } },
    });
}

export const listStrangers = (prisma: Database): Promise<TelegramStranger[]> =>
  prisma.telegramStranger.findMany({ orderBy: { lastSeenAt: "desc" }, take: STRANGERS_KEPT });

export const clearStrangers = async (prisma: Database): Promise<number> =>
  (await prisma.telegramStranger.deleteMany({})).count;
