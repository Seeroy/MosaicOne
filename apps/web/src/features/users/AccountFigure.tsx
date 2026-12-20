import type { Icon } from "@phosphor-icons/react";

export function AccountFigure({
  icon: Glyph,
  label,
  value,
}: {
  icon: Icon;
  label: string;
  value: string;
}) {
  return (
    <div className="bg-surface-warm rounded-small flex flex-col gap-0.5 px-3 py-2">
      <dt className="text-meta flex items-center gap-1.5 text-xs">
        <Glyph weight="duotone" className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">{label}</span>
      </dt>
      <dd className="truncate font-mono text-sm font-medium tabular-nums">{value}</dd>
    </div>
  );
}
