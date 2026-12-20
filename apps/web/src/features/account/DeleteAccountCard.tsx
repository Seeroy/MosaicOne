"use client";

import { deleteOwnAccountMutation } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Trash } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { StepUpGate } from "@/features/modules/StepUpGate";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { leaveHub } from "@/shared/api/leave-hub.ts";

/** Taking the account away with everything in it; the word is typed, and a second-factor code is asked if it is on */
export function DeleteAccountCard() {
  const t = useTranslations("account.erase");
  const [word, setWord] = useState("");
  const remove = useMutation({
    ...deleteOwnAccountMutation(),
    meta: INLINE_ERROR,
    // the session went with the account
    onSuccess: () => leaveHub("/login"),
  });
  const send = (): void => remove.mutate({ body: { confirm: word } });

  return (
    <section
      aria-labelledby="erase-title"
      className="bg-surface-solid rounded-card flex flex-col gap-3 p-5 shadow-sm ring-1 ring-border"
    >
      <h2 id="erase-title" className="flex items-center gap-2 text-lg font-semibold">
        <Trash weight="duotone" className="text-destructive size-5" aria-hidden="true" />
        {t("title")}
      </h2>
      <p className="text-muted-foreground text-sm">{t("text")}</p>
      <p className="text-muted-foreground text-sm">{t("kept")}</p>
      <p className="text-muted-foreground text-sm">{t("export")}</p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="erase-word">{t("confirm")}</Label>
        <Input
          id="erase-word"
          className="w-48"
          value={word}
          autoComplete="off"
          onChange={(event) => setWord(event.target.value)}
        />
      </div>
      <Button
        variant="destructive"
        className="self-start"
        disabled={word.trim() === ""}
        loading={remove.isPending}
        onClick={send}
      >
        <Trash weight="duotone" aria-hidden="true" />
        {t("button")}
      </Button>
      {remove.isError && <StepUpGate error={remove.error} onOpened={send} />}
      <p className="text-meta text-xs">{t("backup")}</p>
    </section>
  );
}
