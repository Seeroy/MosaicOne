"use client";

import { listOwnMcpServersOptions } from "@mosaic/api-client";
import { Plugs } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { EmptyList } from "@/features/extensions/EmptyList";
import { SignInNotice } from "@/features/extensions/SignInNotice";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { NotAllowedNote } from "@/shared/rights/NotAllowedNote";
import { OwnServerForm } from "./OwnServerForm";
import { OwnServerRow } from "./OwnServerRow";

const CHECK_POLL_MS = 2000;

/** MCP servers of an account that is not the administrator: reached by address, never run on the hub */
export function OwnServersScreen({ signIn }: { signIn: "done" | "failed" | null }) {
  const t = useTranslations("rights.mcp");
  const list = useQuery({
    ...listOwnMcpServersOptions(),
    // checks run in the worker, so poll until done
    refetchInterval: (query) =>
      query.state.data?.servers.some((server) => server.checking) ? CHECK_POLL_MS : false,
  });
  const servers = list.data?.servers ?? [];

  return (
    <SettingsPage subtitle={t("subtitle")}>
      {signIn !== null && <SignInNotice outcome={signIn} />}
      <FailureNotice error={list.error} />
      {list.data?.allowed === false && <NotAllowedNote code="REMOTE_MCP_NOT_ALLOWED" />}
      {list.data?.allowed && <OwnServerForm />}
      {list.data && servers.length === 0 && (
        <EmptyList icon={Plugs} title={t("empty")} hint={t("emptyHint")} />
      )}
      <ul className="flex flex-col gap-3">
        {servers.map((server) => (
          <OwnServerRow key={server.id} server={server} allowed={list.data?.allowed === true} />
        ))}
      </ul>
    </SettingsPage>
  );
}
