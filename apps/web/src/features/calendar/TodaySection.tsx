"use client";

import type { ReactNode } from "react";

export function TodaySection({
  icon,
  title,
  count,
  children,
}: {
  icon: ReactNode;
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h3 className="text-meta flex items-center gap-1.5 text-xs font-medium tracking-wide uppercase">
        {icon}
        {title}
        {count !== undefined && <span className="ml-auto font-mono">{count}</span>}
      </h3>
      {children}
    </section>
  );
}
