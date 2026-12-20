// module boundaries from AGENTS.md, run by `bun run lint`
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      comment:
        "a modal imports its handle as a type, the handle loads the modal lazily: no runtime cycle",
      severity: "error",
      from: {},
      to: { circular: true, viaOnly: { dependencyTypesNot: ["type-only", "dynamic-import"] } },
    },
    {
      name: "packages-stay-below-modules",
      comment: "shared packages must not know about modules or apps",
      severity: "error",
      from: { path: "^packages/" },
      to: { path: "^(modules|external|templates|apps)/" },
    },
    {
      name: "external-uses-the-public-sdk",
      comment:
        "the module template and local external packages exercise only the public SDK (ADR-0020)",
      severity: "error",
      from: { path: "^(external|templates)/" },
      to: { path: "^(modules/|packages/(?!(sdk|ui)/))" },
    },
    {
      name: "share-scope-stays-in-the-calendar-repository",
      comment:
        "opening a grant for the core models of a calendar is done by one repository, which names what it takes (ADR-0079)",
      severity: "error",
      from: { pathNot: "^(packages/core/|packages/calendar/src/shared\\.ts$)" },
      to: { path: "^packages/core/src/sharing/shared-scope\\.ts$" },
    },
    {
      name: "modules-never-import-apps",
      severity: "error",
      from: { path: "^(modules|external|templates)/" },
      to: { path: "^apps/" },
    },
    {
      name: "builtin-modules-never-import-external",
      comment: "built-in modules ship in the image, external packages do not (ADR-0020)",
      severity: "error",
      from: { path: "^modules/" },
      to: { path: "^(external|templates)/" },
    },
    {
      name: "modules-use-sdk-only",
      comment:
        "a module talks to the core through @mosaic/sdk and @mosaic/ui, never through core internals",
      severity: "error",
      from: { path: "^(modules|external|templates)/" },
      to: {
        path: "^packages/(db|core|events|module-runtime|agent|ai|jobs|media|web|telegram|renderer)/",
      },
    },
    {
      name: "module-public-interface-only",
      comment: "another module is reachable only through its index.ts",
      severity: "error",
      from: { path: "^(modules|external|templates)/([^/]+)/" },
      to: {
        path: "^(modules|external|templates)/([^/]+)/(?!index\\.ts$)",
        pathNot: "^(modules|external|templates)/$2/",
      },
    },
    {
      name: "apps-do-not-import-apps",
      comment: "e2e tests in apps/api/test may boot the worker, production code may not",
      severity: "error",
      from: { path: "^apps/([^/]+)/", pathNot: "^apps/api/test/" },
      to: { path: "^apps/([^/]+)/", pathNot: "^apps/$1/" },
    },
    {
      name: "frontend-uses-contract-only",
      comment: "web talks to the backend only through api-client, ui and i18n",
      severity: "error",
      from: { path: "^apps/web/" },
      to: { path: "^(modules/|external/|templates/|packages/(db|core|events)/)" },
    },
    {
      name: "generated-prisma-only-through-db-package",
      severity: "error",
      from: { pathNot: "^packages/db/" },
      to: { path: "^packages/db/src/generated/" },
    },
    {
      name: "no-undeclared-deps",
      comment:
        "hoisted node_modules would let code import packages its package.json does not declare",
      severity: "error",
      from: {},
      to: { dependencyTypes: ["npm-no-pkg", "npm-unknown"] },
    },
    {
      name: "no-dev-deps-in-runtime-code",
      comment: "runtime images install with --production, a dev dependency would be missing there",
      severity: "error",
      from: {
        path: "^(apps|modules|external|templates|packages)/[^/]+/src/",
        pathNot: "\\.test\\.ts$",
      },
      to: { dependencyTypes: ["npm-dev"], dependencyTypesNot: ["type-only"] },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(/generated/|/node_modules/|/\\.next/|next-env\\.d\\.ts$)" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
  },
};
