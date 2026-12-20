"use client";

import { type BackgroundTask, getBackgroundTaskOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { PlanCard } from "@/features/chat/cards/PlanCard";
import { LevelMenu } from "@/features/chat/LevelMenu";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { TaskButtons } from "./TaskButtons";
import { TaskProgress } from "./TaskProgress";
import { TaskWrites } from "./TaskWrites";
import { useTaskActions } from "./useTaskActions.ts";
import { Disclosure } from "@mosaic/ui/components/disclosure";

export function TaskDetail({ task }: { task: BackgroundTask }) {
  const t = useTranslations("background");
  const format = useFormatter();
  const actions = useTaskActions(task.id);
  const detail = useQuery({
    ...getBackgroundTaskOptions({ path: { id: task.id } }),
    refetchInterval: task.status === "active" ? 3000 : false,
  });
  const data = detail.data;

  return (
    <div className="flex flex-col gap-4">
      <TaskProgress task={task} />
      <div className="flex flex-wrap items-center gap-3">
        <TaskButtons task={task} actions={actions} />
        {(task.status === "active" || task.status === "paused") && (
          <LevelMenu
            level={task.confirmation}
            title={t("levelTitle")}
            onChange={actions.setLevel}
          />
        )}
      </div>
      {actions.problem && <ProblemNotice problem={actions.problem} />}
      <dl className="flex flex-col gap-2 text-sm">
        <div>
          <dt className="text-muted-foreground text-xs">{t("detail.goal")}</dt>
          <dd className="whitespace-pre-wrap">{task.goal}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">{t("detail.doneWhen")}</dt>
          <dd className="whitespace-pre-wrap">{task.doneWhen}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">{t("detail.deadline")}</dt>
          <dd className="font-mono text-xs">
            {format.dateTime(new Date(task.deadlineAt), {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </dd>
        </div>
        {task.summary !== "" && (
          <div>
            <dt className="text-muted-foreground text-xs">{t("detail.report")}</dt>
            <dd className="whitespace-pre-wrap">{task.summary}</dd>
          </div>
        )}
      </dl>
      <FailureNotice error={detail.error} />
      {data && data.plan.length > 0 && <PlanCard steps={data.plan} />}
      {data && data.notes !== "" && (
        <Disclosure
          title={t("detail.notes")}
          className="text-sm"
          titleClassName="text-muted-foreground text-xs"
        >
          <p className="whitespace-pre-wrap">{data.notes}</p>
        </Disclosure>
      )}
      {data && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t("detail.writes")}</h3>
          <TaskWrites taskId={task.id} writes={data.writes} />
        </section>
      )}
    </div>
  );
}
