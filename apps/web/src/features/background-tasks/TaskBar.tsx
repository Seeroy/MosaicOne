"use client";

import { useTranslations } from "next-intl";
import { TaskRow } from "./TaskRow";
import { useBackgroundTasks } from "./useBackgroundTasks.ts";

export function TaskBar({ conversationId }: { conversationId: string }) {
  const t = useTranslations("background");
  const tasks = useBackgroundTasks(conversationId);
  if (tasks.length === 0) return null;
  return (
    <ul aria-label={t("list")} className="flex max-h-[30dvh] flex-col gap-1.5 overflow-y-auto">
      {tasks.map((task) => (
        <TaskRow key={task.id} task={task} />
      ))}
    </ul>
  );
}
