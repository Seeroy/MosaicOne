"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { isTopPlace, type ToastPlace, useToastPlace } from "./toast-place.ts";
import { ToastCard } from "./ToastCard";
import { useToasts } from "./useToast.ts";

// a phone is too narrow for sides
const SIDE = {
  "top-left": "sm:items-start",
  top: "",
  "top-right": "sm:items-end",
  "bottom-left": "sm:items-start",
  bottom: "",
  "bottom-right": "sm:items-end",
} as const satisfies Record<ToastPlace, string>;

export function ToastViewport() {
  const t = useTranslations("common");
  const toasts = useToasts();
  const place = useToastPlace();
  return (
    <div
      role="region"
      aria-live="polite"
      aria-label={t("notices")}
      className={cn(
        "pointer-events-none fixed inset-x-3 z-[60] flex items-center gap-2.5 sm:inset-x-5",
        SIDE[place],
        // the newest is always next to the edge
        isTopPlace(place)
          ? // below the top bar, whose buttons stay within reach
            "top-[calc(60px+var(--tg-safe-top,env(safe-area-inset-top,0px)))] flex-col-reverse [--toast-from:-24px]"
          : "bottom-[max(1.25rem,calc(var(--tabbar-space)+4px),var(--safe-bottom))] flex-col [--toast-from:24px]",
      )}
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
