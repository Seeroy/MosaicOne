import { HotCount } from "./HotCount";
import { NavLink } from "./NavLink";
import type { ModuleSection } from "./useModuleNav.ts";

export function SectionLink({
  section,
  active,
  count,
  onClick,
}: {
  section: ModuleSection;
  active: boolean;
  count: number;
  onClick?: (() => void) | undefined;
}) {
  const Icon = section.icon;
  return (
    <NavLink href={section.href} active={active} onClick={onClick} className="h-7.5 text-[13px]">
      <Icon weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
      <span className="truncate">{section.label}</span>
      <HotCount count={count} />
    </NavLink>
  );
}
