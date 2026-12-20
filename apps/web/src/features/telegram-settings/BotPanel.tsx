"use client";

import { Segmented } from "@mosaic/ui/components/segmented";
import {
  checkTelegramMutation,
  dropTelegramTokenMutation,
  getTelegramProfileOptions,
  getTelegramProfileQueryKey,
  reconnectTelegramMutation,
  setTelegramModeMutation,
  type TelegramConnection,
  type TelegramMode,
} from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  ArrowsClockwise,
  Key,
  PlugsConnected,
  Robot,
  WebhooksLogo,
  Power,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { StepUpGate } from "@/features/modules/StepUpGate";
import { OWN_FEEDBACK, QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { Panel } from "./Panel";
import { BotTokenDialog } from "./BotTokenDialog";

const MODES: readonly TelegramMode[] = ["webhook", "polling", "off"];
const MODE_ICONS = { webhook: WebhooksLogo, polling: ArrowsClockwise, off: Power } as const;

interface BotPanelProps {
  connection: TelegramConnection;
  onSaved: (next: TelegramConnection) => void;
}

export function BotPanel({ connection, onSaved }: BotPanelProps) {
  const t = useTranslations("telegramSettings.bot");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const profile = useQuery(getTelegramProfileOptions());
  const saved = (next: TelegramConnection): void => {
    onSaved(next);
    void queryClient.invalidateQueries({ queryKey: getTelegramProfileQueryKey() });
  };
  const check = useMutation({ ...checkTelegramMutation(), meta: OWN_FEEDBACK });
  const reconnect = useMutation({
    ...reconnectTelegramMutation(),
    onSuccess: saved,
    meta: { success: t("reconnected") },
  });
  const mode = useMutation({
    ...setTelegramModeMutation(),
    onSuccess: saved,
    meta: QUIET_SUCCESS,
  });
  const drop = useMutation({
    ...dropTelegramTokenMutation(),
    onSuccess: saved,
    meta: { success: t("tokenDropped") },
  });
  const [editing, setEditing] = useState(false);
  const identity = profile.data?.identity;
  const avatar = profile.data?.avatar;
  const fault = connection.lastError;

  return (
    <Panel
      id="bot-title"
      tour="telegram-bot"
      icon={Robot}
      title={t("title")}
      aside={
        <Badge variant={connection.receiving ? "secondary" : "outline"}>
          {connection.receiving ? t("receiving") : t("notReceiving")}
        </Badge>
      }
    >
      <div className="flex items-center gap-3">
        {avatar ? (
          // data URL from our api, nothing to optimize
          // oxlint-disable-next-line nextjs/no-img-element
          <img src={avatar} alt="" className="size-14 rounded-full" />
        ) : (
          <span className="bg-accent-soft text-accent-text grid size-14 shrink-0 place-items-center rounded-full">
            <Robot weight="duotone" className="size-7" />
          </span>
        )}
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{identity?.name ?? t("noBot")}</span>
          {identity && (
            <a
              className="text-accent-text truncate font-mono text-sm"
              href={`https://t.me/${identity.username}`}
              target="_blank"
              rel="noreferrer"
            >
              @{identity.username}
            </a>
          )}
          <span className="text-meta text-xs">
            {t(`source.${connection.tokenSource}`)}
            {connection.botId && ` · id ${connection.botId}`}
          </span>
        </div>
      </div>
      {profile.data?.error && <ProblemNotice problem={{ code: profile.data.error }} />}

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          <Key weight="duotone" />
          {connection.tokenSource === "none" ? t("addToken") : t("replaceToken")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={connection.botId === null}
          loading={check.isPending}
          onClick={() => check.mutate({})}
        >
          <PlugsConnected weight="duotone" />
          {t("check")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          loading={reconnect.isPending}
          onClick={() => reconnect.mutate({})}
        >
          <ArrowsClockwise weight="duotone" />
          {t("reconnect")}
        </Button>
        {connection.tokenSource === "settings" && (
          <Button
            variant="ghost"
            size="sm"
            loading={drop.isPending}
            onClick={() => drop.mutate({})}
          >
            {connection.environmentToken ? t("backToEnvironment") : t("removeToken")}
          </Button>
        )}
      </div>
      {drop.isError && <StepUpGate error={drop.error} onOpened={() => drop.reset()} />}

      <FailureNotice error={check.error} />
      {check.data && (
        <div role="status" className="bg-surface-warm rounded-control flex flex-col gap-1 p-3">
          <p className="text-sm font-medium">{check.data.ok ? t("checkOk") : t("checkFailed")}</p>
          {check.data.webhook && (
            <p className="text-meta font-mono text-xs break-all">
              {t("webhookNow", { url: check.data.webhook.url || t("noWebhook") })}
              {" · "}
              {t("pending", { count: check.data.webhook.pendingUpdates })}
            </p>
          )}
          {check.data.webhook && !check.data.webhook.matches && (
            <p className="text-sm">{t("webhookMismatch")}</p>
          )}
          {check.data.webhook?.lastError && (
            <p className="text-muted-foreground text-xs">{check.data.webhook.lastError}</p>
          )}
          {check.data.error && <ProblemNotice problem={{ code: check.data.error }} />}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <span id="mode-label" className="text-sm font-medium">
          {t("mode.label")}
        </span>
        <div
          role="group"
          aria-labelledby="mode-label"
          className="flex flex-wrap items-center gap-2"
        >
          <Segmented
            label={t("mode.label")}
            value={connection.mode}
            onChange={(value) => mode.mutate({ body: { mode: value } })}
            options={MODES.map((value) => ({
              value,
              icon: MODE_ICONS[value],
              label: t(`mode.${value}`),
              disabled: mode.isPending || (value === "webhook" && !connection.webhookPossible),
            }))}
          />
          {connection.modeSource === "settings" && (
            <Button size="sm" variant="ghost" onClick={() => mode.mutate({ body: { mode: null } })}>
              {t("mode.environment")}
            </Button>
          )}
        </div>
        <p className="text-muted-foreground text-xs">
          {connection.webhookPossible ? t("mode.hint") : t("mode.needsHttps")}
        </p>
        {mode.isError && <StepUpGate error={mode.error} onOpened={() => mode.reset()} />}
      </div>

      {fault && (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">
            {t("lastError", {
              when: format.dateTime(new Date(fault.at), {
                dateStyle: "medium",
                timeStyle: "short",
              }),
            })}
          </span>
          <ProblemNotice problem={{ code: fault.code }} />
          <p className="text-meta font-mono text-xs break-all">{fault.detail}</p>
        </div>
      )}

      <p className="text-muted-foreground text-sm">{t("botFather")}</p>

      <BotTokenDialog open={editing} onOpenChange={setEditing} onSaved={saved} />
    </Panel>
  );
}
