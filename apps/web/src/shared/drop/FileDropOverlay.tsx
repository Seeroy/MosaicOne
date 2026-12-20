"use client";

import { FilePlus } from "@phosphor-icons/react";

/** Covers a positioned drop zone, lets the drag pass through to it */
export function FileDropOverlay({ title, hint }: { title: string; hint: string }) {
  return (
    <div
      role="status"
      className="animate-in fade-in-0 bg-background/80 rounded-card pointer-events-none absolute inset-0 z-30 grid place-items-center p-2 backdrop-blur-[2px] duration-150 motion-reduce:animate-none"
    >
      <div className="border-primary rounded-card absolute inset-2 border-2 border-dashed" />
      <div className="animate-in zoom-in-95 bg-surface-solid rounded-card relative mx-4 flex max-w-sm items-center gap-3 py-3 pr-5 pl-3 shadow-(--elev-raised) duration-150 motion-reduce:animate-none">
        <span className="bg-accent-soft text-accent-text rounded-control grid size-11 shrink-0 place-items-center">
          <FilePlus weight="duotone" className="size-6" aria-hidden="true" />
        </span>
        <span className="flex min-w-0 flex-col text-left">
          <span className="text-[15px] leading-snug font-semibold">{title}</span>
          <span className="text-muted-foreground text-[13px] leading-snug">{hint}</span>
        </span>
      </div>
    </div>
  );
}
