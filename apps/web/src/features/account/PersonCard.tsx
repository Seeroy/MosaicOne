"use client";

import {
  getAccountProfileOptions,
  getAccountProfileQueryKey,
  setAccountProfileMutation,
} from "@mosaic/api-client";
import { PersonAvatar } from "@mosaic/ui/components/person-avatar";
import { SwitchLine } from "@mosaic/ui/components/switch-line";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { ArrowCounterClockwise, Check, TelegramLogo } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { type FormEvent, useId, useState } from "react";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";

/** Who the hub shows: the name, handle and picture, where they come from and the switch that stops it */
export function PersonCard() {
  const t = useTranslations("account.person");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const nameId = useId();
  const profile = useQuery(getAccountProfileOptions());
  const save = useMutation({
    ...setAccountProfileMutation(),
    meta: INLINE_ERROR,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: getAccountProfileQueryKey() }),
  });
  const [draft, setDraft] = useState<string | null>(null);
  const data = profile.data;
  const own = data?.nameEdited === true ? data.name : null;
  const typed = draft ?? own ?? "";
  const changed = data !== undefined && typed.trim() !== (own ?? "");
  const telegramName = [data?.firstName, data?.lastName].filter(Boolean).join(" ");

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (!data || !changed || typed.trim() === "") return;
    save.mutate(
      { body: { fromTelegram: data.fromTelegram, name: typed.trim() } },
      { onSuccess: () => setDraft(null) },
    );
  };

  return (
    <section
      aria-labelledby="person-title"
      className="bg-surface-solid rounded-card flex flex-col gap-4 p-5 shadow-sm ring-1 ring-border"
    >
      <h2 id="person-title" className="text-lg font-semibold">
        {t("title")}
      </h2>
      <div className="flex items-center gap-4">
        <PersonAvatar name={data?.name} src={data?.avatar} className="size-16 text-xl" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-base font-medium">{data?.name ?? ""}</span>
          <span className="text-muted-foreground truncate text-sm">
            {data?.username != null ? `@${data.username}` : t("noUsername")}
          </span>
          {data && (
            <span className="text-meta flex items-center gap-1.5 text-xs">
              <TelegramLogo weight="duotone" className="size-3.5 shrink-0" aria-hidden="true" />
              {data.nameEdited ? t("sourceOwn") : t("source")}
              {telegramName !== "" &&
                data.nameEdited &&
                ` · ${t("telegramName", { name: telegramName })}`}
            </span>
          )}
        </div>
      </div>
      {data?.avatar === null && <p className="text-muted-foreground text-[13px]">{t("noPhoto")}</p>}
      <div className="border-border rounded-control border">
        <SwitchLine
          title={t("fromTelegram")}
          note={t("fromTelegramText")}
          checked={data?.fromTelegram ?? true}
          onChange={(fromTelegram) => {
            if (data) save.mutate({ body: { fromTelegram, name: own } });
          }}
        />
      </div>
      {data && data.fromTelegram && (
        <p className="text-meta text-xs">
          {data.syncedAt
            ? t("synced", { date: format.dateTime(new Date(data.syncedAt), { dateStyle: "long" }) })
            : t("notSynced")}
        </p>
      )}
      <form className="flex flex-col gap-1.5" onSubmit={submit}>
        <Label htmlFor={nameId}>{t("ownName")}</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id={nameId}
            value={typed}
            maxLength={120}
            onChange={(event) => setDraft(event.target.value)}
            className="max-w-xs"
            autoComplete="off"
          />
          <Button type="submit" disabled={!changed || typed.trim() === ""} loading={save.isPending}>
            <Check weight="bold" aria-hidden="true" />
            {t("save")}
          </Button>
          {own !== null && (
            <Button
              type="button"
              variant="outline"
              loading={save.isPending}
              onClick={() => {
                if (data) save.mutate({ body: { fromTelegram: data.fromTelegram, name: null } });
              }}
            >
              <ArrowCounterClockwise weight="bold" aria-hidden="true" />
              {t("reset")}
            </Button>
          )}
        </div>
        <p className="text-muted-foreground text-[13px]">{t("ownNameText")}</p>
      </form>
      <FailureNotice error={profile.error ?? save.error} />
    </section>
  );
}
