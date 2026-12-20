import { addDays } from "@mosaic/sdk/frontend";
import { Button } from "@mosaic/ui/components/ui/button";
import { CalendarX, CaretRight, Warning } from "@phosphor-icons/react";
import type { DayPlan } from "./plan-api.ts";
import type { Strings } from "./strings.ts";

/** The tasks that did not fit into the day, each with a way out */
export function PlanUnplaced({
  tasks,
  date,
  busy,
  t,
  onPostpone,
}: {
  tasks: DayPlan["unplaced"];
  date: string;
  busy: boolean;
  t: Strings;
  onPostpone: (taskId: string, dueOn: string | null) => void;
}) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="flex items-center gap-1.5 text-[13px] font-semibold">
        <Warning weight="duotone" className="text-danger size-4" aria-hidden="true" />
        {t["view.unplaced"]}
      </h3>
      <ul className="flex flex-col gap-1">
        {tasks.map((task) => (
          <li key={task.taskId} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{task.title}</span>
            <span className="text-muted-foreground text-xs">{t[`unplaced.${task.reason}`]}</span>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => onPostpone(task.taskId, addDays(date, 1))}
            >
              <CaretRight weight="bold" aria-hidden="true" />
              {t["plan.nextDay"]}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => onPostpone(task.taskId, null)}
            >
              <CalendarX weight="bold" aria-hidden="true" />
              {t["view.clearDue"]}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
