import { type ModuleCtx, type OwnerContext, utcToLocal } from "@mosaic/sdk";
import { endsAt, minutesOf, remainingMs, workedMs } from "./focus.ts";
import type { Session } from "./focus-sessions.ts";
import { focusWords } from "./focus-words.ts";
import { short } from "./present.ts";
import type { TasksStore } from "./tasks-store.ts";

const BREAK_MINUTES = 5;
/** one notification per owner carries the session from start to end */
const KEY = "focus";

const endRun = (userId: string) => ({ userId, key: "end", automation: "focus-end" });
const breakRun = (userId: string) => ({ userId, key: "break", automation: "focus-break" });

/** What a session puts outside the table: the notification, the hold on others and the scheduled runs */
export function focusNotices(ctx: ModuleCtx, store: TasksStore) {
  /** Puts the timer, the hold on other notifications and the run at the end in step with a running session */
  const keep = async (who: OwnerContext, session: Session): Promise<void> => {
    const words = focusWords(who.locale);
    const stop = { label: words.stop, tool: "tasks.focus_stop" };
    if (session.pausedAt) {
      await ctx.scheduler.cancelRun(endRun(who.userId));
      await ctx.notify.hold(who.userId, null);
      await ctx.notify.send({
        userId: who.userId,
        key: KEY,
        urgent: true,
        title: words.paused(minutesOf(remainingMs(session, new Date()))),
        body: short(session.taskTitle),
        actions: [
          { label: words.resume, tool: "tasks.focus_pause", input: { paused: false } },
          stop,
        ],
      });
      return;
    }
    const end = endsAt(session, new Date());
    await ctx.scheduler.run({ ...endRun(who.userId), at: end.toISOString() });
    await ctx.notify.hold(who.userId, end.toISOString());
    await ctx.notify.send({
      userId: who.userId,
      key: KEY,
      urgent: true,
      title: words.until(utcToLocal(end, who.timeZone).slice(11)),
      body: short(session.taskTitle),
      actions: [{ label: words.pause, tool: "tasks.focus_pause", input: { paused: true } }, stop],
    });
  };

  /** Says how a session ended, and offers to close its task while it is still open */
  const farewell = async (who: OwnerContext, session: Session): Promise<void> => {
    const words = focusWords(who.locale);
    await ctx.scheduler.cancelRun(endRun(who.userId));
    await ctx.notify.hold(who.userId, null);
    const task = session.taskId ? await store.get(who.userId, session.taskId) : null;
    const open = task !== null && !task.done;
    const minutes = minutesOf(workedMs(session, new Date()));
    const rest = session.pomodoro && session.outcome === "completed";
    await ctx.notify.send({
      userId: who.userId,
      key: KEY,
      urgent: true,
      title: session.outcome === "completed" ? words.done(minutes) : words.stopped(minutes),
      body: [open ? words.close(short(task.title)) : "", rest ? words.rest(BREAK_MINUTES) : ""]
        .filter((line) => line !== "")
        .join("\n"),
      actions: open
        ? [{ label: words.closeTask, tool: "tasks.complete", input: { id: task.id, done: true } }]
        : [],
    });
    if (rest)
      await ctx.scheduler.run({
        ...breakRun(who.userId),
        at: new Date(Date.now() + BREAK_MINUTES * 60_000).toISOString(),
      });
  };

  const offerNext = async (who: OwnerContext, last: Session): Promise<void> => {
    const words = focusWords(who.locale);
    await ctx.notify.send({
      userId: who.userId,
      key: KEY,
      urgent: true,
      title: words.breakOver,
      body: short(last.taskTitle),
      actions: [
        {
          label: words.again,
          tool: "tasks.focus_start",
          input: {
            minutes: last.plannedMinutes,
            pomodoro: true,
            ...(last.taskId && { taskId: last.taskId }),
          },
        },
      ],
    });
  };

  /** Takes the timer off: the start was taken back */
  const drop = async (who: OwnerContext): Promise<void> => {
    await ctx.scheduler.cancelRun(endRun(who.userId));
    await ctx.notify.hold(who.userId, null);
    await ctx.notify.send({
      userId: who.userId,
      key: KEY,
      urgent: true,
      title: focusWords(who.locale).cancelled,
      actions: [],
    });
  };

  const stopBreak = async (userId: string): Promise<void> => {
    await ctx.scheduler.cancelRun(breakRun(userId));
  };

  return { keep, farewell, offerNext, drop, stopBreak };
}
