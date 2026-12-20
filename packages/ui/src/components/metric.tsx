import type { Icon as PhosphorIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { cn } from "../lib/utils.ts";
import { ModuleTile } from "./module-tile.tsx";

/** One number of a strip inside a `<dl>`; neighbours are split by a hairline on a wide screen */
export function Metric({
  label,
  value,
  color,
  icon: Icon,
  note,
  className,
}: {
  label: string;
  value: string;
  color: string;
  icon: PhosphorIcon;
  /** what stands under the number: a share, a warning */
  note?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("flex min-w-0 flex-col gap-1 lg:border-border lg:border-l lg:pl-5", className)}
    >
      <dt className="text-muted-foreground flex items-center gap-2 text-[12.5px]">
        <ModuleTile color={color} className="size-6">
          <Icon weight="duotone" className="size-3.5" />
        </ModuleTile>
        <span className="line-clamp-2 leading-tight">{label}</span>
      </dt>
      <dd className="font-mono text-2xl leading-tight font-medium tracking-tight whitespace-nowrap tabular-nums sm:text-[34px]">
        {value}
      </dd>
      {note && <dd className="text-meta font-mono text-xs">{note}</dd>}
    </div>
  );
}
