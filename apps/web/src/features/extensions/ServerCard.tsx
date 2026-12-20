"use client";

import { changeMcpServerMutation, type McpServer } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Cloud, HardDrives } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { ExtensionCard } from "./ExtensionCard";
import { StatusPill } from "./StatusPill";
import { useRefreshExtensions } from "./useRefreshExtensions.ts";

export function ServerCard({ server, onOpen }: { server: McpServer; onOpen: () => void }) {
  const t = useTranslations("extensions.server");
  const refresh = useRefreshExtensions();
  const change = useMutation({
    ...changeMcpServerMutation(),
    onSuccess: refresh,
    meta: OWN_FEEDBACK,
  });
  return (
    <ExtensionCard
      icon={server.transport === "stdio" ? HardDrives : Cloud}
      title={server.title}
      meta={server.address}
      description={server.description}
      enabled={server.enabled}
      pending={change.isPending}
      onToggle={(enabled) => change.mutate({ path: { id: server.id }, body: { enabled } })}
      onOpen={onOpen}
      badges={
        <>
          <StatusPill server={server} />
          {server.transport === "sse" && <Badge variant="outline">SSE</Badge>}
          <Badge variant="outline">{t("tools", { count: server.tools.length })}</Badge>
          {!server.askBeforeWrite && <Badge variant="secondary">{t("silent")}</Badge>}
        </>
      }
    >
      <FailureNotice error={change.error} />
    </ExtensionCard>
  );
}
