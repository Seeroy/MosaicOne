import type { UiNode } from "@mosaic/renderer";
import {
  compositeToolHost,
  type CoreTool,
  coreToolHost,
  filterToolHost,
} from "../../core-tools.ts";
import { LongOperation } from "../../long-operation.ts";
import { toModelName } from "../../loop/tools.ts";
import { type ModuleToolSource, moduleToolHost } from "../../module-tool-host.ts";
import type { ToolCallContext, ToolHost, ToolSpec } from "../../ports.ts";
import { redactSecrets } from "../../redact.ts";
import { askedModel, TIMED_OUT, withinWidgetRun } from "./bounded.ts";
import type { AssembledWidget, WidgetSource } from "./definition.ts";
import { fillDates } from "./language.ts";
import { WIDGET_LIMITS } from "./limits.ts";
import { WidgetProblem, type WidgetProblemCode } from "./problem.ts";
import { drawWidget } from "./render.ts";

const isRead = (spec: ToolSpec): boolean => spec.kind === "read";

/** What a widget may call: the given core tools and the tools of modules, of both only the ones that read */
export function widgetToolHost(core: readonly CoreTool[], modules: ModuleToolSource): ToolHost {
  return filterToolHost(compositeToolHost([coreToolHost(core), moduleToolHost(modules)]), isRead);
}

/** A tool by its own name or by the one the model sees; undefined for anything that does not only read */
export function readToolOf(host: ToolHost, name: string): ToolSpec | undefined {
  const spec = host.list().find((item) => item.name === name || toModelName(item.name) === name);
  return spec && isRead(spec) ? spec : undefined;
}

export interface ComputeOptions {
  now?: (() => Date) | undefined;
  timeoutMs?: number | undefined;
}

async function ask(
  host: ToolHost,
  source: WidgetSource,
  context: ToolCallContext,
  now: Date,
  timeoutMs: number,
): Promise<unknown> {
  // asked at every run: the module may be switched off, or its new version may have made the tool a write
  const spec = readToolOf(host, source.tool);
  if (!spec) {
    throw new WidgetProblem(
      "HOME_WIDGET_SOURCE_UNAVAILABLE",
      { tool: source.tool },
      `\`${source.tool}\` is not a read tool a widget may call`,
    );
  }
  let answer: unknown;
  try {
    const input = fillDates(source.input, now, context.timeZone);
    answer = await withinWidgetRun(() => host.run(spec.name, input, context), timeoutMs);
  } catch (error: unknown) {
    if (askedModel(error)) {
      throw new WidgetProblem(
        "AI_REFUSED_IN_WIDGET",
        { tool: spec.name },
        `\`${spec.name}\` asks a model, which a widget may not do, use another tool`,
      );
    }
    const reason = redactSecrets(error instanceof Error ? error.message : String(error));
    throw new WidgetProblem(
      "HOME_WIDGET_SOURCE_FAILED",
      { tool: spec.name },
      `\`${spec.name}\` failed: ${reason.slice(0, 500)}`,
    );
  }
  if (answer === TIMED_OUT || answer instanceof LongOperation) {
    throw new WidgetProblem(
      "HOME_WIDGET_TOO_SLOW",
      { tool: spec.name },
      `\`${spec.name}\` did not answer in time`,
    );
  }
  const json = JSON.stringify(answer ?? null);
  if (json.length > WIDGET_LIMITS.answerChars) {
    throw new WidgetProblem(
      "HOME_WIDGET_DATA_TOO_LARGE",
      { source: source.as },
      `\`${spec.name}\` answered with too much, narrow its arguments`,
    );
  }
  // a round trip leaves plain data only, whatever objects the tool returned
  const plain: unknown = JSON.parse(json);
  return plain;
}

/** The answer of every source by its name, each call made as the owner. Throws WidgetProblem */
export async function readSources(
  host: ToolHost,
  sources: readonly WidgetSource[],
  context: ToolCallContext,
  options: ComputeOptions = {},
): Promise<Record<string, unknown>> {
  const now = options.now?.() ?? new Date();
  const timeoutMs = options.timeoutMs ?? WIDGET_LIMITS.sourceTimeoutMs;
  const answers = await Promise.all(
    sources.map(
      async (source) => [source.as, await ask(host, source, context, now, timeoutMs)] as const,
    ),
  );
  return Object.fromEntries(answers);
}

/** no model takes part, throws WidgetProblem */
export async function computeWidget(
  host: ToolHost,
  widget: AssembledWidget,
  context: ToolCallContext,
  options: ComputeOptions = {},
): Promise<UiNode> {
  const now = options.now?.() ?? new Date();
  const answers = await readSources(host, widget.sources, context, { ...options, now: () => now });
  return drawWidget(widget, answers, { now, locale: context.locale, timeZone: context.timeZone });
}

export interface Computed<T> {
  /** the last value that worked, null when there is none */
  value: T | null;
  problem: { code: WidgetProblemCode; params: Record<string, string> } | null;
  computedAt: Date;
}

export interface WidgetData {
  /** the last drawing that worked, null when there is none */
  node: UiNode | null;
  problem: Computed<UiNode>["problem"];
  computedAt: Date;
}

const MAX_KEPT = 100;

export interface KeepOptions extends ComputeOptions {
  floorMs?: number | undefined;
}

/** results are shared within the floor, a failed run keeps the last good value */
export function createKeptComputer<T>(
  options: KeepOptions = {},
): (key: string, compute: () => Promise<T>) => Promise<Computed<T>> {
  const kept = new Map<string, { at: number; data: Promise<Computed<T>> }>();
  const now = options.now ?? ((): Date => new Date());
  const floorMs = options.floorMs ?? WIDGET_LIMITS.floorMs;

  const run = async (
    compute: () => Promise<T>,
    previous: Promise<Computed<T>> | undefined,
  ): Promise<Computed<T>> => {
    try {
      const value = await compute();
      return { value, problem: null, computedAt: now() };
    } catch (error: unknown) {
      if (!(error instanceof WidgetProblem)) throw error;
      const last = await previous;
      return {
        value: last?.value ?? null,
        problem: { code: error.code, params: error.params },
        computedAt: now(),
      };
    }
  };

  return (key, compute) => {
    const known = kept.get(key);
    if (known && now().getTime() - known.at < floorMs) return known.data;
    const data = run(compute, known?.data);
    kept.delete(key);
    kept.set(key, { at: now().getTime(), data });
    const oldest = kept.keys().next().value;
    if (kept.size > MAX_KEPT && oldest !== undefined) kept.delete(oldest);
    // an unexpected failure is not a result worth keeping
    data.catch(() => kept.delete(key));
    return data;
  };
}

/** The one computer of assembled widgets, with their last drawings */
export function createWidgetComputer(
  host: ToolHost,
  options: KeepOptions = {},
): (widget: AssembledWidget, context: ToolCallContext) => Promise<WidgetData> {
  const keep = createKeptComputer<UiNode>(options);
  return async (widget, context) => {
    const key = JSON.stringify([context.userId, context.locale, context.timeZone, widget]);
    const { value, problem, computedAt } = await keep(key, () =>
      computeWidget(host, widget, context, options),
    );
    return { node: value, problem, computedAt };
  };
}
