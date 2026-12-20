import { addDays, type ModuleCtx, ModuleError, type OwnerContext, todayIn } from "@mosaic/sdk";
import type { Kysely } from "kysely";
import { z } from "zod";
import { minutesOf, remainingMs, workedMs } from "./focus.ts";
import { focusNotices } from "./focus-notices.ts";
import { focusSessions, type Session, toSession } from "./focus-sessions.ts";
import { dayBounds } from "./plan-time.ts";
import { TaskNotFound } from "./present.ts";
import type { TasksDb } from "./tasks-db.ts";
import type { TasksStore } from "./tasks-store.ts";

class FocusRunning extends ModuleError {
  constructor() {
    super("FOCUS_RUNNING", {}, "A focus session is already running: stop it first");
  }
}

class NoFocus extends ModuleError {
  constructor() {
    super("FOCUS_NOT_RUNNING", {}, "No focus session is running");
  }
}

export type Who = OwnerContext;

const Stopped = z.object({ id: z.string(), pausedAt: z.string().nullable().catch(null) });

export function createFocus(ctx: ModuleCtx, db: Kysely<TasksDb>, store: TasksStore) {
  const { running, byId, latest, between } = focusSessions(db);
  const notices = focusNotices(ctx, store);

  /** Ends the running session; null when somebody else ended it first */
  const close = async (
    who: Who,
    session: Session,
    outcome: "completed" | "stopped",
    endedAt: Date,
    note: string,
  ): Promise<Session | null> => {
    const row = await db
      .updateTable("focus_session")
      .set({
        // a session ended while paused ends where the pause began
        ended_at: session.pausedAt ?? endedAt,
        paused_at: null,
        outcome,
        note,
      })
      .where("id", "=", session.id)
      .where("user_id", "=", who.userId)
      .where("ended_at", "is", null)
      .returningAll()
      .executeTakeFirst();
    if (!row) return null;
    const closed = toSession(row);
    await notices.farewell(who, closed);
    if (outcome === "completed")
      await ctx.events.emit(
        "tasks.focus_completed",
        { id: closed.id, taskId: closed.taskId, minutes: closed.plannedMinutes },
        { userId: who.userId },
      );
    return closed;
  };

  /** The running session; one whose time is up is completed on the way, in case its run was late or lost */
  const active = async (who: Who): Promise<Session | null> => {
    const session = await running(who.userId);
    if (!session || session.pausedAt) return session;
    const now = new Date();
    if (remainingMs(session, now) > 1000) return session;
    const reached = new Date(
      session.startedAt.getTime() + session.pausedMs + session.plannedMinutes * 60_000,
    );
    await close(who, session, "completed", reached < now ? reached : now, "");
    return null;
  };

  const start = async (
    who: Who,
    input: { taskId?: string | undefined; minutes: number; pomodoro: boolean },
  ): Promise<Session> => {
    if (await active(who)) throw new FocusRunning();
    const task = input.taskId ? await store.get(who.userId, input.taskId) : null;
    if (input.taskId && !task) throw new TaskNotFound();
    const row = await db
      .insertInto("focus_session")
      .values({
        user_id: who.userId,
        task_id: task?.id ?? null,
        task_title: task?.title ?? "",
        planned_minutes: input.minutes,
        pomodoro: input.pomodoro,
        started_at: new Date(),
      })
      // a concurrent start won the one running session
      .onConflict((conflict) => conflict.doNothing())
      .returningAll()
      .executeTakeFirst();
    if (!row) throw new FocusRunning();
    const session = toSession(row);
    await ctx.kv.set(who.userId, "focus:started", session.id);
    await notices.stopBreak(who.userId);
    await notices.keep(who, session);
    await ctx.events.emit(
      "tasks.focus_started",
      { id: session.id, taskId: session.taskId, minutes: session.plannedMinutes },
      { userId: who.userId },
    );
    return session;
  };

  /** Takes a start back: the session leaves no record */
  const undoStart = async (who: Who): Promise<boolean> => {
    const id = await ctx.kv.get(who.userId, "focus:started");
    if (typeof id !== "string") return false;
    const removed = await db
      .deleteFrom("focus_session")
      .where("user_id", "=", who.userId)
      .where("id", "=", id)
      .executeTakeFirst();
    await ctx.kv.delete(who.userId, "focus:started");
    if (removed.numDeletedRows === 0n) return false;
    await notices.drop(who);
    return true;
  };

  const pause = async (who: Who, paused: boolean): Promise<Session> => {
    const session = await active(who);
    if (!session) throw new NoFocus();
    if ((session.pausedAt !== null) === paused) return session;
    const now = new Date();
    const row = await db
      .updateTable("focus_session")
      .set(
        session.pausedAt
          ? {
              paused_at: null,
              paused_ms: session.pausedMs + now.getTime() - session.pausedAt.getTime(),
              pauses: JSON.stringify([
                ...session.pauses,
                { from: session.pausedAt.toISOString(), to: now.toISOString() },
              ]),
            }
          : { paused_at: now },
      )
      .where("id", "=", session.id)
      .where("user_id", "=", who.userId)
      .where("ended_at", "is", null)
      .returningAll()
      .executeTakeFirst();
    if (!row) throw new NoFocus();
    const changed = toSession(row);
    await notices.keep(who, changed);
    return changed;
  };

  const stop = async (who: Who, note: string): Promise<Session> => {
    const session = await active(who);
    const closed = session && (await close(who, session, "stopped", new Date(), note));
    if (!closed) throw new NoFocus();
    await ctx.kv.set(who.userId, "focus:stopped", {
      id: closed.id,
      pausedAt: session.pausedAt?.toISOString() ?? null,
    });
    return closed;
  };

  /** Takes a stop back: the session runs on as if nothing had happened */
  const undoStop = async (who: Who): Promise<boolean> => {
    const stored = Stopped.safeParse(await ctx.kv.get(who.userId, "focus:stopped"));
    if (!stored.success || (await running(who.userId))) return false;
    const { id, pausedAt } = stored.data;
    await db
      .updateTable("focus_session")
      .set({
        ended_at: null,
        outcome: null,
        paused_at: pausedAt === null ? null : new Date(pausedAt),
      })
      .where("user_id", "=", who.userId)
      .where("id", "=", id)
      .execute();
    await ctx.kv.delete(who.userId, "focus:stopped");
    const session = await byId(who.userId, id);
    if (!session) return false;
    await notices.keep(who, session);
    return true;
  };

  /** The break of a pomodoro is over: offers the next one */
  const breakOver = async (who: Who): Promise<boolean> => {
    if (await running(who.userId)) return false;
    const last = await latest(who.userId);
    if (!last?.pomodoro) return false;
    await notices.offerNext(who, last);
    return true;
  };

  /** Minutes worked today and over the last seven days */
  const stats = async (who: Who): Promise<{ today: number; week: number }> => {
    const date = todayIn(who.timeZone);
    const [dayStart, dayEnd] = dayBounds(date, who.timeZone);
    const [weekStart] = dayBounds(addDays(date, -6), who.timeZone);
    const week = await between(who.userId, weekStart, dayEnd);
    const now = new Date();
    const sum = (list: readonly Session[]): number =>
      minutesOf(list.reduce((total, session) => total + workedMs(session, now), 0));
    return {
      today: sum(week.filter((session) => session.startedAt >= dayStart)),
      week: sum(week),
    };
  };

  return { active, start, undoStart, pause, stop, undoStop, breakOver, between, stats };
}

export type Focus = ReturnType<typeof createFocus>;
