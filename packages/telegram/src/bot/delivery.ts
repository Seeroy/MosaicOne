import type { Locale } from "@mosaic/i18n";
import type { Api } from "grammy";
import { sendArtifact } from "../artifacts.ts";
import { sendAsk } from "../asks.ts";
import { sendCards } from "../chat/group-cards.ts";
import { sendDrafts } from "../draft-groups.ts";
import { type BotLinks, resolveLinks } from "../links.ts";
import type { ShownView } from "../ports/chat-events.ts";
import type { ChatPort } from "../ports/chat.ts";
import type { InteractiveDelivery } from "../ports/notifications.ts";
import { sendNotification } from "../sender.ts";
import { botTexts } from "../texts.ts";
import { presentView, redrawWidgets, type ViewDeps } from "../views.ts";
import type { BotOptions } from "./options.ts";

export interface DeliveryContext {
  api: Api;
  options: BotOptions;
  localeOf(telegramId: bigint): Promise<Locale>;
}

export const linksOf = (options: BotOptions): BotLinks => ({
  webUrl: options.webUrl,
  miniApp: options.miniApp,
});

const viewDeps = ({ api, options }: DeliveryContext, chat: ChatPort, locale: Locale): ViewDeps => ({
  api,
  chat,
  texts: botTexts(locale),
  links: linksOf(options),
  log: options.log ?? ((): void => undefined),
});

export async function deliverNotification(
  context: DeliveryContext,
  telegramId: bigint,
  delivery: InteractiveDelivery,
): Promise<number | null> {
  const { api, options, localeOf } = context;
  const locale = await localeOf(telegramId);
  const chatId = Number(telegramId);
  const links = linksOf(options);
  switch (delivery.kind) {
    case "drafts":
      return sendDrafts(api, chatId, delivery.cards, locale, links, options.drafts);
    case "artifact": {
      if (!options.chat) return null;
      const artifact = await options.chat.artifact(telegramId, delivery.artifactId);
      return sendArtifact({ api, chatId, locale, links }, artifact, delivery.caption);
    }
    case "ask": {
      const resolved = await resolveLinks(links);
      const messageId = await sendAsk(api, chatId, delivery.ask, locale, resolved);
      await options.asks?.sent(telegramId, delivery.ask.id, messageId, null);
      return messageId;
    }
    case "result": {
      const head = await sendNotification(api, telegramId, { ...delivery.message, locale });
      const chat = options.chat;
      if (!chat) return head;
      const deps = viewDeps(context, chat, locale);
      for (const view of delivery.views) await presentView(deps, chatId, telegramId, view);
      const target = { api, chat, texts: deps.texts, webUrl: options.webUrl, log: deps.log };
      for (const artifactId of delivery.artifactIds ?? [])
        await sendArtifact(
          { api, chatId, locale, links },
          await chat.artifact(telegramId, artifactId),
        );
      await sendCards(target, chatId, telegramId, delivery.cards);
      return head;
    }
    default:
      return delivery satisfies never;
  }
}

/** Pushes fresh data into the widgets that show this view; nothing happens with widgets off */
export async function redrawView(
  context: DeliveryContext,
  telegramId: bigint,
  view: ShownView,
): Promise<void> {
  const { chat } = context.options;
  if (!chat) return;
  const locale = await context.localeOf(telegramId);
  await redrawWidgets(viewDeps(context, chat, locale), telegramId, view);
}
