"use client";

import { listModuleInstallRequestsOptions, type ModuleInstallRequest } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Sparkle, TerminalWindow } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { changeOf } from "../install/versions.ts";
import { InstallRequestDialog } from "./InstallRequestDialog";

/** Installs the agent or the server started; the list follows answers given in Telegram */
export function InstallRequestList() {
  const t = useTranslations("modules.requests");
  const install = useTranslations("modules.install");
  const locale = useLanguage();
  const format = useFormatter();
  const list = useQuery({
    ...listModuleInstallRequestsOptions(),
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
  });
  const [reviewing, setReviewing] = useState<string | null>(null);
  const requests = list.data?.requests ?? [];
  const open = requests.find((request) => request.id === reviewing) ?? null;

  if (list.isError) return <ProblemNotice problem={toProblem(list.error)} />;
  if (requests.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="install-requests-title">
      <div className="flex flex-col gap-1">
        <h2 id="install-requests-title" className="text-sm font-semibold">
          {t("title")}
        </h2>
        <p className="text-muted-foreground text-sm">{t("hint")}</p>
      </div>
      <ul className="flex flex-col gap-2">
        {requests.map((request: ModuleInstallRequest) => {
          const { review } = request;
          const Icon = request.source === "agent" ? Sparkle : TerminalWindow;
          return (
            <li
              key={request.id}
              className="bg-card rounded-card shadow-card flex flex-wrap items-center gap-3 p-4"
            >
              <Icon weight="duotone" className="text-accent-text size-5" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{review.name[locale]}</p>
                <p className="text-muted-foreground text-sm">
                  {install(`change.${changeOf(review)}`, {
                    from: review.installedVersion ?? "",
                    to: review.version,
                  })}{" "}
                  · {t(`source.${request.source}`)} ·{" "}
                  {t("expires", {
                    time: format.dateTime(request.expiresAt, {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    }),
                  })}
                </p>
              </div>
              <Button variant="primary" onClick={() => setReviewing(request.id)}>
                {t("review")}
              </Button>
            </li>
          );
        })}
      </ul>
      <InstallRequestDialog request={open} onClose={() => setReviewing(null)} />
    </section>
  );
}
