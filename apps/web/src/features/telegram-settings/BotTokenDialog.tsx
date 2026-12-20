"use client";

import { setTelegramTokenMutation, type TelegramConnection } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Check } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { StepUpGate } from "@/features/modules/StepUpGate";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";

export function BotTokenDialog({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (next: TelegramConnection) => void;
}) {
  const t = useTranslations("telegramSettings.token");
  const [value, setValue] = useState("");
  // the token must not stay in the mutation cache
  const save = useMutation({
    ...setTelegramTokenMutation(),
    gcTime: 0,
    meta: { success: t("saved"), error: false },
    onSuccess: (next) => {
      setValue("");
      onSaved(next);
      onOpenChange(false);
    },
  });
  const token = value.trim();
  const refused = useFieldErrors(save.error, { token: { codes: ["TELEGRAM_TOKEN_REJECTED"] } });
  const field = refused.field("token", "bot-token");

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setValue("");
          save.reset();
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("text")}</DialogDescription>
        </DialogHeader>
        <form
          id="token-form"
          ref={refused.form}
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate({ body: { token } });
          }}
        >
          <Label htmlFor="bot-token">{t("label")}</Label>
          <Input
            id="bot-token"
            {...field.control}
            type="password"
            autoComplete="off"
            spellCheck={false}
            className="font-mono"
            placeholder="123456:ABC..."
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          {field.error}
          <Button
            type="submit"
            className="self-start"
            disabled={!/^\d+:[\w-]{3,}$/.test(token)}
            loading={save.isPending}
          >
            <Check weight="bold" aria-hidden="true" />
            {t("save")}
          </Button>
        </form>
        {refused.rest && <StepUpGate error={save.error} onOpened={() => save.reset()} />}
      </DialogContent>
    </Dialog>
  );
}
