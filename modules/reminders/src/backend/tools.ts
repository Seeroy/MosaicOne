import { callLine, defineTool, describeRule, describeWhen } from "@mosaic/sdk";
import { z } from "zod";
import { LABELS } from "./call-words.ts";
import { confirmWords } from "./confirm-words.ts";
import type { RemindersStore } from "./reminders-store.ts";
import { CreateInput, Id, Minutes, RescheduleInput, toRule } from "./schemas.ts";
import type { Reminders } from "./service.ts";

const wall = (at: string): string => at.replace("T", " ");

export function reminderTools(reminders: Reminders, store: RemindersStore) {
  const textOf = async (userId: string, id: string): Promise<string> =>
    (await reminders.must(userId, id)).text;

  const create = defineTool({
    name: "reminders.create",
    label: LABELS.create,
    summary: ({ input, ctx }) =>
      callLine(
        LABELS.createFor(describeWhen(input.at, ctx.timeZone, ctx.locale)),
        ctx.locale,
        input.text,
      ),
    description:
      "Set a reminder for a time, once or repeating. Runs at once and can be undone for ten minutes",
    kind: "write",
    reversible: true,
    input: CreateInput,
    run: async ({ input, ctx }) => {
      const { row, fireAt } = await reminders.make(ctx.userId, {
        ...input,
        timeZone: ctx.timeZone,
      });
      return { id: row.id, text: row.text, fireAt };
    },
    undo: async ({ input, ctx }) => {
      const id = await store.newestLike(ctx.userId, input.text, input.at);
      return { removed: id === null ? false : await reminders.drop(ctx.userId, id) };
    },
  });

  const list = defineTool({
    name: "reminders.list",
    label: LABELS.upcoming,
    summary: ({ input, ctx }) => callLine(input.past ? LABELS.past : LABELS.upcoming, ctx.locale),
    description:
      "The owner's reminders: upcoming ones by default, with the next time each fires (ISO, UTC)",
    kind: "read",
    lookup: true,
    input: z.object({
      past: z.boolean().default(false).describe("The ones that already fired or are done instead"),
    }),
    run: async ({ input, ctx }) => ({
      reminders: (await reminders.listAll(ctx.userId))
        .filter((item) => item.past === input.past)
        .toSorted((a, b) => (a.fireAt ?? "").localeCompare(b.fireAt ?? ""))
        .slice(0, 50)
        .map(({ link: _link, ...item }) => item),
    }),
  });

  const snooze = defineTool({
    name: "reminders.snooze",
    label: LABELS.snooze,
    summary: async ({ input, ctx }) =>
      callLine(LABELS.snoozeFor(input.minutes), ctx.locale, await textOf(ctx.userId, input.id)),
    description:
      "Remind again some minutes from now (also after it has fired). A repeating reminder keeps its usual times and fires once more. Can be undone",
    kind: "write",
    reversible: true,
    input: z.object({ id: Id, minutes: Minutes }),
    run: async ({ input, ctx }) => ({
      id: input.id,
      fireAt: await reminders.snooze(ctx.userId, input.id, input.minutes),
    }),
    undo: async ({ input, ctx }) => ({
      restored: await reminders.unsnooze(ctx.userId, input.id),
    }),
  });

  const done = defineTool({
    name: "reminders.done",
    label: LABELS.done,
    summary: async ({ input, ctx }) =>
      callLine(LABELS.done, ctx.locale, await textOf(ctx.userId, input.id)),
    description:
      "Mark a one-off reminder as dealt with: it will not fire any more. Not for repeating ones. Can be undone",
    kind: "write",
    reversible: true,
    input: z.object({ id: Id }),
    run: async ({ input, ctx }) => {
      await reminders.done(ctx.userId, input.id);
      return { id: input.id, done: true };
    },
    undo: async ({ input, ctx }) => ({ restored: await reminders.reopen(ctx.userId, input.id) }),
  });

  const reschedule = defineTool({
    name: "reminders.reschedule",
    label: LABELS.reschedule,
    summary: async ({ input, ctx }) =>
      callLine(
        LABELS.rescheduleTo(describeWhen(input.at, ctx.timeZone, ctx.locale)),
        ctx.locale,
        await textOf(ctx.userId, input.id),
      ),
    description: "Move a reminder to a given time and optionally change or drop its repeat",
    kind: "write",
    input: RescheduleInput,
    preview: async ({ input, ctx }) => {
      const row = await reminders.must(ctx.userId, input.id);
      const words = confirmWords(ctx.locale);
      const rows = [
        { label: words.reminder, value: row.text },
        { label: words.now, value: wall(row.at) },
        { label: words.newTime, value: wall(input.at) },
      ];
      if (input.repeat !== undefined) {
        rows.push({
          label: words.repeat,
          value:
            input.repeat === null ? words.none : describeRule(toRule(input.repeat), ctx.locale),
        });
      }
      return { kind: "properties", rows };
    },
    run: async ({ input, ctx }) => {
      const row = await reminders.edit(ctx.userId, input.id, {
        at: input.at,
        repeat: input.repeat,
      });
      return { id: row.id, at: row.at };
    },
  });

  const cancel = defineTool({
    name: "reminders.cancel",
    label: LABELS.remove,
    summary: async ({ input, ctx }) =>
      callLine(LABELS.remove, ctx.locale, await textOf(ctx.userId, input.id)),
    description: "Delete a reminder, so it never fires. Always asks the owner first",
    kind: "destructive",
    input: z.object({ id: Id }),
    preview: async ({ input, ctx }) => {
      const row = await reminders.must(ctx.userId, input.id);
      return { kind: "summary", text: confirmWords(ctx.locale).remove(row.text, wall(row.at)) };
    },
    run: async ({ input, ctx }) => ({ deleted: await reminders.drop(ctx.userId, input.id) }),
  });

  return [create, list, snooze, done, reschedule, cancel];
}
