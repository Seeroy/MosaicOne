"use client";

import { listSharesGivenOptions, listSharesReceivedOptions } from "@mosaic/api-client";
import { NoteBox } from "@mosaic/ui/components/note-box";
import { PageSection } from "@mosaic/ui/components/page-section";
import { HandHeart, ShareNetwork } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { EmptyShares } from "./EmptyShares";
import { GivenShareRow } from "./GivenShareRow";
import { MutedSenders } from "./MutedSenders";
import { ReceivedShareRow } from "./ReceivedShareRow";

/** Settings → Shared access: what was given, what was received, offers waiting for an answer */
export function SharingScreen() {
  const t = useTranslations("sharing");
  const received = useQuery(listSharesReceivedOptions());
  const given = useQuery(listSharesGivenOptions());
  const offers = (received.data?.items ?? []).filter((item) => item.state === "offered");
  const accepted = (received.data?.items ?? []).filter((item) => item.state === "active");
  const mine = given.data?.items ?? [];

  return (
    <SettingsPage subtitle={t("subtitle")}>
      <FailureNotice error={received.error} />
      <FailureNotice error={given.error} />

      {offers.length > 0 && (
        <PageSection title={t("offers")}>
          <NoteBox>{t("offersHint")}</NoteBox>
          <ul className="flex flex-col gap-2">
            {offers.map((share) => (
              <ReceivedShareRow key={share.id} share={share} />
            ))}
          </ul>
        </PageSection>
      )}

      <MutedSenders />

      <PageSection title={t("received")}>
        {!received.isPending && accepted.length === 0 && (
          <EmptyShares icon={HandHeart} text={t("emptyReceived")} />
        )}
        <ul className="flex flex-col gap-2">
          {accepted.map((share) => (
            <ReceivedShareRow key={share.id} share={share} />
          ))}
        </ul>
      </PageSection>

      <PageSection title={t("given")}>
        {!given.isPending && mine.length === 0 && (
          <EmptyShares icon={ShareNetwork} text={t("emptyGiven")} />
        )}
        <ul className="flex flex-col gap-2">
          {mine.map((share) => (
            <GivenShareRow key={share.id} share={share} />
          ))}
        </ul>
      </PageSection>
    </SettingsPage>
  );
}
