# ADR-0010: Module data in separate PostgreSQL schemas

Status: accepted (2026-12-02)

## Context

Prisma generates the core client at build time, so installable modules cannot extend its schema. Modules need
relational tables, indexes and aggregates.

## Decision

- Each module gets a schema `mod_<slug>` and a role `mod_<slug>` with privileges on that schema only.
- Migrations are plain SQL files shipped in the package (`migrations/NNNN_name.sql`), applied in order in a
  transaction by the core, recorded with sha256 in `mod_<slug>._migrations`; applied migrations never change.
- Modules query through Kysely bound to their role; types are generated in the monorepo from the migrated schema.
- Tables follow the core database rules (`user_id NOT NULL`, uuid v7, `timestamptz`, indexes starting with
  `user_id`); `ctx.db.scoped()` adds `user_id` to queries.
- Cross-module links are `ref` values (`{ module, entity, id }`) with a core `entity_ref` registry, not foreign keys.
- The core itself stays on Prisma 7.
- Disable keeps data; uninstall asks whether to drop the schema.

## Consequences

- Two data access styles in the repository: Prisma for the core, Kysely for modules.
- Isolation of module data is enforced by Postgres, including for in-process modules, whose pool logs in as the
  role. Update 2026-12-04: migrations run on such a connection too; with `SET ROLE` on the admin connection the SQL
  of a package could reset the role and act as the core.
- No referential integrity between modules; dangling refs are cleaned on delete events.
