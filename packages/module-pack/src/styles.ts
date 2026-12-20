import { dirname, join } from "node:path";
import { compile, optimize } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";

const SCRIPTS = "**/*.{ts,tsx,js,jsx}";
const TEST = /\.test\.[jt]sx?$/;

async function sourcesOf(dir: string): Promise<string[]> {
  const found: string[] = [];
  for await (const file of new Bun.Glob(SCRIPTS).scan({ cwd: dir, absolute: true })) {
    if (!TEST.test(file)) found.push(file);
  }
  return found.toSorted();
}

/** the files are read here: a Tailwind glob would skip the folders git ignores */
async function candidatesOf(files: readonly string[]): Promise<string[]> {
  const contents = await Promise.all(
    files.map(async (file) => ({
      content: await Bun.file(file).text(),
      extension: file.slice(file.lastIndexOf(".") + 1),
    })),
  );
  return new Scanner({ sources: [] }).scanFiles(contents);
}

// Tailwind prints keyframes outside every layer, where they would replace the ones of the hub by name
const underTheHub = (css: string): string =>
  css.replaceAll(/^@keyframes [^{]+\{[\s\S]*?^\}$/gm, "@layer mosaic-packages {\n$&\n}");

/** the classes of @mosaic/ui go in too: base and responsive utilities keep their order only inside one compile (ADR-0068) */
export async function packageStyles(moduleDir: string, slug: string): Promise<string> {
  const theme = Bun.resolveSync("@mosaic/ui/styles.css", import.meta.dir);
  const own = (await sourcesOf(join(moduleDir, "src"))).filter(
    (file) => !file.startsWith(join(moduleDir, "src/backend/")),
  );
  const candidates = await candidatesOf([...own, ...(await sourcesOf(join(dirname(theme), "..")))]);
  // `@reference` takes the theme and the variants without printing a rule of the hub a second time
  const compiler = await compile(
    [
      `@reference ${JSON.stringify(theme)};`,
      "@layer mosaic-packages {",
      `  :where([data-mosaic-package="${slug}"]) {`,
      "    @tailwind utilities;",
      "  }",
      "}",
    ].join("\n"),
    { base: dirname(theme), onDependency: () => {} },
  );
  return optimize(underTheHub(compiler.build(candidates)), { minify: true }).code;
}
