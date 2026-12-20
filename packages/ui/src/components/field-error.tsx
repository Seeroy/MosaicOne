import { WarningCircle } from "@phosphor-icons/react";
import { cn } from "@mosaic/ui/lib/utils";
import type { ReactNode } from "react";

/** the control points here with `aria-describedby` */
export function FieldError({
  id,
  children,
  className,
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      id={id}
      role="alert"
      className={cn("text-danger flex items-start gap-1.5 text-xs leading-snug", className)}
    >
      <WarningCircle weight="duotone" className="mt-px size-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
