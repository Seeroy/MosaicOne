// every locale has the same keys, and every error code of the API contract has a title, an explanation and an action
import { z } from "zod";
import { ErrorMessageSchema, LOCALES } from "../src/index.ts";

const root = new URL("../", import.meta.url).pathname;

const Tree: z.ZodType<{ [key: string]: string | object }> = z.lazy(() =>
  z.record(z.string(), z.union([z.string(), Tree])),
);

const flatten = (tree: { [key: string]: unknown }, prefix = ""): string[] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string"
      ? [`${prefix}${key}`]
      : flatten(Tree.parse(value), `${prefix}${key}.`),
  );

const ContractSchema = z.object({
  components: z.object({
    schemas: z.object({
      ProblemDetails: z.object({
        properties: z.object({
          // the codes of modules are a pattern, their words come from the modules themselves
          code: z.object({
            anyOf: z.tuple([z.object({ enum: z.array(z.string()) })], z.unknown()),
          }),
        }),
      }),
    }),
  }),
});

const trees = new Map(
  await Promise.all(
    LOCALES.map(async (locale) => {
      const tree = Tree.parse(await Bun.file(`${root}messages/${locale}.json`).json());
      return [locale, tree] as const;
    }),
  ),
);

const problems: string[] = [];
const allKeys = new Set([...trees.values()].flatMap((tree) => flatten(tree)));
for (const [locale, tree] of trees) {
  const keys = new Set(flatten(tree));
  for (const key of allKeys) if (!keys.has(key)) problems.push(`${locale} is missing ${key}`);
}

const contract = ContractSchema.parse(await Bun.file(`${root}../api-client/openapi.json`).json());
for (const code of contract.components.schemas.ProblemDetails.properties.code.anyOf[0].enum) {
  for (const [locale, tree] of trees) {
    const message = ErrorMessageSchema.safeParse(
      z.object({ errors: z.record(z.string(), z.unknown()) }).parse(tree).errors[code],
    );
    if (!message.success)
      problems.push(`${locale}: errors.${code} needs title, explanation and action`);
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`messages ok: ${allKeys.size} keys in ${LOCALES.join(" and ")}`);
