import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";

/** Over a lone icon only a dot fits */
export function HotCount({
  count,
  dot = false,
  className,
}: {
  count: number;
  dot?: boolean | undefined;
  className?: string | undefined;
}) {
  const t = useTranslations("nav");
  if (count === 0) return null;
  const label = t("waiting", { count });
  return (
    <span
      title={label}
      className={cn(
        dot
          ? "bg-primary absolute top-1 right-1 size-2 rounded-full"
          : "text-meta ml-auto shrink-0 font-mono text-[11.5px] tabular-nums",
        className,
      )}
    >
      <span aria-hidden="true">{dot ? null : count > 99 ? "99+" : count}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
