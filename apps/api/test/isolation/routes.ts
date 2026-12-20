const SOURCE = new URL("../../src/", import.meta.url).pathname;
const DECORATOR = /@(Get|Post|Put|Patch|Delete|All|Sse)\(("([^"]*)")?\)/g;

/** the routes of the api that the contract does not describe, health and the webhook with its own secret aside */
export async function outsideContract(): Promise<string[]> {
  const found: string[] = [];
  for await (const file of new Bun.Glob("**/*.controller.ts").scan(SOURCE)) {
    const source = await Bun.file(`${SOURCE}${file}`).text();
    const prefix = /@Controller\(("([^"]*)")?\)/.exec(source)?.[2] ?? "";
    for (const match of source.matchAll(DECORATOR)) {
      // the decorators of one handler end where its signature starts
      const rest = source.slice(match.index + match[0].length);
      const handler = rest.slice(0, rest.search(/\n  (async )?\w+\(/));
      if (handler.includes("@Endpoint(") || handler.includes("@Public()")) continue;
      if (file.startsWith("health/") || file.includes("webhook")) continue;
      const path = [prefix, match[3] ?? ""].filter(Boolean).join("/");
      found.push(`${(match[1] ?? "").toUpperCase()} ${path}`);
    }
  }
  return found.toSorted();
}
