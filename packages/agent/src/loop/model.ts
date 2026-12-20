import { type StreamedMessage, withRetry } from "@mosaic/ai";
import type { ChatCompletionTool } from "openai/resources/chat/completions";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import type { LoopParams } from "./params.ts";

const TEXT_EVENT_EVERY_MS = 60;

export interface ModelStep {
  /** one answer of the model: only this request is repeated, never the calls that already ran */
  ask(withTools: boolean): Promise<StreamedMessage>;
  /** the text of the answer so far */
  reply(): string;
  settle(text: string): void;
}

export function modelStep(
  params: LoopParams,
  messages: ChatCompletionMessageParam[],
  defs: () => ChatCompletionTool[],
  now: () => Date,
): ModelStep {
  const { gateway, sink, runId, signal } = params;
  let reply = "";
  let lastTextEvent = 0;
  const onText = (text: string): void => {
    reply = text;
    const at = Date.now();
    // a client gets the whole text so far, at most every few tens of milliseconds
    if (at - lastTextEvent >= TEXT_EVENT_EVERY_MS) {
      lastTextEvent = at;
      void sink.publish(runId, { type: "text", text });
    }
  };

  function ask(withTools: boolean): Promise<StreamedMessage> {
    const { retry } = params;
    const before = reply;
    const request = (): Promise<StreamedMessage> =>
      gateway.complete(
        {
          messages,
          meter: params.meter,
          ...(withTools ? { tools: defs() } : { closedTools: defs() }),
          ...(retry && { retriedByCaller: true }),
        },
        signal,
        { onText, onThinking: () => void sink.publish(runId, { type: "thinking" }) },
      );
    if (!retry) return request();
    let busy: (() => void) | undefined;
    const back = (): void => {
      busy?.();
      busy = undefined;
    };
    return withRetry(request, signal, retry, {
      async waiting(wait) {
        back();
        busy = params.idle?.();
        // the half written answer of the failed attempt is taken back
        reply = before;
        lastTextEvent = 0;
        await sink.publish(runId, { type: "text", text: before });
        await sink.publish(runId, {
          type: "model.retry",
          ...wait,
          retryAt: new Date(now().getTime() + wait.waitMs).toISOString(),
        });
      },
      resumed: () => {
        back();
        return sink.publish(runId, { type: "model.resumed" });
      },
    }).finally(back);
  }

  return {
    ask,
    reply: () => reply,
    settle: (text) => {
      reply = text;
    },
  };
}
