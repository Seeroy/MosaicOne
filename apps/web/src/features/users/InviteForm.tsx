"use client";

import {
  createInviteMutation,
  type CreatedInvite,
  listRightsProfilesOptions,
} from "@mosaic/api-client";
import { SelectField } from "@mosaic/ui/components/select-field";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { LinkSimple } from "@phosphor-icons/react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { StepUpGate } from "@/features/modules/StepUpGate";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { NewcomerFacts } from "./NewcomerFacts";
import { RightsSummary } from "./rights/RightsSummary";
import { useRefreshAccounts } from "./useRefreshAccounts";

const USES = [1, 3, 5, 10, 20] as const;
const DAYS = [1, 3, 7, 14, 30] as const;

export function InviteForm({
  onMade,
  onCancel,
}: {
  onMade: (made: CreatedInvite) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("users.invite");
  const refresh = useRefreshAccounts();
  const create = useMutation({
    ...createInviteMutation(),
    // the links are not kept in the cache once the window is gone
    gcTime: 0,
    // the window shows both the links and a refusal
    meta: OWN_FEEDBACK,
    onSuccess: (made) => {
      onMade(made);
      return refresh();
    },
  });
  const [label, setLabel] = useState("");
  const [uses, setUses] = useState("1");
  const [days, setDays] = useState("7");
  const [profileId, setProfileId] = useState("standard");
  const profiles = useQuery(listRightsProfilesOptions());
  const rights =
    profiles.data?.items.find((item) => item.id === profileId)?.rights ?? profiles.data?.standard;
  const send = (): void =>
    create.mutate({
      body: {
        label,
        maxUses: Number(uses),
        expiresInDays: Number(days),
        profileId: profileId === "standard" ? null : profileId,
      },
    });
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    send();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>{t("text")}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="invite-label">{t("label")}</Label>
        <Input
          id="invite-label"
          maxLength={80}
          placeholder={t("labelPlaceholder")}
          value={label}
          onChange={(event) => setLabel(event.target.value)}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="invite-uses">{t("uses")}</Label>
          <SelectField
            id="invite-uses"
            value={uses}
            onValueChange={setUses}
            options={USES.map((count) => ({
              value: String(count),
              label: t("usesOption", { count }),
            }))}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="invite-days">{t("days")}</Label>
          <SelectField
            id="invite-days"
            value={days}
            onValueChange={setDays}
            options={DAYS.map((count) => ({
              value: String(count),
              label: t("daysOption", { count }),
            }))}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="invite-profile">{t("profile")}</Label>
        <SelectField
          id="invite-profile"
          value={profileId}
          onValueChange={setProfileId}
          options={[
            { value: "standard", label: t("standard") },
            ...(profiles.data?.items.map((item) => ({ value: item.id, label: item.name })) ?? []),
          ]}
        />
        {rights && <RightsSummary rights={rights} />}
      </div>
      <NewcomerFacts />
      {create.isError && <StepUpGate error={create.error} onOpened={send} />}
      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" variant="primary" loading={create.isPending}>
          <LinkSimple weight="bold" aria-hidden="true" />
          {t("create")}
        </Button>
      </DialogFooter>
    </form>
  );
}
