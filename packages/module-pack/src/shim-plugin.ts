export type BunPlugin = NonNullable<Parameters<typeof Bun.build>[0]["plugins"]>[number];

const SHARED = new Set([
  "react",
  "react-dom",
  "react-dom/client",
  "react/jsx-runtime",
  "react/jsx-dev-runtime",
  "@tanstack/react-query",
]);
const PROVIDED = /^@mosaic\/(ui|sdk)(\/.*)?$/;
const NAMESPACE = "mosaic-shim";
// what they draw leaves the screen, so the host wraps them for the package that asks
const SCOPED = new Set(["react-dom", "@mosaic/ui/modals"]);

const isIdentifier = (key: string): boolean => /^[A-Za-z_$][\w$]*$/.test(key);

/** the host page owns these libraries, export names are read from the real modules at build time */
export function providedByHost(root: string, slug: string): BunPlugin {
  return {
    name: "mosaic-provided-by-host",
    setup(build) {
      build.onResolve({ filter: /.*/ }, (args) => {
        if (!SHARED.has(args.path) && !PROVIDED.test(args.path)) return undefined;
        return { path: args.path, namespace: NAMESPACE };
      });
      build.onLoad({ filter: /.*/, namespace: NAMESPACE }, async (args) => {
        const resolved = Bun.resolveSync(args.path, root);
        const real: Record<string, unknown> = await import(resolved);
        const names = Object.keys(real).filter((key) => key !== "default" && isIdentifier(key));
        const spec = JSON.stringify(args.path);
        const from = SCOPED.has(args.path)
          ? `window.Mosaic.scoped(${JSON.stringify(slug)})`
          : "window.Mosaic.modules";
        const contents = [
          `const m = ${from}[${spec}];`,
          `if (!m) throw new Error("Mosaic host does not provide " + ${spec});`,
          "export default m.default ?? m;",
          names.length > 0 ? `export const { ${names.join(", ")} } = m;` : "",
        ].join("\n");
        return { contents, loader: "js" };
      });
    },
  };
}
