"use client";

import {
  getCalendarSettingsOptions,
  listConversationsOptions,
  listMemoryFilesOptions,
  listProjectsOptions,
} from "@mosaic/api-client";
import { parsePeriod } from "@mosaic/calendar/phrase";
import {
  Bell,
  Brain,
  CalendarBlank,
  ChatCircle,
  Files,
  FolderSimple,
  Gear,
  House,
  SidebarSimple,
  Signpost,
  SquaresFour,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { todayIn } from "@/features/calendar/calendar-dates";
import { toggleSidebar } from "@/features/shell/shell-choices.ts";
import { useModuleNav } from "@/features/shell/useModuleNav.ts";
import { useTourActions } from "@/features/tour/useTourActions.ts";
import { isFoundPath, type PaletteItem } from "./palette-item.ts";
import { useCommandItems } from "./useCommandItems.ts";
import { useCoreItems } from "./useCoreItems.ts";
import type { TypedCommand } from "@/features/module-commands/command-text.ts";
import type { useHubSearch } from "./useHubSearch.ts";
import { matchesItem, namedFirst } from "./palette-match.ts";
import { useModuleHits } from "./useModuleHits";
import { useSettingsItems } from "./useSettingsItems.ts";

/** What the list of the palette shows for the typed words */
export function usePaletteItems(
  open: boolean,
  query: string,
  found: ReturnType<typeof useHubSearch>,
  onCommand: (command: string, typed: TypedCommand | null) => void,
): PaletteItem[] {
  const t = useTranslations("palette");
  const nav = useTranslations("nav");
  const modules = useModuleNav();
  const settings = useSettingsItems();

  // fetched only once the palette is opened
  const chats = useQuery({
    ...listConversationsOptions({ query: { archived: "false" } }),
    enabled: open,
  });
  const projects = useQuery({ ...listProjectsOptions(), enabled: open });
  const memory = useQuery({ ...listMemoryFilesOptions(), enabled: open });
  const calendar = useQuery({ ...getCalendarSettingsOptions(), enabled: open });
  const timeZone = calendar.data?.timeZone;

  const commandItems = useCommandItems(open, onCommand);
  const moduleHits = useModuleHits(found);
  const coreItems = useCoreItems(found);
  const { restart: takeTour } = useTourActions();

  const items = useMemo<PaletteItem[]>(() => {
    const go: PaletteItem[] = [
      { id: "go:home", label: nav("home"), group: "go", href: "/", icon: House },
      { id: "go:chats", label: nav("chat"), group: "go", href: "/chats", icon: ChatCircle },
      {
        id: "go:calendar",
        label: nav("calendar"),
        group: "go",
        href: "/calendar",
        icon: CalendarBlank,
      },
      { id: "go:artifacts", label: nav("artifacts"), group: "go", href: "/artifacts", icon: Files },
      { id: "go:memory", label: nav("memory"), group: "go", href: "/memory", icon: Brain },
      {
        id: "go:notifications",
        label: nav("notifications"),
        group: "go",
        href: "/notifications",
        icon: Bell,
      },
      {
        id: "go:sidebar",
        label: t("sidebar"),
        group: "go",
        run: toggleSidebar,
        icon: SidebarSimple,
      },
      { id: "go:tour", label: t("tour"), group: "go", run: takeTour, icon: Signpost },
      { id: "go:settings", label: nav("settings"), group: "go", href: "/settings", icon: Gear },
      ...modules.flatMap((module) =>
        module.sections.map((section) => ({
          id: `go:module:${section.href}`,
          label: `${module.label} · ${section.label}`,
          group: "go" as const,
          href: section.href,
          icon: section.icon,
        })),
      ),
    ];
    const talks: PaletteItem[] = (chats.data?.conversations ?? []).map((chat) => ({
      id: `chat:${chat.id}`,
      label: chat.kind === "main" ? nav("chat") : (chat.title ?? t("untitled")),
      group: "chat" as const,
      href: `/c/${chat.id}` as const,
      icon: ChatCircle,
    }));
    const folders: PaletteItem[] = (projects.data?.projects ?? []).map((project) => ({
      id: `project:${project.id}`,
      label: project.title,
      group: "project" as const,
      href: `/projects/${project.id}` as const,
      icon: FolderSimple,
    }));
    const files: PaletteItem[] = (memory.data?.files ?? []).map((file) => ({
      id: `memory:${file.path}`,
      label: file.path,
      group: "memory" as const,
      href: `/memory?file=${encodeURIComponent(file.path)}` as const,
      icon: Brain,
    }));
    return [...go, ...folders, ...talks, ...files];
  }, [chats.data, projects.data, memory.data, modules, nav, t, takeTour]);

  return useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle === "")
      return [...items.filter((item) => item.group === "go").slice(0, 12), ...commandItems("")];
    // a slash asks for commands and nothing else
    if (needle.startsWith("/")) return commandItems(query);
    // modules matched their hits on the server by more than the title
    const records: PaletteItem[] = moduleHits.map((hit) => ({
      id: `module:${hit.provider}:${hit.id}`,
      label: hit.title,
      group: "module",
      from: hit.from,
      href: hit.path !== undefined && isFoundPath(hit.path) ? hit.path : `/m/${hit.module}`,
      icon: SquaresFour,
    }));
    const byName = (list: readonly PaletteItem[]): PaletteItem[] =>
      namedFirst(
        list.filter((item) => matchesItem(item, needle)),
        needle,
      );
    const named = [...byName(items).slice(0, 8), ...byName(settings).slice(0, 6)];
    // do not list a chat or file twice
    const listed = new Set<string | undefined>(named.map((item) => item.href));
    const matched = [
      ...named,
      ...commandItems(query).slice(0, 5),
      ...records.slice(0, 12),
      ...coreItems.filter((item) => !listed.has(item.href)),
    ];
    const period = timeZone ? parsePeriod(needle, todayIn(timeZone)) : null;
    if (!period) return matched;
    const jump: PaletteItem = {
      id: "period",
      label: t("period", { period: query.trim() }),
      group: "period",
      href: `/calendar?view=${period.view}&date=${period.date}`,
      icon: CalendarBlank,
    };
    return [jump, ...matched];
  }, [items, settings, query, moduleHits, coreItems, commandItems, timeZone, t]);
}
