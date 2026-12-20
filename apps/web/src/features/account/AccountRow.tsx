"use client";

import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

export function AccountRow({
  icon: IconComponent,
  title,
  text,
  children,
}: {
  icon: Icon;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3.5">
      <span className="bg-accent-soft text-accent-text rounded-small grid size-10 shrink-0 place-items-center">
        <IconComponent weight="duotone" className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] leading-snug font-medium">{title}</p>
        <p className="text-muted-foreground mt-0.5 text-[13px] leading-snug break-words">{text}</p>
      </div>
      {children}
    </div>
  );
}
