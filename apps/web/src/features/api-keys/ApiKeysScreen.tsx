"use client";

import { listApiTokensOptions } from "@mosaic/api-client";
import { PageSection } from "@mosaic/ui/components/page-section";
import { Button } from "@mosaic/ui/components/ui/button";
import { Key, Plus } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { NotAllowedNote } from "@/shared/rights/NotAllowedNote";
import { useMyRights } from "@/shared/rights/useMyRights.ts";
import { ApiAddressCard } from "./ApiAddressCard";
import { ApiKeyRow } from "./ApiKeyRow";
import { CreateKeyDialog } from "./CreateKeyDialog";
import { NewKeyNotice } from "./NewKeyNotice";

/** The secret is shown once, later only its prefix */
export function ApiKeysScreen() {
  const t = useTranslations("apiKeys");
  const list = useQuery(listApiTokensOptions());
  const [creating, setCreating] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const mine = useMyRights();
  const allowed = mine?.rights.apiTokens === true;
  const keys = list.data?.tokens ?? [];

  return (
    <SettingsPage
      subtitle={t("subtitle")}
      actions={
        allowed && (
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus weight="bold" aria-hidden="true" />
            {t("new")}
          </Button>
        )
      }
    >
      {secret !== null && <NewKeyNotice secret={secret} onHide={() => setSecret(null)} />}
      {mine && !allowed && <NotAllowedNote code="API_TOKENS_NOT_ALLOWED" />}
      <ApiAddressCard />
      <PageSection title={t("active")}>
        <FailureNotice error={list.error} />
        {list.isSuccess && keys.length === 0 && (
          <div className="text-muted-foreground flex flex-col items-center gap-2 py-10 text-center text-sm">
            <Key weight="duotone" className="size-8" aria-hidden="true" />
            <p className="text-foreground font-medium">{t("empty")}</p>
          </div>
        )}
        <ul className="flex flex-col gap-2">
          {keys.map((item) => (
            <ApiKeyRow key={item.id} item={item} />
          ))}
        </ul>
      </PageSection>
      <CreateKeyDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(created) => {
          setSecret(created);
          setCreating(false);
        }}
      />
    </SettingsPage>
  );
}
