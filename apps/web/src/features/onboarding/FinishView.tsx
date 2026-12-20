"use client";

import { LogoMark } from "@mosaic/ui/components/logo";
import { Button } from "@mosaic/ui/components/ui/button";
import { ArrowSquareOut, Check } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

export interface FinishRow {
  label: string;
  value: string;
}

/** The last screen of a first run: what was chosen, and the door */
export function FinishView({
  rows,
  onOpen,
  pending,
}: {
  rows: readonly FinishRow[];
  onOpen: () => void;
  pending: boolean;
}) {
  const t = useTranslations("onboarding.finish");
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-5 py-10 text-center">
      <div className="relative motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-500">
        <LogoMark className="size-[72px]" />
        <span className="bg-success text-background absolute -right-3 -bottom-3 grid size-8 place-items-center rounded-full motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:delay-300 motion-safe:duration-500 motion-safe:fill-mode-both">
          <Check weight="bold" className="size-5" />
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <h1 className="text-[34px] leading-tight font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground text-[15px]">{t("subtitle")}</p>
      </div>
      <ul className="bg-surface-solid rounded-card flex w-full max-w-md flex-col shadow-sm ring-1 ring-border">
        {rows.map((row, index) => (
          <li
            key={row.label}
            style={{ animationDelay: `${index * 90}ms` }}
            className="border-border flex items-center gap-3 border-b px-4 py-3 text-sm last:border-b-0 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:fill-mode-both"
          >
            <Check weight="bold" className="text-success size-4 shrink-0" />
            <span className="flex-1 text-left">{row.label}</span>
            <span className="text-muted-foreground font-mono text-xs">{row.value}</span>
          </li>
        ))}
      </ul>
      <Button variant="primary" size="lg" loading={pending} onClick={onOpen}>
        <ArrowSquareOut weight="bold" aria-hidden="true" />
        {t("open")}
      </Button>
    </div>
  );
}
