"use client";

import { Card } from "@mosaic/ui/components/ui/card";
import { Toggle, ToggleGroup } from "@mosaic/ui/components/ui/toggle";
import { cn } from "@mosaic/ui/lib/utils";
import { ChatTeardropText } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import {
  setToastPlace,
  TOAST_PLACES,
  type ToastPlace,
  useToastPlace,
} from "@/shared/toast/toast-place.ts";
import { useToast } from "@/shared/toast/useToast.ts";

/** A small screen where the place of toasts is pressed; every choice shows one */
export function ToastPlaceCard() {
  const t = useTranslations("appearance.toasts");
  const place = useToastPlace();
  const toast = useToast();
  return (
    <section aria-labelledby="toast-place-title">
      <Card className="flex-row flex-wrap items-center gap-x-8 gap-y-4 p-5">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="toast-place-title" className="flex items-center gap-2 text-base font-semibold">
            <ChatTeardropText
              weight="duotone"
              className="text-accent-text size-5"
              aria-hidden="true"
            />
            {t("title")}
          </h2>
          <p className="text-muted-foreground mt-1 text-[13px]">{t("hint")}</p>
          <p className="mt-2 text-sm font-medium" aria-live="polite">
            {t(`place.${place}`)}
          </p>
        </div>
        <ToggleGroup<ToastPlace>
          aria-label={t("title")}
          value={[place]}
          onValueChange={([next]) => {
            if (next === undefined) return;
            setToastPlace(next);
            toast.show(t("sample"));
          }}
          className="bg-surface-warm border-border rounded-control grid h-36 w-64 max-w-full grid-cols-3 content-between gap-2 border p-2"
        >
          {TOAST_PLACES.map((value) => (
            <Toggle<ToastPlace>
              key={value}
              value={value}
              aria-label={t(`place.${value}`)}
              title={t(`place.${value}`)}
              className="group focus-visible:ring-ring grid h-11 cursor-pointer place-items-center rounded-small outline-none focus-visible:ring-2"
            >
              <span
                className={cn(
                  "h-4 w-full rounded-full transition-colors motion-reduce:transition-none",
                  value === place
                    ? "bg-primary"
                    : "bg-border-strong group-hover:bg-muted-foreground",
                )}
              />
            </Toggle>
          ))}
        </ToggleGroup>
      </Card>
    </section>
  );
}
