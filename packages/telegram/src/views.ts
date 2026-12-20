import {
  type Action,
  type KeyboardButton,
  renderRich,
  renderWidget,
  type WidgetTheme,
} from "@mosaic/renderer";
import { type Api, GrammyError, InlineKeyboard } from "grammy";
import { type RichContent, renderBlocks } from "./blocks.ts";
import { pinButton } from "./home-pin.ts";
import { type ResolvedLinks, resolveLinks, screenButton, type BotLinks } from "./links.ts";
import type { ChatPort } from "./ports/chat.ts";
import type { ActionToken, ShownView } from "./ports/chat-events.ts";
import type { botTexts } from "./texts.ts";
import { format } from "./texts.ts";
import { ChatTransport, isNotModified } from "./transport.ts";

/** `wa:<token>` in callback_data; a widget sends the bare token with `widget_query` */
export const ACTION_CALLBACK = /^wa:([A-Za-z0-9_-]{16})$/;
export const ACTION_TOKEN = /^[A-Za-z0-9_-]{16}$/;

export interface ViewDeps {
  api: Api;
  chat: Pick<
    ChatPort,
    "widgetsEnabled" | "widgetTheme" | "keepActions" | "keepWidget" | "widgetsOf"
  >;
  texts: ReturnType<typeof botTexts>;
  /** where the buttons that lead to a screen go */
  links: BotLinks;
  log(message: string): void;
}

const randomToken = (): string =>
  Buffer.from(crypto.getRandomValues(new Uint8Array(12))).toString("base64url");

/** Hands out one token per distinct action and remembers the pairs, so they can be stored before the send */
function tokenBook(): { encode(action: Action): string; entries(): ActionToken[] } {
  const byAction = new Map<string, ActionToken>();
  return {
    encode(action) {
      const key = JSON.stringify(action);
      const known = byAction.get(key) ?? { token: randomToken(), action };
      byAction.set(key, known);
      return known.token;
    },
    entries: () => [...byAction.values()],
  };
}

/** The fallback of a widget and the only form when widgets are off: a rich message with an inline keyboard */
function richMessage(
  view: ShownView,
  links: ResolvedLinks,
  texts: ViewDeps["texts"],
): { content: RichContent; keyboard: InlineKeyboard; entries: ActionToken[] } {
  const rich = renderRich(view.node);
  const book = tokenBook();
  const keyboard = new InlineKeyboard();
  const add = (button: KeyboardButton): boolean => {
    if (button.kind === "webapp") return screenButton(keyboard, button.label, button.path, links);
    if ("navigate" in button.action)
      return screenButton(keyboard, button.label, button.action.navigate, links);
    keyboard.text(button.label, `wa:${book.encode(button.action)}`);
    return true;
  };
  for (const row of rich.keyboard) {
    // a row whose every button was refused must not leave an empty line behind
    if (row.map(add).includes(true)) keyboard.row();
  }
  if (view.pinnable) keyboard.add(pinButton(texts, view.sourceId)).row();
  const content = { blocks: renderBlocks(view.node), markdown: rich.markdown };
  return { content, keyboard, entries: book.entries() };
}

function widgetMessage(
  view: ShownView & { widget: NonNullable<ShownView["widget"]> },
  texts: ViewDeps["texts"],
  theme: WidgetTheme | undefined,
): { html: string; chatData: string; entries: ActionToken[] } {
  const book = tokenBook();
  const footer = view.node.type === "card" ? view.node.footer : undefined;
  const rendered = renderWidget(view.widget, view.node, {
    encodeAction: (action) => book.encode(action),
    more: (count) => format(texts.view.more, { n: String(count) }),
    openPath: footer?.type === "link" ? footer.to : undefined,
    theme,
  });
  return { html: rendered.html, chatData: rendered.chatData, entries: book.entries() };
}

// the only button of a widget message, which draws its own actions inside
const widgetMarkup = (view: ShownView, texts: ViewDeps["texts"]) =>
  view.pinnable ? { reply_markup: new InlineKeyboard().add(pinButton(texts, view.sourceId)) } : {};

const hasWidget = (
  view: ShownView,
): view is ShownView & { widget: NonNullable<ShownView["widget"]> } => view.widget !== null;

/** Sends a view into the chat: a widget when the owner turned widgets on, otherwise text and buttons */
export async function presentView(
  deps: ViewDeps,
  chatId: number,
  telegramId: bigint,
  view: ShownView,
): Promise<void> {
  const { api, chat } = deps;
  if (hasWidget(view) && (await chat.widgetsEnabled(telegramId))) {
    try {
      const widget = widgetMessage(view, deps.texts, await chat.widgetTheme(telegramId));
      await chat.keepActions(telegramId, view.sourceId, widget.entries);
      const sent = await api.sendWidget(chatId, widget.html, {
        chat_data: widget.chatData,
        allow_queries: true,
        ...widgetMarkup(view, deps.texts),
      });
      await chat.keepWidget(telegramId, {
        sourceId: view.sourceId,
        chatId,
        messageId: sent.message_id,
      });
      return;
    } catch (error: unknown) {
      deps.log(`widget not sent, falling back to text: ${String(error)}`);
    }
  }
  const message = richMessage(view, await resolveLinks(deps.links), deps.texts);
  await chat.keepActions(telegramId, view.sourceId, message.entries);
  await new ChatTransport(api, chatId).card(message.content, message.keyboard);
}

/** Redraws a text-and-buttons message of a view after one of its buttons changed the data */
export async function redrawMessage(
  deps: ViewDeps,
  chatId: number,
  messageId: number,
  telegramId: bigint,
  view: ShownView,
): Promise<void> {
  const message = richMessage(view, await resolveLinks(deps.links), deps.texts);
  await deps.chat.keepActions(telegramId, view.sourceId, message.entries);
  await new ChatTransport(deps.api, chatId).redraw(messageId, message.content, message.keyboard);
}

/** Pushes fresh data into every widget message that shows this view */
export async function redrawWidgets(
  deps: ViewDeps,
  telegramId: bigint,
  view: ShownView,
): Promise<void> {
  if (!hasWidget(view) || !(await deps.chat.widgetsEnabled(telegramId))) return;
  // only the data of a sent widget changes, its template and colours stay
  for (const at of await deps.chat.widgetsOf(telegramId, view.sourceId)) {
    const widget = widgetMessage(view, deps.texts, undefined);
    await deps.chat.keepActions(telegramId, view.sourceId, widget.entries);
    try {
      await deps.api.editMessageWidgetData(at.chatId, at.messageId, {
        chat_data: widget.chatData,
        ...widgetMarkup(view, deps.texts),
      });
    } catch (error: unknown) {
      // a deleted message must not stop the others from being redrawn
      if (!(error instanceof GrammyError)) throw error;
      if (!isNotModified(error)) deps.log(`widget not redrawn: ${error.description}`);
    }
  }
}
