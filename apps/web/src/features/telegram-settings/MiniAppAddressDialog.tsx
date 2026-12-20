"use client";

import { setTelegramMiniAppUrlMutation, type TelegramConnection } from "@mosaic/api-client";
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
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";

export function MiniAppAddressDialog({
  open,
  current,
  placeholder,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  current: string;
  placeholder: string;
  onOpenChange: (open: boolean) => void;
  onSaved: (next: TelegramConnection) => void;
}) {
  const t = useTranslations("telegramSettings.miniApp.dialog");
  const [value, setValue] = useState(current);
  const save = useMutation({
    ...setTelegramMiniAppUrlMutation(),
    meta: INLINE_ERROR,
    onSuccess: (next) => {
      onSaved(next);
      onOpenChange(false);
    },
  });
  const url = value.trim();
  const refused = useFieldErrors(save.error, {
    url: { codes: ["TELEGRAM_MINIAPP_URL_INVALID"] },
  });
  const field = refused.field("url", "miniapp-url", "miniapp-url-hint");

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) save.reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("text")}</DialogDescription>
        </DialogHeader>
        <form
          ref={refused.form}
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate({ body: { url: url === "" ? null : url } });
          }}
        >
          <Label htmlFor="miniapp-url">{t("label")}</Label>
          <Input
            id="miniapp-url"
            {...field.control}
            inputMode="url"
            spellCheck={false}
            className="font-mono"
            placeholder={placeholder}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          {field.error}
          <p id="miniapp-url-hint" className="text-muted-foreground text-xs">
            {t("hint")}
          </p>
          <Button type="submit" className="self-start" loading={save.isPending}>
            <Check weight="bold" aria-hidden="true" />
            {t("save")}
          </Button>
        </form>
        {refused.rest && <StepUpGate error={save.error} onOpened={() => save.reset()} />}
      </DialogContent>
    </Dialog>
  );
}
