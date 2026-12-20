"use client";

import type { ReactNode } from "react";

export function StepBlock({
  icon,
  title,
  text,
  children,
}: {
  icon: ReactNode;
  title: string;
  text?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex gap-4">
      <span className="bg-accent-soft text-accent-text grid size-10 shrink-0 place-items-center rounded-control">
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h3 className="text-[15px] font-semibold">{title}</h3>
        {text && <p className="text-muted-foreground text-sm">{text}</p>}
        {children}
      </div>
    </section>
  );
}
