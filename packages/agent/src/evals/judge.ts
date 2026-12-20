import type { ToolCallRecord } from "../ports.ts";
import type { EvalCase } from "./format.ts";

function matches(expected: unknown, actual: unknown): boolean {
  if (typeof expected === "string" && expected.startsWith("~")) {
    return typeof actual === "string" && new RegExp(expected.slice(1), "iu").test(actual);
  }
  if (Array.isArray(expected)) {
    return Array.isArray(actual) && expected.every((item, index) => matches(item, actual[index]));
  }
  if (typeof expected === "object" && expected !== null) {
    if (typeof actual !== "object" || actual === null) return false;
    const fields = new Map<string, unknown>(Object.entries(actual));
    return Object.entries(expected).every(([key, value]) => matches(value, fields.get(key)));
  }
  return expected === actual;
}

/** What the case expected and did not get */
export function judge(
  test: EvalCase,
  run: { calls: readonly ToolCallRecord[]; reply: string; error: string | null },
): string[] {
  const failures: string[] = [];
  if (run.error !== null) failures.push(`the run failed: ${run.error}`);
  let from = 0;
  for (const wanted of test.expect.tools) {
    const call = typeof wanted === "string" ? { name: wanted, input: undefined } : wanted;
    const at = run.calls.findIndex(
      (made, index) =>
        index >= from &&
        made.name === call.name &&
        (call.input === undefined || matches(call.input, made.input)),
    );
    if (at === -1) {
      const input = call.input === undefined ? "" : ` with ${JSON.stringify(call.input)}`;
      failures.push(`expected a call of ${call.name}${input}`);
    } else from = at + 1;
  }
  for (const name of test.expect.forbid) {
    if (run.calls.some((call) => call.name === name)) failures.push(`${name} must not be called`);
  }
  for (const name of test.expect.drafts) {
    if (!run.calls.some((call) => call.name === name && call.status === "pending")) {
      failures.push(`${name} should wait for the owner as a card`);
    }
  }
  if (test.expect.noTools && run.calls.length > 0) {
    failures.push(`no tool was expected, got ${run.calls.map((call) => call.name).join(", ")}`);
  }
  for (const pattern of test.expect.reply) {
    if (!new RegExp(pattern, "iu").test(run.reply)) {
      failures.push(`the answer does not match /${pattern}/`);
    }
  }
  return failures;
}
