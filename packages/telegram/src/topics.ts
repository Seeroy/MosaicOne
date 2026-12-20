import { AsyncLocalStorage } from "node:async_hooks";
import type { Locale } from "@mosaic/i18n";
import type { Context, MiddlewareFn, Transformer } from "grammy";
import { botTexts, format } from "./texts.ts";

/** A topic of the private chat with the bot */
export interface Topic {
  chatId: number;
  threadId: number;
}

const current = new AsyncLocalStorage<Topic>();

/** Runs work that no update started, such as an answer picked up after a restart, as part of a topic */
export const withTopic = <T>(topic: Topic, work: () => T): T => current.run(topic, work);

/** The topic the update being handled was written in, null outside one */
export const currentTopic = (): Topic | null => current.getStore() ?? null;

/** Everything an update of a topic starts, the streamed answer included, knows its topic */
export const inTopic: MiddlewareFn<Context> = (ctx, next) => {
  const message = ctx.msg;
  const threadId = message?.is_topic_message ? message.message_thread_id : undefined;
  if (ctx.chat?.type !== "private" || threadId === undefined) return next();
  return current.run({ chatId: ctx.chat.id, threadId }, next);
};

/** Sends into the topic of the update what names no topic itself, so an answer does not land outside it */
export const sendIntoTopic: Transformer = (previous, method, payload, signal) => {
  const topic = current.getStore();
  const aimed =
    topic !== undefined &&
    method.startsWith("send") &&
    "chat_id" in payload &&
    payload.chat_id === topic.chatId &&
    !("message_thread_id" in payload && payload.message_thread_id !== undefined);
  return previous(
    method,
    aimed ? { ...payload, message_thread_id: topic.threadId } : payload,
    signal,
  );
};

/** The first message of a new topic of a project, which also makes the topic show up */
export const projectTopicGreeting = (locale: Locale, title: string): string =>
  format(botTexts(locale).topic.opened, { title });
