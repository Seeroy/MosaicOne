"use client";

import { Check, CircleNotch, type Icon, Info, Warning, X } from "@phosphor-icons/react";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { type Toast, toastStore, type ToastType } from "./toast-store.ts";

const ICON = {
  info: Info,
  success: Check,
  warning: Warning,
  error: X,
  progress: CircleNotch,
} as const satisfies Record<ToastType, Icon>;

const LOOK =
  "relative grid size-[38px] shrink-0 place-items-center rounded-full bg-(--tone)/16 text-(--tone)";

const countdownOf = (duration: number): CSSProperties & Record<"--toast-duration", string> => ({
  "--toast-duration": `${duration}ms`,
});

/** The icon of a toast inside the ring of the time left; under the pointer it turns into a cross that closes the toast */
export function ToastBadge({ toast }: { toast: Toast }) {
  const t = useTranslations("common");
  const Symbol = toast.icon ?? ICON[toast.type];
  const spins = toast.type === "progress" && !toast.icon;
  // a toast that stays has a cross of its own
  if (toast.duration === null) {
    return (
      <span className={LOOK}>
        <Symbol className={cn("size-[18px]", spins && "motion-safe:animate-spin")} />
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={() => toastStore.dismiss(toast.id)}
      aria-label={t("close")}
      className={cn(
        LOOK,
        "group/badge focus-visible:ring-ring cursor-pointer outline-none focus-visible:ring-2",
      )}
    >
      <Symbol
        className={cn(
          "size-[18px] group-hover/badge:opacity-0 group-focus-visible/badge:opacity-0",
          spins && "motion-safe:animate-spin",
        )}
      />
      <X
        weight="bold"
        className="absolute size-4 opacity-0 group-hover/badge:opacity-100 group-focus-visible/badge:opacity-100"
        aria-hidden="true"
      />
      <svg
        viewBox="0 0 44 44"
        className="pointer-events-none absolute -inset-[3px] -rotate-90 motion-reduce:hidden"
        aria-hidden="true"
      >
        <circle
          key={toast.round}
          cx="22"
          cy="22"
          r="20"
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={100}
          className="animate-toast-ring stroke-(--tone) group-focus-within/toast:[animation-play-state:paused] group-hover/toast:[animation-play-state:paused]"
          style={countdownOf(toast.duration)}
        />
      </svg>
    </button>
  );
}
