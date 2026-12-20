/** usage: EVAL_BASE_URL=... EVAL_API_KEY=... EVAL_MODEL=... bun run evals [files...] (docs/spec.md 6.11) */
import {
  createEndpointGuard,
  createModelGateway,
  createRoleClient,
  ProviderRegistry,
} from "@mosaic/ai";
import { evalReport, parseSuite, runSuite, type EvalResult } from "@mosaic/agent/evals";
import { EVAL_PATTERNS, evalSources } from "./eval-sources.ts";

function need(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} is not set; evals ask a real model`);
    process.exit(2);
  }
  return value;
}

const baseUrl = need("EVAL_BASE_URL");
const apiKey = need("EVAL_API_KEY");
const model = need("EVAL_MODEL");
const price = (name: string): number | null =>
  process.env[name] === undefined ? null : Number(process.env[name]);

// the address is the owner's own, typed in their terminal, so a local model is allowed
const guard = createEndpointGuard({ allowPrivate: true, allowHttp: true });
const role = createRoleClient(
  {
    providerId: "eval",
    kind: process.env["EVAL_KIND"] ?? "custom",
    baseUrl,
    apiKey,
    options: {},
    model,
    detected: { vision: false, search: false, pdf: false, audio: false },
    overrides: {},
    thinking: null,
    prices: {
      inputPerM: price("EVAL_PRICE_INPUT"),
      cachedPerM: null,
      outputPerM: price("EVAL_PRICE_OUTPUT"),
    },
  },
  { providers: new ProviderRegistry(), guardedFetch: guard.guardedFetch, timeoutMs: 120_000 },
);

const named = Bun.argv.slice(2);
const files =
  named.length > 0
    ? named
    : (
        await Promise.all(
          EVAL_PATTERNS.map((pattern) => Array.fromAsync(new Bun.Glob(pattern).scan("."))),
        )
      )
        .flat()
        .toSorted();

const sources = evalSources();
const results: EvalResult[] = [];
for (const file of files) {
  const suite = parseSuite(await Bun.file(file).text(), file);
  const made = await runSuite(suite, {
    ...sources,
    gateway: () => createModelGateway(role),
    rubPerUsd: price("EVAL_RUB_PER_USD"),
  });
  for (const result of made) {
    console.warn(`${result.passed ? "pass" : "FAIL"} ${result.suite}: ${result.name}`);
  }
  results.push(...made);
}

const report = evalReport(model, results);
await Bun.write("dist/evals/report.md", report);
process.stdout.write(report);
process.exit(results.every((result) => result.passed) ? 0 : 1);
