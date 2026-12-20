import { toLocale } from "@mosaic/i18n";
import { type RowNode, type UiNode, UiNodeSchema } from "@mosaic/renderer";
import type { Aggregate, Operation, WidgetAmount, WidgetJoin, WidgetValue } from "./amount.ts";
import type { AssembledWidget, WidgetBlock } from "./definition.ts";
import {
  clip,
  type Condition,
  fillText,
  formatNumber,
  formatValue,
  type Locale,
  matches,
  numberOf,
  resolvePath,
  sortItems,
} from "./language.ts";
import { isRecord } from "../../is-record.ts";
import { WIDGET_LIMITS } from "./limits.ts";
import { WidgetProblem } from "./problem.ts";

type DrawContext = Locale & { now: Date };

const WORDS = {
  ru: { empty: "Здесь пусто", unnamed: "Без названия" },
  en: { empty: "Nothing here", unnamed: "Unnamed" },
} as const;

const wordsOf = (locale: string) => WORDS[toLocale(locale)];

const NO_VALUE = "-";
const TITLE_CHARS = 100;
const META_CHARS = 60;
const NAME_CHARS = 40;
const KEYS_SHOWN = 20;

/** The keys at the nearest place that exists, so that a wrong path can be corrected */
function hint(data: unknown, path: string): string {
  const segments = path.split(".");
  while (segments.length > 0) {
    const found = resolvePath(data, segments.join("."));
    if (isRecord(found))
      return `\`${segments.join(".")}\` has the keys: ${Object.keys(found).slice(0, KEYS_SHOWN).join(", ")}`;
    segments.pop();
  }
  return "check the shape of the answer";
}

const mismatch = (data: unknown, path: string, expected: string): WidgetProblem =>
  new WidgetProblem(
    "HOME_WIDGET_DATA_MISMATCH",
    { path },
    `\`${path}\` is not ${expected}; ${hint(data, path)}`,
  );

function wholeList(data: unknown, path: string): unknown[] {
  const found = resolvePath(data, path);
  if (!Array.isArray(found)) throw mismatch(data, path, "a list");
  const items: unknown[] = found;
  if (items.length > WIDGET_LIMITS.rows) {
    // a count over a part of the list would be a wrong number, so nothing is cut
    throw new WidgetProblem(
      "HOME_WIDGET_DATA_TOO_LARGE",
      { source: path.split(".")[0] ?? path },
      `\`${path}\` holds more than ${WIDGET_LIMITS.rows} items, narrow the arguments of the call`,
    );
  }
  return items;
}

const keyOf = (item: unknown, path: string): string | number | boolean | null => {
  const key = resolvePath(item, path);
  return typeof key === "string" || typeof key === "number" || typeof key === "boolean"
    ? key
    : null;
};

/** Every item with the first item of the other list that has the same key, null where there is none */
function joined(
  data: unknown,
  items: readonly unknown[],
  from: string,
  join: WidgetJoin,
): unknown[] {
  const others = wholeList(data, join.from);
  const byKey = new Map<string | number | boolean, unknown>();
  for (const other of others) {
    const key = keyOf(other, join.equals);
    if (key !== null && !byKey.has(key)) byKey.set(key, other);
  }
  // a key that no item has is a wrong path, which would otherwise read as "nothing matched"
  if (others.length > 0 && byKey.size === 0)
    throw mismatch(data, `${join.from}.0.${join.equals}`, "a key");
  if (items.length > 0 && items.every((item) => keyOf(item, join.on) === null))
    throw mismatch(data, `${from}.0.${join.on}`, "a key");
  return items.map((item) => {
    if (!isRecord(item)) throw mismatch(data, `${from}.0`, "an object");
    const key = keyOf(item, join.on);
    return { ...item, [join.as]: (key === null ? undefined : byKey.get(key)) ?? null };
  });
}

interface ListSpec {
  from: string;
  join?: WidgetJoin | undefined;
  where?: readonly Condition[] | undefined;
}

function listAt(data: unknown, list: ListSpec, at: DrawContext): unknown[] {
  const whole = wholeList(data, list.from);
  const items = list.join ? joined(data, whole, list.from, list.join) : whole;
  return items.filter((item) =>
    (list.where ?? []).every((condition) => matches(item, condition, at.now, at.timeZone)),
  );
}

function fold(numbers: readonly number[], aggregate: Aggregate): number {
  const sum = numbers.reduce((total, value) => total + value, 0);
  switch (aggregate) {
    case "count":
      return numbers.length;
    case "sum":
      return sum;
    case "avg":
      return numbers.length === 0 ? 0 : sum / numbers.length;
    case "min":
      return numbers.length === 0 ? 0 : Math.min(...numbers);
    case "max":
      return numbers.length === 0 ? 0 : Math.max(...numbers);
    default:
      return aggregate satisfies never;
  }
}

const rounded = (value: number): number => Math.round(value * 100) / 100;

/** An aggregate of a field over items; a count takes every item as one and is never divided */
function aggregated(
  data: unknown,
  items: readonly unknown[],
  from: string,
  of: { field: string | undefined; aggregate: Aggregate; divideBy: number | undefined },
): number {
  if (of.aggregate === "count") return items.length;
  const numbers = items.flatMap((item) => {
    const value = numberOf(of.field === undefined ? item : resolvePath(item, of.field));
    return value === null ? [] : [value];
  });
  if (items.length > 0 && numbers.length === 0)
    throw mismatch(data, of.field === undefined ? from : `${from}.0.${of.field}`, "a number");
  return fold(numbers, of.aggregate) / (of.divideBy ?? 1);
}

