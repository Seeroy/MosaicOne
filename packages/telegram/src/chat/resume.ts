import type { Api } from "grammy";
import type { OwedRun } from "../ports/chat.ts";
import { withTopic } from "../topics.ts";
import { relay } from "./relay.ts";
import type { ChatScope } from "./scope.ts";

/** Goes on telling a run that the process before this one was telling or waiting for */
export function resumeRun(scope: ChatScope, api: Api, telegramId: bigint, owed: OwedRun): void {
  const chatId = Number(telegramId);
  const start = (): void =>
    scope.background(
      relay(
        scope,
        { api, chatId, telegramId, runId: owed.runId },
        { source: owed.source, queued: owed.queued, placeholder: owed.placeholder },
      ),
    );
  if (owed.topicThreadId === undefined) start();
  else withTopic({ chatId, threadId: owed.topicThreadId }, start);
}
