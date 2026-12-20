import { InlineKeyboard } from "grammy";

export interface BotLinks {
  /** the web app; a url button needs it to be https */
  webUrl?: string | undefined;
  /** the address a web_app button opens, null while the Mini App is off or has no https address; asked every time */
  miniApp?: (() => Promise<string | null> | string | null) | undefined;
}

export interface ResolvedLinks {
  webUrl: string | undefined;
  miniApp: string | null;
}

export async function resolveLinks(links: BotLinks): Promise<ResolvedLinks> {
  return { webUrl: links.webUrl, miniApp: (await links.miniApp?.()) ?? null };
}

const httpsBase = (url: string | undefined): string | null =>
  url?.startsWith("https://") ? url.replace(/\/$/, "") : null;

/** false when neither address is one Telegram accepts, so no button is added */
export function screenButton(
  keyboard: InlineKeyboard,
  label: string,
  path: string,
  links: ResolvedLinks,
): boolean {
  if (/^https?:\/\//.test(path)) {
    keyboard.url(label, path);
    return true;
  }
  if (!path.startsWith("/")) return false;
  if (links.miniApp !== null) {
    keyboard.webApp(label, `${links.miniApp}?next=${encodeURIComponent(path)}`);
    return true;
  }
  const web = httpsBase(links.webUrl);
  if (web === null) return false;
  keyboard.url(label, `${web}${path}`);
  return true;
}

/** The button that opens the hub itself, undefined when there is no address to open */
export function hubKeyboard(label: string, links: ResolvedLinks): InlineKeyboard | undefined {
  if (links.miniApp !== null) return new InlineKeyboard().webApp(label, links.miniApp);
  const web = httpsBase(links.webUrl);
  return web === null ? undefined : new InlineKeyboard().url(label, web);
}
