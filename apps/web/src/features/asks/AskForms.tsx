"use client";

import type { Ask } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { PencilSimple } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { AskForm } from "./AskForm";
import type { AsksState } from "./useAsks";

/** Answering without a model: a button per module form */
export function AskForms({ ask, state }: { ask: Ask; state: AsksState }) {
  const t = useTranslations("asks");
  const locale = useLanguage();
  const [opened, setOpened] = useState<string | null>(null);
  const form = ask.forms.find((item) => item.intake === opened);
  return (
    <>
      <ul className="flex flex-col gap-1.5">
        {ask.forms.map((item) => (
          <li key={item.intake}>
            <Button
              variant="outline"
              size="sm"
              className="h-auto min-h-8 w-full justify-start py-1.5 text-left whitespace-normal"
              onClick={() => setOpened(item.intake)}
            >
              <PencilSimple weight="duotone" className="shrink-0" aria-hidden="true" />
              {item.question ?? (ask.acceptable ? t("edit") : item.title)}
            </Button>
          </li>
        ))}
      </ul>
      <Dialog open={form !== undefined} onOpenChange={(open) => !open && setOpened(null)}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
          <DialogTitle>{form?.title}</DialogTitle>
          <DialogDescription>{form?.module.name[locale]}</DialogDescription>
          {form && <AskForm ask={ask} form={form} state={state} close={() => setOpened(null)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
