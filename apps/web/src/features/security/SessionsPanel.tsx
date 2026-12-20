"use client";

import {
  endOtherSessionsMutation,
  endSessionMutation,
  listSessionsOptions,
  listSessionsQueryKey,
} from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { Desktop, DeviceMobile, SignOut, X } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { describeDevice, isPhone } from "./device.ts";

/** Ending a session also closes its streams */
export function SessionsPanel() {
  const t = useTranslations("security.sessions");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const sessions = useQuery(listSessionsOptions());
  const refresh = () => queryClient.invalidateQueries({ queryKey: listSessionsQueryKey() });
  const end = useMutation({
    ...endSessionMutation(),
    onSuccess: refresh,
    meta: { success: t("ended"), error: false },
  });
  const endOthers = useMutation({
    ...endOtherSessionsMutation(),
    onSuccess: refresh,
    meta: { success: t("endedOthers"), error: false },
  });
  const rows = sessions.data?.sessions ?? [];
  const error = sessions.error ?? end.error ?? endOthers.error;

  return (
    <section
      aria-labelledby="sessions-title"
      className="bg-surface-solid rounded-card flex flex-col gap-3 p-5 shadow-sm ring-1 ring-border"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="sessions-title" className="text-lg font-semibold">
          {t("title")}
        </h2>
        <Button
          variant="outline"
          size="sm"
          disabled={rows.length < 2}
          loading={endOthers.isPending}
          onClick={() => endOthers.mutate({})}
        >
          <SignOut weight="duotone" />
          {t("endOthers")}
        </Button>
      </div>
      <p className="text-muted-foreground text-sm">{t("text")}</p>
      <FailureNotice error={error} />
      <ul className="divide-border flex flex-col divide-y">
        {rows.map((session) => {
          const Icon = isPhone(session.userAgent) ? DeviceMobile : Desktop;
          return (
            <li key={session.id} className="flex items-center gap-3 py-3">
              <span className="bg-accent-soft text-accent-text rounded-control grid size-10 shrink-0 place-items-center">
                <Icon weight="duotone" className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {describeDevice(session.userAgent) ?? t("unknown")}
                  {session.current && <Badge variant="secondary">{t("current")}</Badge>}
                </span>
                <span className="text-muted-foreground text-xs">
                  {[
                    t(`method.${session.method}`),
                    session.ip,
                    t("seen", {
                      when: format.dateTime(new Date(session.lastSeenAt), {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }),
                    }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              {!session.current && (
                <Button
                  variant="ghost"
                  size="sm"
                  loading={end.isPending && end.variables?.path.id === session.id}
                  onClick={() => end.mutate({ path: { id: session.id } })}
                >
                  <X weight="bold" aria-hidden="true" />
                  {t("end")}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
