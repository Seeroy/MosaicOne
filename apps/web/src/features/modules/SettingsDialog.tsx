"use client";

import { Check } from "@phosphor-icons/react";
import {
  getModuleSettingsOptions,
  getModuleSettingsQueryKey,
  type ModulePackage,
  saveModuleSettingsMutation,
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
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { changesOf, type Draft, invalidKeys } from "./settings-draft";
import { SettingsFieldRow } from "./SettingsFieldRow";

/** Saved secrets are never sent back to the browser */
export function SettingsDialog({
  module,
  onClose,
}: {
  module: ModulePackage | null;
  onClose: () => void;
}) {
  const t = useTranslations("modules.settings");
  const common = useTranslations("common");
  const locale = useLanguage();
  const client = useQueryClient();
  const [draft, setDraft] = useState<Draft>({});
  const slug = module?.slug ?? "";
  const form = useQuery({
    ...getModuleSettingsOptions({ path: { slug } }),
    enabled: module !== null,
  });
  const save = useMutation({ ...saveModuleSettingsMutation(), meta: INLINE_ERROR });
  const invalid = save.error ? invalidKeys(save.error) : [];
  const fields = form.data?.fields ?? [];
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (save.error) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [save.error]);

  function close(): void {
    save.reset();
    setDraft({});
    onClose();
  }

  return (
    <Dialog open={module !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-h-[85dvh] max-w-md overflow-y-auto">
        <form
          ref={formRef}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(
              { path: { slug }, body: { values: changesOf(fields, draft) } },
              {
                onSuccess: (saved) => {
                  client.setQueryData(getModuleSettingsQueryKey({ path: { slug } }), saved);
                  close();
                },
              },
            );
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("title", { name: module?.name[locale] ?? "" })}</DialogTitle>
            {fields.some((field) => field.type === "secret") && (
              <DialogDescription>{t("hint")}</DialogDescription>
            )}
          </DialogHeader>
          <FailureNotice error={form.error} />
          {fields.map((field) => (
            <SettingsFieldRow
              key={field.key}
              field={field}
              draft={draft[field.key]}
              invalid={invalid.includes(field.key)}
              onChange={(value) => setDraft((current) => ({ ...current, [field.key]: value }))}
            />
          ))}
          {save.isError && invalid.length === 0 && (
            <ProblemNotice problem={toProblem(save.error)} />
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={close}>
              {common("cancel")}
            </Button>
            <Button
              type="submit"
              loading={save.isPending}
              disabled={Object.keys(draft).length === 0}
            >
              <Check weight="bold" aria-hidden="true" />
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
