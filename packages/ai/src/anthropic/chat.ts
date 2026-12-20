import type { ProviderOptions } from "../model-traits.ts";
import type { ChatTransport } from "../transport.ts";
import { type MessagesAuth, messagesClient } from "./client.ts";
import { asProviderError } from "./errors.ts";
import { modelInfo } from "./models.ts";
import { messagesBody } from "./request.ts";
import { failureOf, readAnswer, streamedMessage, usageOf } from "./response.ts";
import { thinkingParams } from "./thinking.ts";

// the API requires a ceiling; beyond this an answer would outlast the request timeout of the hub anyway
const MAX_TOKENS = 64_000;
// what a model of an endpoint that names no limit can be expected to take
const UNKNOWN_MAX_TOKENS = 8192;

/** Chat over the Anthropic Messages API */
export const messagesChat =
  (authOf: (options: ProviderOptions) => MessagesAuth): ChatTransport =>
  async (role, request, signal, listener) => {
    const { connection, model, providerId } = role;
    const retries = request.retriedByCaller ? 0 : 1;
    const client = messagesClient(connection, authOf(connection.options), retries);
    try {
      const info = await modelInfo(client, model, signal);
      const maxTokens = Math.min(info?.max_tokens ?? UNKNOWN_MAX_TOKENS, MAX_TOKENS);
      const stream = await client.messages.create(
        {
          model,
          max_tokens: maxTokens,
          ...messagesBody(request, providerId),
          ...thinkingParams(role.thinking, info, maxTokens),
          stream: true,
        },
        { signal },
      );
      const answer = await readAnswer(stream, listener);
      // the SDK ends an aborted stream quietly
      signal.throwIfAborted();
      const failure = failureOf(answer);
      if (!failure) return streamedMessage(answer, providerId);
      const usage = usageOf(answer.usage);
      if (usage) await request.meter?.add(role, usage);
      throw failure;
    } catch (error: unknown) {
      signal.throwIfAborted();
      throw asProviderError(error);
    }
  };
