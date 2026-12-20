"use client";

import { Segmented } from "@mosaic/ui/components/segmented";
import { ClockClockwise, Plugs, Queue, Robot } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { CallJournal } from "@/features/extensions/CallJournal";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { useIsAdministrator } from "@/shared/access/useIsAdministrator.ts";
import { AgentRuns } from "./AgentRuns";
import { AutomationRuns } from "./AutomationRuns";
import { Queues } from "./Queues";

const OWN_VIEWS = ["agent", "schedule"] as const;
// the work of everybody on this installation
const HUB_VIEWS = ["calls", "queues"] as const;
const VIEWS = [...OWN_VIEWS, ...HUB_VIEWS] as const;
type View = (typeof VIEWS)[number];

const ICONS = {
  agent: Robot,
  schedule: ClockClockwise,
  calls: Plugs,
  queues: Queue,
} as const satisfies Record<View, unknown>;

export function RunsScreen() {
  const t = useTranslations("logs.runs");
  const administrator = useIsAdministrator() === true;
  const [view, setView] = useQueryState("view", parseAsStringLiteral(VIEWS).withDefault("agent"));
  const [runId, setRunId] = useQueryState("run", parseAsString);
  const views: readonly View[] = administrator ? VIEWS : OWN_VIEWS;
  const shown = views.includes(view) ? view : "agent";

  return (
    <SettingsPage subtitle={t("subtitle")}>
      <Segmented
        label={t("label")}
        value={shown}
        onChange={(next) => void setView(next)}
        options={views.map((value) => ({ value, icon: ICONS[value], label: t(`view.${value}`) }))}
      />
      {shown === "agent" && <AgentRuns runId={runId} onShowAll={() => void setRunId(null)} />}
      {shown === "schedule" && <AutomationRuns />}
      {shown === "calls" && <CallJournal />}
      {shown === "queues" && <Queues />}
    </SettingsPage>
  );
}
