# ADR-0058: Popular providers live in the core, and Ollama may be allowed a private address

Status: accepted (2026-12-04). Amends ADR-0022, which kept every further provider in a module, and ADR-0005.

## Context

Polza.ai, AITunnel, ProxyAPI, Cloud.ru Foundation Models, Yandex AI Studio, VseGPT, Ollama and Google Gemini
should work out of the box alongside ADR-0059 providers. They need additional hooks for response-header costs,
speech prices and formats, folder IDs and local endpoints.

## Decision

### Which providers are in the core

- A provider is in the core when it is widely used by the people the hub is made for (paid in roubles from Russia, a
  major vendor, or models run at home), or when it needs a hook packages do not have. It is a choice of convenience,
  not an endorsement, and the dialog says so. Anything else connects through the OpenAI-compatible or
  Anthropic-compatible kind, or comes as a provider module (ADR-0022 stays in force for modules).
- The kind says in which currency a bare `cost` of a response is. `cost_rub` and `cost_usd` name their own; when
  `cost_rub` is present a bare `cost` beside it is not read. The generic compatible kind reads a bare `cost` as dollars.
- A model list may publish prices. They are kept with the detected model, in the currency of the provider, and stand
  below the price catalog of a kind and below what the owner typed (in dollars). A model with no published price has an
  unknown cost, never a zero one. Local Ollama models cost nothing.
- A kind may ask for string parameters beside the key (the folder id of Yandex); they are not secrets, are checked
  against a pattern and are editable.
- What an OpenAI-compatible provider attaches to a tool call (`extra_content`, the thought signature of Gemini) travels
  as the provider state of the turn (ADR-0059): back to the same connection and model alone, never shown.
- Google does not list Russia as a supported country for Gemini. The hint of the kind says it; the hub offers no way
  around it.
- Where a provider cannot take or make a format of audio, the hub says so with a catalog error before sending
  anything. It does not transcode.

### A private address for Ollama

Ollama listens on the machine of the owner or in their network, which the SSRF guard refuses. Switching the guard off
for the whole process (`ALLOW_PRIVATE_AI_ENDPOINTS`) would open it to every connection, so one connection gets a
permission of its own:

- only the `ollama` kind of the core can have it; a module cannot declare the trait;
- it is given in the provider dialog, through endpoints that take a browser session and no API token, and is audited;
- what is stored is the address it was given for, not a flag. It holds only while the address of the connection is that
  one, so a new address needs it again;
- it covers loopback, the RFC 1918 ranges, carrier-grade NAT and unique local IPv6. Link-local addresses, the metadata
  services of clouds (including their unique local ones), unspecified and multicast addresses stay refused;
- the name is resolved at every request and every answer must be in those ranges. Over http the connection goes to the
  checked address, so rebinding cannot swap it. A name that answers publicly falls back to the usual guard; a mix is
  refused;
- redirects are refused, and other origins go through the usual guard.

### Threat model

The permission lets the hub send requests, with model lists and chat bodies, to one origin inside the network of the
owner. Who could abuse it, and what stops them:

- **The agent, a module or an API token** cannot grant or move it: there is no tool for providers, module hooks do not
  reach the connection, and the endpoints are session-only.
- **A hostile DNS name** can only lead to addresses of the ranges above, never to a metadata service.
- **A hostile or compromised local service** cannot redirect the hub elsewhere, and receives no key of another address:
  a moved connection never carries its stored key along.
- **A stolen browser session** can reach one chosen origin in the network and read what a `/models` or chat answer
  shows. This is accepted: such a session already controls the whole hub. The audit log keeps the change.

In Docker, Ollama on the host is `http://host.docker.internal:11434/v1`; the compose file names the host gateway for
`api` and `worker`. Ollama must listen beyond loopback for a container to reach it (`OLLAMA_HOST`), which is the
choice of the owner.

## Consequences

- Eight more adapters in `packages/ai` follow the changes of eight services; their model lists and balances are tested
  against copies of the published shapes, not against live keys.
- A price table of VseGPT models billed by characters and the price table of Yandex are snapshots and age.
- The disclaimer and the grouped picker keep a long list readable.

## Alternatives considered

- **Provider packages for all of them.** Keeps the core small, but the first connection would start with an
  installation, and several need hooks packages do not have.
- **One switch for private addresses on any kind.** More flexible, and a much wider hole for the sake of a rare case.
- **Allowing private addresses by a list in the environment.** Safe, but out of reach for an owner who only uses the
  interface.
