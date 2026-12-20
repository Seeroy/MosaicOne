# AI settings

Providers: OpenAI, Anthropic, Google Gemini, DeepSeek, OpenRouter; in Russia Polza.ai, AITunnel, ProxyAPI, VseGPT,
GPTunnel, Cloud.ru Foundation Models, Yandex AI Studio (needs a folder id) and Yandex SpeechKit (voice only:
recognition and answers aloud); local models in Ollama; any OpenAI-compatible or Anthropic-compatible address; and
those modules add. The list is a convenience, not advertising. Model roles: chat, fast, search, vision, voice, image,
voice-over (tts). Each role may have spare models. Keys are stored encrypted and never shown again. There are no tools
for this: the owner connects services in Settings → AI → Providers, picks models in Settings → AI → Models (a change is
saved at once), and in Settings → AI → Behaviour decides what is asked before writing, when a plan waits for a yes, when
the main conversation starts anew, voice answers and what the hub asks by itself.

Google does not list Russia as a country Gemini supports. Ollama needs no key; a local or private address works only
after the owner ticks "Allow a local address" in its dialog, and has to be ticked again when the address changes. From
Docker, Ollama on the same machine is http://host.docker.internal:11434/v1.

## Accounts other than the administrator

They may be offered shared models: connections of the administrator, only the named models, under a monthly cap in
roubles shown in Settings → AI → Providers. Own connections only with the right for it. A spent cap fails with
AI_SHARED_LIMIT_SPENT until the next calendar month or a higher cap.

## When a provider fails

The spare models of the role are asked first. If all of them fail for a passing reason (no answer, timeout, overload,
rate limit, a server error), an answer, a job or a background task sends that request again after 5 seconds, up to three
times; the chat shows a countdown and Stop ends it. Calls already made are not repeated. A wrong key, no money left, a
spending limit or a rejected request fail at once. After the last retry the error is shown with a manual Retry.

## Voice

Speech is recognised by the voice role: an OpenAI-compatible transcription, a model that takes audio, or Yandex
SpeechKit. Ollama takes WAV only and Google Gemini does not recognise Ogg this way, so neither reads Telegram voice
messages, and neither speaks answers; Yandex AI Studio speaks and listens only through the SpeechKit kind. SpeechKit
takes Ogg Opus with one channel, up to 30 seconds and 1 MB: short Telegram voice messages fit, a browser recording in
webm does not. A chat model with the audio capability also hears a Telegram voice message itself when its provider
takes the format (OpenRouter takes Telegram's ogg). Recordings are never stored. A voice message nothing can hear is
kept as a note and transcribed later by itself (first after 11 minutes, then hourly for seven days), with a
notification.

## Asking the search

The button "Ask" in the command palette (Cmd+K or Ctrl+K) sends the question to a small agent that only reads: it
searches the hub and answers with a couple of lines and links to what it found. It runs on the role search, by default
the model of the role fast. Settings → AI → Behaviour also holds the
switches of the sections this model may see. Its cost is listed
under questions to the search in Spending. There is no tool for it.

## Without AI

With AI switched off or not set up, screens, forms, reminders, commands and the morning brief keep working; jobs are
skipped.
