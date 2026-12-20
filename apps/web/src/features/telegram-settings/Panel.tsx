"use client";

import type { ComponentType, ReactNode } from "react";

export function Panel({
  id,
  icon: Icon,
  title,
  aside,
  tour,
  children,
}: {
  id: string;
  icon: ComponentType<{ weight?: "duotone"; className?: string }>;
  title: string;
  aside?: ReactNode;
  /** tour target name */
  tour?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      data-tour={tour}
      className="bg-surface-solid rounded-card flex flex-col gap-3 p-5 shadow-sm ring-1 ring-border"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={id} className="flex items-center gap-2 text-lg font-semibold">
          <Icon weight="duotone" className="text-accent-text size-5" />
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
