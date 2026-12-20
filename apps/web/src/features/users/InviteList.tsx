"use client";

import { listInvitesOptions } from "@mosaic/api-client";
import { Card } from "@mosaic/ui/components/ui/card";
import { PageSection } from "@mosaic/ui/components/page-section";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { InviteRow } from "./InviteRow";

export function InviteList() {
  const t = useTranslations("users.invites");
  const invites = useQuery(listInvitesOptions());
  const items = invites.data?.items ?? [];
  return (
    <PageSection title={t("title")}>
      <FailureNotice error={invites.error} />
      {invites.data && (
        <Card className="gap-0 p-0">
          {items.length === 0 ? (
            <p className="text-muted-foreground px-4 py-6 text-center text-sm">{t("empty")}</p>
          ) : (
            <ul>
              {items.map((invite) => (
                <InviteRow key={invite.id} invite={invite} />
              ))}
            </ul>
          )}
        </Card>
      )}
    </PageSection>
  );
}
