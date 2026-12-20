import type { Icon } from "@phosphor-icons/react";
import { Card } from "@mosaic/ui/components/ui/card";
import { type ReactNode, useId } from "react";

export function SectionCard({
  icon: Glyph,
  title,
  hint,
  action,
  children,
}: {
  icon: Icon;
  title: string;
  hint?: string | undefined;
  action?: ReactNode;
  children: ReactNode;
}) {
  const heading = useId();
  return (
    <Card role="region" aria-labelledby={heading} className="shrink-0 gap-3 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="bg-accent-soft text-accent-text rounded-control grid size-9 shrink-0 place-items-center">
          <Glyph weight="duotone" className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={heading} className="text-[15px] leading-snug font-semibold">
            {title}
          </h2>
          {hint !== undefined && <p className="text-muted-foreground text-[13px]">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}
