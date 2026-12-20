import type { Icon } from "@phosphor-icons/react";

export function HelloCard({
  icon: Glyph,
  title,
  text,
  className,
}: {
  icon: Icon;
  title: string;
  text: string;
  className?: string;
}) {
  return (
    <li
      className={`bg-surface-solid rounded-card ring-border flex flex-col gap-2 p-4 shadow-sm ring-1 ${className ?? ""}`}
    >
      <span className="bg-accent-soft text-accent-text rounded-small grid size-9 place-items-center">
        <Glyph weight="duotone" className="size-5" aria-hidden="true" />
      </span>
      <h2 className="text-sm font-semibold">{title}</h2>
      <p className="text-muted-foreground text-[13px]">{text}</p>
    </li>
  );
}
