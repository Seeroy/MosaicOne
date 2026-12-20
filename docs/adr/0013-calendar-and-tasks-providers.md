# ADR-0013: Calendar and tasks as modules with providers (Google, Yandex, CalDAV)

Status: accepted (2026-12-02), calendar part superseded by ADR-0019 (calendar in the core)

## Context

Google and Yandex integrations share the same calendar and task concepts. Separate modules would duplicate logic
and fragment Today and the morning brief.

## Decision

- `calendar` is one module with providers: Google Calendar API (OAuth), Yandex Calendar over CalDAV (app password),
  any CalDAV server.
- `tasks` keeps its own data as the source of truth and gets sync providers: Google Tasks API and Yandex Calendar
  to-dos over CalDAV VTODO if Yandex exposes them, generic CalDAV VTODO.
- Providers are adapters inside the module behind one interface (`listEvents`, `createEvent`, `listTodos`, ...);
  credentials live in the core `secret` table, sync runs as a module automation with a run log.
- Yandex outside calendar: Yandex ID as a web sign-in method, YandexGPT as an AI provider adapter, SpeechKit for
  the `voice` and `tts` roles, an Alice skill as a channel.

## Consequences

- Adding Apple or Nextcloud calendars is a CalDAV account, not a new module.
- Two-way task sync needs a conflict policy; last write wins and conflicts are audited.
