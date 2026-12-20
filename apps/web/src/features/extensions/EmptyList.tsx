import type { Icon } from "@phosphor-icons/react";

export function EmptyList({
  icon: Mark,
  title,
  hint,
}: {
  icon: Icon;
  title: string;
  hint: string;
}) {
  return (
    <div className="text-muted-foreground bg-surface-solid border-border rounded-card flex flex-col items-center gap-2 border border-dashed p-8 text-center text-sm">
      <Mark weight="duotone" className="size-8" aria-hidden="true" />
      <p className="text-foreground font-medium">{title}</p>
      <p className="max-w-prose">{hint}</p>
    </div>
  );
}
