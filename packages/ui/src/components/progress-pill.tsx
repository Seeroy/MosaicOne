"use client";

import { PillLogo } from "@mosaic/ui/components/pill-logo";
import { SERIES_TONE, type SeriesTone, seriesTone } from "@mosaic/ui/lib/series";
import { cn } from "@mosaic/ui/lib/utils";
import type { ReactNode } from "react";

/** A list row shaped as a pill whose tinted fill is its progress, one tone per key (GUIDELINES 5.25) */
export function ProgressPill({
  title,
  note,
  logo,
  amount,
  amountNote,
  progress,
  progressLabel,
  toneKey,
  tone,
  onClick,
  className,
}: {
  title: string;
  note?: ReactNode;
  /** address of a picture; without one the first letter of the title stands in */
  logo?: string | undefined;
  amount?: ReactNode;
  amountNote?: ReactNode;
  /** from 0 to 1 */
  progress: number;
  /** what the fill means in words, the only way a screen reader learns it */
  progressLabel: string;
  /** rows with one key share a tone; the title when left out */
  toneKey?: string;
  tone?: SeriesTone;
  onClick?: () => void;
  className?: string;
}) {
  const share = Math.min(Math.max(Number.isFinite(progress) ? progress : 0, 0), 1);
  const Row = onClick === undefined ? "div" : "button";
  return (
    <Row
      {...(onClick !== undefined && { type: "button" as const, onClick })}
      className={cn(
        "relative isolate flex min-h-16 w-full items-center gap-3 overflow-hidden rounded-full py-2 pr-5 pl-2 text-left",
        "bg-[color-mix(in_oklab,var(--tone)_7%,var(--surface-solid))] shadow-sm",
        onClick !== undefined &&
          "focus-visible:ring-ring cursor-pointer outline-none transition-transform duration-150 focus-visible:ring-2 active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100",
        SERIES_TONE[tone ?? seriesTone(toneKey ?? title)],
        className,
      )}
    >
      <span
        aria-hidden="true"
        style={{ width: `${share * 100}%` }}
        className="absolute inset-y-0 left-0 -z-10 rounded-r-full bg-[color-mix(in_oklab,var(--tone)_20%,transparent)] transition-[width] duration-[320ms] ease-out motion-reduce:transition-none starting:w-0!"
      />
      <PillLogo name={title} src={logo} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[15px] leading-tight font-semibold">{title}</span>
        {note !== undefined && (
          <span className="text-muted-foreground truncate text-[12.5px]">{note}</span>
        )}
        <span className="sr-only">{progressLabel}</span>
      </span>
      {(amount !== undefined || amountNote !== undefined) && (
        <span className="flex shrink-0 flex-col items-end">
          <span className="font-mono text-[17px] leading-tight font-medium tabular-nums">
            {amount}
          </span>
          {amountNote !== undefined && (
            <span className="text-muted-foreground font-mono text-[11.5px]">{amountNote}</span>
          )}
        </span>
      )}
    </Row>
  );
}
