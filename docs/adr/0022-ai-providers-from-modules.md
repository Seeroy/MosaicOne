# ADR-0022: AI providers are contributed by modules

Status: accepted (2026-12-02). Amends ADR-0005: providers outside the core come from modules.

## Context

ADR-0005 puts every adapter in `packages/ai`. Regional and local gateways would each require a core release.
Provider address, headers, models, balance, billing and reasoning hooks fit the ADR-0009 module system.

## Decision

- A module contributes a provider with `ctx.ai.providers.register(defineProvider({ id, label, baseUrl, ... }))`. The
  definition type lives in `@mosaic/sdk`; the core turns it into an adapter (models through the OpenAI-compatible
  `/models` unless the module lists them itself, chat through the OpenAI client).
- The provider `id` is the kind stored with a connection and must be the module slug or start with `<slug>.`; core
  kinds (`openai`, `deepseek`, `openrouter`, `gptunnel`, `custom`) cannot be replaced.
- Permission `permissions.aiProvider` is required, and the module must be **built-in or trusted**. A provider hook
  sees the owner's API key, so it never runs in an isolated host; registering from one fails and the reason lands in
  `module_package.last_error`.
- The registry of kinds is an instance per process (`ProviderRegistry`), filled by the modules that activate in
  `api` and in `worker`, and emptied when a module stops. A connection of a kind that is not registered stays in
  the database and answers `AI_PROVIDER_KIND_UNAVAILABLE`; the settings list shows it as unavailable.
- The billing unit is a string the provider names (`credits`, `RUB`), with a label for display. `ai_provider.kind`
  is free text.
- The core keeps OpenAI, DeepSeek, OpenRouter, GPTunnel and the custom endpoint; any other provider, such as
  `acme` with credits billing, is a module.
- The worker waits for the first module activation before it takes agent runs, so a provider contributed by a
  module is known when the first run starts.

## Consequences

- A new provider is a small module, no core release.
- A trusted provider module can read provider keys; promoting a module to trusted stays a deliberate owner decision.
- Two processes hold two registries; a module that is active in one and failed in the other is visible in
  `last_error`.

## Alternatives considered

- **Declarative provider manifest only.** Safe for isolated modules but cannot express billing readers or model
  list mappings without a mini-language.
- **Provider hooks over RPC to isolated hosts.** Keeps isolation but sends the API key to the host on every call.
