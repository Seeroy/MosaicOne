"use client";

import {
  authorizeMcpServerMutation,
  changeMcpServerMutation,
  checkMcpServerMutation,
  type McpServer,
  removeMcpServerMutation,
  updateMcpServerMutation,
} from "@mosaic/api-client";
import { SettingRow } from "@mosaic/ui/components/setting-row";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { confirmDialog } from "@mosaic/ui/modals";
import {
  ArrowsClockwise,
  FloppyDisk,
  HandPalm,
  SignIn,
  Trash,
  UploadSimple,
} from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { changedValues, type Draft } from "./changes.ts";
import { KeyFields } from "./KeyFields";
import { StatusPill } from "./StatusPill";
import { ToolList } from "./ToolList";
import { useRefreshExtensions } from "./useRefreshExtensions.ts";
import { Disclosure } from "@mosaic/ui/components/disclosure";
import { toastStore } from "@/shared/toast/toast-store";

export function ServerDetails({ server, onClose }: { server: McpServer; onClose: () => void }) {
  const t = useTranslations("extensions.server");
  const common = useTranslations("common");
  const [draft, setDraft] = useState<Draft>({});
  const refresh = useRefreshExtensions();
  const change = useMutation({
    ...changeMcpServerMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: async () => {
      setDraft({});
      await refresh();
    },
  });
  const check = useMutation({
    ...checkMcpServerMutation(),
    onSuccess: refresh,
    // the status line says the check is running
    meta: OWN_FEEDBACK,
  });
  const update = useMutation({
    ...updateMcpServerMutation(),
    onSuccess: refresh,
    meta: { success: t("updated"), error: false },
  });
  const remove = useMutation({
    ...removeMcpServerMutation(),
    meta: { success: t("removed"), error: false },
    onSuccess: async () => {
      onClose();
      await refresh();
    },
  });
  const authorize = useMutation({
    ...authorizeMcpServerMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: async ({ url }) => {
      if (url === null) await refresh();
      else window.location.assign(url);
    },
  });
  const path = { id: server.id };
  const values = changedValues(draft);
  const failed = [change, check, update, remove, authorize].find((item) => item.isError);

  const drop = async (): Promise<void> => {
    const sure = await confirmDialog({
      title: t("removeTitle", { name: server.title }),
      description: t("removeText"),
      destructive: true,
    });
    if (sure) remove.mutate({ path });
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill server={server} />
        {server.authorized && <Badge variant="secondary">{t("authorized")}</Badge>}
        {server.version !== null && (
          <span className="text-meta font-mono text-xs">v{server.version}</span>
        )}
      </div>
      <p className="bg-surface-warm rounded-small px-3 py-2 font-mono text-xs break-all">
        {server.address}
      </p>
      {server.checking && (
        <p role="status" className="text-muted-foreground text-sm">
          {t("checking")}
        </p>
      )}
      {server.problem !== null && <ProblemNotice problem={server.problem} />}
      {!server.checking && server.lastError !== null && (
        <Disclosure
          title={t("lastError")}
          className="bg-surface-warm rounded-small p-3 text-sm"
          titleClassName="text-accent-text"
        >
          <pre className="font-mono text-xs break-words whitespace-pre-wrap">
            {server.lastError}
          </pre>
        </Disclosure>
      )}
      {failed && <ProblemNotice problem={toProblem(failed.error)} />}

      {server.fields.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">{t("keys")}</h3>
          <KeyFields fields={server.fields} draft={draft} onChange={setDraft} />
          <Button
            variant="primary"
            className="self-end"
            disabled={Object.keys(values).length === 0}
            loading={change.isPending}
            onClick={() =>
              change.mutate(
                { path, body: { values } },
                { onSuccess: () => toastStore.show(common("saved")) },
              )
            }
          >
            <FloppyDisk weight="duotone" aria-hidden="true" />
            {t("save")}
          </Button>
        </section>
      )}

      <SettingRow
        icon={HandPalm}
        title={t("ask")}
        description={t("askHint")}
        checked={server.askBeforeWrite}
        disabled={change.isPending}
        onCheckedChange={(askBeforeWrite) => change.mutate({ path, body: { askBeforeWrite } })}
      />

      <ToolList tools={server.tools} />

      <div className="border-border flex flex-wrap gap-2 border-t pt-3">
        <Button loading={check.isPending || server.checking} onClick={() => check.mutate({ path })}>
          <ArrowsClockwise weight="bold" aria-hidden="true" />
          {t("check")}
        </Button>
        {server.transport !== "stdio" && (
          <Button loading={authorize.isPending} onClick={() => authorize.mutate({ path })}>
            <SignIn weight="duotone" aria-hidden="true" />
            {t("signIn")}
          </Button>
        )}
        {server.registryName !== null && (
          <Button loading={update.isPending} onClick={() => update.mutate({ path })}>
            <UploadSimple weight="duotone" aria-hidden="true" />
            {t("update")}
          </Button>
        )}
        <Button variant="destructive" className="ml-auto" onClick={() => void drop()}>
          <Trash weight="duotone" aria-hidden="true" />
          {t("remove")}
        </Button>
      </div>
    </>
  );
}
