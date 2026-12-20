# Writing a module

A module draft has the shape of the template: read `mosaic-module.json` and `src/backend/index.ts` of the template
first, then the files you are going to imitate. Copy the way they are built; do not invent calls of `ctx`.

## Names

- The draft name is a short word, such as `habits`. The manifest then needs `"id": "studio.habits"` and
  `"slug": "my-habits"`; tools, views and commands start with `my-habits.`.
- The schema in the database is `mod_my_habits`; SQL in migrations names tables without a schema.

## Files

`mosaic-module.json`, `faq.json`, `SKILL.md`, `locales/ru.json`, `locales/en.json`, `migrations/0001_init.sql`,
`src/backend/index.ts` and, when the module has its own screens, `src/frontend/index.tsx`. No other files, no
`package.json`, no config.

## Imports

- Backend: `@mosaic/sdk`, `zod`, `kysely` and your own files.
- Frontend: `@mosaic/sdk/frontend`, `@mosaic/ui/*`, `react`, `@tanstack/react-query`, `@phosphor-icons/react`, `zod`
  and your own files. No colours and no `fetch`: components of `@mosaic/ui` and `useModuleApi`.
- Styles: Tailwind classes only, written whole in the source (the build compiles them into the package); colours are
  the theme ones such as `bg-surface` and `text-muted-foreground`. No CSS files.
- Prefer views (UI schema) to own screens when a list, a form or a chart is enough: a screen with `view` needs no
  frontend at all and also works in Telegram.

## Rights

Ask only for what the module uses. The owner reads the list before installing; `network`, `oauth` and
`telegram.inbox` are marked as risky. An outgoing request is `ctx.http.fetch`, only to a host listed in `network`.

## Linked records

A kind of record the owner may link to anything is registered with
`ctx.links.register({ entity, title: { ru, en }, icon, resolve, search })`: `resolve({ userId, ids })` returns the
owner's records among the ids (`{ id, title, subtitle?, muted? }`, pass the ids through `uuidsOf` for a uuid column),
`search({ userId, query, limit })` finds them, an empty query meaning the newest. `entity` must be listed in
`frontend.contributes.entityLinks`. The card of a saved record shows `<RelatedRecords entity="..." id={...} />` from
`@mosaic/sdk/frontend`.

## Versions

A change of an installed module needs a higher `version`. An applied migration never changes: add
`migrations/0002_<name>.sql`.

## Order of work

1. Agree with the owner what the module keeps and does, in a few words.
2. `module_write` the files, a few at a time.
3. `module_build`; fix what it reports.
4. Tell the owner to open Settings, Modules, read the rights and install, or ask them with `module_install`:
   the question with the rights reaches their Telegram and the web, and nothing installs before their yes.
   It runs isolated.
