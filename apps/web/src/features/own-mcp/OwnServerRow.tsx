"use client";

import {
  authorizeOwnMcpServerMutation,
  changeOwnMcpServerMutation,
  checkOwnMcpServerMutation,
  type McpServer,
  removeOwnMcpServerMutation,
} from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { Switch } from "@mosaic/ui/components/ui/switch";
import { confirmDialog } from "@mosaic/ui/modals";
import { ArrowsClockwise, Cloud, SignIn, Trash } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { StatusPill } from "@/features/extensions/StatusPill";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useRefreshOwnServers } from "./useRefreshOwnServers.ts";

export function OwnServerRow({ server, allowed }: { server: McpServer; allowed: boolean }) {
  const t = useTranslations("extensions.server");
  const own = useTranslations("rights.mcp");
  const id = useId();
  const refresh = useRefreshOwnServers();
  const shared = { onSuccess: refresh, meta: OWN_FEEDBACK };
  const change = useMutation({ ...changeOwnMcpServerMutation(), ...shared });
  const check = useMutation({ ...checkOwnMcpServerMutation(), ...shared });
  const remove = useMutation({ ...removeOwnMcpServerMutation(), ...shared });
  const authorize = useMutation({
    ...authorizeOwnMcpServerMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: async ({ url }) => {
      if (url === null) await refresh();
      else window.location.assign(url);
    },
  });
  const path = { id: server.id };
  const failed = [change, check, remove, authorize].find((item) => item.isError);
  const drop = async (): Promise<void> => {
    const confirmed = await confirmDialog({
      title: own("removeTitle", { name: server.title }),
      description: own("removeText"),
      destructive: true,
    });
    if (confirmed) remove.mutate({ path });
  };

  return (
    <li className="bg-surface-solid rounded-card ring-border flex flex-col gap-3 p-4 shadow-sm ring-1">
      <div className="flex flex-wrap items-center gap-3">
        <span className="bg-accent-soft text-accent-text rounded-small grid size-9 shrink-0 place-items-center">
          <Cloud weight="duotone" className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 basis-48">
          <h2 className="truncate text-[15px] font-semibold">{server.title}</h2>
          <p className="text-muted-foreground truncate font-mono text-xs">{server.address}</p>
        </div>
        <StatusPill server={server} />
        <Badge variant="outline">{t("tools", { count: server.tools.length })}</Badge>
      </div>
      <div className="border-border flex flex-wrap items-center gap-2 border-t pt-3">
        <Switch
          id={id}
          checked={server.enabled}
          disabled={!allowed || change.isPending}
          onCheckedChange={(enabled) => change.mutate({ path, body: { enabled } })}
        />
        <label htmlFor={id} className="text-muted-foreground mr-auto text-sm">
          {own("enabled")}
        </label>
        {server.status === "needs_auth" && (
          <Button
            variant="primary"
            size="sm"
            disabled={!allowed}
            loading={authorize.isPending}
            onClick={() => authorize.mutate({ path })}
          >
            <SignIn weight="bold" aria-hidden="true" />
            {own("signIn")}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          disabled={!allowed || server.checking}
          loading={check.isPending}
          onClick={() => check.mutate({ path })}
        >
          <ArrowsClockwise weight="bold" aria-hidden="true" />
          {own("check")}
        </Button>
        <Button variant="ghost" size="sm" loading={remove.isPending} onClick={() => void drop()}>
          <Trash weight="bold" aria-hidden="true" />
          {own("remove")}
        </Button>
      </div>
      {server.problem !== null && <ProblemNotice problem={server.problem} />}
      {failed?.error && <ProblemNotice problem={toProblem(failed.error)} />}
    </li>
  );
}
