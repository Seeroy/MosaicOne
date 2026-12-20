# ADR-0059: Anthropic and Anthropic-compatible providers speak the Messages API

Status: accepted (2026-12-04). Amends ADR-0005, which left an Anthropic adapter until a chosen model needed it.

## Context

Native Anthropic and compatible gateways need thinking blocks, prompt caching and cache usage. Their
OpenAI-compatible endpoints lose these features, while the core uses OpenAI chat completion shapes.

## Decision

- Two core kinds, `anthropic` and `anthropic-compatible`, built on the official `@anthropic-ai/sdk`. The hub injects
  its guarded fetch and switches off the logging and tracing of the SDK. Where the caller repeats a request itself
  (ADR-0054), the SDK does not.
- An adapter may bring its own **chat transport** (`ProviderAdapter.chat`). It takes the same request and returns the
  same streamed message as the OpenAI path; limits of the provider, spare models, error codes and metering stay in the
  gateway. The OpenAI shapes remain the language of the hub, the transport translates at the edge.
- A transport may keep **provider state** with a turn: `{ providerId, data }`. The loop lays it beside the assistant
  turn for the length of a run, only the connection named in it reads `data`, and the OpenAI path strips it. Here it
  holds the content blocks as received, so that thinking blocks and their signatures go back unchanged. History
  between runs is text, so nothing is stored.
- Errors of the SDK are converted into those of the OpenAI SDK at the edge, so one mapping to catalog codes and one
  retry rule serve all providers. Two codes are new: `AI_CONTEXT_TOO_LONG` and `AI_PROVIDER_REFUSED`.
- When the step limit closes the tools, a transport still declares them (`closedTools`) and forbids calling them,
  because the history refers to them.
- Thinking levels are translated per model from what `GET /v1/models/{id}` says: adaptive thinking with an effort, a
  token budget for older models, the weakest setting a model allows for `off`.
- Requests that offer tools mark the first instruction block and the last message for the five minute prompt cache.
  Cache writes and reads are counted within the prompt and priced apart.
- Prices of `anthropic` are a catalogue taken from the official price page, matched by exact model id or its dated
  snapshot. Compatible endpoints have no catalogue.
- Compatible endpoints get the key as `x-api-key` (or `Authorization: Bearer`, an option of the connection) and the
  `anthropic-version` they copied, `2023-06-01`.
- The kinds declare the roles they cannot serve (`voice`, `tts`, `image`); the interface does not offer them and the
  API refuses the assignment.
- The server-side model fallbacks of Anthropic are not used: the spare chain of the role already does that, and the
  hub knows which model it pays for.

## Rejected

- **The OpenAI-compatible layer of Anthropic.** No thinking blocks and no cache control or cache usage.
- **Rewriting the hub to a neutral message format.** A large change for the sake of one more wire format.

## Consequences

A refused or overflowed call that produced nothing is an error, and the transport records the usage the API reported
for it through the meter the request carries. A provider web search is
not available through these kinds; the web layer of the hub works as with any model. The system prompt holds the
current time, so the cache of the instructions is reused within a run and rarely between turns.
