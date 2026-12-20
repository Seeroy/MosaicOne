import type { Kysely, Selectable } from "kysely";
import { z } from "zod";
import type { TasksDb } from "./tasks-db.ts";

const Pauses = z.array(z.object({ from: z.string(), to: z.string() })).catch([]);

export interface Session {
  id: string;
  taskId: string | null;
  taskTitle: string;
  plannedMinutes: number;
  pomodoro: boolean;
  startedAt: Date;
  pausedAt: Date | null;
  pausedMs: number;
  pauses: z.output<typeof Pauses>;
  endedAt: Date | null;
  outcome: "completed" | "stopped" | null;
  note: string;
}

export const toSession = (row: Selectable<TasksDb["focus_session"]>): Session => ({
  id: row.id,
  taskId: row.task_id,
  taskTitle: row.task_title,
  plannedMinutes: row.planned_minutes,
  pomodoro: row.pomodoro,
  startedAt: row.started_at,
  pausedAt: row.paused_at,
  pausedMs: row.paused_ms,
  pauses: Pauses.parse(row.pauses),
  endedAt: row.ended_at,
  outcome: row.outcome,
  note: row.note,
});

export function focusSessions(db: Kysely<TasksDb>) {
  const sessions = (userId: string) =>
    db.selectFrom("focus_session").selectAll().where("user_id", "=", userId);

  const running = async (userId: string): Promise<Session | null> => {
    const row = await sessions(userId).where("ended_at", "is", null).executeTakeFirst();
    return row ? toSession(row) : null;
  };

  const byId = async (userId: string, id: string): Promise<Session | null> => {
    const row = await sessions(userId).where("id", "=", id).executeTakeFirst();
    return row ? toSession(row) : null;
  };

  const latest = async (userId: string): Promise<Session | null> => {
    const row = await sessions(userId).orderBy("started_at", "desc").limit(1).executeTakeFirst();
    return row ? toSession(row) : null;
  };

  /** Sessions that started in `[from, to)` */
  const between = async (userId: string, from: Date, to: Date): Promise<Session[]> =>
    (
      await sessions(userId)
        .where("started_at", ">=", from)
        .where("started_at", "<", to)
        .orderBy("started_at")
        .limit(500)
        .execute()
    ).map(toSession);

  return { running, byId, latest, between };
}
