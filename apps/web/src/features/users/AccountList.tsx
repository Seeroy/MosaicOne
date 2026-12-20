"use client";

import { listAccountsOptions } from "@mosaic/api-client";
import { PageSection } from "@mosaic/ui/components/page-section";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { AccountCard } from "./AccountCard";

export function AccountList() {
  const t = useTranslations("users.accounts");
  const accounts = useQuery(listAccountsOptions());
  const items = accounts.data?.items ?? [];
  return (
    <PageSection title={t("title", { count: items.length })} hint={t("privacy")}>
      <FailureNotice error={accounts.error} />
      <ul className="grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(19rem,1fr))]">
        {items.map((account) => (
          <AccountCard key={account.id} account={account} />
        ))}
      </ul>
      <p className="text-meta text-xs">{t("removal")}</p>
    </PageSection>
  );
}
