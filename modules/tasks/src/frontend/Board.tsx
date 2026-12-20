import { addDays } from "@mosaic/sdk/frontend";
import { MovingGroup, MovingItem, MovingList } from "@mosaic/ui/components/moving-list";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Card } from "@mosaic/ui/components/ui/card";
import { CalendarDots, FolderSimple } from "@phosphor-icons/react";
import { useState } from "react";
import type { Strings } from "./strings.ts";
import { BUCKETS, bucketOf } from "../due-buckets.ts";
import { dayOfBucket, type ListInfo, type Task } from "./tasks-api.ts";
import { TaskRow } from "./TaskRow.tsx";
import { useTaskChanges } from "./useTasks.ts";

type Grouping = "due" | "list";

interface Column {
  id: string;
  title: string;
  tasks: Task[];
  /** what a drop here changes; absent for a column nothing can be dropped into */
  drop?: (task: Task) => void;
}

const NO_LIST = "none";

/** the card of the task makes the same change, for phones and keyboards */
export function Board({
  tasks,
  lists,
  today,
  t,
  onToggle,
  onOpen,
}: {
  tasks: readonly Task[];
  lists: readonly ListInfo[];
  today: string;
  t: Strings;
  onToggle: (task: Task) => void;
  onOpen: (task: Task) => void;
}) {
  const { change } = useTaskChanges();
  const [grouping, setGrouping] = useState<Grouping>("due");
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const weekEnd = addDays(today, 7);
  const byDue = (): Column[] =>
    BUCKETS.map((bucket) => {
      const day = dayOfBucket(bucket, today);
      return {
        id: bucket,
        title: t[`bucket.${bucket}`],
        tasks: tasks.filter((task) => bucketOf(task.dueOn, today, weekEnd) === bucket),
        ...(day !== undefined && {
          drop: (task: Task) => {
            if (bucketOf(task.dueOn, today, weekEnd) === bucket) return;
            void change(task.id, { dueOn: day }, { dueOn: task.dueOn }, t.moved);
          },
        }),
      };
    });

  const byList = (): Column[] =>
    [{ id: NO_LIST, name: t.noList }, ...lists].map((list) => {
      const listId = list.id === NO_LIST ? null : list.id;
      return {
        id: list.id,
        title: list.name,
        tasks: tasks.filter((task) => task.listId === listId),
        drop: (task: Task) => {
          if (task.listId === listId) return;
          void change(task.id, { listId }, { listId: task.listId }, t.movedList);
        },
      };
    });

  const columns = grouping === "due" ? byDue() : byList();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <Segmented
        label={t.boardBy}
        value={grouping}
        onChange={setGrouping}
        options={[
          { value: "due", label: t.byDue, icon: CalendarDots },
          { value: "list", label: t.byList, icon: FolderSimple },
        ]}
      />
      <MovingGroup>
        <div className="flex min-h-0 flex-1 snap-x gap-3 overflow-x-auto pb-2">
          {columns.map((column) => (
            <Card
              key={column.id}
              role="group"
              aria-label={column.title}
              onDragOver={(event) => {
                if (!column.drop || dragged === null) return;
                event.preventDefault();
                setOver(column.id);
              }}
              onDragLeave={() => setOver((current) => (current === column.id ? null : current))}
              onDrop={(event) => {
                event.preventDefault();
                const task = tasks.find((candidate) => candidate.id === dragged);
                setOver(null);
                setDragged(null);
                if (task) column.drop?.(task);
              }}
              className={`min-h-48 w-72 shrink-0 snap-start gap-2 p-2.5 ${over === column.id ? "ring-ring ring-2" : ""}`}
            >
              <h2 className="flex items-center justify-between px-1.5 pt-0.5 text-[13px] font-semibold">
                <span className={column.id === "overdue" ? "text-danger" : undefined}>
                  {column.title}
                </span>
                <span className="text-muted-foreground font-mono text-xs">
                  {column.tasks.length}
                </span>
              </h2>
              <MovingList className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
                {column.tasks.map((task) => (
                  <MovingItem key={task.id} id={task.id}>
                    <div
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", task.id);
                        setDragged(task.id);
                      }}
                      onDragEnd={() => {
                        setDragged(null);
                        setOver(null);
                      }}
                      className={`border-border bg-surface-solid rounded-control flex cursor-grab border p-1.5 shadow-sm active:cursor-grabbing ${dragged === task.id ? "opacity-50" : ""}`}
                    >
                      <TaskRow
                        task={task}
                        today={today}
                        t={t}
                        onToggle={() => onToggle(task)}
                        onOpen={() => onOpen(task)}
                      />
                    </div>
                  </MovingItem>
                ))}
              </MovingList>
            </Card>
          ))}
        </div>
      </MovingGroup>
    </div>
  );
}
