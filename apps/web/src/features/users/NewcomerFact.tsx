import type { Icon } from "@phosphor-icons/react";

export function NewcomerFact({
  icon: Glyph,
  title,
  text,
}: {
  icon: Icon;
  title: string;
  text: string;
}) {
  return (
    <li className="bg-surface-warm rounded-control flex gap-3 p-3">
      <Glyph
        weight="duotone"
        className="text-accent-text mt-0.5 size-5 shrink-0"
        aria-hidden="true"
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-[13px] font-semibold">{title}</p>
        <p className="text-muted-foreground text-xs">{text}</p>
      </div>
    </li>
  );
}
