"use client";

import type { McpServer } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Plugs, Plus } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AddServerDialog } from "./AddServerDialog";
import { EmptyList } from "./EmptyList";
import { ServerCard } from "./ServerCard";
import { ServerDialog } from "./ServerDialog";

export function ServerList({
  servers,
  loaded,
}: {
  servers: readonly McpServer[];
  loaded: boolean;
}) {
  const t = useTranslations("extensions");
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <Button variant="primary" className="self-start" onClick={() => setAdding(true)}>
        <Plus weight="bold" aria-hidden="true" />
        {t("add.server")}
      </Button>
      {loaded && servers.length === 0 && (
        <EmptyList icon={Plugs} title={t("server.empty")} hint={t("server.emptyHint")} />
      )}
      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {servers.map((server) => (
          <ServerCard key={server.id} server={server} onOpen={() => setOpenId(server.id)} />
        ))}
      </ul>
      <AddServerDialog open={adding} onClose={() => setAdding(false)} />
      <ServerDialog
        server={servers.find((server) => server.id === openId) ?? null}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
}
