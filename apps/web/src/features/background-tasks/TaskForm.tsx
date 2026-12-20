"use client";

import {
  type ConfirmationLevel,
  createBackgroundTaskMutation,
  listBackgroundTasksQueryKey,
  setBackgroundTaskLevelMutation,
} from "@mosaic/api-client";
import { Play } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Textarea } from "@mosaic/ui/components/ui/textarea";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { LevelMenu } from "@/features/chat/LevelMenu";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";
import { NumberField } from "./NumberField";

const GOAL_MAX = 4000;

const numberOf = (text: string): number => Number(text.replace(",", "."));

export function TaskForm({
  conversationId,
  initialGoal,
  onDone,
  onCancel,
}: {
  conversationId: string;
  initialGoal: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations("background.form");
  const task = useTranslations("background");
  const queryClient = useQueryClient();
  const [goal, setGoal] = useState(() => initialGoal.slice(0, GOAL_MAX));
  const [doneWhen, setDoneWhen] = useState("");
  const [budget, setBudget] = useState("50");
  const [hours, setHours] = useState("2");
  const [runs, setRuns] = useState("30");
  const [report, setReport] = useState("30");
  const [level, setLevel] = useState<ConfirmationLevel>("ask");

  const raise = useMutation({
    ...setBackgroundTaskLevelMutation(),
    meta: QUIET_SUCCESS,
  });
  const create = useMutation({
    ...createBackgroundTaskMutation(),
    meta: { success: task("started"), error: false },
    onSuccess: async (created) => {
      // the level is set by a separate request that needs an owner session
      if (level !== "ask")
        await raise.mutateAsync({ path: { id: created.id }, body: { level } }).catch(() => null);
      await queryClient.invalidateQueries({ queryKey: listBackgroundTasksQueryKey().slice(0, 1) });
      onDone();
    },
  });
  const refused = useFieldErrors(create.error, {
    goal: {},
    doneWhen: {},
    budgetRub: {},
    timeLimitMinutes: {},
    maxRuns: {},
    reportEveryMinutes: {},
  });
  const goalField = refused.field("goal", "task-goal");
  const doneField = refused.field("doneWhen", "task-done");
  const valid =
    goal.trim() !== "" && doneWhen.trim() !== "" && numberOf(budget) > 0 && numberOf(hours) > 0;

  return (
    <form
      ref={refused.form}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate({
          body: {
            conversationId,
            goal: goal.trim(),
            doneWhen: doneWhen.trim(),
            budgetRub: numberOf(budget),
            timeLimitMinutes: Math.round(numberOf(hours) * 60),
            maxRuns: Math.round(numberOf(runs)),
            reportEveryMinutes: Math.round(numberOf(report)),
          },
        });
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="task-goal">{t("goal")}</Label>
        <Textarea
          id="task-goal"
          value={goal}
          rows={3}
          maxLength={GOAL_MAX}
          placeholder={t("goalPlaceholder")}
          onChange={(event) => setGoal(event.target.value)}
          {...goalField.control}
        />
        {goalField.error}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="task-done">{t("doneWhen")}</Label>
        <Input
          id="task-done"
          value={doneWhen}
          maxLength={1000}
          placeholder={t("doneWhenPlaceholder")}
          onChange={(event) => setDoneWhen(event.target.value)}
          {...doneField.control}
        />
        {doneField.error}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <NumberField
          id="task-budget"
          label={t("budget")}
          value={budget}
          onChange={setBudget}
          field={refused.field("budgetRub", "task-budget")}
        />
        <NumberField
          id="task-hours"
          label={t("hours")}
          value={hours}
          onChange={setHours}
          field={refused.field("timeLimitMinutes", "task-hours")}
        />
        <NumberField
          id="task-runs"
          label={t("runs")}
          value={runs}
          onChange={setRuns}
          field={refused.field("maxRuns", "task-runs")}
        />
        <NumberField
          id="task-report"
          label={t("report")}
          value={report}
          onChange={setReport}
          field={refused.field("reportEveryMinutes", "task-report")}
        />
      </div>
      <div className="flex flex-col items-start gap-1.5">
        <span className="text-sm font-medium">{task("levelTitle")}</span>
        <LevelMenu level={level} title={task("levelTitle")} onChange={setLevel} />
        <p className="text-muted-foreground text-sm">{t("hint")}</p>
      </div>
      {refused.rest && <ProblemNotice problem={refused.rest} />}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" loading={create.isPending} disabled={!valid}>
          <Play weight="fill" aria-hidden="true" />
          {t("submit")}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
