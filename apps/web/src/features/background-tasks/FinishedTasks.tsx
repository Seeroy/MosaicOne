"use client";

import { listBackgroundTasksOptions } from "@mosaic/api-client";
import { CaretDown, CheckCircle, StopCircle } from "@phosphor-icons/react";
import { cn } from "@mosaic/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { TaskDetail } from "./TaskDetail";

export function FinishedTasks({ conversationId }: { conversationId: string }) {
  const t = useTranslations("background");
  const format = useFormatter();
  const [openId, setOpenId] = useState<string | null>(null);
  const query = useQuery(
    listBackgroundTasksOptions({ query: { conversationId, finished: "true" } }),
  );
  if (query.error) return <ProblemNotice problem={toProblem(query.error)} />;
  const tasks = query.data?.tasks ?? [];
  if (tasks.length === 0) return null;
  return (
    <section className="border-border flex flex-col gap-2 border-t pt-4">
      <h3 className="text-sm font-medium">{t("finished")}</h3>
      <ul className="flex flex-col gap-1.5">
        {tasks.map((task) => {
          const open = task.id === openId;
          const Icon = task.status === "done" ? CheckCircle : StopCircle;
          return (
            <li key={task.id} className="bg-card rounded-card shadow-sm">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : task.id)}
                className="focus-visible:ring-ring rounded-card flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left outline-none focus-visible:ring-2"
              >
                <Icon weight="duotone" className="text-accent-text size-4 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-sm">{task.title}</span>
                {task.finishedAt && (
                  <span className="text-meta font-mono text-xs">
                    {format.dateTime(new Date(task.finishedAt), { day: "numeric", month: "short" })}
                  </span>
                )}
                <CaretDown
                  weight="bold"
                  aria-hidden
                  className={cn(
                    "size-3 shrink-0 transition-transform motion-reduce:transition-none",
                    open && "rotate-180",
                  )}
                />
              </button>
              {open && (
                <div className="px-3 pb-3">
                  <TaskDetail task={task} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
