import type { EvalResult } from "./runner.ts";

/** The report as Markdown: the score, a table of cases and why the failed ones failed */
export function evalReport(model: string, results: readonly EvalResult[]): string {
  const passed = results.filter((result) => result.passed).length;
  const costs = results.map((result) => result.costRub);
  const cost = costs.every((value) => value !== null)
    ? `${costs.reduce((sum, value) => sum + (value ?? 0), 0).toFixed(2)} RUB`
    : "unknown";
  const rows = results.map(
    (result) =>
      `| ${result.passed ? "pass" : "FAIL"} | ${result.suite} | ${result.name} | ${result.tools.join(", ") || "-"} | ${result.tokens} | ${(result.durationMs / 1000).toFixed(1)} s |`,
  );
  const failed = results
    .filter((result) => !result.passed)
    .map(
      (result) =>
        `## ${result.suite}: ${result.name}\n\n${result.failures.map((line) => `- ${line}`).join("\n")}\n\nAnswer: ${result.reply.slice(0, 500) || "(none)"}`,
    );
  return [
    `# Evals: ${model}`,
    `${passed} of ${results.length} passed. Cost: ${cost}.`,
    [
      "| result | suite | case | tools | tokens | time |",
      "|---|---|---|---|---|---|",
      ...rows,
    ].join("\n"),
    ...failed,
    "",
  ].join("\n\n");
}
