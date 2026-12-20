# ADR-0005: AI layer built on provider adapters

Status: accepted (2026-12-02); amended by [ADR-0022](0022-ai-providers-from-modules.md): modules may add providers

## Context

OpenAI, DeepSeek, OpenRouter, GPTunnel and compatible endpoints accept the `openai` SDK. They differ in URLs,
authentication, model capabilities, balance, prices, reasoning, web search and billing units (credits, RUB or
USD).

## Decision

`packages/ai` is a layer of per-provider adapters over the `openai` SDK: `ProviderAdapter`, registry, `guessModel`,
`UsageMeter`, `endpoint-guard` and `guardedFetch`. Model roles are `chat`, `fast`, `vision`, `voice`, `embed`.
Outside adapters no code checks the provider kind. Native Anthropic support is described in ADR-0059. YandexGPT (Foundation Models, OpenAI-compatible API) is added as an adapter, and SpeechKit serves
the `voice` and `tts` roles (ADR-0013).

Cost comes from the provider when it reports one (GPTunnel, OpenRouter), otherwise from the adapter price
catalogue, otherwise from a manual price; unknown cost is stored as unknown, never as zero. USD and RUB are stored
next to the provider unit using the exchange rate at request time.

Model capabilities (`vision`, `pdf`, `audio`, `tools`, `reasoning`, `search`) come from provider data (OpenRouter
`/models`, the model list of a provider module) or are guessed and editable. When the chat model lacks vision, the
`vision` role describes images and the chat model receives the description; PDFs and office documents are converted
to text on our side. An `image` role generates pictures through providers that support it.

## Consequences

- Russian providers and correct billing work from day one.
- Tool-call streaming is our code, not a library's.

## Alternatives considered

- **Vercel AI SDK 7.** Native Anthropic and local models, but providers with their own billing units and capability
  lists would need custom code anyway.

## Runtime details

In `packages/ai`: `ProviderAdapter` with kinds `openai`, `deepseek` (catalogue with peak hours and Chinese holidays,
which need a yearly update), `openrouter`, `gptunnel`, `custom`; `guardedFetch` and the endpoint check (an
`EndpointGuard` built from explicit options instead of env); stream assembly; `UsageMeter` writing through a sink;
cost in provider unit, USD and RUB at the rate of the request. Errors from providers become catalog codes
(`AI_PROVIDER_QUOTA`, `AI_PROVIDER_AUTH`, ...) with a redacted detail.

- **Capabilities have two layers.** `detected` (provider data, else a guess by name, refreshed on every save) and
  `overrides` (what the owner switched by hand). A set override always wins, an unset one follows detection, so a
  model we failed to recognise can be told "it does see images" and a refresh never undoes that. The API takes
  `null` to clear one switch.
- **Roles** are `chat`, `fast`, `vision`, `voice` (stored in `ai_assignment`); provider keys are sealed with
  `SecretBox` and opened only for the duration of a run.
