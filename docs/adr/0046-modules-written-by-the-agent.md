# ADR-0046: Modules written by the agent

Date: 2026-12-04. Status: accepted.

## Context

Users want agent-built modules in v0.1. Generated code may come from untrusted web pages and files. Bun macros
execute during builds, imports can read arbitrary files, and built-ins can resolve without plugins.

## Decision

- The agent drafts and builds; it has no tool that installs. Tools `module_guide`, `module_read`, `module_write`,
  `module_build` exist only in chats with the owner, never in job runs.
- A draft is a folder under `MODULES_DATA_DIR/studio/<user>/<name>`. Only the files of a module can be written: no
  `package.json`, `tsconfig.json` or `bunfig.toml`.
- The build is confined (`packModule` with `confinement`): sources lie under a `node_modules` folder, where Bun refuses
  macros; every source is scanned for imports against a short list (`@mosaic/sdk`, `zod`, `kysely`; in screens also
  `@mosaic/ui`, React, TanStack Query, Phosphor); relative imports may not leave the module.
- Such modules are `studio.<name>` with slug `my-<name>`, so they cannot replace another module. The installer also
  refuses any package that takes the slug of another one.
- The owner installs in Settings, Modules: a card with the rights, what the new version asks for anew, the sources and
  a warning. The request names the sha256 of the reviewed build; it needs a browser session and, when the second
  factor is on, a code. The package always becomes isolated, even over a version the owner had promoted.
- Modules may bring their own React screens (the owner's choice). They run in the owner's session (ADR-0011), and the
  card says so.

## Consequences

The confinement protects the build, not the runtime. An isolated host has no core secrets in its environment and only
its own database role, but it is a process of the same operating system user: code in it can read files and open
connections without the SDK. The gate is the owner reading the rights and the code. An operating system sandbox for
module hosts is pending implementation.

The build checks the shape of a package and that it bundles; it does not typecheck or run it. A module that fails to
activate shows its error in Settings, and the agent can read it with `module_read`. Draft sources are not part of the
data export yet; deleting all data removes them.