function valueOf(data: unknown, value: WidgetValue, at: DrawContext): number {
  if (value.agg === undefined) {
    const path = value.field === undefined ? value.from : `${value.from}.${value.field}`;
    const found = numberOf(resolvePath(data, path));
    if (found === null) throw mismatch(data, path, "a number");
    return found / (value.divideBy ?? 1);
  }
  return aggregated(data, listAt(data, value, at), value.from, {
    field: value.field,
    aggregate: value.agg,
    divideBy: value.divideBy,
  });
}

/** null where there is no answer, as after a division by zero */
function operate(operation: Operation, numbers: readonly number[]): number | null {
  const [first = 0, ...rest] = numbers;
  switch (operation) {
    case "add":
      return rest.reduce((total, value) => total + value, first);
    case "subtract":
      return rest.reduce((total, value) => total - value, first);
    case "multiply":
      return rest.reduce((total, value) => total * value, first);
    case "divide":
      return rest.includes(0) ? null : rest.reduce((total, value) => total / value, first);
    case "percent":
      return rest[0] === undefined || rest[0] === 0 ? null : (first / rest[0]) * 100;
    default:
      return operation satisfies never;
  }
}

function computed(data: unknown, amount: WidgetAmount | number, at: DrawContext): number | null {
  if (typeof amount === "number") return amount;
  if (!("op" in amount)) return valueOf(data, amount, at);
  const numbers = amount.of.map((operand) => computed(data, operand, at));
  const known = numbers.filter((value) => value !== null);
  return known.length === numbers.length ? operate(amount.op, known) : null;
}

const amountOf = (data: unknown, amount: WidgetAmount | number, at: DrawContext): number | null => {
  const value = computed(data, amount, at);
  return value === null || !Number.isFinite(value) ? null : rounded(value);
};

function drawList(
  data: unknown,
  block: Extract<WidgetBlock, { type: "list" }>,
  at: DrawContext,
): UiNode {
  const found = listAt(data, block, at);
  const items = (block.sort ? sortItems(found, block.sort) : found).slice(0, block.limit ?? 5);
  const rows = items.map((item): RowNode => {
    const meta = block.meta ? fillText(block.meta, item, at, META_CHARS) : "";
    const note = block.note ? fillText(block.note, item, at, TITLE_CHARS) : "";
    return {
      type: "row",
      title: fillText(block.title, item, at, TITLE_CHARS) || wordsOf(at.locale).unnamed,
      ...(meta !== "" && { meta }),
      ...(note !== "" && { note }),
    };
  });
  const body: UiNode =
    rows.length > 0
      ? { type: "list", items: rows }
      : { type: "empty", title: block.empty ?? wordsOf(at.locale).empty };
  return block.label ? { type: "section", title: block.label, children: [body] } : body;
}

function drawChart(
  data: unknown,
  block: Extract<WidgetBlock, { type: "chart" }>,
  at: DrawContext,
): UiNode {
  const found = listAt(data, block, at);
  const items = block.sort ? sortItems(found, block.sort) : found;
  const nameOf = (item: unknown): string =>
    clip(formatValue(resolvePath(item, block.name), null, at), NAME_CHARS) ||
    wordsOf(at.locale).unnamed;
  const groups = new Map<string, unknown[]>();
  if (block.agg !== undefined) {
    for (const item of items) groups.set(nameOf(item), [...(groups.get(nameOf(item)) ?? []), item]);
  }
  const points =
    block.agg === undefined
      ? items.map((item) => ({ name: nameOf(item), items: [item] }))
      : [...groups].map(([name, grouped]) => ({ name, items: grouped }));
  const shown = points.slice(0, block.limit ?? 12);
  if (shown.length === 0) return { type: "empty", title: block.empty ?? wordsOf(at.locale).empty };
  return {
    type: "chart",
    kind: block.kind,
    values: shown.map((point) =>
      rounded(
        aggregated(data, point.items, block.from, {
          field: block.field,
          aggregate: block.agg ?? "sum",
          divideBy: block.divideBy,
        }),
      ),
    ),
    labels: shown.map((point) => point.name),
    ...(block.label && { label: block.label }),
    ...(block.unit && { unit: block.unit }),
  };
}

function drawBlock(data: unknown, block: WidgetBlock, at: DrawContext): UiNode {
  switch (block.type) {
    case "number": {
      const found = amountOf(data, block.value, at);
      const value = found === null ? NO_VALUE : formatNumber(found, at.locale);
      return {
        type: "stat",
        label: block.label,
        value: block.unit && found !== null ? `${value} ${block.unit}` : value,
      };
    }
    case "progress":
      return {
        type: "meter",
        label: block.label,
        value: amountOf(data, block.value, at) ?? 0,
        max: amountOf(data, block.max, at) ?? 0,
      };
    case "list":
      return drawList(data, block, at);
    case "chart":
      return drawChart(data, block, at);
    case "text":
      return { type: "text", text: fillText(block.text, data, at, WIDGET_LIMITS.textChars * 2) };
    default:
      return block satisfies never;
  }
}

/** The UI schema of a widget over the answers of its sources: a card with no buttons and no links */
export function drawWidget(widget: AssembledWidget, data: unknown, at: DrawContext): UiNode {
  const node = UiNodeSchema.parse({
    type: "card",
    title: widget.title,
    children: widget.blocks.map((block) => drawBlock(data, block, at)),
  });
  if (JSON.stringify(node).length > WIDGET_LIMITS.nodeChars) {
    throw new WidgetProblem(
      "HOME_WIDGET_DATA_TOO_LARGE",
      { source: widget.sources[0]?.as ?? "" },
      "The drawn widget is too large, show fewer rows",
    );
  }
  return node;
}
