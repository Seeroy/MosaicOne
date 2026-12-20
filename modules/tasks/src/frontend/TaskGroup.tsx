import { Card } from "@mosaic/ui/components/ui/card";
import type { Strings } from "./strings.ts";
import type { Group } from "./task-groups.ts";
import { TaskRow } from "./TaskRow.tsx";
import type { Task } from "./tasks-api.ts";

export function TaskGroup({
  group,
  today,
  t,
  onToggle,
  onOpen,
}: {
  group: Group;
  today: string;
  t: Strings;
  onToggle: (task: Task) => void;
  onOpen: (task: Task) => void;
}) {
  return (
    <section className="flex flex-col gap-1.5">
      {group.title !== null && (
        <h2
          className={`px-1 text-[13px] font-semibold ${group.id === "overdue" ? "text-danger" : "text-muted-foreground"}`}
        >
          {group.title}
        </h2>
      )}
      <Card className="p-1.5">
        <ul className="flex flex-col" aria-label={group.title ?? t.title}>
          {group.tasks.map((task) => (
            <li key={task.id} className="flex px-1.5">
              <TaskRow
                task={task}
                today={today}
                t={t}
                onToggle={() => onToggle(task)}
                onOpen={() => onOpen(task)}
              />
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
