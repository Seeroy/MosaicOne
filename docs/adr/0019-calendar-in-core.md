# ADR-0019: Calendar is part of the platform, providers only sync

Status: accepted (2026-12-02). Supersedes the calendar part of ADR-0013.

## Context

ADR-0013 treats calendar as a provider-backed module. The platform needs its own events, adaptive views,
gestures, settings and period selection. External calendars sync into it; modules contribute entries.

## Decision

- The calendar lives in the core (`packages/calendar`, screens in `apps/web`), not in `modules/`.
- Own data: calendars (several, with colours), events with RRULE, exceptions, all-day and multi-day events, time
  zones, location, notes, `ref` links to entities, per-event reminders through the core scheduler.
- Providers are two-way sync adapters behind one interface: Google Calendar API (OAuth), Yandex Calendar over
  CalDAV, any CalDAV server, plus read-only ICS subscriptions (holidays, schedules). Each external calendar maps to a
  local calendar with a sync direction (two-way, read-only). Conflicts: last write wins, both versions in audit.
- Modules contribute layers through `ctx.calendar.registerLayer`: items for a date range, colour from the module
  tile, optional move or resize handlers that call the module's reversible tools (dragging a task changes its due
  date). Layers can be toggled per view.
- Views: day, 3 days, week, month, schedule (agenda list), year overview. "Today" is the calendar's day view for
  today with an action side panel, not a separate timeline.
- Agent tools in the core: `calendar_list`, `calendar_find_free`, `calendar_create_event` and
  `calendar_update_event` (write, draft card), `calendar_delete_event` (confirmation).
- Own events work without any provider and without AI.

## Consequences

- `today.timeline` contributions become calendar layers.
- Task sync providers from ADR-0013 are unchanged.
