import { isRealDay } from "@mosaic/sdk";
import { z } from "zod";
import { MAX_ITEMS } from "./checklist-store.ts";
import { isRule } from "./repeat.ts";

export const Id = z.uuid();
const Title = z.string().trim().min(1).max(300);
export const Day = z.string().refine(isRealDay, "A day looks like 2026-12-31");
const Priority = z.number().int().min(0).max(3);
const Estimate = z.number().int().min(1).max(1440);
export const ListName = z.string().trim().min(1).max(80);
const Repeat = z.string().max(200).refine(isRule, "A rule looks like FREQ=WEEKLY;BYDAY=MO,TH");

export const ItemTitle = z.string().trim().min(1).max(300);
export const ItemTitles = z.array(ItemTitle).min(1).max(MAX_ITEMS);

const REPEAT_HINT =
  "How the task repeats, as an RRULE: FREQ=DAILY|WEEKLY|MONTHLY|YEARLY, INTERVAL, BYDAY (weekly), UNTIL or COUNT. Completing it makes the next one";

export const CreateInput = z.object({
  title: Title.describe("What to do, short, starting with a verb, in the user's language"),
  notes: z.string().max(10_000).default(""),
  dueOn: Day.nullable()
    .default(null)
    .describe("Due day YYYY-MM-DD in the user's time zone; null when none"),
  priority: Priority.default(0).describe("0 none, 1 low, 2 medium, 3 high"),
  estimateMinutes: Estimate.nullable().default(null),
  list: ListName.optional().describe("List (project) name; created when it does not exist"),
  repeat: Repeat.optional().describe(`${REPEAT_HINT}. Without dueOn the first one is today`),
  items: ItemTitles.optional().describe("A checklist inside the task: things to pack, steps to do"),
});

export const UpdateInput = z
  .object({
    id: Id.describe("Task id from tasks.search"),
    title: Title.optional(),
    notes: z.string().max(10_000).optional(),
    priority: Priority.optional(),
    estimateMinutes: Estimate.nullable().optional(),
    list: ListName.nullable()
      .optional()
      .describe("Move to this list; null takes it out of any list"),
    repeat: Repeat.nullable().optional().describe(`${REPEAT_HINT}; null stops repeating`),
  })
  .refine((value) => Object.keys(value).length > 1, { message: "Nothing to change" });

export const PatchBody = z.object({
  title: Title.optional(),
  notes: z.string().max(10_000).optional(),
  dueOn: Day.nullable().optional(),
  priority: Priority.optional(),
  estimateMinutes: Estimate.nullable().optional(),
  listId: Id.nullable().optional(),
  repeat: Repeat.nullable().optional(),
  done: z.boolean().optional(),
});

export const ListQuery = z.object({
  view: z.enum(["today", "upcoming", "open", "done"]).default("today"),
  today: Day.optional(),
  list: Id.optional(),
  q: z.string().max(200).optional(),
});
