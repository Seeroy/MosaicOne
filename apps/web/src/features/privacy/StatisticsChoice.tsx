"use client";

import { CaretDown, ChartLineUp } from "@phosphor-icons/react";
import { SettingRow } from "@mosaic/ui/components/setting-row";
import {
  getPrivacyOptions,
  getPrivacyQueryKey,
  previewReportOptions,
  setPrivacyMutation,
} from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";

const NEVER = ["texts", "names", "keys", "ids", "money", "ip"] as const;

/** The wizard shows it on until answered, other places show the real state (ADR-0021) */
export function StatisticsChoice({ preselected = false }: { preselected?: boolean }) {
  const t = useTranslations("privacy");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const privacy = useQuery(getPrivacyOptions());
  const [showExample, setShowExample] = useState(false);
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === "light" ? "light" : "dark";
  const preview = useQuery({ ...previewReportOptions({ query: { theme } }), enabled: showExample });
  const choose = useMutation({
    ...setPrivacyMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: getPrivacyQueryKey() }),
  });
  const data = privacy.data;
  return (
    <div className="flex flex-col gap-4">
      {data?.locked && (
        <p role="status" className="bg-accent-soft rounded-control px-4 py-3 text-sm">
          {t("locked")}
        </p>
      )}
      <SettingRow
        icon={ChartLineUp}
        title={t("send.title")}
        description={t("send.text")}
        checked={!data?.locked && (data?.send ?? preselected)}
        disabled={!data || data.locked || choose.isPending}
        onCheckedChange={(send) => choose.mutate({ body: { send } })}
      />
      <FailureNotice error={choose.error} />
      {data?.lastSentAt && (
        <p className="text-muted-foreground text-xs">
          {t("lastSent", {
            when: format.dateTime(new Date(data.lastSentAt), {
              dateStyle: "medium",
              timeStyle: "short",
            }),
          })}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setShowExample((value) => !value)}
          aria-expanded={showExample}
          className="text-accent-text flex items-center gap-1.5 self-start text-sm font-medium"
        >
          <CaretDown
            weight="bold"
            className={cn("size-3.5 transition", showExample && "rotate-180")}
          />
          {t("example")}
        </button>
        {showExample && (
          <pre className="bg-surface-warm rounded-small max-h-72 overflow-auto p-3 font-mono text-xs">
            {preview.data ? JSON.stringify(preview.data.report, null, 2) : t("loading")}
          </pre>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <h3 className="text-sm font-semibold">{t("neverTitle")}</h3>
        <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {NEVER.map((key) => (
            <li key={key}>· {t(`never.${key}`)}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
