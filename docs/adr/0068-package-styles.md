# ADR-0068: Scoped package styles

Status: accepted (2026-12-05). Amends ADR-0007 and ADR-0011.

## Context

The web build cannot know the Tailwind classes of packages installed later. Each module needs its own
stylesheet. Separately compiled Tailwind utilities can override responsive variants (`hidden` vs `md:flex`), so
package styles also need an appropriate scope and cascade layer.

## Decision

- **`pack` compiles the styles** with Tailwind 4 over the package's sources (`src/` but `src/backend/`) together with
  the sources of `@mosaic/ui`, and appends the sheet to the frontend bundle as the export `styles`. One address and
  one hash cover both; the archive, the manifest and the API do not change. This holds for every package: built-in,
  external and written by the agent. The web's own `@source` covers only the hub, and there is no list of packages.
- **The sheet is scoped to the package.** Its rules sit under `:where([data-mosaic-package="<slug>"])`, which adds no
  specificity, in the cascade layer `mosaic-packages`, which the web declares above `utilities`. Outside the package
  nothing matches. Inside it the sheet decides, and since it holds every class of the package and of the kit from one
  compile, base and responsive utilities keep their order there.
- **Only utilities.** The theme is referenced, not printed: colours, radii and fonts stay the variables of the page,
  so light, dark and the owner's themes work. Keyframes are put into the same layer, where they lose to the hub's
  keyframes of the same name.
- **What leaves the screen keeps the scope.** The web draws a package component inside an element with the attribute
  (`display: contents`) and a React context. Every portal of `@mosaic/ui` a package can reach puts the attribute on
  its node. The two shared libraries that take content elsewhere are wrapped per package: `createPortal` of
  `react-dom` and `defineModal` of `@mosaic/ui/modals`. `confirmDialog` and `promptDialog` take only text and are
  drawn as windows of the hub.
- **The sheet lives as long as the bundle is served.** The web adds it when a component of the bundle is first drawn,
  replaces it when the bundle's address changes and drops it when the module leaves the registry.
- **The server images keep the compiler** (`@tailwindcss/node`, `@tailwindcss/oxide`, `lightningcss`): `api` and
  `worker` pack the built-in modules on start and the agent's drafts on request.

## Consequences

- About 80 KB of CSS per package (11 KB compressed), most of it the classes of the kit repeated.
- The server images grow by about 12 MB of `node_modules`.
- A sheet describes the kit of the hub that packed it. If a later `@mosaic/ui` adds a responsive class to an element
  next to a base class the old sheet holds, inside that package the base one wins until the package is packed again.
  Built-in modules are packed anew with their next version.
- Bundles packed before this decision have no `styles` and do not load: they are packed and installed again.
- The scope keeps packages from breaking the hub by accident, it is not a security boundary: a bundle runs in the
  page, and an arbitrary variant such as `[body:has(&)]` can still reach outside.
