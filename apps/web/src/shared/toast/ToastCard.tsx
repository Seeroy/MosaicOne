"use client";

import { X } from "@phosphor-icons/react";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { type Toast, toastStore } from "./toast-store.ts";
import { ToastBadge } from "./ToastBadge.tsx";
import { ToastProblemText } from "./ToastProblemText.tsx";
import { ToastText } from "./ToastText.tsx";
import { TONE } from "./tone.ts";

/** A pill as wide as its words */
export function ToastCard({ toast }: { toast: Toast }) {
  const t = useTranslations("common");
  const text = toast.problem ? (
    <ToastProblemText problem={toast.problem} />
  ) : (
    <ToastText title={toast.message} description={toast.description} />
  );
  const stays = toast.duration === null;
  const ActionIcon = toast.action?.icon;
  const hold = (): void => toastStore.hold(toast.id);
  const release = (): void => toastStore.release(toast.id);
  return (
    <div
      {...(toast.type === "error" && { role: "alert" })}
      onPointerEnter={hold}
      onPointerLeave={release}
      onFocus={hold}
      onBlur={release}
      className={cn(
        TONE[toast.type],
        "group/toast bg-surface-solid pointer-events-auto flex min-h-14 w-fit max-w-full items-center gap-3 rounded-[28px] py-2 pr-5 pl-2.5 shadow-(--elev-raised) motion-safe:animate-toast-in sm:max-w-[520px]",
        (toast.action || stays) && "pr-2.5",
        // an explained error is taller than a pill, so its parts line up by the first line
        toast.problem && "flex-wrap items-start py-3 sm:flex-nowrap",
        toast.leaving && "motion-safe:animate-toast-out",
      )}
    >
      <ToastBadge toast={toast} />
      <div className="min-w-0 flex-1">
        {toast.onOpen && !toast.action ? (
          <button
            type="button"
            onClick={() => {
              toast.onOpen?.();
              toastStore.dismiss(toast.id);
            }}
            className="rounded-small block w-full cursor-pointer text-left underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {text}
          </button>
        ) : (
          text
        )}
      </div>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action?.onClick();
            toastStore.dismiss(toast.id);
          }}
          className={cn(
            "bg-surface-warm hover:bg-accent-soft focus-visible:ring-ring ml-1 inline-flex h-[38px] shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 motion-reduce:transition-none",
            toast.problem && "max-sm:order-last max-sm:ml-[50px]",
          )}
        >
          {ActionIcon && <ActionIcon weight="bold" className="size-4" />}
          {toast.action.label}
        </button>
      )}
      {stays && (
        <button
          type="button"
          onClick={() => toastStore.dismiss(toast.id)}
          aria-label={t("close")}
          className="text-muted-foreground hover:bg-surface-warm hover:text-foreground focus-visible:ring-ring relative grid size-[34px] shrink-0 cursor-pointer place-items-center rounded-full outline-none after:absolute after:-inset-1 focus-visible:ring-2"
        >
          <X weight="bold" className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
