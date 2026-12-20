import { type Database, SecretBox } from "@mosaic/core";
import {
  liveMiniAppUrl,
  readMiniAppSettings,
  resolveBotConnection,
  type TelegramMode,
} from "@mosaic/instance";
import { createTelegramSender, downloadTelegramFile, type TelegramSender } from "@mosaic/telegram";

export interface TelegramOutboxOptions {
  token: string | undefined;
  mode: TelegramMode | undefined;
  apiRoot: string | undefined;
  /** opens the token the owner stored */
  secretsKey: string;
  /** the public address of the hub, for the buttons that open a screen */
  publicUrl: string | undefined;
}

/** read on every pass, so changes in the interface apply without a restart (ADR-0028) */
export class TelegramOutbox {
  private readonly box: SecretBox;
  private current: { token: string; sender: TelegramSender } | null = null;

  constructor(
    private readonly prisma: Database,
    private readonly options: TelegramOutboxOptions,
  ) {
    this.box = new SecretBox(options.secretsKey);
  }

  /** A file the owner sent to the bot, fetched again by its id; it is passed on and not kept */
  async download(fileId: string): Promise<Uint8Array> {
    const { token } = await resolveBotConnection(this.prisma, this.box, {
      token: this.options.token,
      mode: this.options.mode,
    });
    if (token === undefined) throw new Error("the bot has no token");
    return downloadTelegramFile({ token, apiRoot: this.options.apiRoot }, fileId);
  }

  async sender(): Promise<TelegramSender | null> {
    const { token, mode } = await resolveBotConnection(this.prisma, this.box, {
      token: this.options.token,
      mode: this.options.mode,
    });
    if (token === undefined || mode === "off") return null;
    if (this.current?.token !== token) {
      const sender = createTelegramSender({
        token,
        apiRoot: this.options.apiRoot,
        links: {
          webUrl: this.options.publicUrl,
          miniApp: async () =>
            liveMiniAppUrl(await readMiniAppSettings(this.prisma), this.options.publicUrl ?? ""),
        },
      });
      this.current = { token, sender };
    }
    return this.current.sender;
  }
}
