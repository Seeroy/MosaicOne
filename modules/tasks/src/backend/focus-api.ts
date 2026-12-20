import {
  type CalendarLayer,
  callLine,
  type CommandDefinition,
  defineAutomation,
  defineTool,
  type HttpRoute,
  type ToolDefinition,
  utcToLocal,
  todayIn,
} from "@mosaic/sdk";
import { z } from "zod";
import {
  DEFAULT_MINUTES,
  endsAt,
  minutesOf,
  parseFocusCommand,
  remainingMs,
  workedMs,
} from "./focus.ts";
import { LABELS } from "./call-words.ts";
import { titleOf } from "./present.ts";
import type { Session } from "./focus-sessions.ts";
import type { Focus, Who } from "./focus-service.ts";
import { focusWords } from "./focus-words.ts";
import { Id } from "./schemas.ts";
import type { TasksStore } from "./tasks-store.ts";

const view = (session: Session) => {
  const now = new Date();
  return {
    id: session.id,
    taskId: session.taskId,
    taskTitle: session.taskTitle,
    plannedMinutes: session.plannedMinutes,
    pomodoro: session.pomodoro,
    paused: session.pausedAt !== null,
    ended: session.endedAt !== null,
    workedMinutes: minutesOf(workedMs(session, now)),
    remainingSeconds: Math.ceil(remainingMs(session, now) / 1000),
    endsAt: session.endedAt === null && session.pausedAt === null ? endsAt(session, now) : null,
  };
};

const status = async (focus: Focus, who: Who) => {
  const session = await focus.active(who);
  return { active: session && view(session), minutes: await focus.stats(who) };
};

export function focusTools(focus: Focus, store: TasksStore): ToolDefinition[] {
  const read = defineTool({
    name: "tasks.focus_status",
    label: LABELS.focusStatus,
    description:
      "The focus session that runs now, if any, and the minutes focused today and this week",
    kind: "read",
    input: z.object({}),
    run: ({ ctx }) => status(focus, ctx),
  });

  const start = defineTool({
    name: "tasks.focus_start",
    label: LABELS.focusStart,
    summary: async ({ input, ctx }) =>
      callLine(
        LABELS.focusFor(input.minutes),
        ctx.locale,
        input.taskId === undefined ? null : await titleOf(store, ctx.userId, input.taskId),
      ),
    description:
      "Start a focus timer, on a task or without one. Other notifications wait until it ends. Can be undone",
    kind: "write",
    reversible: true,
    input: z.object({
      taskId: Id.optional().describe("Task id from tasks.search"),
      minutes: z.number().int().min(1).max(240).default(DEFAULT_MINUTES),
      pomodoro: z.boolean().default(false).describe("Offer a 5 minute break and the next round"),
    }),
    run: async ({ input, ctx }) => view(await focus.start(ctx, input)),
    undo: async ({ ctx }) => ({ cancelled: await focus.undoStart(ctx) }),
  });

  const pause = defineTool({
    name: "tasks.focus_pause",
    label: LABELS.focusPause,
    summary: ({ input, ctx }) =>
      callLine(input.paused ? LABELS.focusPause : LABELS.focusResume, ctx.locale),
    description: "Pause the running focus session, or resume it with paused=false",
    kind: "write",
    reversible: true,
    input: z.object({ paused: z.boolean().default(true) }),
    run: async ({ input, ctx }) => view(await focus.pause(ctx, input.paused)),
    undo: async ({ input, ctx }) => view(await focus.pause(ctx, !input.paused)),
  });

  const stop = defineTool({
    name: "tasks.focus_stop",
    label: LABELS.focusStop,
    description: "Finish the running focus session now; the time worked is kept. Can be undone",
    kind: "write",
    reversible: true,
    input: z.object({ note: z.string().max(500).default("") }),
    run: async ({ input, ctx }) => view(await focus.stop(ctx, input.note)),
    undo: async ({ ctx }) => ({ restored: await focus.undoStop(ctx) }),
  });

  return [read, start, pause, stop];
}

/** The runs the module asks the core for: the end of a session and of the break after it */
export function focusAutomations(focus: Focus) {
  return [
    defineAutomation({
      key: "focus-end",
      title: { ru: "Конец фокус-сессии", en: "End of a focus session" },
      trigger: { manual: true },
      // `active` completes a session whose time is up
      run: async ({ ctx }) => ({ running: (await focus.active(ctx)) !== null }),
    }),
    defineAutomation({
      key: "focus-break",
      title: { ru: "Конец перерыва", en: "End of a break" },
      trigger: { manual: true },
      run: async ({ ctx }) => ({ offered: await focus.breakOver(ctx) }),
    }),
  ];
}

export function focusCommand(store: TasksStore): CommandDefinition {
  return {
    name: "focus",
    description: { ru: "Фокус-сессия: /focus 25 [задача]", en: "Focus: /focus 25 [task]" },
    run: async ({ args, ctx }) => {
      const asked = parseFocusCommand(args);
      switch (asked.action) {
        case "stop":
          return { tool: "tasks.focus_stop", input: {} };
        case "pause":
        case "resume":
          return { tool: "tasks.focus_pause", input: { paused: asked.action === "pause" } };
        case "start": {
          if (asked.query === "")
            return { tool: "tasks.focus_start", input: { minutes: asked.minutes } };
          const [task] = await store.list(ctx.userId, {
            view: "open",
            today: todayIn(ctx.timeZone),
            query: asked.query,
            limit: 1,
          });
          if (!task) return { reply: focusWords(ctx.locale).noTask(asked.query) };
          return {
            tool: "tasks.focus_start",
            input: { minutes: asked.minutes, taskId: task.id },
          };
        }
        default:
          return asked.action satisfies never;
      }
    },
  };
}

/** What was worked, as hatched blocks on the day; read-only, since time spent cannot be dragged */
export function focusLayer(focus: Focus): CalendarLayer {
  return {
    id: "focus",
    title: { ru: "Фокус", en: "Focus" },
    hatched: true,
    load: async ({ userId, from, to, timeZone, locale }) => {
      const sessions = await focus.between(userId, new Date(from), new Date(to));
      const now = new Date();
      return sessions.map((session) => {
        const end = session.endedAt ?? endsAt(session, now);
        const title = focusWords(locale).minutes(minutesOf(workedMs(session, now)));
        return {
          id: session.id,
          title: session.taskTitle === "" ? title : `${title} · ${session.taskTitle}`,
          start: utcToLocal(session.startedAt, timeZone),
          // a session under a minute still has to be seen
          end: utcToLocal(
            new Date(Math.max(end.getTime(), session.startedAt.getTime() + 60_000)),
            timeZone,
          ),
          allDay: false,
          ...(session.taskId && { ref: { type: "task", id: session.taskId } }),
        };
      });
    },
  };
}

export function focusRoutes(focus: Focus): HttpRoute[] {
  return [
    {
      method: "GET",
      path: "/focus",
      handler: async (request) => ({ status: 200, body: await status(focus, request) }),
    },
  ];
}
