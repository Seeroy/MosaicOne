"use client";

import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import {
  Bell,
  Brain,
  CalendarBlank,
  ChartBar,
  ChatCircle,
  ClockClockwise,
  Cpu,
  Files,
  GearSix,
  type Icon,
  ListMagnifyingGlass,
  SquaresFour,
  Warning,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { Fragment } from "react";
import {
  available,
  columnChecked,
  grant,
  holds,
  type Level,
  type Permissions,
  revoke,
  type Section,
  type SectionId,
  setColumn,
} from "./permissions";

const LEVELS = ["read", "write"] as const satisfies readonly Level[];

const ICONS = {
  modules: SquaresFour,
  chats: ChatCircle,
  memory: Brain,
  artifacts: Files,
  calendar: CalendarBlank,
  jobs: ClockClockwise,
  notifications: Bell,
  journal: ListMagnifyingGlass,
  usage: ChartBar,
  ai: Cpu,
  settings: GearSix,
} as const satisfies Record<SectionId, Icon>;

export const KEY_SECTION_IDS = [
  "modules",
  "chats",
  "memory",
  "artifacts",
  "calendar",
  "jobs",
  "notifications",
  "journal",
  "usage",
  "ai",
  "settings",
] as const satisfies readonly SectionId[];

const GROUPS = [
  { key: "data", ids: ["modules", "chats", "memory", "artifacts", "calendar"] },
  { key: "work", ids: ["jobs", "notifications", "journal", "usage"] },
  { key: "setup", ids: ["ai", "settings"] },
] as const satisfies ReadonlyArray<{ key: string; ids: readonly SectionId[] }>;

/** Only cells the server checks, ticking one ticks its requirements */
export function PermissionTable({
  sections,
  value,
  limited,
  onChange,
}: {
  sections: readonly Section[];
  value: Permissions;
  /** the token is limited to some modules */
  limited: boolean;
  onChange: (next: Permissions) => void;
}) {
  const t = useTranslations("apiKeys.permissions");

  const row = (section: Section) => {
    const Glyph = ICONS[section.id];
    const open = available(section, limited);
    const needs = [
      ...new Set(
        section.requires.flatMap((item) => item.needs.map((need) => t(`sections.${need.section}`))),
      ),
    ];
    return (
      <tr key={section.id} className={open ? undefined : "opacity-50"}>
        <th scope="row" className="py-2 pr-2 pl-4 text-left font-normal">
          <span className="flex items-center gap-3">
            <span className="bg-surface-warm rounded-small text-accent-text flex size-8 shrink-0 items-center justify-center">
              <Glyph weight="duotone" className="size-4.5" aria-hidden="true" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="flex items-center gap-1.5 text-sm font-medium">
                {t(`sections.${section.id}`)}
                {section.dangerous.length > 0 && (
                  <Warning weight="duotone" className="text-warn size-4" aria-label={t("danger")} />
                )}
              </span>
              <span className="text-muted-foreground text-xs">
                {t(`hints.${section.id}`)}
                {!open && ` ${t("allModulesOnly")}`}
                {open && needs.length > 0 && ` ${t("needs", { sections: needs.join(", ") })}`}
              </span>
            </span>
          </span>
        </th>
        {LEVELS.map((level) => (
          <td key={level} className="py-2 text-center">
            {section.levels.includes(level) ? (
              <Checkbox
                aria-label={`${t(`sections.${section.id}`)}: ${t(level)}`}
                disabled={!open}
                checked={holds(value, section.id, level)}
                className={
                  section.dangerous.includes(level)
                    ? "border-warn data-checked:border-warn data-checked:bg-warn mx-auto"
                    : "mx-auto"
                }
                onCheckedChange={(checked) =>
                  onChange(
                    checked === true
                      ? grant(sections, value, section.id, level)
                      : revoke(sections, value, section.id, level, limited),
                  )
                }
              />
            ) : (
              <span className="text-meta" aria-hidden="true">
                —
              </span>
            )}
          </td>
        ))}
      </tr>
    );
  };

  return (
    <div className="border-border rounded-card overflow-hidden border">
      <table className="w-full border-collapse">
        <thead className="bg-surface-warm">
          <tr>
            <th
              scope="col"
              className="text-meta py-2 pl-4 text-left text-xs font-semibold uppercase"
            >
              {t("column")}
            </th>
            {LEVELS.map((level) => (
              <th key={level} scope="col" className="w-20 py-2 text-xs font-medium">
                <span className="flex flex-col items-center gap-1.5">
                  {t(level)}
                  <Checkbox
                    aria-label={t("all", { level: t(level) })}
                    checked={columnChecked(sections, value, level, limited)}
                    onCheckedChange={(checked) =>
                      onChange(setColumn(sections, value, level, checked === true, limited))
                    }
                  />
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {GROUPS.map((group) => (
            <Fragment key={group.key}>
              <tr>
                <th
                  scope="colgroup"
                  colSpan={3}
                  className="text-meta border-border border-t pt-3 pb-1 pl-4 text-left text-[11px] font-semibold uppercase"
                >
                  {t(`groups.${group.key}`)}
                </th>
              </tr>
              {group.ids.flatMap((id) => {
                const section = sections.find((item) => item.id === id);
                return section ? [row(section)] : [];
              })}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
