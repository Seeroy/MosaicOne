import { z } from "zod";
import { ConditionSchema, PathSchema } from "./language.ts";
import { WIDGET_LIMITS } from "./limits.ts";

// fixed data shapes only, nothing is parsed or evaluated (ADR-0060)

export const Conditions = z.array(ConditionSchema).max(WIDGET_LIMITS.conditions);

/** Each item of a list takes one item of another list whose key is the same */
export const JoinSchema = z.object({
  /** the other list, a path that starts at an answer */
  from: PathSchema,
  /** the key inside an item of the first list */
  on: PathSchema,
  /** the key inside an item of the other list */
  equals: PathSchema,
  /** the name the found item appears under inside the first one */
  as: PathSchema.regex(/^[a-z][a-z0-9_]{0,20}$/),
});

export type WidgetJoin = z.output<typeof JoinSchema>;

export const AGGREGATES = ["count", "sum", "avg", "min", "max"] as const;
export type Aggregate = (typeof AGGREGATES)[number];

/** a value at a path, or count, sum, avg, min or max of a list there */
const ValueSchema = z.object({
  from: PathSchema,
  agg: z.enum(AGGREGATES).optional(),
  /** the number inside one item, for every aggregate but count */
  field: PathSchema.optional(),
  join: JoinSchema.optional(),
  where: Conditions.optional(),
  /** such as 100 for money kept in minor units */
  divideBy: z.number().positive().optional(),
});

export type WidgetValue = z.output<typeof ValueSchema>;

const OPERATIONS = ["add", "subtract", "multiply", "divide", "percent"] as const;
export type Operation = (typeof OPERATIONS)[number];

const Constant = z.number();

const formulaOf = <Operand extends z.ZodType>(operand: Operand) =>
  z
    .strictObject({
      op: z.enum(OPERATIONS),
      /** taken from left to right; `percent` is the first in the second, times a hundred */
      of: z.array(operand).min(2).max(WIDGET_LIMITS.operands),
    })
    .refine((formula) => formula.op !== "percent" || formula.of.length === 2, {
      message: "percent takes two numbers",
    });

const InnerFormulaSchema = formulaOf(z.union([Constant, ValueSchema]));

// one level of nesting covers "left per day" and cannot grow without end
const FormulaSchema = formulaOf(z.union([Constant, InnerFormulaSchema, ValueSchema]));

export const AmountSchema = z.union([FormulaSchema, ValueSchema]);

export type WidgetAmount = z.output<typeof AmountSchema>;

/** Every number taken from an answer that an amount is made of */
export function valuesOf(amount: WidgetAmount | number): WidgetValue[] {
  if (typeof amount === "number") return [];
  return "op" in amount ? amount.of.flatMap(valuesOf) : [amount];
}
