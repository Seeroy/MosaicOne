import { Api, GrammyError } from "grammy";

// the token never leaves this file in any message

export interface BotIdentity {
  id: number;
  username: string;
  name: string;
  /** the bot has a main Mini App, so a `startapp` link opens it */
  mainMiniApp: boolean;
}

export interface WebhookState {
  url: string;
  pendingUpdates: number;
  lastErrorAt: Date | null;
  lastError: string | null;
}

export type ProbeResult<T> =
  | { ok: true; value: T }
  /** `rejected`: Telegram knows no such token; `unreachable`: it could not be asked */
  | { ok: false; reason: "rejected" | "unreachable"; detail: string };

/** `rejected`: Telegram knows no such token; `unreachable`: anything else that kept the call from working */
export function classifyTelegramError(error: unknown): "rejected" | "unreachable" {
  // 401 and 404 are what the Bot API says about a token it does not know
  return error instanceof GrammyError && (error.error_code === 401 || error.error_code === 404)
    ? "rejected"
    : "unreachable";
}

/** `unusable`: there is a photo but it cannot be taken (too big, not served), so what the hub has stays */
export type ProfilePhoto =
  | { kind: "none" }
  | { kind: "unusable" }
  | { kind: "photo"; bytes: Uint8Array };

// a profile photo in its smallest size is a few kilobytes, anything bigger is not one
const MAX_PHOTO_BYTES = 262_144;

/** reads a body but gives up past the limit, so a wrong answer cannot fill the memory */
async function readLimited(response: Response, limit: number): Promise<Uint8Array | null> {
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return bytes;
}

export interface BotProbe {
  identity(): Promise<ProbeResult<BotIdentity>>;
  webhook(): Promise<ProbeResult<WebhookState>>;
  /** the newest profile photo of the bot in its small size, null when it has none */
  avatar(botId: number): Promise<ProbeResult<Uint8Array | null>>;
  /** the smallest current profile photo of a person; `none` when there is none or privacy hides it */
  profilePhoto(userId: number): Promise<ProbeResult<ProfilePhoto>>;
  removeWebhook(): Promise<ProbeResult<true>>;
  /** the button next to the message field in the chat of the owner */
  setMenuButton(
    chatId: number,
    button: { kind: "app"; text: string; url: string } | { kind: "commands" },
  ): Promise<ProbeResult<true>>;
}

const TIMEOUT_SECONDS = 10;

export function createBotProbe(options: { token: string; apiRoot?: string | undefined }): BotProbe {
  const apiRoot = (options.apiRoot ?? "https://api.telegram.org").replace(/\/$/, "");
  const api = new Api(options.token, { apiRoot, timeoutSeconds: TIMEOUT_SECONDS });

  const clean = (text: string): string => text.replaceAll(options.token, "***");

  async function ask<T>(call: () => Promise<T>): Promise<ProbeResult<T>> {
    try {
      return { ok: true, value: await call() };
    } catch (error: unknown) {
      return {
        ok: false,
        reason: classifyTelegramError(error),
        detail: clean(error instanceof Error ? error.message : String(error)),
      };
    }
  }

  return {
    identity: () =>
      ask(async () => {
        const me = await api.getMe();
        return {
          id: me.id,
          username: me.username ?? "",
          name: me.first_name,
          mainMiniApp: me.has_main_web_app ?? false,
        };
      }),
    webhook: () =>
      ask(async () => {
        const info = await api.getWebhookInfo();
        return {
          url: info.url ?? "",
          pendingUpdates: info.pending_update_count,
          lastErrorAt: info.last_error_date ? new Date(info.last_error_date * 1000) : null,
          lastError: info.last_error_message ? clean(info.last_error_message) : null,
        };
      }),
    avatar: (botId) =>
      ask(async () => {
        const photos = await api.getUserProfilePhotos(botId, { limit: 1 });
        const small = photos.photos[0]?.[0];
        if (!small) return null;
        const file = await api.getFile(small.file_id);
        if (file.file_path === undefined) return null;
        const response = await fetch(`${apiRoot}/file/bot${options.token}/${file.file_path}`, {
          signal: AbortSignal.timeout(TIMEOUT_SECONDS * 1000),
        });
        return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
      }),
    profilePhoto: (userId) =>
      ask(async (): Promise<ProfilePhoto> => {
        const photos = await api.getUserProfilePhotos(userId, { limit: 1 });
        const small = photos.photos[0]?.[0];
        if (!small) return { kind: "none" };
        const file = await api.getFile(small.file_id);
        if (file.file_path === undefined || (file.file_size ?? 0) > MAX_PHOTO_BYTES)
          return { kind: "unusable" };
        // the file address holds the token: it is fetched here and never leaves this file
        const response = await fetch(`${apiRoot}/file/bot${options.token}/${file.file_path}`, {
          signal: AbortSignal.timeout(TIMEOUT_SECONDS * 1000),
          redirect: "error",
        });
        if (!response.ok) return { kind: "unusable" };
        const bytes = await readLimited(response, MAX_PHOTO_BYTES);
        return bytes ? { kind: "photo", bytes } : { kind: "unusable" };
      }),
    removeWebhook: () => ask(async () => api.deleteWebhook()),
    setMenuButton: (chatId, button) =>
      ask(async () =>
        api.setChatMenuButton({
          chat_id: chatId,
          menu_button:
            button.kind === "app"
              ? { type: "web_app", text: button.text, web_app: { url: button.url } }
              : { type: "commands" },
        }),
      ),
  };
}
