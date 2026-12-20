"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { ArrowUp } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useUpdates } from "./useUpdates.ts";

/** An arrow in a circle where a newer version waits, nothing while everything is the newest */
export function UpdateMark({
  of,
  small = false,
  className,
}: {
  /** without it both the hub and the modules count */
  of?: "hub" | "modules";
  small?: boolean;
  className?: string;
}) {
  const t = useTranslations("nav.updates");
  const { hub, modules } = useUpdates();
  const labels: string[] = [];
  if (of !== "modules" && hub !== null) labels.push(t("hub", { version: hub }));
  if (of !== "hub" && modules > 0) labels.push(t("modules", { count: modules }));
  if (labels.length === 0) return null;
  const label = labels.join(", ");
  return (
    <span
      title={label}
      className={cn(
        "bg-primary text-primary-foreground grid shrink-0 place-items-center rounded-full",
        small ? "size-3.5" : "size-[18px]",
        className,
      )}
    >
      <ArrowUp weight="bold" className={small ? "size-2.5" : "size-3"} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
