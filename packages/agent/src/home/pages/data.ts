import type { ToolCallContext, ToolHost } from "../../ports.ts";
import { redactSecrets } from "../../redact.ts";
import {
  type Computed,
  createKeptComputer,
  type KeepOptions,
  readSources,
} from "../assembled/compute.ts";
import { WidgetProblem } from "../assembled/problem.ts";
import type { HomePage } from "./definition.ts";
import { PAGE_LIMITS } from "./limits.ts";

// ids of the account and anything named like a credential have no business inside a page
const WITHHELD =
  /^(user_?id|owner_?id|secret|password|token|access_?token|refresh_?token|api_?key|authorization|cookie)$/i;

/** The answers of tools as a page may see them */
export function forPage(value: unknown): unknown {
  if (typeof value === "string") return redactSecrets(value);
  if (Array.isArray(value)) return value.map(forPage);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, inner]) =>
      WITHHELD.test(key) ? [] : [[key, forPage(inner)]],
    ),
  );
}

export type PageData = Computed<Record<string, unknown>>;

/** does not check consent, the caller must do it every time */
export function createPageReader(
  host: ToolHost,
  options: KeepOptions = {},
): (page: Pick<HomePage, "sources">, context: ToolCallContext) => Promise<PageData> {
  const keep = createKeptComputer<Record<string, unknown>>(options);
  return ({ sources }, context) =>
    keep(JSON.stringify([context.userId, context.locale, context.timeZone, sources]), async () => {
      const answers = await readSources(host, sources, context, options);
      const shown = Object.fromEntries(
        Object.entries(answers).map(([name, answer]) => [name, forPage(answer)]),
      );
      if (JSON.stringify(shown).length > PAGE_LIMITS.dataChars) {
        throw new WidgetProblem(
          "HOME_WIDGET_DATA_TOO_LARGE",
          { source: sources.map((source) => source.as).join(", ") },
          "The answers are too large for a page, narrow the arguments",
        );
      }
      return shown;
    });
}
