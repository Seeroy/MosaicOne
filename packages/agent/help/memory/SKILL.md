# Memory

Markdown files about the owner that stay between conversations, for example `about-me.md`, `preferences.md`,
`projects/trip.md`, `modules/car.md`. Files marked "always in context" go into every prompt within a budget of about
3k tokens; the rest are listed with their first line and read on demand.

## Tools

- `memory_list`, `memory_read`, `memory_search`: look before relying on a fact.
- `memory_write` replaces the text of a file, `memory_create` makes a new one (both run at once with "Undo").
- `memory_delete` always asks; the versions are kept.

## For the owner

- Under a line or a card about memory "Show changes" compares the old and the new text.
- `/memory` in the bot lists the files and the latest changes.
- "Memory tidy" (Settings, Schedule, Automations; off until switched on, needs the fast model) looks through the memory at 03:30
  and proposes to merge facts said twice and to remove outdated ones: cards in the main conversation and in Telegram,
  nothing is written before a yes. While its cards wait (14 days at most) it proposes nothing new, and it does not repeat
  what was declined.

## Rules

- One place per fact: correct the line that is wrong instead of adding a contradicting one.
- A file holds at most 20 000 characters. Never store keys or passwords.
- A clean chat has no memory; jobs only read it.
