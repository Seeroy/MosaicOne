"use client";

import { listAiProvidersOptions, listAiProviderKindsOptions } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Plus } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AddProviderDialog } from "../ai-settings/AddProviderDialog";

export function AiStep() {
  const t = useTranslations("onboarding.ai");
  const providers = useQuery(listAiProvidersOptions());
  const kinds = useQuery(listAiProviderKindsOptions());
  const [adding, setAdding] = useState(false);
  const rows = providers.data?.providers ?? [];
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">{t("text")}</p>
      {rows.length > 0 && (
        <ul className="flex flex-col gap-2">
          {rows.map((provider) => (
            <li
              key={provider.id}
              className="bg-surface-solid rounded-control px-4 py-2.5 text-sm shadow-sm ring-1 ring-border"
            >
              {provider.name}
            </li>
          ))}
        </ul>
      )}
      <Button
        variant="outline"
        className="self-start"
        onClick={() => setAdding(true)}
        disabled={!kinds.data}
      >
        <Plus weight="bold" />
        {t("add")}
      </Button>
      <p className="text-muted-foreground text-xs">{t("noAi")}</p>
      {kinds.data && (
        <AddProviderDialog open={adding} onOpenChange={setAdding} kinds={kinds.data.kinds} />
      )}
    </div>
  );
}
