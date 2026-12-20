"use client";

import { listAiProviderKindsOptions, listAiProvidersOptions } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Plus } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { NotAllowedNote } from "@/shared/rights/NotAllowedNote";
import { useMyRights } from "@/shared/rights/useMyRights.ts";
import { AddProviderDialog } from "./AddProviderDialog";
import { ProviderRow } from "./ProviderRow";
import { SharedKeysCard } from "./SharedKeysCard";
import { SharedProviderRow } from "./SharedProviderRow";

export function ProvidersScreen() {
  const t = useTranslations("aiSettings.providers");
  const providers = useQuery(listAiProvidersOptions());
  const kinds = useQuery(listAiProviderKindsOptions());
  const [adding, setAdding] = useState(false);
  const mine = useMyRights();
  // false until known, so a person without the right never sees the button appear and go
  const ownKeys = mine?.rights.ownAiKeys === true;
  const rows = providers.data?.providers ?? [];

  return (
    <SettingsPage
      subtitle={t("subtitle")}
      actions={
        ownKeys && (
          <Button variant="primary" onClick={() => setAdding(true)} disabled={!kinds.data}>
            <Plus weight="bold" aria-hidden="true" />
            {t("add")}
          </Button>
        )
      }
    >
      {mine?.administrator === false && <SharedKeysCard />}
      {mine && !ownKeys && <NotAllowedNote code="AI_OWN_KEYS_NOT_ALLOWED" />}
      <FailureNotice error={providers.error} />
      {providers.data && rows.length === 0 && (
        <p className="text-muted-foreground bg-surface-solid border-border rounded-card border border-dashed p-6 text-center text-sm">
          {t("empty")}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {rows.map((provider) =>
          provider.shared ? (
            <SharedProviderRow key={provider.id} provider={provider} />
          ) : (
            <ProviderRow
              key={provider.id}
              provider={provider}
              kind={kinds.data?.kinds.find((item) => item.kind === provider.kind)}
            />
          ),
        )}
      </ul>
      {kinds.data && (
        <AddProviderDialog open={adding} onOpenChange={setAdding} kinds={kinds.data.kinds} />
      )}
    </SettingsPage>
  );
}
