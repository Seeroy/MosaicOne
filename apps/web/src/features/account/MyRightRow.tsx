import type { Icon } from "@phosphor-icons/react";

export function MyRightRow({
  icon: Glyph,
  mark: Mark,
  title,
  state,
  allowed,
}: {
  icon: Icon;
  mark: Icon;
  title: string;
  state: string;
  allowed: boolean;
}) {
  return (
    <li className="bg-surface-warm rounded-control flex items-center gap-3 px-3 py-2.5">
      <Glyph weight="duotone" className="text-accent-text size-5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 text-[13px] font-medium">{title}</span>
      <Mark
        weight="fill"
        className={allowed ? "text-success size-4 shrink-0" : "text-meta size-4 shrink-0"}
        aria-hidden="true"
      />
      <span className="sr-only">{state}</span>
    </li>
  );
}
