import type { ColumnType, Generated } from "kysely";

/** The tables of `mod_tasks`, as the migrations leave them */
export interface TasksDb {
  task_list: {
    id: Generated<string>;
    user_id: string;
    name: string;
    created_at: Generated<Date>;
  };
  task: {
    id: Generated<string>;
    user_id: string;
    list_id: string | null;
    title: string;
    notes: Generated<string>;
    due_on: string | null;
    priority: Generated<number>;
    estimate_minutes: number | null;
    done_at: Date | null;
    rrule: string | null;
    series_start: string | null;
    spawned_id: string | null;
    planned_start: Date | null;
    planned_minutes: number | null;
    /** `<module>/<entity>` of the record another module keeps the task for */
    source_type: string | null;
    source_id: string | null;
    /** the name of that module as its button says it */
    source_label: string | null;
    created_at: Generated<Date>;
    updated_at: Generated<Date>;
  };
  task_change: {
    id: Generated<string>;
    user_id: string;
    task_id: string;
    field: string;
    old_value: string | null;
    created_at: Generated<Date>;
  };
  focus_session: {
    id: Generated<string>;
    user_id: string;
    task_id: string | null;
    task_title: string;
    planned_minutes: number;
    pomodoro: boolean;
    started_at: Date;
    paused_at: ColumnType<Date | null, Date | null | undefined, Date | null>;
    paused_ms: Generated<number>;
    /** jsonb: read parsed, written as text */
    pauses: ColumnType<unknown, string | undefined, string>;
    ended_at: ColumnType<Date | null, Date | null | undefined, Date | null>;
    outcome: ColumnType<
      "completed" | "stopped" | null,
      "completed" | "stopped" | null | undefined,
      "completed" | "stopped" | null
    >;
    note: Generated<string>;
  };
  day_goal: {
    user_id: string;
    day: string;
    task_id: string;
    state: "pinned" | "removed";
    created_at: Generated<Date>;
  };
  checklist_item: {
    id: Generated<string>;
    user_id: string;
    task_id: string;
    title: string;
    position: number;
    done_at: Date | null;
    promoted_at: Date | null;
    promoted_task_id: string | null;
    created_at: Generated<Date>;
  };
}
