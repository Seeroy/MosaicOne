"use client";

import { PersonAvatar } from "@mosaic/ui/components/person-avatar";
import { cn } from "@mosaic/ui/lib/utils";
import { CaretRight } from "@phosphor-icons/react";
import Link from "next/link";
import { PAGE_LINK } from "@/shared/navigation/transitions";
import { useSignedInPerson } from "./useSignedInPerson";

/** The signed-in person as a row that opens the account; the phone has no corner for a card */
export function AccountLink({
  onNavigate,
  className,
}: {
  onNavigate?: (() => void) | undefined;
  className?: string | undefined;
}) {
  const { name, line, avatar } = useSignedInPerson();
  return (
    <Link
      href="/settings/account"
      transitionTypes={PAGE_LINK}
      {...(onNavigate && { onClick: onNavigate })}
      className={cn(
        "bg-surface-solid border-border rounded-control flex min-h-14 items-center gap-3 border px-3 py-2 shadow-(--elev-card) outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <PersonAvatar name={name} src={avatar} className="size-10 shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="truncate text-sm font-medium">{name}</span>
        <span className="text-meta truncate text-xs">{line}</span>
      </span>
      <CaretRight weight="bold" className="text-meta size-4 shrink-0" aria-hidden="true" />
    </Link>
  );
}
