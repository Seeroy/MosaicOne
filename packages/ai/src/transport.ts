import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import type { ChatRequest, RoleClient } from "./gateway.ts";
import type { StreamedMessage, StreamListener } from "./stream.ts";

/** failures are thrown the way toAiError reads them */
export type ChatTransport = (
  role: RoleClient,
  request: ChatRequest,
  signal: AbortSignal,
  listener: StreamListener,
) => Promise<StreamedMessage>;

/** such as signed thinking, lives for one run and is never sent to another connection */
export interface ProviderState {
  providerId: string;
  data: unknown;
}

export type StatefulMessage = ChatCompletionMessageParam & { provider_state?: ProviderState };
