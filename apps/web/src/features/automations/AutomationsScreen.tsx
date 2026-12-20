"use client";

import { ClockClockwise, Pause, Play, Check } from "@phosphor-icons/react";
import {
  listAutomationsOptions,
  listAutomationsQueryKey,
  updateAutomationMutation,
} from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Switch } from "@mosaic/ui/components/ui/switch";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { toastStore } from "@/shared/toast/toast-store";

/** rows of the core are worded here, the stored title is in English */
const CORE_TITLES = new Map<string, "briefMorning" | "briefEvening" | "eveningTalk" | "memoryTidy">(
  [
    ["brief.morning", "briefMorning"],
    ["brief.evening", "briefEvening"],
    ["ask.evening", "eveningTalk"],
    ["memory.tidy", "memoryTidy"],
  ],
);

export function AutomationsScreen() {
  const t = useTranslations("automations");
  const common = useTranslations("common");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const query = useQuery(listAutomationsOptions());
  const update = useMutation({
    ...updateAutomationMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listAutomationsQueryKey() }),
  });
  const [draft, setDraft] = useState<Record<string, string>>({});
  const rows = query.data?.automations ?? [];

  return (
    <SettingsPage subtitle={t("subtitle")}>
      <FailureNotice error={query.error} />
      <FailureNotice error={update.error} />

      {!query.isPending && rows.length === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-14 text-center text-sm">
          <ClockClockwise weight="duotone" className="size-8" aria-hidden="true" />
          <p className="text-foreground font-medium">{t("empty")}</p>
          <p>{t("emptyHint")}</p>
        </div>
      )}

      <ul className="flex flex-col gap-2" aria-label={t("title")}>
        {rows.map((row) => {
          const value = draft[row.id] ?? row.time ?? "";
          const changed = row.time !== null && value !== row.time;
          const titleKey = row.source === "core" ? CORE_TITLES.get(row.key) : undefined;
          return (
            <li
              key={row.id}
              className="border-border rounded-control flex flex-wrap items-center gap-3 border px-4 py-3"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span className="text-[15px] font-medium">
                    {titleKey === undefined ? row.title : t(titleKey)}
                  </span>
                  <Badge variant={row.paused ? "outline" : "secondary"}>
                    {row.paused ? t("paused") : t("active")}
                  </Badge>
                </div>
                <p className="text-muted-foreground text-sm">
                  {row.source === "core"
                    ? t("sourceCore")
                    : t("sourceModule", { slug: row.source.slice(row.source.indexOf(":") + 1) })}
                  {row.nextFireAt && !row.paused && (
                    <>
                      {" · "}
                      {t("next")}{" "}
                      <time
                        dateTime={new Date(row.nextFireAt).toISOString()}
                        className="font-mono text-xs"
                      >
                        {format.dateTime(new Date(row.nextFireAt), {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: row.timeZone,
                        })}
                      </time>
                    </>
                  )}
                </p>
              </div>

              {row.skipHolidays !== null && (
                <div className="flex items-center gap-2">
                  <Switch
                    id={`holidays-${row.id}`}
                    checked={row.skipHolidays}
                    disabled={update.isPending}
                    onCheckedChange={(skipHolidays) =>
                      update.mutate({ path: { id: row.id }, body: { skipHolidays } })
                    }
                  />
                  <Label htmlFor={`holidays-${row.id}`} className="text-sm">
                    {t("skipHolidays")}
                  </Label>
                </div>
              )}
              {row.editable && (
                <div className="flex items-center gap-2">
                  <Input
                    type="time"
                    aria-label={t("time")}
                    className="w-28 font-mono"
                    value={value}
                    onChange={(event) => setDraft({ ...draft, [row.id]: event.target.value })}
                  />
                  {changed && (
                    <Button
                      size="sm"
                      loading={update.isPending}
                      onClick={() =>
                        update.mutate(
                          { path: { id: row.id }, body: { time: value } },
                          {
                            onSuccess: () => {
                              setDraft({});
                              toastStore.show(common("saved"));
                            },
                          },
                        )
                      }
                    >
                      <Check weight="bold" aria-hidden="true" />
                      {t("save")}
                    </Button>
                  )}
                </div>
              )}
              <Button
                variant="ghost"
                size="sm"
                loading={update.isPending}
                onClick={() =>
                  update.mutate({ path: { id: row.id }, body: { paused: !row.paused } })
                }
              >
                {row.paused ? <Play weight="duotone" /> : <Pause weight="duotone" />}
                {row.paused ? t("resume") : t("pause")}
              </Button>
            </li>
          );
        })}
      </ul>
    </SettingsPage>
  );
}
