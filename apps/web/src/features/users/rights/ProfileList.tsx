"use client";

import { listRightsProfilesOptions } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { PageSection } from "@mosaic/ui/components/page-section";
import { Plus } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { ProfileDialog } from "./ProfileDialog";
import { ProfileRow } from "./ProfileRow";

/** The sets of rights invitations are made with */
export function ProfileList() {
  const t = useTranslations("users.profiles");
  const list = useQuery(listRightsProfilesOptions());
  // null: closed; "new" or the id of the one open
  const [open, setOpen] = useState<string | null>(null);
  const items = list.data?.items ?? [];
  const standard = list.data?.standard;

  return (
    <PageSection
      title={t("title")}
      actions={
        <Button size="sm" disabled={!standard} onClick={() => setOpen("new")}>
          <Plus weight="bold" aria-hidden="true" />
          {t("add")}
        </Button>
      }
    >
      <p className="text-muted-foreground text-[13px]">{t("text")}</p>
      <FailureNotice error={list.error} />
      {items.length > 0 && (
        <ul className="bg-surface-solid rounded-card ring-border overflow-hidden shadow-sm ring-1">
          {items.map((profile) => (
            <ProfileRow key={profile.id} profile={profile} onOpen={() => setOpen(profile.id)} />
          ))}
        </ul>
      )}
      {open !== null && standard && (
        <ProfileDialog
          profile={items.find((item) => item.id === open) ?? null}
          start={standard}
          onClose={() => setOpen(null)}
        />
      )}
    </PageSection>
  );
}
