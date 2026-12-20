"use client";

import { Check } from "@phosphor-icons/react";
import {
  listAiProvidersQueryKey,
  setAiProviderLimitsMutation,
  type AiProvider,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";

const toLimit = (text: string): number | null => {
  const value = Math.floor(Number(text));
  return text.trim() === "" || !Number.isFinite(value) || value < 1 ? null : value;
};

export function ProviderLimitsDialog({
  provider,
  onClose,
}: {
  provider: AiProvider;
  onClose: () => void;
}) {
  const t = useTranslations("aiSettings.providers");
  const common = useTranslations("common");
  const queryClient = useQueryClient();
  const [perMinute, setPerMinute] = useState(provider.requestsPerMinute?.toString() ?? "");
  const [concurrent, setConcurrent] = useState(provider.maxConcurrent?.toString() ?? "");
  const save = useMutation({
    ...setAiProviderLimitsMutation(),
    meta: INLINE_ERROR,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: listAiProvidersQueryKey() });
      onClose();
    },
  });
  const fields = [
    { id: "rpm", label: t("perMinute"), value: perMinute, set: setPerMinute },
    { id: "parallel", label: t("concurrent"), value: concurrent, set: setConcurrent },
  ];

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("limits")}</DialogTitle>
          <DialogDescription>{t("limitsHint")}</DialogDescription>
        </DialogHeader>
        {fields.map((field) => (
          <div key={field.id} className="flex flex-col gap-1.5">
            <Label htmlFor={`${field.id}-${provider.id}`}>{field.label}</Label>
            <Input
              id={`${field.id}-${provider.id}`}
              type="number"
              min={1}
              inputMode="numeric"
              value={field.value}
              onChange={(event) => field.set(event.target.value)}
              className="font-mono"
            />
          </div>
        ))}
        <FailureNotice error={save.error} />
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {common("cancel")}
          </Button>
          <Button
            variant="primary"
            loading={save.isPending}
            onClick={() =>
              save.mutate({
                path: { id: provider.id },
                body: {
                  requestsPerMinute: toLimit(perMinute),
                  maxConcurrent: toLimit(concurrent),
                },
              })
            }
          >
            <Check weight="bold" aria-hidden="true" />
            {common("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
