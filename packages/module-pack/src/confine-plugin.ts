import { rm, symlink } from "node:fs/promises";
import { dirname, join, sep } from "node:path";
import type { BunPlugin } from "./shim-plugin.ts";

/** Libraries a confined build may import besides its own files; everything else of the machine stays out */
const BACKEND = /^(@mosaic\/sdk|zod|kysely)$/;
const FRONTEND =
  /^(@mosaic\/sdk(\/frontend)?|@mosaic\/ui\/[\w/-]+|zod|react(\/jsx-runtime|\/jsx-dev-runtime)?|react-dom|@tanstack\/react-query|@phosphor-icons\/react)$/;

export interface Confinement {
  /** where the hub is installed: the allowed libraries are its own */
  hubRoot: string;
}

/** The libraries are found the usual way, through a link, so that tree shaking works as in any build */
export async function linkLibraries(moduleDir: string, { hubRoot }: Confinement): Promise<void> {
  const link = join(moduleDir, "node_modules");
  await rm(link, { recursive: true, force: true });
  await symlink(join(hubRoot, "node_modules"), link);
}

const SOURCE = /\.(ts|tsx|js|jsx|mjs|cjs)$/;

/** Bun takes its built-in modules without asking a plugin, so the sources are read for their imports first */
export async function checkImports(moduleDir: string): Promise<void> {
  const scanner = new Bun.Transpiler({ loader: "tsx" });
  for (const file of new Bun.Glob("src/**/*").scanSync({ cwd: moduleDir })) {
    if (!SOURCE.test(file)) continue;
    const allowed = file.startsWith("src/frontend/") ? FRONTEND : BACKEND;
    for (const { path } of scanner.scanImports(await Bun.file(join(moduleDir, file)).text())) {
      if (!path.startsWith(".") && !allowed.test(path)) {
        throw new Error(`Build of ${file} failed: ${path} is not available to this module`);
      }
    }
  }
}

/** keeps imports inside the folder or on the list, macros are stopped only by building under node_modules */
export function confined(moduleDir: string, target: "bun" | "browser"): BunPlugin {
  const allowed = target === "bun" ? BACKEND : FRONTEND;
  // the linked libraries lie inside the folder but are not the module's own files
  const own = (path: string): boolean =>
    path.startsWith(`${moduleDir}${sep}`) &&
    !path.startsWith(`${moduleDir}${sep}node_modules${sep}`);
  return {
    name: "mosaic-confined",
    setup(build) {
      build.onResolve({ filter: /.*/ }, (args) => {
        // imports of the libraries themselves are theirs to resolve
        if (!own(args.importer)) return undefined;
        if (args.path.startsWith(".")) {
          const found = Bun.resolveSync(args.path, dirname(args.importer));
          if (own(found)) return { path: found };
          throw new Error(`${args.path} leaves the module folder`);
        }
        if (!allowed.test(args.path))
          throw new Error(`${args.path} is not available to this module`);
        return undefined;
      });
    },
  };
}
