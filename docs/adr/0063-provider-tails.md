# ADR-0063: Provider validation, media limits and search access

Date: 2026-12-04. Status: accepted. Amends ADR-0050, ADR-0057 and ADR-0058.

## Context

Provider keys lack validation, some adapters lack documented features, and hardcoded prices cannot be corrected
or dated. Image calls lack reservations; search questions see only module snippets and may expose copies of
hidden sections.

## Decision

### A key is verified or said not to be

- A key is proven when a balance answers it, or when the model list refuses a made up key (`mosaic-key-check`). Both
  are free. A refused key is still not saved on a change.
- Where neither can tell (an open list and no balance, SpeechKit among them) the connection is saved and carries "key
  not verified" until a call made with it is recorded in `ai_usage`. The hub makes no paid call to check a key.

### Voice and search of kinds

- Gemini hears and speaks through its native `generateContent`: it takes Ogg, which the compatibility layer does not
  document, and answers WAV or bare PCM, to which the hub adds a WAV header.
- Ollama speaks through `/v1/audio/speech` in WAV.
- The hub still transcodes nothing. Telegram takes no WAV as a voice message, so such an answer is sent as a file.
- AITunnel searches with its server tool in chat completions, ProxyAPI with `web_search` of the Responses endpoint for
  OpenAI, Anthropic and Google models. These two search styles belong to the core and are not part of the SDK.
- A cost named only in a header is read for recognition and pictures too, not only for speech.
- A thought signature of Gemini stays within a run. No run replays the tool calls of an earlier one: history is text.

### Prices the core writes down

- Neither Yandex AI Studio nor SpeechKit offers prices to the key of a connection, and the VseGPT list has no field that
  marks models billed by characters. These stay in the core, carry the day they were read, and the interface shows it.
- The owner can type prices of a role in dollars or roubles, per million tokens and per minute of recognition. They
  beat the list and the written prices, not a catalogue of the core or a cost the provider reports. They are dropped
  when the model of the role changes.

### Media calls

- The assistant takes a room in the day before it draws, from the same Redis reservation as the modules, and gives it
  back when the picture is saved or the drawing fails.
- A call of a module whose provider counts no tokens is written with an estimate made when the call is over: text by its
  length (Cyrillic taking twice the tokens of Latin), a recording by the length in its Ogg Opus or WAV header and by
  its size otherwise, a picture as a fixed count. The assistant's own rows are left as they came: no limit of it counts
  tokens of media.

### The search question

- A read tool of a module may declare `lookup: true`: it leaves nothing behind, no draft, no stored state and no model
  call. A question gets only such tools, of the modules the owner left open. `read` alone is not enough, because some
  reads keep a draft or close an expired record. The declaration is the claim of the package, as `read` already is for
  chats, jobs and widgets, and the tool runs with the rights of its module like anywhere else.
- Hiding a section also hides the copies whose origin is written down: files that came with a chat or were made in a
  job, files of a hidden module and the events it put on the calendar. Words retold elsewhere carry no origin, and
  tracing them would need provenance on every message, memory line and record of a module, which is a redesign.
- A file the owner attached to a chat from the library counts as a file of that chat.

## Limits that are the provider's

No balance or cost the key of a connection may read: OpenAI and Anthropic (administrator keys), Gemini, Yandex,
SpeechKit, Cloud.ru. No cost of a request: DeepSeek, VseGPT. Ollama neither hears Ogg nor speaks it, and Gemini does
not speak it.

## Consequences

Connecting or changing a key at a provider without a balance asks for its model list twice. A provider that answers a
made up key with an error of its own server reads as "not verified". The prices written into the core still age; the
date says by how much.
