import { Api } from "grammy";

interface BotFiles {
  token: string;
  apiRoot?: string | undefined;
}

/** The Bot API serves files under /file/bot<token>/, which grammY does not wrap */
export function downloadByPath(bot: BotFiles): (filePath: string) => Promise<Uint8Array> {
  const root = `${(bot.apiRoot ?? "https://api.telegram.org").replace(/\/$/, "")}/file/bot${bot.token}`;
  return async (filePath) => {
    // a network error names the address, and the address holds the token
    const response = await fetch(`${root}/${filePath}`, {
      signal: AbortSignal.timeout(60_000),
    }).catch((error: unknown) => {
      throw new Error(
        `file download failed: ${(error instanceof Error ? error.message : String(error)).replaceAll(bot.token, "***")}`,
      );
    });
    if (!response.ok) throw new Error(`file download answered ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
  };
}

/** A file the bot was sent, asked for again by its id */
export async function downloadTelegramFile(bot: BotFiles, fileId: string): Promise<Uint8Array> {
  const api = new Api(bot.token, bot.apiRoot ? { apiRoot: bot.apiRoot } : {});
  const file = await api.getFile(fileId);
  if (file.file_path === undefined) throw new Error("Telegram gave no path for the file");
  return downloadByPath(bot)(file.file_path);
}
